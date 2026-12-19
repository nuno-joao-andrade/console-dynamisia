import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CanopyIcon, CanopyIconName } from '@shared/ui/CanopyIcons';
import { CanopyDateRangePicker } from '@shared/ui/CanopyDateRangePicker';
import {
  GmailDraft,
  GoogleCalendarDraft,
  GoogleIntegrationsBar,
  IntegrationConfirmModal,
  IntegrationMode,
} from '@shared/ui/IntegrationConfirmModal';
import {
  BarChart,
  BrandLogoSquare,
  CHART_PALETTE,
  CalculatorErrorBoundary,
  CanopyFileUploader,
  ComingSoonPage,
  ComingSoonPill,
  CompactAttachmentChip,
  DynaStarCoin,
  EmptyState,
  EventRow,
  FundingBar,
  GaugeChart,
  GuideSuggestionCard,
  KpiCard,
  LineChart,
  MessageThreadList,
  MilestoneSegmentState,
  NextActionBar,
  PaymentMilestonesBlock,
  PortfolioThumb,
  ProgressRing,
  SkillStarScale,
  StatusPill,
  UserAvatar,
  VoiceTextArea,
  chartColorAt,
} from '@shared/ui/CanopyPrimitives';
import {
  computeUsageRightsTierPrices,
  formatFriendlyDate,
  formatRelativeDeadline,
  formatRelativeTime,
  formatWholeMoneyMajor,
  formatWholeMoneyMinor,
  humanizeStatus,
  humanizeToken,
} from '@shared/lib/format';
import { trackTelemetryEvent, useDwellTelemetry } from '@shared/lib/telemetry';
import {
  BRIEF_SECTIONS_15,
  CALENDAR_DOW,
  CREATOR_CAPABILITIES,
  CREATOR_FORMATS,
  CREATOR_PROFILE_CHECKLIST_LABELS,
  DEFAULT_CREATOR_GOAL_METRIC,
  DEFAULT_DELIVERABLE_FILE,
} from './copyCatalog';
import { CREATOR_COPY } from './creatorParityCopy';
import {
  CreatorDiaryItem,
  CreatorDiaryTheme,
  CreatorOpportunityItem,
  CreatorPerformanceRow,
  CreatorPerformanceRowInput,
  CreatorPerformanceSummary,
  CreatorSocialAccountItem,
  CreatorSocialEnrichResult,
  CreatorStatsResponse,
  CreatorWorkspaceResponse,
  GoalChecklistItem,
  acceptCreatorUsageAgreement,
  acceptOpportunityOneClick,
  ackTeamInsight,
  addCreatorPortfolioItem,
  applyToOpportunity,
  callMcpTool,
  confirmCreatorJob,
  confirmCreatorShippingReceived,
  createCalendarNote,
  createCommunityGroup,
  createCommunityPost,
  createCommunityReply,
  createCreatorDiaryItem,
  createCreatorDocument,
  createCreatorGoal,
  createCreatorSocialAccount,
  createSharedSupportTicket,
  decideCommunityGroupMember,
  deleteCalendarNote,
  deleteCreatorDiaryItem,
  deleteCreatorDocument,
  deleteCreatorPortfolioItem,
  deleteCreatorSocialAccount,
  enrichCreatorSocialAccount,
  fetchCreatorPerformance,
  ingestCreatorPerformance,
  joinCommunityGroup,
  joinCommunityGroupByInvite,
  listCreatorDiary,
  listCreatorSocialAccounts,
  markAllNotificationsRead,
  openAskDynamisiaRelay,
  openCreatorJobDispute,
  reportCommunityItem,
  requestCreatorPayoutNow,
  respondCreatorInvitation,
  sendCreatorMessage,
  submitChallengeEntry,
  submitCreatorDeliverable,
  submitCreatorShippingConsent,
  togglePushNotifications,
  toggleSaveOpportunity,
  translateMessage,
  updateCommunityGroup,
  updateCreatorDiaryItem,
  updateCreatorDiaryTheme,
  updateCreatorGoalChecklist,
  updateCreatorGoalProgress,
  updateCreatorProfile,
  updateCreatorSocialAccount,
  validateIban,
  voteCommunityPoll,
  withdrawCreatorApplication,
} from './generated/customer-api/client';

export type CreatorSection =
  | 'home'
  | 'opportunities'
  | 'my_campaigns'
  | 'messages'
  | 'grow'
  | 'community'
  | 'wallet'
  | 'ask_dyna'
  | 'account';

interface CreatorWorkspaceProps {
  route: string;
  onNavigateHash: (hash: string) => void;
  workspace: CreatorWorkspaceResponse | null;
  opportunities: CreatorOpportunityItem[];
  stats: CreatorStatsResponse | null;
  displayName: string;
  t: (key: string, vars?: Record<string, string>) => string;
  onRefresh: () => Promise<void>;
  onBanner: (msg: string | null) => void;
  onError: (msg: string | null) => void;
  onOpenAskDyna?: () => void;
}

type CreatorJob = CreatorWorkspaceResponse['jobs'][number];
type CalKindKey = (typeof CREATOR_COPY.calEventTypes)[number]['key'];
type SocialEnrichView = Partial<CreatorSocialEnrichResult>;

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024 * 1024; // 10 GB spec limit
const MAX_DIARY_MEDIA_BYTES = 500 * 1024 * 1024; // 500 MB Creator Diary media limit
const UGC_HANDLE_LINK_REGEX =
  /(^|[\s(])@[a-zA-Z0-9._]{2,}|instagram\.com|tiktok\.com|youtube\.com|youtu\.be|x\.com|twitter\.com|bsky\.app|pinterest\.com/i;

function draftHasSocialHandle(text: string): boolean {
  return UGC_HANDLE_LINK_REGEX.test(text);
}

function inferDiaryItemKind(file: File, fallback: string): string {
  const mt = (file.type || '').toLowerCase();
  const nm = (file.name || '').toLowerCase();
  if (mt.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/.test(nm)) {
    if (fallback === 'screenshot' || /screenshot|screen.?shot|captura/.test(nm)) {
      return 'screenshot';
    }
    return 'image';
  }
  if (mt === 'application/pdf' || nm.endsWith('.pdf')) return 'pdf';
  if (mt.startsWith('video/') || /\.(mp4|mov|webm|m4v)$/.test(nm)) return 'video';
  if (mt.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|aac)$/.test(nm)) return 'audio';
  return fallback === 'note' ? 'media' : fallback;
}

function extractMessageAttachments(body: string): {
  cleanText: string;
  attachments: Array<{ filename: string; url: string | null }>;
} {
  const attachments: Array<{ filename: string; url: string | null }> = [];
  const regex = /\[(?:Attachment|File):\s*([^\]]+)\]/gi;
  const cleanText = body
    .replace(regex, (_, rawInner: string) => {
      const parts = rawInner.split('|').map((s) => s.trim());
      const first = parts[0] || 'attachment';
      const maybeUrl =
        parts[1] && /^(https?:\/\/|\/|blob:|data:image\/)/i.test(parts[1])
          ? parts[1]
          : /^(https?:\/\/|\/)/i.test(first)
            ? first
            : null;
      const filename =
        maybeUrl === first
          ? first.split('/').filter(Boolean).pop() || 'attachment'
          : first;
      attachments.push({ filename, url: maybeUrl });
      return '';
    })
    .replace(/\s{2,}/g, ' ')
    .trim();
  return { cleanText, attachments };
}

function computeSocialProfileUrl(
  platform: string,
  handle: string,
  profileUrl?: string | null
): string | null {
  const rawUrl = (profileUrl || '').trim();
  const cleanHandle = handle
    .trim()
    .replace(/^https?:\/\/(?:www\.)?[^/]+\//i, '')
    .replace(/^@+/, '')
    .replace(/\/+$/, '');
  const plat = (platform || '').trim().toLowerCase();
  if (rawUrl) {
    if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
    if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(rawUrl)) return `https://${rawUrl}`;
  }
  if (!cleanHandle) return null;
  const enc = encodeURIComponent(cleanHandle);
  if (plat === 'instagram') return `https://www.instagram.com/${enc}/`;
  if (plat === 'tiktok') return `https://www.tiktok.com/@${enc}`;
  if (plat === 'youtube') return `https://www.youtube.com/@${enc}`;
  if (plat === 'x' || plat === 'twitter') return `https://x.com/${enc}`;
  if (plat === 'linkedin') return `https://www.linkedin.com/in/${enc}`;
  if (plat === 'bluesky') return `https://bsky.app/profile/${enc}`;
  if (plat === 'pinterest') return `https://www.pinterest.com/${enc}/`;
  return null;
}

function formatSocialHandleDisplay(handle: string): string {
  const trimmed = handle.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return trimmed.startsWith('@') ? trimmed : `@${trimmed}`;
}

function extractHostnameLabel(url: string): string {
  try {
    const parsed = new URL(url.trim());
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return url.trim().slice(0, 36);
  }
}

function isImageMediaUrl(
  url?: string | null,
  mimeType?: string | null,
  fileName?: string | null
): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return false;
  if (/^data:image\//i.test(trimmed) || /^blob:/i.test(trimmed)) return true;
  if (!/^(https?:\/\/|\/)/i.test(trimmed)) return false;
  const mt = (mimeType || '').toLowerCase();
  if (mt.startsWith('image/')) return true;
  return /\.(png|jpe?g|webp|gif)(\?|$)/i.test(`${trimmed} ${fileName || ''}`);
}

function isDarkHexColor(hex?: string | null): boolean {
  const clean = (hex || '').trim().replace(/^#/, '');
  if (!/^[0-9a-f]{6}$/i.test(clean)) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.42;
}

const DEFAULT_DIARY_THEME: CreatorDiaryTheme = {
  preset: 'warm_linen',
  cover: '#FDE6D6',
  page_style: 'ruled',
  accent: '#E9849A',
};

const SAMPLE_PERFORMANCE_CSV = [
  'date,platform,campaign_or_post,views,three_sec_views,likes,comments,shares,deliverables_completed,engagement_rate_pct',
  '2026-12-01,tiktok,Morning Skincare Hook A,18400,7910,920,64,88,1,5.82',
  '2026-12-04,instagram,SaaS Walkthrough Reel,12600,5820,640,48,55,1,5.9',
  '2026-12-06,tiktok,Natural Daylight Unbox,24900,11450,1380,92,140,1,6.47',
].join('\n');

function normalizeDiaryAlertIso(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
    const dt = new Date(trimmed);
    if (!Number.isNaN(dt.getTime())) {
      const offsetMin = -dt.getTimezoneOffset();
      const sign = offsetMin >= 0 ? '+' : '-';
      const absMin = Math.abs(offsetMin);
      const hh = String(Math.floor(absMin / 60)).padStart(2, '0');
      const mm = String(absMin % 60).padStart(2, '0');
      return `${trimmed}:00${sign}${hh}:${mm}`;
    }
    return `${trimmed}:00`;
  }
  return trimmed;
}

function formatAuthorFirstLastInitial(rawName: string | null | undefined): string {
  const cleaned = String(rawName || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'Creator';
  const parts = cleaned.split(' ').filter(Boolean);
  if (parts.length === 1) return parts[0];
  const first = parts[0];
  const lastInitial = parts[parts.length - 1].replace(/[^a-zA-Z0-9\u00C0-\u024F]/g, '').charAt(0).toUpperCase();
  return lastInitial ? `${first} ${lastInitial}.` : first;
}

function formatTermMonths(term: string | null | undefined): string {
  const t = String(term || '12m').trim().toLowerCase();
  if (t === '3m' || t === '3m term' || t === '3 months') return '3 months';
  if (t === '6m' || t === '6m term' || t === '6 months') return '6 months';
  if (t === '12m' || t === '12m term' || t === '12 months') return '12 months';
  if (t === 'perpetual') return 'Perpetual';
  return humanizeToken(t);
}

function formatUsageRightsReadable(
  rights: string[] | undefined,
  term: string | null | undefined
): string {
  const cleanRights = (rights ?? [])
    .filter((r) => Boolean(r) && !String(r).toLowerCase().includes('no_paid_ads'))
    .map((r) => {
      const low = String(r).toLowerCase();
      if (low === 'organic_social') return 'Organic social';
      if (low === 'paid_social') return 'Paid social';
      if (low === 'whitelisting') return 'Whitelisting';
      if (low === 'website_email') return 'Website & email';
      return humanizeToken(r);
    });
  const termLabel = formatTermMonths(term);
  if (cleanRights.length > 0) {
    return `${cleanRights.join(', ')}, ${termLabel}`;
  }
  return termLabel;
}

function computeAspectRatioLabel(w: number, h: number): string {
  if (!w || !h) return 'Unknown';
  const r = w / h;
  if (Math.abs(r - 9 / 16) < 0.08) return '9:16 vertical';
  if (Math.abs(r - 16 / 9) < 0.08) return '16:9 landscape';
  if (Math.abs(r - 4 / 3) < 0.08) return '4:3 landscape';
  if (Math.abs(r - 3 / 4) < 0.08) return '3:4 vertical';
  if (Math.abs(r - 1) < 0.08) return '1:1 square';
  return w >= h ? `${w}x${h} landscape` : `${w}x${h} vertical`;
}

function probeSelectedMediaFile(file: File): Promise<{
  mediaKind: 'video' | 'image';
  width: number;
  height: number;
  aspectRatio: string;
  isSubHd: boolean;
  objectUrl: string;
} | null> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    if (file.type.startsWith('video/')) {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.muted = true;
      video.playsInline = true;
      video.onloadedmetadata = () => {
        const width = video.videoWidth || 0;
        const height = video.videoHeight || 0;
        const longEdge = Math.max(width, height);
        resolve({
          mediaKind: 'video',
          width,
          height,
          aspectRatio: computeAspectRatioLabel(width, height),
          isSubHd: longEdge > 0 && longEdge < 1080,
          objectUrl,
        });
      };
      video.onerror = () => {
        resolve({
          mediaKind: 'video',
          width: 0,
          height: 0,
          aspectRatio: 'Video',
          isSubHd: false,
          objectUrl,
        });
      };
      video.src = objectUrl;
    } else if (file.type.startsWith('image/')) {
      const img = new Image();
      img.onload = () => {
        const width = img.naturalWidth || 0;
        const height = img.naturalHeight || 0;
        resolve({
          mediaKind: 'image',
          width,
          height,
          aspectRatio: computeAspectRatioLabel(width, height),
          isSubHd: false,
          objectUrl,
        });
      };
      img.onerror = () => {
        resolve({
          mediaKind: 'image',
          width: 0,
          height: 0,
          aspectRatio: 'Image',
          isSubHd: false,
          objectUrl,
        });
      };
      img.src = objectUrl;
    } else {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    }
  });
}

function formatAlertForInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso.slice(0, 16);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

function calSidebarLabelKey(key: CalKindKey): string {
  switch (key) {
    case 'deadline':
      return 'v4.cal.cat_deadline';
    case 'delivery':
      return 'v4.cal.cat_delivery';
    case 'revision':
      return 'v4.cal.cat_revision';
    case 'review':
      return 'v4.cal.cat_brand_review';
    case 'payout':
      return 'v4.cal.cat_payout_funding';
    case 'onboarding':
      return 'v4.cal.cat_onboarding_profile';
    case 'challenge':
      return 'v4.cal.cat_challenge';
    case 'community':
      return 'v4.cal.cat_community';
  }
}

function isPastDate(iso: string | null | undefined): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  return !Number.isNaN(d.getTime()) && d.getTime() < Date.now();
}

function nextFridayLabel(): string {
  const d = new Date();
  const delta = (5 - d.getDay() + 7) % 7 || 7;
  d.setDate(d.getDate() + delta);
  return formatFriendlyDate(d, 'card');
}

function lastThreeMonthLabels(): [string, string, string] {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('en-GB', { month: 'short' });
  const m2 = new Date(now.getFullYear(), now.getMonth() - 2, 1);
  const m1 = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return [fmt.format(m2), fmt.format(m1), fmt.format(now)];
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

function jobMilestoneStates(j: CreatorJob): [MilestoneSegmentState, MilestoneSegmentState, MilestoneSegmentState] {
  const isReleased = j.status === 'paid' || j.status === 'paid_out' || j.status === 'completed';
  const isApproved = j.status === 'approved' || isReleased;
  const isDisputed = j.status === 'disputed' || j.status === 'dispute_open';
  const isReview = j.status === 'submitted_for_review' || j.status === 'revision_requested';
  const m1: MilestoneSegmentState = isDisputed ? 'flag' : isReleased ? 'done' : j.m1_funded ? 'held' : 'pending';
  const m2: MilestoneSegmentState = isDisputed
    ? 'flag'
    : isReleased
      ? 'done'
      : j.m2_funded
        ? 'held'
        : j.m1_funded
          ? 'pending'
          : 'not_funded';
  const m3: MilestoneSegmentState = isDisputed
    ? 'flag'
    : isReleased
      ? 'done'
      : j.m3_funded || isApproved
        ? 'ready'
        : isReview
          ? 'pending'
          : 'not_funded';
  return [m1, m2, m3];
}

function jobNextAction(j: CreatorJob): { text: string; waiting: boolean; href: string } {
  if (j.status === 'awaiting_confirmation') {
    return { text: CREATOR_COPY.nextActionConfirm, waiting: false, href: `#/c/job/${j.job_id}` };
  }
  if (j.status === 'awaiting_funding') {
    return { text: CREATOR_COPY.nextActionWaitM2, waiting: true, href: `#/c/job/${j.job_id}/payment` };
  }
  if (j.status === 'in_production') {
    const due = j.delivery_deadline ? ` (${formatFriendlyDate(j.delivery_deadline, 'card')})` : '';
    return { text: `${CREATOR_COPY.nextActionUpload}${due}`, waiting: false, href: `#/c/upload/${j.job_id}` };
  }
  if (j.status === 'revision_requested') {
    return { text: CREATOR_COPY.nextActionRevision, waiting: false, href: `#/c/upload/${j.job_id}` };
  }
  if (j.status === 'submitted_for_review') {
    return { text: CREATOR_COPY.nextActionWaitReview, waiting: true, href: `#/c/job/${j.job_id}/deliverables` };
  }
  if (j.status === 'approved') {
    return { text: CREATOR_COPY.nextActionApproved, waiting: true, href: '#/c/wallet' };
  }
  if (j.status === 'paid' || j.status === 'paid_out' || j.status === 'completed') {
    return { text: CREATOR_COPY.nextActionPaid, waiting: true, href: '#/c/wallet' };
  }
  return { text: CREATOR_COPY.nextActionDisputed, waiting: true, href: `#/c/job/${j.job_id}` };
}

function mapCalendarKind(rawKind: string): CalKindKey {
  const k = rawKind.toLowerCase();
  if (k.includes('deadline')) return 'deadline';
  if (k.includes('revision')) return 'revision';
  if (k.includes('review')) return 'review';
  if (k.includes('payout') || k.includes('fund') || k.includes('payment')) return 'payout';
  if (k.includes('challenge')) return 'challenge';
  if (k.includes('community')) return 'community';
  if (
    k.includes('onboard') ||
    k.includes('profile') ||
    k.includes('goal') ||
    k.includes('diary') ||
    k.includes('custom')
  ) {
    return 'onboarding';
  }
  return 'delivery';
}

function notifIconFor(code: string): CanopyIconName {
  const c = code.toLowerCase();
  if (c.includes('msg') || c.includes('message')) return 'msg';
  if (c.includes('pay') || c.includes('payout') || c.includes('fund')) return 'pay';
  if (c.includes('invit')) return 'inbox';
  if (c.includes('rev')) return 'redo';
  if (c.includes('approv')) return 'check';
  if (c.includes('deliver') || c.includes('sub')) return 'film';
  if (c.includes('challeng') || c.includes('star')) return 'star';
  return 'bell';
}

function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function CreatorWorkspace({
  route,
  onNavigateHash,
  workspace,
  opportunities,
  stats,
  displayName,
  t,
  onRefresh,
  onBanner,
  onError,
  onOpenAskDyna,
}: CreatorWorkspaceProps) {
  // Home & Grow UI state
  const [selectedUpcomingId, setSelectedUpcomingId] = useState<string | null>(null);
  const [walletSub, setWalletSub] = useState<'campaigns' | 'dyna_stars' | 'shop'>('campaigns');
  const [dynaStarsData, setDynaStarsData] = useState<{
    active_balance: number;
    welcome_bonus_awarded?: boolean;
    ledger: Array<{
      id: string;
      source_type: string;
      source_id?: string;
      label: string;
      stars_delta: number;
      remaining_stars?: number;
      earned_at: string;
      expires_at: string;
      status: 'active' | 'expired' | string;
    }>;
  } | null>(null);
  const [statsPeriod, setStatsPeriod] = useState<'30d' | '90d' | 'all' | 'custom'>('90d');
  const [statsFromDate, setStatsFromDate] = useState('');
  const [statsToDate, setStatsToDate] = useState('');

  // Calendar state + custom notes & preparation time
  const [calView, setCalView] = useState<'month' | 'week'>('month');
  const [calAnchor, setCalAnchor] = useState<Date>(() => {
    return new Date();
  });
  const [calCampFilter, setCalCampFilter] = useState('');
  const [calTypes, setCalTypes] = useState<CalKindKey[]>(() => {
    return CREATOR_COPY.calEventTypes.map((x) => x.key);
  });
  const [calNoteDate, setCalNoteDate] = useState(() => {
    return new Date().toISOString().slice(0, 10);
  });
  const [calNoteTitle, setCalNoteTitle] = useState('');
  const [calNoteBody, setCalNoteBody] = useState('');
  const [calNoteCategory, setCalNoteCategory] = useState<CalKindKey>('delivery');
  const [calNotePrepMins, setCalNotePrepMins] = useState(30);

  // Opportunities filters & detail state
  const [oppSearch, setOppSearch] = useState('');
  const [oppFormatFilter, setOppFormatFilter] = useState('');
  const [oppLangFilter, setOppLangFilter] = useState('');
  const [oppShipFilter, setOppShipFilter] = useState<'' | 'yes' | 'no'>('');
  const [oppSort, setOppSort] = useState<'newest' | 'pay'>('newest');
  const [localSavedIds, setLocalSavedIds] = useState<string[] | null>(null);

  useEffect(() => {
    if (workspace?.saved_opportunity_ids) {
      setLocalSavedIds(workspace.saved_opportunity_ids);
    }
  }, [workspace?.saved_opportunity_ids]);
  const [oppDetailTab, setOppDetailTab] = useState<'brief' | 'overview' | 'payment' | 'messages'>('brief');
  const [withdrawModalApp, setWithdrawModalApp] = useState<{
    application_id: string;
    campaign_title: string;
  } | null>(null);
  const [withdrawReason, setWithdrawReason] = useState('');
  const [withdrawBusy, setWithdrawBusy] = useState(false);
  const [payoutSchedule, setPayoutSchedule] = useState<'immediate' | 'weekly' | 'per_project'>('immediate');
  const [payoutScheduleBusy, setPayoutScheduleBusy] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [editGoalTitle, setEditGoalTitle] = useState('');
  const [editGoalTarget, setEditGoalTarget] = useState(4);
  const [editGoalDeadline, setEditGoalDeadline] = useState('');
  const [perfSamplePreviewOpen, setPerfSamplePreviewOpen] = useState(false);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editPostTitle, setEditPostTitle] = useState('');
  const [editPostBody, setEditPostBody] = useState('');
  const [commPostError, setCommPostError] = useState<string | null>(null);
  const [quickPostItOpen, setQuickPostItOpen] = useState(false);
  const [quickPostItText, setQuickPostItText] = useState('');
  const [quickPostItColor, setQuickPostItColor] = useState('#FEF3C7');
  const [diaryAdvancedOpen, setDiaryAdvancedOpen] = useState(false);
  const [oppShipOptIn, setOppShipOptIn] = useState(false);
  const [pitchByCamp, setPitchByCamp] = useState<Record<string, string>>({});
  const [relayByCamp, setRelayByCamp] = useState<Record<string, string>>({});
  const [briefTranslatedById, setBriefTranslatedById] = useState<Record<string, string>>({});

  // Job detail, shipping consent & Upload page state
  const [uploadFilesByJob, setUploadFilesByJob] = useState<
    Record<string, Array<{ name: string; kind: string; size: string }>>
  >({});
  const [uploadNotesByJob, setUploadNotesByJob] = useState<Record<string, string>>({});
  const [uploadConfirmBrief, setUploadConfirmBrief] = useState(false);
  const [uploadConfirmRights, setUploadConfirmRights] = useState(false);
  const [jobChecklistMap, setJobChecklistMap] = useState<Record<string, boolean>>(() =>
    readLocalJson<Record<string, boolean>>('dyna_creator_job_checklist', {})
  );
  const [disputeOpenJobId, setDisputeOpenJobId] = useState<string | null>(null);
  const [disputeReason, setDisputeReason] = useState('');
  const [shipOptIn, setShipOptIn] = useState(false);
  const [shipRecipient, setShipRecipient] = useState('');
  const [shipStreet, setShipStreet] = useState('');
  const [shipCity, setShipCity] = useState('');
  const [shipPostal, setShipPostal] = useState('');
  const [shipCountry, setShipCountry] = useState('PT');
  const [shipPhone, setShipPhone] = useState('');

  // Messages state (v4/v5: auto-scroll, compact attachments, graceful per-message translation, UGC privacy warning)
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [draftMessage, setDraftMessage] = useState('');
  const [msgTargetLang, setMsgTargetLang] = useState(() => {
    if (typeof window !== 'undefined') {
      const stored = window.localStorage.getItem('dyna_ui_locale')?.trim().toLowerCase();
      if (stored && ['en', 'pt', 'es', 'fr', 'de', 'it'].includes(stored)) return stored;
    }
    return 'pt';
  });
  const [msgAttachment, setMsgAttachment] = useState<{
    name: string;
    url: string | null;
    mimeType: string;
    sizeLabel: string;
  } | null>(null);
  const [sessionAttachMetaByName, setSessionAttachMetaByName] = useState<
    Record<string, { url: string | null; mimeType: string; sizeLabel: string }>
  >({});
  const [translatedMap, setTranslatedMap] = useState<Record<string, string>>({});
  const [showOriginalMap, setShowOriginalMap] = useState<Record<string, boolean>>({});
  const [translateErrorMap, setTranslateErrorMap] = useState<Record<string, string>>({});
  const [translatingMap, setTranslatingMap] = useState<Record<string, boolean>>({});
  const [briefShowOriginalById, setBriefShowOriginalById] = useState<Record<string, boolean>>({});
  const [briefTranslateErrorById, setBriefTranslateErrorById] = useState<Record<string, string>>({});

  // Challenges, Goals & Performance Ingestion state (v5)
  const [challengeCatFilter, setChallengeCatFilter] = useState<
    'all' | 'skill' | 'format' | 'creativity' | 'monthly'
  >('all');
  const [challengeNicheFilter, setChallengeNicheFilter] = useState('all');
  const [challengeNotes, setChallengeNotes] = useState<Record<string, string>>({});
  const [challengeFileById, setChallengeFileById] = useState<Record<string, string>>({});
  const [goalTitle, setGoalTitle] = useState('');
  const [goalCategory, setGoalCategory] = useState<
    'craft_quality' | 'delivery_speed' | 'reach_views' | 'consistency'
  >('craft_quality');
  const [goalMetric, setGoalMetric] = useState(DEFAULT_CREATOR_GOAL_METRIC);
  const [goalUnit, setGoalUnit] = useState('videos');
  const [goalInitialValue, setGoalInitialValue] = useState(0);
  const [goalTarget, setGoalTarget] = useState(4);
  const [goalDeadline, setGoalDeadline] = useState('2027-01-31');
  const [goalNotes, setGoalNotes] = useState('');
  const [goalStepDraftById, setGoalStepDraftById] = useState<Record<string, string>>({});
  const [goalValueDraftById, setGoalValueDraftById] = useState<Record<string, string>>({});
  const [goalDateDraftById, setGoalDateDraftById] = useState<Record<string, string>>({});
  const [goalNoteDraftById, setGoalNoteDraftById] = useState<Record<string, string>>({});
  const [goalNotesEditById, setGoalNotesEditById] = useState<Record<string, string>>({});
  const [perfRows, setPerfRows] = useState<CreatorPerformanceRow[]>([]);
  const [perfSummary, setPerfSummary] = useState<CreatorPerformanceSummary | null>(null);
  const [perfIngestTab, setPerfIngestTab] = useState<'file' | 'csv' | 'single'>('file');
  const [perfCsvText, setPerfCsvText] = useState('');
  const [perfUploadedFileName, setPerfUploadedFileName] = useState<string | null>(null);
  const [perfPendingFilePayload, setPerfPendingFilePayload] = useState<{
    csv_text?: string;
    rows?: CreatorPerformanceRowInput[];
    source_name: string;
  } | null>(null);
  const [perfSingleDate, setPerfSingleDate] = useState(() => {
    return new Date().toISOString().slice(0, 10);
  });
  const [perfSinglePlatform, setPerfSinglePlatform] = useState('tiktok');
  const [perfSinglePost, setPerfSinglePost] = useState('');
  const [perfSingleViews, setPerfSingleViews] = useState('');
  const [perfSingle3sViews, setPerfSingle3sViews] = useState('');
  const [perfSingleLikes, setPerfSingleLikes] = useState('');
  const [perfSingleComments, setPerfSingleComments] = useState('');
  const [perfSingleShares, setPerfSingleShares] = useState('');
  const [perfSingleDeliv, setPerfSingleDeliv] = useState('1');
  const [perfSingleEr, setPerfSingleEr] = useState('');
  const [perfSyncedGoals, setPerfSyncedGoals] = useState<
    Array<{
      goal_id: string;
      title: string;
      previous_value: number;
      current_value: number;
      delta: number;
      status: string;
    }>
  >([]);
  const [perfIngesting, setPerfIngesting] = useState(false);

  // Creator Diary (Virtual Notebook + Structured Hub + MCP Connection) state
  const [diaryItems, setDiaryItems] = useState<CreatorDiaryItem[]>([]);
  const [diaryTheme, setDiaryTheme] = useState<CreatorDiaryTheme>(DEFAULT_DIARY_THEME);
  const [diaryViewMode, setDiaryViewMode] = useState<'cards' | 'notebook'>('notebook');
  const [diaryAddOpen, setDiaryAddOpen] = useState(false);
  const [diaryThemeOpen, setDiaryThemeOpen] = useState(false);
  const [diaryMcpModalOpen, setDiaryMcpModalOpen] = useState(false);
  const [diaryHub, setDiaryHub] = useState<{
    profile?: Record<string, unknown> | null;
    social_platforms?: Array<{
      id?: string;
      platform: string;
      handle: string;
      profile_url?: string;
      followers_count?: number | null;
    }>;
    third_party_documents?: Array<{
      id: string;
      title: string;
      item_kind?: string;
      file_name?: string;
      content_or_url?: string;
      created_at?: string;
    }>;
  } | null>(null);
  const [notebookSpreadIdx, setNotebookSpreadIdx] = useState(0);
  const [diaryMaxBytes, setDiaryMaxBytes] = useState(MAX_DIARY_MEDIA_BYTES);
  const [diarySearch, setDiarySearch] = useState('');
  const [diaryFilter, setDiaryFilter] = useState<
    'all' | 'post_it' | 'notes_ideas' | 'link' | 'screenshot' | 'media' | 'alerts'
  >('all');
  const [diaryKind, setDiaryKind] = useState('post_it');
  const [diaryTitle, setDiaryTitle] = useState('');
  const [diaryBody, setDiaryBody] = useState('');
  const [diaryColor, setDiaryColor] = useState('#FEF3C7');
  const [diaryMediaUrl, setDiaryMediaUrl] = useState('');
  const [diaryFileMeta, setDiaryFileMeta] = useState<{
    name: string;
    type: string;
    size: number;
    previewDataUrl?: string | null;
  } | null>(null);
  const [diaryAlertAt, setDiaryAlertAt] = useState('');
  const [diaryAlertCat, setDiaryAlertCat] = useState('custom');
  const [editingDiaryId, setEditingDiaryId] = useState<string | null>(null);
  const [editDiaryTitle, setEditDiaryTitle] = useState('');
  const [editDiaryBody, setEditDiaryBody] = useState('');
  const [editDiaryAlertAt, setEditDiaryAlertAt] = useState('');
  const [editDiaryAlertCat, setEditDiaryAlertCat] = useState('custom');
  const [canvaTitle, setCanvaTitle] = useState('');
  const [canvaUrl, setCanvaUrl] = useState('');
  const [canvaNotes, setCanvaNotes] = useState('');
  const [canvaImporting, setCanvaImporting] = useState(false);

  // V1 Integrations: Google Calendar & Gmail confirmation modal state
  const [integrationModalOpen, setIntegrationModalOpen] = useState(false);
  const [integrationModalMode, setIntegrationModalMode] = useState<IntegrationMode>('google_calendar');
  const [integrationCalDraft, setIntegrationCalDraft] = useState<GoogleCalendarDraft>({});
  const [integrationGmailDraft, setIntegrationGmailDraft] = useState<GmailDraft>({});

  // V1 Integrations: Creator Stripe Connect Payouts status
  const [stripeConnectStatus, setStripeConnectStatus] = useState<{
    connected: boolean;
    stripe_account_id: string | null;
    charges_enabled: boolean;
    payouts_enabled: boolean;
    onboarding_url?: string | null;
  } | null>(null);
  const [stripeConnectLoading, setStripeConnectLoading] = useState(false);

  // V1 Creator Diary: Moodboard, Notion Import, Editing Templates & Manual Link Fallback
  const [diarySection, setDiarySection] = useState<'entries' | 'moodboard' | 'brainstorm_notion'>('entries');
  const [moodboardItems, setMoodboardItems] = useState<
    Array<{
      id: string;
      kind: 'image' | 'link' | 'post_it';
      title: string;
      body?: string;
      url?: string;
      image_url?: string;
      platform?: string;
      color_hex?: string;
      created_at?: string;
    }>
  >([]);
  const [moodKind, setMoodKind] = useState<'image' | 'link' | 'post_it'>('link');
  const [moodTitle, setMoodTitle] = useState('');
  const [moodUrl, setMoodUrl] = useState('');
  const [moodPlatform, setMoodPlatform] = useState<'meta' | 'canva' | 'pinterest' | 'tiktok' | 'linkedin'>('canva');
  const [moodBody, setMoodBody] = useState('');
  const [moodColor, setMoodColor] = useState('#FEF3C7');
  const [moodImagePreview, setMoodImagePreview] = useState<string | null>(null);
  const [moodBusy, setMoodBusy] = useState(false);

  const [notionDrawerOpen, setNotionDrawerOpen] = useState(false);
  const [notionConnected, setNotionConnected] = useState(false);
  const [notionTitle, setNotionTitle] = useState('');
  const [notionMarkdown, setNotionMarkdown] = useState('');
  const [notionBusy, setNotionBusy] = useState(false);

  const [fallbackUrl, setFallbackUrl] = useState('');
  const [fallbackNotes, setFallbackNotes] = useState('');
  const [fallbackFileMeta, setFallbackFileMeta] = useState<{
    name: string;
    type: string;
    dataUrl: string | null;
  } | null>(null);
  const [fallbackResult, setFallbackResult] = useState<{
    summary?: string;
    title?: string;
    source?: string;
  } | null>(null);
  const [fallbackBusy, setFallbackBusy] = useState(false);

  // Creator Social Media Platforms state (CRUD + Public Enrichment)
  const [socialAccounts, setSocialAccounts] = useState<CreatorSocialAccountItem[]>([]);
  const [socPlatform, setSocPlatform] = useState('instagram');
  const [socCustomPlatform, setSocCustomPlatform] = useState('');
  const [socHandle, setSocHandle] = useState('');
  const [socProfileUrl, setSocProfileUrl] = useState('');
  const [socChannelKind, setSocChannelKind] = useState<'owned' | 'sponsored' | 'brand_collab'>('owned');
  const [socFollowers, setSocFollowers] = useState('');
  const [socNotes, setSocNotes] = useState('');
  const [editingSocialId, setEditingSocialId] = useState<string | null>(null);
  const [editSocPlatform, setEditSocPlatform] = useState('instagram');
  const [editSocHandle, setEditSocHandle] = useState('');
  const [editSocProfileUrl, setEditSocProfileUrl] = useState('');
  const [editSocChannelKind, setEditSocChannelKind] = useState<
    'owned' | 'sponsored' | 'brand_collab'
  >('owned');
  const [editSocFollowers, setEditSocFollowers] = useState('');
  const [editSocNotes, setEditSocNotes] = useState('');
  const [enrichResultById, setEnrichResultById] = useState<
    Record<string, CreatorSocialEnrichResult>
  >({});
  const [enrichingSocialId, setEnrichingSocialId] = useState<string | null>(null);

  // Community state (v4: Search, Broad Niches, Collapsible Sub-Categories, Public & Private Groups, Invite Links, Screening, Reporting)
  const [commSearch, setCommSearch] = useState('');
  const [commCatFilter, setCommCatFilter] = useState('all');
  const [commNicheFilter, setCommNicheFilter] = useState('all');
  const [commDisplayName, setCommDisplayName] = useState('');
  const [helpfulPostIds, setHelpfulPostIds] = useState<string[]>([]);
  const [openReplyPostId, setOpenReplyPostId] = useState<string | null>(null);
  const [postKind, setPostKind] = useState<'discussion' | 'poll' | 'question' | 'idea'>('discussion');
  const [postCategory, setPostCategory] = useState('hooks_and_scripts');
  const [postNiche, setPostNiche] = useState('Tech');
  const [postHashtags, setPostHashtags] = useState('');
  const [pollOptionsDraft, setPollOptionsDraft] = useState<string[]>(['', '']);
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [replyByPost, setReplyByPost] = useState<Record<string, string>>({});
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [groupNiche, setGroupNiche] = useState('Tech');
  const [groupCategory, setGroupCategory] = useState('');
  const [groupIsPublic, setGroupIsPublic] = useState(true);
  const [groupScreeningQ, setGroupScreeningQ] = useState('');
  const [inviteCodeDraft, setInviteCodeDraft] = useState('');
  const [screeningAnswerByGroup, setScreeningAnswerByGroup] = useState<Record<string, string>>({});
  const [inviteInputByGroup, setInviteInputByGroup] = useState<Record<string, string>>({});
  const [reportingTarget, setReportingTarget] = useState<{
    kind: 'post' | 'comment';
    id: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState<string>(CREATOR_COPY.commReportReasons[0]);
  const [reportDetails, setReportDetails] = useState('');

  // Portfolio selected file label & binary File for durable backend upload (/api/v1/media/upload)
  const [portFileName, setPortFileName] = useState<string | null>(null);
  const [portSelectedFile, setPortSelectedFile] = useState<File | null>(null);
  const [portUploadProgress, setPortUploadProgress] = useState<number | null>(null);

  // Practice clip onboarding state (#/c/onboarding)
  const [practiceTopic, setPracticeTopic] = useState('30s vertical product intro');
  const [practiceNotes, setPracticeNotes] = useState('');
  const [practiceFileName, setPracticeFileName] = useState<string | null>(null);
  const [practiceSelectedFile, setPracticeSelectedFile] = useState<File | null>(null);
  const [practiceUploadProgress, setPracticeUploadProgress] = useState<number | null>(null);

  const uploadDurableMedia = (
    file: File,
    entityKind: 'portfolio' | 'practice_clip',
    onProgress: (pct: number) => void
  ): Promise<{ url: string; id: string; content_type: string; size_bytes: number }> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const qs = new URLSearchParams({
        filename: file.name,
        entity_kind: entityKind,
      });
      xhr.open('POST', `/api/v1/media/upload?${qs.toString()}`);
      xhr.withCredentials = true;
      xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
      xhr.setRequestHeader('X-File-Name', file.name);
      xhr.setRequestHeader('X-Entity-Kind', entityKind);
      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && evt.total > 0) {
          onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
        }
      };
      xhr.onload = () => {
        let parsed: Record<string, unknown> = {};
        try {
          parsed = JSON.parse(xhr.responseText || '{}');
        } catch {
          parsed = {};
        }
        if (xhr.status >= 200 && xhr.status < 300 && typeof parsed.url === 'string') {
          onProgress(100);
          resolve({
            url: parsed.url,
            id: String(parsed.id ?? ''),
            content_type: String(parsed.content_type ?? file.type),
            size_bytes: Number(parsed.size_bytes ?? file.size),
          });
        } else {
          const errObj = parsed.error as Record<string, unknown> | undefined;
          const msg =
            (errObj && typeof errObj.message === 'string' && errObj.message) ||
            (typeof parsed.detail === 'string' && parsed.detail) ||
            (xhr.status === 413
              ? 'Account cloud storage limit of 400 MB exceeded. Delete older media files to free up space.'
              : `Upload failed (HTTP ${xhr.status}). Please retry.`);
          reject(new Error(msg));
        }
      };
      xhr.onerror = () => reject(new Error('Network error during upload. Please check your connection and retry.'));
      xhr.send(file);
    });
  };

  // Ask Dina page state (Creators default to Team relay while Dina AI shows Coming soon)
  const [guideTab, setGuideTab] = useState<'ai' | 'team'>('team');
  const [teamAskText, setTeamAskText] = useState('');
  const [guideSubmittedSla, setGuideSubmittedSla] = useState(false);

  // Portfolio state (creator-only, clean, no duration, no brand preview mode)
  const [featuredSampleIds, setFeaturedSampleIds] = useState<string[]>(() => {
    return readLocalJson<string[]>('dyna_creator_featured_samples', []);
  });
  const [portMetaById, setPortMetaById] = useState<
    Record<
      string,
      {
        desc?: string;
        lang?: string;
        caps?: string[];
        mediaUrl?: string;
        mediaKind?: 'video' | 'image';
        width?: number;
        height?: number;
        aspectRatio?: string;
      }
    >
  >(() => readLocalJson('dyna_creator_portfolio_meta', {}));
  const [portMediaProbe, setPortMediaProbe] = useState<{
    mediaKind: 'video' | 'image';
    width: number;
    height: number;
    aspectRatio: string;
    isSubHd: boolean;
    objectUrl: string;
  } | null>(null);
  const [portTitle, setPortTitle] = useState('');
  const [portDesc, setPortDesc] = useState('');
  const [portLang, setPortLang] = useState('en');
  const [portNiche, setPortNiche] = useState('SaaS');
  const [portFormat, setPortFormat] = useState('Talking-head video');
  const [portCaps, setPortCaps] = useState<string[]>([]);
  const [portPermChecked, setPortPermChecked] = useState(false);
  const [portFeatureOnAdd, setPortFeatureOnAdd] = useState(false);

  // Notifications filter, expand & prefs state
  const [notifTab, setNotifTab] = useState<'all' | 'unread'>('all');
  const [expandedNotifId, setExpandedNotifId] = useState<string | null>(null);
  const [pushOn, setPushOn] = useState(false);
  const [notifPrefs, setNotifPrefs] = useState<Record<string, { app: boolean; email: boolean; push: boolean }>>(() =>
    Object.fromEntries(
      CREATOR_COPY.notifPrefRows.map((r) => [
        r.key,
        { app: true, email: r.req || r.key !== 'community', push: false },
      ])
    )
  );

  // Profile sub-tabs, IBAN, Shared Documents & 4-tier usage rights state
  const [profileTab, setProfileTab] = useState<
    'profile' | 'usage_rights' | 'shared_docs' | 'brand_reviews'
  >('profile');
  const [ibanDraft, setIbanDraft] = useState('');
  const [creatorPayMethods, setCreatorPayMethods] = useState<
    Array<{
      id: string;
      method_type?: string;
      kind?: string;
      label?: string;
      brand?: string;
      last4?: string;
      iban_masked?: string;
      is_default?: boolean;
    }>
  >([]);
  const [newPmType, setNewPmType] = useState<'iban' | 'stripe' | 'mastercard'>('iban');
  const [newPmLabel, setNewPmLabel] = useState('');
  const [newPmDetail, setNewPmDetail] = useState('');
  const [newPmLast4, setNewPmLast4] = useState('');
  const [newPmExp, setNewPmExp] = useState('');
  const [refRateMajorProfile, setRefRateMajorProfile] = useState<string>('');
  const [refRateCurrencyProfile, setRefRateCurrencyProfile] = useState<string>('EUR');
  const [refRateSavingProfile, setRefRateSavingProfile] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const [docKind, setDocKind] = useState<'document' | 'link' | 'note' | 'guideline'>('document');
  const [docUrlOrNote, setDocUrlOrNote] = useState('');
  const [docFileMeta, setDocFileMeta] = useState<{
    name: string;
    type: string;
    size: number;
  } | null>(null);
  const [profName, setProfName] = useState('');
  const [profLegalFirst, setProfLegalFirst] = useState('');
  const [profLegalSur, setProfLegalSur] = useState('');
  const [profHandle, setProfHandle] = useState('');
  const [profCity, setProfCity] = useState('');
  const [profRegion, setProfRegion] = useState('');
  const [profCountry, setProfCountry] = useState('PT');
  const [profBio, setProfBio] = useState('');
  const [profAvail, setProfAvail] = useState<'available' | 'busy' | 'paused'>('available');
  const [profNiches, setProfNiches] = useState('');
  const [profLangs, setProfLangs] = useState('');
  const [profDialects, setProfDialects] = useState('');
  const [profFormats, setProfFormats] = useState<string[]>([]);
  const [profCaps, setProfCaps] = useState<string[]>([]);
  const [profEquip, setProfEquip] = useState<string[]>([]);
  const [profStartFeeEur, setProfStartFeeEur] = useState(180);
  const [profTurnaround, setProfTurnaround] = useState(4);
  const [profRightsMode, setProfRightsMode] = useState<'add_on' | 'included'>('add_on');
  const [rateDrafts, setRateDrafts] = useState<
    Array<{
      right_kind: string;
      offered: boolean;
      max_term: string;
      amount_minor: number;
      tiers: { '3m': number; '6m': number; '12m': number; perpetual: number };
    }>
  >([]);
  const [profSocialPlatform, setProfSocialPlatform] = useState('tiktok');
  const [profSocialUrl, setProfSocialUrl] = useState('');
  const [profStreet, setProfStreet] = useState('');
  const [profPostal, setProfPostal] = useState('');
  const [profPhone, setProfPhone] = useState('');

  useEffect(() => {
    if (!workspace) return;
    setProfName(workspace.profile.short_name);
    setProfLegalFirst(workspace.profile.legal_first_name ?? '');
    setProfLegalSur(workspace.profile.legal_surname ?? '');
    setProfHandle(workspace.profile.handle ?? '');
    setProfCity(workspace.profile.city ?? '');
    setProfRegion(workspace.profile.region ?? '');
    setProfCountry(workspace.profile.country ?? 'PT');
    setProfBio(workspace.profile.bio);
    setProfAvail(workspace.profile.availability);
    setProfNiches(workspace.profile.niches.join(', '));
    setProfLangs(workspace.profile.languages.join(', '));
    setProfDialects((workspace.profile.dialects ?? []).join(', '));
    setProfFormats(workspace.profile.formats ?? []);
    setProfCaps(workspace.profile.capabilities ?? []);
    setProfEquip(workspace.profile.equipment ?? []);
    setProfStartFeeEur(Math.round((workspace.profile.starting_fee_minor ?? 18000) / 100));
    setProfTurnaround(workspace.profile.turnaround_days ?? 4);
    setProfRightsMode(workspace.profile.usage_rights_mode);
    setCommDisplayName((prev) => prev || workspace.profile.short_name);
    setRateDrafts(
      workspace.usage_rights_rates.map((r) => {
        const isOrganic = String(r.right_kind || '').toLowerCase() === 'organic_social';
        const baseMinor = Math.max(0, isOrganic && (!r.amount_minor || r.amount_minor <= 0) ? 2000 : r.amount_minor);
        const auto = computeUsageRightsTierPrices(baseMinor);
        return {
          right_kind: r.right_kind,
          offered: r.offered,
          max_term: r.max_term,
          amount_minor: baseMinor,
          tiers: r.tiers ?? {
            '3m': auto.months3Minor,
            '6m': auto.months6Minor,
            '12m': auto.months12Minor,
            perpetual: auto.perpetualMinor,
          },
        };
      })
    );
    const firstSoc = workspace.profile.social_links?.[0];
    if (firstSoc) {
      setProfSocialPlatform(firstSoc.platform);
      setProfSocialUrl(firstSoc.url);
    } else {
      setProfSocialUrl('');
    }
    if (workspace.profile.shipping_address) {
      setProfStreet(workspace.profile.shipping_address.street_line1);
      setProfPostal(workspace.profile.shipping_address.postal_code);
      setProfPhone(workspace.profile.shipping_address.phone);
      setShipRecipient((prev) => prev || workspace.profile.shipping_address?.recipient_name || workspace.profile.short_name);
      setShipStreet((prev) => prev || workspace.profile.shipping_address?.street_line1 || '');
      setShipCity((prev) => prev || workspace.profile.shipping_address?.city || workspace.profile.city || '');
      setShipPostal((prev) => prev || workspace.profile.shipping_address?.postal_code || '');
      setShipCountry((prev) => prev || workspace.profile.shipping_address?.country || workspace.profile.country || 'PT');
      setShipPhone((prev) => prev || workspace.profile.shipping_address?.phone || '');
    } else {
      setShipRecipient((prev) => prev || workspace.profile.short_name);
      setShipCity((prev) => prev || workspace.profile.city || '');
      setShipCountry((prev) => prev || workspace.profile.country || 'PT');
    }
    setSelectedThreadId((prev) => {
      if (prev && workspace.threads.some((th) => th.thread_id === prev)) return prev;
      return workspace.threads[0]?.thread_id ?? null;
    });
    setDiaryItems(workspace.diary_items ?? []);
    if (workspace.diary_theme) {
      setDiaryTheme(workspace.diary_theme);
    }
    setSocialAccounts(workspace.social_accounts ?? []);
    if (workspace.performance_uploads) {
      setPerfRows(workspace.performance_uploads);
    }
    if (workspace.performance_summary) {
      setPerfSummary(workspace.performance_summary);
    }
  }, [workspace]);

  const activeCleanRouteForFetch = route.split('?')[0] ?? '';

  useDwellTelemetry({
    enabled: Boolean(workspace) && activeCleanRouteForFetch === '/c/diary',
    role: 'creator',
    entityType: 'creator',
    entityId: workspace?.profile.creator_id ?? null,
    eventName: 'creator_diary_dwell',
    route: '/c/diary',
    targetElement: 'creator_diary_view',
  });

  useDwellTelemetry({
    enabled:
      Boolean(workspace) &&
      (activeCleanRouteForFetch === '/c/grow/goals' || activeCleanRouteForFetch === '/c/stats'),
    role: 'creator',
    entityType: 'creator',
    entityId: workspace?.profile.creator_id ?? null,
    eventName: 'performance_kpi_dwell',
    route: activeCleanRouteForFetch,
    targetElement:
      activeCleanRouteForFetch === '/c/grow/goals' ? 'creator_goals_kpis' : 'creator_stats',
  });

  useEffect(() => {
    if (activeCleanRouteForFetch === '/c/diary') {
      listCreatorDiary()
        .then((res) => {
          setDiaryItems(res.items ?? []);
          if (res.diary_theme) setDiaryTheme(res.diary_theme);
          if (res.max_media_bytes > 0) setDiaryMaxBytes(res.max_media_bytes);
        })
        .catch(() => {});
      fetch('/api/v1/creator/diary/hub', { credentials: 'include' })
        .then((res) => (res.ok ? res.json() : null))
        .then((hub) => {
          if (hub) setDiaryHub(hub);
        })
        .catch(() => {});
      fetch('/api/v1/creator/diary/moodboard', { credentials: 'include' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          const items = Array.isArray(data)
            ? data
            : Array.isArray(data?.items)
              ? data.items
              : [];
          setMoodboardItems(items);
        })
        .catch(() => {});
    } else if (activeCleanRouteForFetch === '/c/wallet') {
      fetch('/api/v1/creator/wallet/dyna-stars', { credentials: 'include' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data) {
            setDynaStarsData({
              active_balance:
                typeof data.active_balance === 'number'
                  ? data.active_balance
                  : typeof data.balance === 'number'
                    ? data.balance
                    : 0,
              welcome_bonus_awarded: Boolean(data.welcome_bonus_awarded ?? true),
              ledger: Array.isArray(data.ledger)
                ? data.ledger
                : Array.isArray(data.items)
                  ? data.items
                  : [],
            });
          }
        })
        .catch(() => {});
    } else if (activeCleanRouteForFetch === '/c/profile') {
      listCreatorSocialAccounts()
        .then((res) => setSocialAccounts(res.items ?? []))
        .catch(() => {});
      fetch('/api/v1/payment-methods?entity_type=creator', { credentials: 'include' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          const items = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [];
          setCreatorPayMethods(items);
        })
        .catch(() => {});
      fetch('/api/v1/creator/stripe-connect/status', { credentials: 'include' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && typeof data === 'object') {
            setStripeConnectStatus({
              connected: Boolean(data.connected ?? data.stripe_account_id),
              stripe_account_id:
                typeof data.stripe_account_id === 'string' ? data.stripe_account_id : null,
              charges_enabled: Boolean(data.charges_enabled),
              payouts_enabled: Boolean(data.payouts_enabled),
              onboarding_url:
                typeof data.onboarding_url === 'string' ? data.onboarding_url : null,
            });
          }
        })
        .catch(() => {});
      fetch('/api/v1/creator/reference-rate', { credentials: 'include' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!data) return;
          const minor =
            typeof data.reference_rate_minor === 'number'
              ? data.reference_rate_minor
              : typeof data.starting_fee_minor === 'number'
                ? data.starting_fee_minor
                : null;
          if (minor !== null) setRefRateMajorProfile(String(Math.round(minor / 100)));
          else if (typeof data.reference_rate_major === 'number')
            setRefRateMajorProfile(String(Math.round(data.reference_rate_major)));
          if (typeof data.currency === 'string' && data.currency) {
            setRefRateCurrencyProfile(data.currency);
          }
        })
        .catch(() => {});
    } else if (activeCleanRouteForFetch === '/c/grow/goals') {
      fetchCreatorPerformance()
        .then((res) => {
          setPerfRows(res.rows ?? []);
          setPerfSummary(res.summary ?? null);
        })
        .catch(() => {});
    }
  }, [activeCleanRouteForFetch]);

  const oppRouteClean = route.split('?')[0] ?? '';
  const oppQuerySaved = (route.split('?')[1] ?? '').includes('saved=1');
  const oppRedirectJobId =
    workspace && oppRouteClean.startsWith('/c/opp/')
      ? workspace.jobs.find((j) => j.campaign_id === oppRouteClean.slice('/c/opp/'.length))?.job_id ?? null
      : null;

  useEffect(() => {
    if (oppRedirectJobId) {
      onNavigateHash(`#/c/job/${oppRedirectJobId}`);
    }
  }, [oppRedirectJobId, onNavigateHash]);

  // Always reset Opportunity detail tab to 'brief' when opening a brief
  useEffect(() => {
    if (oppRouteClean.startsWith('/c/opp/')) {
      setOppDetailTab('brief');
    }
  }, [oppRouteClean]);

  // Clear stale filters when switching to Saved briefs so saved items are never hidden
  useEffect(() => {
    if (oppRouteClean === '/c/opps' && oppQuerySaved) {
      setOppSearch('');
      setOppFormatFilter('');
      setOppLangFilter('');
      setOppShipFilter('');
    }
  }, [oppRouteClean, oppQuerySaved]);

  // Load persisted payout schedule when viewing Wallet or Profile
  useEffect(() => {
    if (activeCleanRouteForFetch === '/c/wallet' || activeCleanRouteForFetch === '/c/profile') {
      fetch('/api/v1/creator/wallet/payout-schedule', { credentials: 'include' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          const sched = data?.payout_schedule;
          if (sched === 'immediate' || sched === 'weekly' || sched === 'per_project') {
            setPayoutSchedule(sched);
          }
        })
        .catch(() => {});
    }
  }, [activeCleanRouteForFetch]);

  if (!workspace) {
    return <div className="card raised">{t('common.loading')}</div>;
  }

  const [cleanRoute, queryStr] = route.split('?');
  const savedOnly = (queryStr ?? '').includes('saved=1');
  const effectiveSavedIds = localSavedIds ?? workspace.saved_opportunity_ids ?? [];
  const savedSet = new Set(effectiveSavedIds);
  const handleToggleSaveBrief = (campaignId: string) =>
    runAction(async () => {
      const wasSaved = savedSet.has(campaignId);
      setLocalSavedIds((prev) => {
        const base = prev ?? workspace.saved_opportunity_ids ?? [];
        return wasSaved
          ? base.filter((id) => id !== campaignId)
          : Array.from(new Set([campaignId, ...base]));
      });
      try {
        const res = await toggleSaveOpportunity(campaignId);
        const confirmedSaved = typeof res?.saved === 'boolean' ? res.saved : !wasSaved;
        setLocalSavedIds((prev) => {
          const base = prev ?? workspace.saved_opportunity_ids ?? [];
          return confirmedSaved
            ? Array.from(new Set([campaignId, ...base]))
            : base.filter((id) => id !== campaignId);
        });
        await onRefresh();
      } catch (err) {
        setLocalSavedIds(workspace.saved_opportunity_ids ?? []);
        throw err;
      }
    });
  const myJobCampaignIds = new Set(workspace.jobs.map((j) => j.campaign_id));
  // D-02..06: Never list the creator's own active/completed jobs as open opportunities
  const visibleOpportunities = opportunities.filter((op) => !myJobCampaignIds.has(op.campaign_id));
  const appliedCampaignIds = new Set(
    workspace.applications.filter((a) => a.status !== 'withdrawn').map((a) => a.campaign_id)
  );
  const pendingInvitations = workspace.invitations.filter((i) => i.status === 'sent');
  const activeThread =
    workspace.threads.find((th) => th.thread_id === selectedThreadId) ?? workspace.threads[0] ?? null;

  const rawFirst = (
    workspace.profile.legal_first_name ||
    workspace.profile.short_name?.split(/\s+/)[0] ||
    displayName.split(/\s+/)[0] ||
    'Inês'
  ).trim();
  const firstName = rawFirst.toLowerCase() === 'ines' ? 'Inês' : rawFirst;

  const flags = workspace.feature_flags ?? {};
  const academyLessonsLive = flags.feature_academy_lessons === true;
  const studioLive = flags.feature_studio === true;
  const shopSellingLive = flags.feature_shop_selling === true;
  const teamInsights = workspace.team_insights ?? [];

  // 72-hour Stripe Connect onboarding gate
  const stripeLocked = Boolean(
    (workspace.profile.stripe_onboarding_expired || workspace.wallet.stripe_onboarding_expired) &&
      !workspace.wallet.payouts_active
  );

  // Unified whole-number Net figures matching Home 1:1 with Wallet (zero gross exposure)
  const walletAvailableMinor = workspace.wallet.available_minor;
  const walletAvailableMajor =
    workspace.wallet.available_whole_major ?? Math.round((workspace.wallet.available_minor ?? 0) / 100);
  const walletEarnedMajor =
    workspace.wallet.earned_whole_major ??
    Math.round(
      workspace.wallet.campaign_releases.reduce((acc, r) => acc + (r.creator_net_minor ?? 0), 0) /
        100
    );
  const walletExpectedMajor =
    workspace.wallet.expected_whole_major ??
    Math.round(
      ((workspace.wallet.secured_minor ?? 0) + (workspace.wallet.pending_approval_minor ?? 0)) / 100
    );
  const walletCurrency = workspace.wallet.currency ?? 'EUR';
  const dynaStars = workspace.profile.dyna_stars ?? 0;

  const oppNetMajor = (op: CreatorOpportunityItem): number =>
    op.total_net_rounded_major ??
    op.creator_net_rounded_major ??
    Math.round((op.creator_receives_minor ?? 0) / 100);

  const invNetMajor = (inv: CreatorWorkspaceResponse['invitations'][number]): number =>
    inv.creator_net_rounded_major ?? Math.round((inv.creator_receives_minor ?? 0) / 100);

  const jobNetMajor = (j: CreatorJob): number =>
    j.total_net_rounded_major ??
    j.creator_net_rounded_major ??
    Math.round((j.creator_net_minor ?? 0) / 100);

  const oppMatchPct = (op: CreatorOpportunityItem): number | null => {
    if (typeof op.match_pct === 'number' && Number.isFinite(op.match_pct)) {
      return Math.max(0, Math.min(100, Math.round(op.match_pct)));
    }
    const met = op.requirements_met?.length ?? 0;
    const miss = op.requirements_missing?.length ?? 0;
    if (met + miss > 0) {
      return Math.round((met / (met + miss)) * 100);
    }
    return null;
  };

  const runAction = async (fn: () => Promise<void>) => {
    onError(null);
    onBanner(null);
    try {
      await fn();
    } catch (err) {
      onError(err instanceof Error ? err.message : t('app.brand.name'));
    }
  };

  const handleSelectMsgAttachment = (file: File) => {
    const previewUrl =
      typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
        ? URL.createObjectURL(file)
        : null;
    const sizeLabel = formatFileSize(file.size);
    const mimeType = file.type || 'application/octet-stream';
    setMsgAttachment({ name: file.name, url: previewUrl, mimeType, sizeLabel });
    setSessionAttachMetaByName((prev) => ({
      ...prev,
      [file.name]: { url: previewUrl, mimeType, sizeLabel },
    }));
  };

  const handleTranslateMessageBubble = async (
    messageId: string,
    bodyText: string,
    forceTranslate = false
  ) => {
    const cleanInput = (bodyText ?? '').trim();
    if (!cleanInput) return;
    const trKey = `${messageId}:${msgTargetLang}`;
    if (translatedMap[trKey] && !forceTranslate) {
      setShowOriginalMap((prev) => ({ ...prev, [trKey]: !prev[trKey] }));
      return;
    }
    setTranslateErrorMap((prev) => {
      const next = { ...prev };
      delete next[trKey];
      return next;
    });
    setTranslatingMap((prev) => ({ ...prev, [trKey]: true }));
    try {
      const tr = await translateMessage(cleanInput, msgTargetLang);
      const out = (tr.translated_text ?? '').trim();
      const finalTranslated = out || cleanInput;
      setTranslatedMap((prev) => ({ ...prev, [trKey]: finalTranslated }));
      setShowOriginalMap((prev) => ({ ...prev, [trKey]: false }));
      trackTelemetryEvent({
        role: 'creator',
        entityType: 'creator',
        entityId: workspace?.profile.creator_id ?? null,
        eventName: 'message_translate_click',
        route: activeCleanRouteForFetch,
        targetElement: 'message_bubble_translate',
        metadata: { target_lang: msgTargetLang, length: cleanInput.length },
      });
    } catch {
      setTranslateErrorMap((prev) => ({ ...prev, [trKey]: t('v5.msg.translate_error') }));
    } finally {
      setTranslatingMap((prev) => ({ ...prev, [trKey]: false }));
    }
  };

  const renderMessageBubble = (
    m: CreatorWorkspaceResponse['threads'][number]['messages'][number]
  ) => {
    const isCreatorSender = m.sender_role === 'creator' || m.is_me;
    const trKey = `${m.id}:${msgTargetLang}`;
    const hasTrans = Boolean(translatedMap[trKey]);
    const showingOrig = Boolean(showOriginalMap[trKey]);
    const trError = translateErrorMap[trKey];
    const isTranslating = Boolean(translatingMap[trKey]);
    const parsed = extractMessageAttachments(m.body);
    return (
      <div
        key={m.id}
        className={`bub ${m.is_me ? 'me' : 'them'} ${isCreatorSender ? 'creator-bub' : 'brand-bub'}`}
      >
        <div className="between" style={{ marginBottom: 4 }}>
          <div className="row" style={{ gap: 8 }}>
            <UserAvatar
              name={m.sender_name}
              size="sm"
              tone={isCreatorSender ? 'creator' : 'brand'}
            />
            <span className="by">{`${m.sender_name} · ${formatRelativeTime(m.created_at)}`}</span>
          </div>
          <button
            type="button"
            className="btn ghost sm"
            style={{ padding: '2px 8px', fontSize: 11 }}
            disabled={isTranslating}
            onClick={() => handleTranslateMessageBubble(m.id, parsed.cleanText || m.body)}
          >
            <CanopyIcon name="globe" size={11} />
            <span>
              {isTranslating
                ? CREATOR_COPY.msgTranslatingAction
                : hasTrans
                  ? showingOrig
                    ? CREATOR_COPY.msgShowTranslation
                    : t('v4.msg.show_original')
                  : CREATOR_COPY.msgTranslateAction}
            </span>
          </button>
        </div>
        {parsed.cleanText && <div style={{ whiteSpace: 'pre-wrap' }}>{parsed.cleanText}</div>}
        {parsed.attachments.length > 0 && (
          <div className="row wrap" style={{ gap: 6, marginTop: parsed.cleanText ? 8 : 0 }}>
            {parsed.attachments.map((att, aIdx) => {
              const localMeta = sessionAttachMetaByName[att.filename];
              return (
                <CompactAttachmentChip
                  key={`${m.id}-att-${aIdx}`}
                  filename={att.filename}
                  url={att.url ?? localMeta?.url ?? undefined}
                  mimeType={localMeta?.mimeType ?? undefined}
                  sizeLabel={localMeta?.sizeLabel ?? undefined}
                />
              );
            })}
          </div>
        )}
        {hasTrans && !showingOrig && (
          <div className="trans-box">
            <div className="tiny muted">{t('messages.translated_by_dyna')}</div>
            <div>{translatedMap[trKey]}</div>
          </div>
        )}
        {trError && (
          <div className="note warn tiny" role="alert" style={{ marginTop: 6 }}>
            <span>{trError}</span>
          </div>
        )}
      </div>
    );
  };

  const renderPendingMsgAttachment = () =>
    msgAttachment ? (
      <div className="row wrap" style={{ gap: 8 }}>
        <CompactAttachmentChip
          filename={msgAttachment.name}
          url={msgAttachment.url}
          mimeType={msgAttachment.mimeType}
          sizeLabel={msgAttachment.sizeLabel}
        />
        <button
          type="button"
          className="btn ghost sm"
          aria-label={CREATOR_COPY.msgRemoveAttach}
          onClick={() => setMsgAttachment(null)}
        >
          <CanopyIcon name="x" size={13} />
        </button>
      </div>
    ) : null;

  const toggleArr = (list: string[], item: string) =>
    list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

  const toggleJobChecklist = (key: string) => {
    setJobChecklistMap((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        window.localStorage.setItem('dyna_creator_job_checklist', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const toggleFeaturedSample = (id: string) => {
    setFeaturedSampleIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        window.localStorage.setItem('dyna_creator_featured_samples', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const savePortfolioSampleMeta = (
    id: string,
    meta: {
      desc?: string;
      lang?: string;
      caps?: string[];
      mediaUrl?: string;
      mediaKind?: 'video' | 'image';
      width?: number;
      height?: number;
      aspectRatio?: string;
    }
  ) => {
    setPortMetaById((prev) => {
      const next = { ...prev, [id]: meta };
      try {
        window.localStorage.setItem('dyna_creator_portfolio_meta', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const onAnchor = (e: React.MouseEvent<HTMLAnchorElement>, targetHash: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigateHash(targetHash);
  };

  const renderRichCampaignBrief = (
    sections: Record<string, unknown> | undefined,
    ctx: {
      title: string;
      workspaceName?: string;
      objective?: string;
      objectives?: string[];
      targetNiche?: string;
      formats?: string[];
      deliveryType?: string;
      languages?: string[];
      countries?: string[];
      usageRights?: string[];
      usageRightsTerm?: string;
      revisionsIncluded?: number;
      creatorSlots?: number;
    }
  ) => {
    const sec = sections ?? {};
    const readStr = (key: string): string => {
      const v = sec[key];
      return typeof v === 'string' && v.trim() ? v.trim() : '';
    };
    const readList = (key: string): string[] => {
      const v = sec[key];
      if (Array.isArray(v)) {
        return v.map((x) => String(x).trim()).filter(Boolean);
      }
      if (typeof v === 'string' && v.trim()) {
        return v
          .split(/\n|;/)
          .map((x) => x.trim())
          .filter(Boolean);
      }
      return [];
    };

    const objectivesList: string[] = (() => {
      const fromCtx = (ctx.objectives ?? []).map((x) => x.trim()).filter(Boolean);
      if (fromCtx.length > 0) return fromCtx;
      const fromSec = readList('objectives');
      if (fromSec.length > 0) return fromSec;
      const single = (ctx.objective || readStr('objective') || '').trim();
      return single ? [single] : ['Product awareness'];
    })();

    const nicheLabel = humanizeToken(ctx.targetNiche || readStr('target_niche') || 'Consumer');
    const summaryText =
      readStr('summary') ||
      readStr('concept') ||
      `${ctx.title}${ctx.workspaceName ? ` (${ctx.workspaceName})` : ''}: ${objectivesList.map((o) => humanizeToken(o)).join(', ')} in ${nicheLabel}.`;
    const audienceText = readStr('audience') || CREATOR_COPY.briefFallbackAudience;
    const hooksList =
      readList('opening_hooks').length > 0
        ? readList('opening_hooks')
        : readList('hooks').length > 0
          ? readList('hooks')
          : [...CREATOR_COPY.briefFallbackHooks];
    const formatsList =
      (ctx.formats ?? []).length > 0
        ? (ctx.formats ?? []).map((f) => humanizeToken(f))
        : readList('formats').length > 0
          ? readList('formats').map((f) => humanizeToken(f))
          : [humanizeToken('9:16 vertical video')];
    const deliveryLabel = humanizeToken(ctx.deliveryType || readStr('format') || 'edited');
    const deliverablesText =
      readStr('deliverables') ||
      `${ctx.creatorSlots ? `${ctx.creatorSlots} ${CREATOR_COPY.briefSlotsSuffix} · ` : ''}${formatsList.join(', ')} (${deliveryLabel})`;
    const langsList =
      (ctx.languages ?? []).length > 0
        ? (ctx.languages ?? []).map((l) => humanizeToken(l))
        : readList('languages').length > 0
          ? readList('languages').map((l) => humanizeToken(l))
          : [humanizeToken('en')];
    const countriesList =
      (ctx.countries ?? []).length > 0
        ? (ctx.countries ?? []).map((c) => humanizeToken(c))
        : readList('countries').length > 0
          ? readList('countries').map((c) => humanizeToken(c))
          : [CREATOR_COPY.oppsWorldwide];
    const usageRightsText =
      readStr('usage_rights') ||
      formatUsageRightsReadable(ctx.usageRights, ctx.usageRightsTerm);
    const guidelinesList = [
      ...readList('dos_and_donts'),
      ...readList('dont'),
    ];
    const finalGuidelines =
      guidelinesList.length > 0 ? guidelinesList : [...CREATOR_COPY.briefFallbackGuidelines];
    const revisionsText =
      readStr('revisions') ||
      `${ctx.revisionsIncluded ?? 1} ${CREATOR_COPY.briefRevisionsSuffix}`;

    const coveredKeys = new Set([
      'summary',
      'concept',
      'objective',
      'objectives',
      'target_niche',
      'audience',
      'opening_hooks',
      'hooks',
      'deliverables',
      'formats',
      'format',
      'languages',
      'countries',
      'usage_rights',
      'dos_and_donts',
      'dont',
      'revisions',
    ]);
    const extraSections = BRIEF_SECTIONS_15.filter((s) => {
      if (coveredKeys.has(s.key)) return false;
      const v = sec[s.key];
      return Array.isArray(v) ? v.length > 0 : typeof v === 'string' && v.trim().length > 0;
    });

    return (
      <div className="stack">
        <section className="well stack sm">
          <h4 className="h4">{CREATOR_COPY.briefObjectivesHeading}</h4>
          <div className="chips">
            {objectivesList.map((obj) => (
              <span className="tag sky" key={obj}>
                {humanizeToken(obj)}
              </span>
            ))}
          </div>
        </section>

        <section className="stack sm">
          <h4 className="h4">{CREATOR_COPY.briefSummaryHeading}</h4>
          <p className="small ink2" style={{ whiteSpace: 'pre-wrap' }}>
            {summaryText}
          </p>
        </section>

        <section className="stack sm">
          <h4 className="h4">{CREATOR_COPY.briefAudienceHeading}</h4>
          <p className="small ink2">{audienceText}</p>
        </section>

        <section className="well stack sm">
          <h4 className="h4">{CREATOR_COPY.briefHooksHeading}</h4>
          <ul className="plain small ink2">
            {hooksList.map((hook, idx) => (
              <li key={`hook-${idx}`}>{hook}</li>
            ))}
          </ul>
        </section>

        <div className="grid2">
          <section className="well stack sm">
            <h4 className="h4">{CREATOR_COPY.briefDeliverablesHeading}</h4>
            <p className="small ink2">{deliverablesText}</p>
          </section>
          <section className="well stack sm">
            <h4 className="h4">{CREATOR_COPY.briefFormatsHeading}</h4>
            <div className="chips">
              {formatsList.map((fmt) => (
                <span className="tag" key={fmt}>
                  {fmt}
                </span>
              ))}
              <span className="tag peach">{deliveryLabel}</span>
            </div>
          </section>
          <section className="well stack sm">
            <h4 className="h4">{CREATOR_COPY.briefLangCountriesHeading}</h4>
            <p className="small ink2">
              {`${langsList.join(', ')} · ${countriesList.join(', ')}`}
            </p>
          </section>
          <section className="well stack sm">
            <h4 className="h4">{CREATOR_COPY.briefUsageRightsHeading}</h4>
            <p className="small ink2">{usageRightsText}</p>
          </section>
        </div>

        <section className="well stack sm">
          <h4 className="h4">{CREATOR_COPY.briefGuidelinesHeading}</h4>
          <ul className="plain small ink2">
            {finalGuidelines.map((line, idx) => (
              <li key={`guide-${idx}`}>{line}</li>
            ))}
          </ul>
        </section>

        <section className="well between small">
          <strong className="ink2">{CREATOR_COPY.briefRevisionsHeading}</strong>
          <span>{revisionsText}</span>
        </section>

        {extraSections.map((extra) => {
          const val = sec[extra.key];
          return (
            <section
              key={extra.key}
              className={extra.key === 'script' ? 'well stack sm' : 'stack sm'}
            >
              <h4 className="h4">{extra.label}</h4>
              {Array.isArray(val) ? (
                <ul className="plain small ink2">
                  {val.map((item, idx) => (
                    <li key={`${extra.key}-${idx}`}>{String(item)}</li>
                  ))}
                </ul>
              ) : (
                <p className="small ink2" style={{ whiteSpace: 'pre-wrap' }}>
                  {String(val)}
                </p>
              )}
            </section>
          );
        })}
      </div>
    );
  };

  const renderJobCard = (j: CreatorJob, faded = false) => {
    const [m1, m2, m3] = jobMilestoneStates(j);
    const isPaid = j.status === 'paid' || j.status === 'paid_out' || j.status === 'completed';
    const nxt = jobNextAction(j);
    const deadlineRel = j.delivery_deadline ? formatRelativeDeadline(j.delivery_deadline) : '';
    const overdue = !isPaid && isPastDate(j.delivery_deadline);
    const netWhole = jobNetMajor(j);

    return (
      <article className={`ccard ${faded ? 'fade-done' : ''}`} key={j.job_id}>
        <div className="between">
          <div className="row" style={{ minWidth: 0 }}>
            <BrandLogoSquare name={j.workspace_name} size={36} />
            <div style={{ minWidth: 0 }}>
              <a
                className="strong block clamp1"
                href={`#/c/job/${j.job_id}`}
                onClick={(e) => onAnchor(e, `#/c/job/${j.job_id}`)}
                style={{ textDecoration: 'none' }}
              >
                {j.campaign_title}
              </a>
              <div className="tiny muted">
                {`${j.workspace_name}${j.delivery_deadline ? ` · ${CREATOR_COPY.jobsDuePrefix} ${formatFriendlyDate(j.delivery_deadline, 'card')}` : ''}`}
              </div>
            </div>
          </div>
          <StatusPill status={isPaid ? 'paid_out' : j.status} />
        </div>

        <FundingBar
          budgetMinor={j.budget_minor}
          currency={j.currency}
          m1State={m1}
          m2State={m2}
          m3State={m3}
          thin
          hideStepFractions
        />

        <div className="between small">
          <span className="num strong">
            {formatWholeMoneyMajor(netWhole, j.currency)}
          </span>
          <span className={overdue ? 'tiny strong' : 'tiny muted'}>
            {isPaid ? CREATOR_COPY.jobsPaidOn : deadlineRel}
          </span>
        </div>

        {j.shipping_status && (
          <div className="row wrap">
            <span className="tag sky">
              <CanopyIcon name="box" size={12} />
              <span>{`${CREATOR_COPY.jobsShippingLabel}: ${humanizeStatus(j.shipping_status).label}`}</span>
            </span>
          </div>
        )}

        <NextActionBar
          text={nxt.text}
          waiting={nxt.waiting}
          onClick={() => onNavigateHash(nxt.href)}
        />
      </article>
    );
  };

  const renderOppCard = (op: CreatorOpportunityItem) => {
    const isSaved = savedSet.has(op.campaign_id);
    const alreadyApplied = appliedCampaignIds.has(op.campaign_id) || Boolean(op.already_applied);
    const inv = pendingInvitations.find((i) => i.campaign_id === op.campaign_id);
    const netWhole = oppNetMajor(op);
    const matchPct = oppMatchPct(op);
    const formatsLabel =
      (op.formats ?? []).length > 0
        ? (op.formats ?? []).slice(0, 2).map((f) => humanizeToken(f)).join(', ')
        : humanizeToken(op.objective);
    const deliveryLabel = op.delivery_type ? humanizeToken(op.delivery_type) : '';
    const langsLabel =
      (op.languages ?? []).length > 0
        ? (op.languages ?? []).map((l) => humanizeToken(l)).join(', ')
        : humanizeToken('en');
    const countriesLabel =
      (op.countries ?? []).length > 0
        ? (op.countries ?? []).map((c) => humanizeToken(c)).join(', ')
        : CREATOR_COPY.oppsWorldwide;
    const filteredRights = (op.usage_rights ?? []).filter(
      (r) => !r.toLowerCase().includes('exclusiv')
    );
    const rightsLabel = formatUsageRightsReadable(filteredRights, op.usage_rights_term);
    const matchItems =
      (op.match_reasons?.length ?? 0) > 0
        ? op.match_reasons ?? []
        : op.requirements_met ?? [];

    return (
      <article className="ccard opp" key={op.campaign_id}>
        <div className="between" style={{ alignItems: 'flex-start' }}>
          <div className="row" style={{ minWidth: 0 }}>
            <BrandLogoSquare name={op.workspace_name || op.title} size={36} />
            <div style={{ minWidth: 0 }}>
              <a
                className="strong block clamp1"
                href={`#/c/opp/${op.campaign_id}`}
                onClick={(e) => onAnchor(e, `#/c/opp/${op.campaign_id}`)}
                style={{ textDecoration: 'none' }}
              >
                {op.title}
              </a>
              <div className="tiny muted">
                {`${op.workspace_name ?? ''} · ${humanizeToken(op.target_niche)}`}
              </div>
            </div>
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <span className="tag gold num" style={{ fontSize: 14, fontWeight: 700 }}>
              {formatWholeMoneyMajor(netWhole, op.currency)}
            </span>
          </div>
        </div>

        <dl className="facts small">
          <dt>{CREATOR_COPY.oppsFactDeliverables}</dt>
          <dd>{`${formatsLabel}${deliveryLabel ? ` · ${deliveryLabel}` : ''}`}</dd>

          {op.delivery_deadline && (
            <>
              <dt>{CREATOR_COPY.oppsFactTimeline}</dt>
              <dd>{`${formatFriendlyDate(op.delivery_deadline, 'card')} (${formatRelativeDeadline(op.delivery_deadline)})`}</dd>
            </>
          )}

          <dt>{CREATOR_COPY.oppsFactRights}</dt>
          <dd>{rightsLabel}</dd>

          <dt>{CREATOR_COPY.oppsFactLocation}</dt>
          <dd>
            {`${countriesLabel}${op.requires_shipping ? ` · ${CREATOR_COPY.oppsProductShipped}` : ''}`}
          </dd>

          <dt>{CREATOR_COPY.oppsFactLanguage}</dt>
          <dd>{langsLabel}</dd>

          <dt>{CREATOR_COPY.oppSkillLevelLabel}</dt>
          <dd>
            <SkillStarScale level={workspace.profile.skill_level} />
          </dd>
        </dl>

        {/* Why it matches you + real match percentage */}
        <div className="reasons">
          <div className="between">
            <span className="tiny strong">{t('v3.creator.why_matches')}</span>
            {matchPct !== null && (
              <span className="tag fit-pill">{`${matchPct}% ${CREATOR_COPY.oppMatchSuffix}`}</span>
            )}
          </div>
          {matchItems.length > 0 ? (
            <ul className="ticks small">
              {matchItems.slice(0, 4).map((rm) => (
                <li key={rm}>{rm}</li>
              ))}
            </ul>
          ) : (
            <span className="tiny ink2">{CREATOR_COPY.oppsAllCriteriaMet}</span>
          )}
        </div>

        <div className="row wrap" style={{ marginTop: 'auto' }}>
          <a
            className="btn sm"
            href={`#/c/opp/${op.campaign_id}`}
            onClick={(e) => onAnchor(e, `#/c/opp/${op.campaign_id}`)}
          >
            {t('creator.opp.view_detail')}
          </a>
          {alreadyApplied ? (
            <StatusPill status="accepted_pending_confirmation" />
          ) : inv ? (
            <button
              type="button"
              className="btn primary sm"
              disabled={stripeLocked}
              title={stripeLocked ? t('v3.creator.stripe_72h_warn') : undefined}
              onClick={() =>
                runAction(async () => {
                  await respondCreatorInvitation(inv.invitation_id, 'accept');
                  onBanner(t('creator.invitations.accepted_notice'));
                  await onRefresh();
                  onNavigateHash('#/c/jobs');
                })
              }
            >
              {'Apply'}
            </button>
          ) : (
            <button
              type="button"
              className="btn primary sm"
              disabled={stripeLocked}
              title={stripeLocked ? t('v3.creator.stripe_72h_warn') : undefined}
              onClick={() =>
                runAction(async () => {
                  await acceptOpportunityOneClick(op.campaign_id);
                  onBanner(t('opportunities.applied'));
                  await onRefresh();
                })
              }
            >
              {'Apply'}
            </button>
          )}
          <button
            type="button"
            className="btn ghost sm"
            aria-pressed={isSaved}
            onClick={() => handleToggleSaveBrief(op.campaign_id)}
          >
            <CanopyIcon name="bookmark" size={14} />
            <span>{isSaved ? t('creator.opp.saved_brief') : t('creator.opp.save_brief')}</span>
          </button>
        </div>
      </article>
    );
  };

  // ============================================================================
  // 1. DEDICATED UPLOAD CONTENT PAGE (`#/c/upload/:id`)
  // ============================================================================
  if (cleanRoute.startsWith('/c/upload/')) {
    const jobId = cleanRoute.slice('/c/upload/'.length);
    const job = workspace.jobs.find((j) => j.job_id === jobId) ?? workspace.jobs[0];
    if (!job) {
      return (
        <EmptyState
          title={t('creator.jobs.title')}
          body={t('creator.jobs.empty')}
          actionLabel={t('creator.job.back')}
          onAction={() => onNavigateHash('#/c/jobs')}
        />
      );
    }
    const uploadsOpen = !['paid', 'paid_out', 'completed', 'approved', 'awaiting_confirmation'].includes(
      job.status
    );
    const chosenFiles = uploadFilesByJob[job.job_id] ?? [];

    return (
      <section className="stack">
        <a
          className="crumb"
          href={`#/c/job/${job.job_id}`}
          onClick={(e) => onAnchor(e, `#/c/job/${job.job_id}`)}
        >
          {`← ${job.campaign_title}`}
        </a>

        <div className="page-head">
          <div>
            <h1>{t('creator.upload.title')}</h1>
            <p>
              {`${t('creator.upload.subtitle')}${job.delivery_deadline ? ` · ${CREATOR_COPY.jobsDuePrefix} ${formatFriendlyDate(job.delivery_deadline, 'detail')} (${formatRelativeDeadline(job.delivery_deadline)})` : ''}`}
            </p>
          </div>
          <StatusPill status={job.status} />
        </div>

        {!uploadsOpen ? (
          <EmptyState
            title={CREATOR_COPY.jobUploadClosedTitle}
            body={humanizeStatus(job.status).label}
            actionLabel={CREATOR_COPY.jobBackToCampaign}
            onAction={() => onNavigateHash(`#/c/job/${job.job_id}`)}
          />
        ) : (
          <form
            className="stack"
            style={{ maxWidth: 820 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!uploadConfirmBrief || !uploadConfirmRights) {
                onError(CREATOR_COPY.uploadRequiredChecksError);
                return;
              }
              runAction(async () => {
                const primaryName =
                  chosenFiles.map((f) => f.name).join(', ') || DEFAULT_DELIVERABLE_FILE;
                await submitCreatorDeliverable(job.job_id, {
                  filename: primaryName,
                  notes: uploadNotesByJob[job.job_id] ?? '',
                });
                setUploadFilesByJob((prev) => ({ ...prev, [job.job_id]: [] }));
                setUploadNotesByJob((prev) => ({ ...prev, [job.job_id]: '' }));
                setUploadConfirmBrief(false);
                setUploadConfirmRights(false);
                onBanner(t('creator.jobs.submitted_notice'));
                await onRefresh();
                onNavigateHash(`#/c/job/${job.job_id}/deliverables`);
              });
            }}
          >
            <div className="grid2">
              {CREATOR_COPY.uploadBoxes.map((box) => (
                <CanopyFileUploader
                  key={box.key}
                  id={`upload-box-${box.key}`}
                  label={t(box.titleKey)}
                  buttonLabel={CREATOR_COPY.uploadChooseFilesBtn}
                  hint={box.hint}
                  accept={box.accept}
                  multiple
                  onFilesSelected={(fileList) => {
                    const files = Array.from(fileList);
                    if (files.length === 0) return;
                    const oversized = files.find((f) => f.size > MAX_UPLOAD_BYTES);
                    if (oversized) {
                      onError(CREATOR_COPY.uploadMaxFileError);
                      return;
                    }
                    const label = t(box.titleKey);
                    const added = files.map((f) => ({
                      name: f.name,
                      kind: label,
                      size: formatFileSize(f.size),
                    }));
                    setUploadFilesByJob((prev) => ({
                      ...prev,
                      [job.job_id]: [...(prev[job.job_id] ?? []), ...added],
                    }));
                  }}
                />
              ))}
            </div>

            <div className="card stack sm">
              {chosenFiles.length === 0 ? (
                <p className="small muted">{CREATOR_COPY.uploadNoFiles}</p>
              ) : (
                chosenFiles.map((f, idx) => (
                  <div className="file-row" key={`${f.name}-${idx}`}>
                    <CanopyIcon name={/zip|raw/i.test(`${f.kind} ${f.name}`) ? 'box' : 'film'} size={18} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="small strong clamp1">{f.name}</div>
                      <div className="tiny muted">{`${f.kind} · ${f.size}`}</div>
                    </div>
                    <button
                      type="button"
                      className="btn ghost sm"
                      onClick={() =>
                        setUploadFilesByJob((prev) => ({
                          ...prev,
                          [job.job_id]: (prev[job.job_id] ?? []).filter((_, i) => i !== idx),
                        }))
                      }
                    >
                      {CREATOR_COPY.uploadRemoveFile}
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="card stack sm">
              <div className="field">
                <label htmlFor="up-notes">{t('creator.upload.notes_label')}</label>
                <VoiceTextArea
                  id="up-notes"
                  rows={3}
                  placeholder={CREATOR_COPY.uploadNotesPlaceholder}
                  value={uploadNotesByJob[job.job_id] ?? ''}
                  onChange={(val) =>
                    setUploadNotesByJob((prev) => ({ ...prev, [job.job_id]: val }))
                  }
                />
              </div>

              <label className="row small">
                <input
                  type="checkbox"
                  checked={uploadConfirmBrief}
                  onChange={(e) => setUploadConfirmBrief(e.target.checked)}
                />
                <span>{t('creator.upload.confirm_brief')}</span>
              </label>

              <label className="row small">
                <input
                  type="checkbox"
                  checked={uploadConfirmRights}
                  onChange={(e) => setUploadConfirmRights(e.target.checked)}
                />
                <span>{t('creator.upload.confirm_rights')}</span>
              </label>

              <div className="row wrap">
                <button type="submit" className="btn primary lg">
                  <CanopyIcon name="up" size={16} />
                  <span>{t('creator.upload.submit_btn')}</span>
                </button>
                <span className="tiny muted">{CREATOR_COPY.uploadStorageNote}</span>
              </div>
            </div>
          </form>
        )}
      </section>
    );
  }

  // ============================================================================
  // 2. DEDICATED JOB DETAIL PAGE (`#/c/job/:id` + tabs)
  // ============================================================================
  if (cleanRoute.startsWith('/c/job/')) {
    const parts = cleanRoute.slice('/c/job/'.length).split('/');
    const jobId = parts[0];
    const jobTab = (parts[1] || 'overview') as
      | 'overview'
      | 'brief'
      | 'deliverables'
      | 'payment'
      | 'messages';
    const job = workspace.jobs.find((j) => j.job_id === jobId) ?? workspace.jobs[0];
    if (!job) {
      return (
        <EmptyState
          title={t('creator.jobs.title')}
          body={t('creator.jobs.empty')}
          actionLabel={t('creator.job.back')}
          onAction={() => onNavigateHash('#/c/jobs')}
        />
      );
    }

    const [m1, m2, m3] = jobMilestoneStates(job);
    const isPaid = job.status === 'paid' || job.status === 'paid_out' || job.status === 'completed';
    const isApproved = job.status === 'approved' || isPaid;
    const canUpload = ['in_production', 'revision_requested', 'awaiting_funding'].includes(job.status);
    const nxt = jobNextAction(job);
    const netWhole = jobNetMajor(job);

    const timelineDone = [
      job.m1_funded,
      true,
      job.status !== 'awaiting_confirmation',
      job.m2_funded && job.status !== 'awaiting_confirmation' && job.status !== 'awaiting_funding',
      job.submissions.length > 0 || ['submitted_for_review', 'approved', 'paid', 'paid_out', 'completed'].includes(job.status),
      isApproved,
      isPaid,
    ];
    const currentStepIdx = timelineDone.findIndex((done) => !done);
    const jobThread =
      workspace.threads.find((th) => th.job_id === job.job_id) ??
      workspace.threads.find((th) => th.campaign_id === job.campaign_id) ??
      null;

    return (
      <section className="stack">
        <div className="row wrap" style={{ gap: 14 }}>
          <a
            className="crumb"
            href="#/c/dash"
            onClick={(e) => onAnchor(e, '#/c/dash')}
          >
            {`← ${t('nav.home')}`}
          </a>
          <a
            className="crumb"
            href="#/c/jobs"
            onClick={(e) => onAnchor(e, '#/c/jobs')}
          >
            {`/ ${t('creator.job.back')}`}
          </a>
        </div>

        <div className="card raised stack">
          <div className="between" style={{ alignItems: 'flex-start' }}>
            <div className="row">
              <BrandLogoSquare name={job.workspace_name} size={44} />
              <div>
                <h1 className="h2" style={{ fontSize: 24 }}>{job.campaign_title}</h1>
                <div className="small muted">
                  {`${job.workspace_name} · ${humanizeToken(job.target_niche)} · ${humanizeToken(job.objective)}`}
                </div>
              </div>
            </div>
            <div className="row wrap">
              <StatusPill status={isPaid ? 'paid_out' : job.status} />
              {canUpload && (
                <a
                  className="btn primary sm"
                  href={`#/c/upload/${job.job_id}`}
                  onClick={(e) => onAnchor(e, `#/c/upload/${job.job_id}`)}
                >
                  <CanopyIcon name="up" size={14} />
                  <span>{CREATOR_COPY.jobSubmitReviewBtn}</span>
                </a>
              )}
              {job.status === 'awaiting_confirmation' && (
                <button
                  type="button"
                  className="btn primary sm"
                  onClick={() =>
                    runAction(async () => {
                      await confirmCreatorJob(job.job_id);
                      onBanner(t('creator.jobs.confirmed_notice'));
                      await onRefresh();
                    })
                  }
                >
                  <CanopyIcon name="check" size={14} />
                  <span>{t('creator.jobs.confirm_btn')}</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid4 small">
            <div>
              <div className="tiny muted">{t('creator.job.deadline')}</div>
              <b>{formatFriendlyDate(job.delivery_deadline, 'detail')}</b>{' '}
              <span className="muted">{formatRelativeDeadline(job.delivery_deadline)}</span>
            </div>
            <div>
              <div className="tiny muted">{CREATOR_COPY.jobNetYouReceive}</div>
              <b className="num">{formatWholeMoneyMajor(netWhole, job.currency)}</b>
            </div>
            <div>
              <div className="tiny muted">{t('creator.job.revisions')}</div>
              <b>{`${job.revisions_used} / ${job.revisions_included}`}</b>{' '}
              <span className="muted">{CREATOR_COPY.revisionsUsedLabel}</span>
            </div>
            <div>
              <div className="tiny muted">{t('creator.job.round')}</div>
              <b>{job.submissions.length > 0 ? String(job.submissions[0].version_no) : '-'}</b>
            </div>
          </div>

          <NextActionBar
            text={nxt.text}
            waiting={nxt.waiting}
            onClick={() => onNavigateHash(nxt.href)}
          />
        </div>

        <nav className="tabs" aria-label={job.campaign_title}>
          {(
            [
              ['overview', 'creator.job.tab_overview'],
              ['brief', 'creator.job.tab_brief'],
              ['deliverables', 'creator.job.tab_deliverables'],
              ['payment', 'creator.job.tab_payment'],
              ['messages', 'creator.job.tab_messages'],
            ] as const
          ).map(([tabKey, lk]) => (
            <a
              key={tabKey}
              href={`#/c/job/${job.job_id}/${tabKey}`}
              className={jobTab === tabKey ? 'on' : ''}
              aria-current={jobTab === tabKey ? 'page' : undefined}
              onClick={(e) => onAnchor(e, `#/c/job/${job.job_id}/${tabKey}`)}
            >
              {t(lk)}
            </a>
          ))}
        </nav>

        {jobTab === 'overview' && (
          <div className="split">
            <div className="stack">
              <section className="card stack">
                <div className="between">
                  <h2 className="h3">{t('creator.job.timeline')}</h2>
                  <StatusPill status={isPaid ? 'paid_out' : job.status} />
                </div>
                <FundingBar
                  budgetMinor={job.budget_minor}
                  currency={job.currency}
                  m1State={m1}
                  m2State={m2}
                  m3State={m3}
                  nextStepText={nxt.text}
                  hideStepFractions
                />
                <ol className="tl">
                  {CREATOR_COPY.jobTimelineSteps.map((stepLabel, idx) => {
                    const done = timelineDone[idx];
                    const isNow = idx === currentStepIdx;
                    return (
                      <li className={done ? 'done' : isNow ? 'now' : ''} key={stepLabel}>
                        <span className="dot">{done ? '✓' : String(idx + 1)}</span>
                        <span className="t">{stepLabel}</span>
                      </li>
                    );
                  })}
                </ol>
              </section>

              {/* In-Campaign Usage Agreement with timestamped audit log */}
              <section className="card stack sm">
                <div className="between">
                  <div className="row">
                    <CanopyIcon name="shield" size={16} />
                    <h3 className="h4">{CREATOR_COPY.jobUsageAgreementTitle}</h3>
                  </div>
                  <span className="tag usage-term">{humanizeToken(job.usage_rights_mode)}</span>
                </div>
                <p className="small ink2">{CREATOR_COPY.jobUsageRightsBody}</p>
                {job.usage_agreement_creator_accepted_at ? (
                  <div className="note info small">
                    <CanopyIcon name="check" size={15} />
                    <span>
                      {`${t('v3.brand.usage_agree_signed')} (${CREATOR_COPY.jobUsageAgreementSignedAt}: ${formatFriendlyDate(job.usage_agreement_creator_accepted_at, 'datetime')})`}
                    </span>
                  </div>
                ) : (
                  <label className="row small" style={{ cursor: 'pointer', alignItems: 'flex-start' }}>
                    <input
                      type="checkbox"
                      checked={false}
                      onChange={() =>
                        runAction(async () => {
                          await acceptCreatorUsageAgreement(job.job_id);
                          onBanner(t('v3.brand.usage_agree_signed'));
                          await onRefresh();
                        })
                      }
                    />
                    <span>{t('v3.brand.usage_agree_check')}</span>
                  </label>
                )}
              </section>

              {!isPaid && (
                <section className="card stack sm">
                  <div className="between">
                    <div className="row">
                      <CanopyIcon name="flag" size={16} />
                      <h3 className="h4">{t('creator.job.dispute_title')}</h3>
                    </div>
                    <button
                      type="button"
                      className="btn bad sm"
                      onClick={() =>
                        setDisputeOpenJobId(disputeOpenJobId === job.job_id ? null : job.job_id)
                      }
                    >
                      {t('creator.job.dispute_cta')}
                    </button>
                  </div>
                  <p className="tiny muted">{CREATOR_COPY.jobDisputeHint}</p>
                  {disputeOpenJobId === job.job_id && (
                    <div className="stack sm">
                      <VoiceTextArea
                        rows={2}
                        placeholder={t('brand.review.dispute_reason')}
                        value={disputeReason}
                        onChange={setDisputeReason}
                      />
                      <div>
                        <button
                          type="button"
                          className="btn bad sm"
                          onClick={() =>
                            runAction(async () => {
                              await openCreatorJobDispute(job.job_id, disputeReason);
                              setDisputeReason('');
                              setDisputeOpenJobId(null);
                              onBanner(t('creator.jobs.dispute_opened'));
                              await onRefresh();
                            })
                          }
                        >
                          {t('brand.review.open_dispute_btn')}
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              )}
            </div>

            <aside className="stack">
              {(job.requires_shipping || job.shipping_status) && (
                <div className="card stack sm">
                  <div className="row">
                    <CanopyIcon name="box" size={16} />
                    <h3 className="h4">{t('creator.job.shipping_title')}</h3>
                  </div>
                  {job.shipping_status && (
                    <div className="between small">
                      <StatusPill status={job.shipping_status} />
                      <span className="muted">
                        {`${job.shipping_carrier ?? ''} ${job.shipping_tracking ?? ''}`.trim()}
                      </span>
                    </div>
                  )}
                  {job.shipping_tracking_url && (
                    <a
                      className="btn sm"
                      href={job.shipping_tracking_url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <CanopyIcon name="link" size={13} />
                      <span>{CREATOR_COPY.oppShipTrackLink}</span>
                    </a>
                  )}
                  <p className="tiny muted">{CREATOR_COPY.jobShippingPrivateNote}</p>

                  {job.creator_shipping_opted_in ? (
                    <div className="row wrap">
                      <StatusPill
                        status="verified"
                        labelOverride={CREATOR_COPY.oppShipConfirmedBadge}
                      />
                    </div>
                  ) : (
                    <form
                      className="well stack sm"
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!shipOptIn) {
                          onError(CREATOR_COPY.oppShipConsentRequired);
                          return;
                        }
                        runAction(async () => {
                          await submitCreatorShippingConsent(job.job_id, {
                            opted_in: true,
                            recipient_name: shipRecipient.trim() || workspace.profile.short_name,
                            street_line1: shipStreet.trim(),
                            city: shipCity.trim(),
                            postal_code: shipPostal.trim(),
                            country: shipCountry.trim().toUpperCase() || 'PT',
                            phone: shipPhone.trim(),
                          });
                          onBanner(CREATOR_COPY.oppShipConsentSaved);
                          await onRefresh();
                        });
                      }}
                    >
                      <strong className="small">{CREATOR_COPY.oppShipConsentHeading}</strong>
                      <label className="row tiny" style={{ cursor: 'pointer', alignItems: 'flex-start' }}>
                        <input
                          type="checkbox"
                          checked={shipOptIn}
                          onChange={(e) => setShipOptIn(e.target.checked)}
                        />
                        <span>{t('v3.creator.ship_consent_label')}</span>
                      </label>
                      <input
                        className="inp"
                        required
                        placeholder={CREATOR_COPY.oppShipRecipient}
                        value={shipRecipient}
                        onChange={(e) => setShipRecipient(e.target.value)}
                      />
                      <input
                        className="inp"
                        required
                        placeholder={CREATOR_COPY.oppShipStreet}
                        value={shipStreet}
                        onChange={(e) => setShipStreet(e.target.value)}
                      />
                      <div className="grid2">
                        <input
                          className="inp"
                          required
                          placeholder={CREATOR_COPY.oppShipCity}
                          value={shipCity}
                          onChange={(e) => setShipCity(e.target.value)}
                        />
                        <input
                          className="inp"
                          required
                          placeholder={CREATOR_COPY.oppShipPostal}
                          value={shipPostal}
                          onChange={(e) => setShipPostal(e.target.value)}
                        />
                      </div>
                      <div className="grid2">
                        <input
                          className="inp"
                          maxLength={2}
                          required
                          placeholder={CREATOR_COPY.oppShipCountry}
                          value={shipCountry}
                          onChange={(e) => setShipCountry(e.target.value.toUpperCase())}
                        />
                        <input
                          className="inp"
                          placeholder={CREATOR_COPY.oppShipPhone}
                          value={shipPhone}
                          onChange={(e) => setShipPhone(e.target.value)}
                        />
                      </div>
                      <button type="submit" className="btn primary sm">
                        {CREATOR_COPY.oppShipSaveBtn}
                      </button>
                    </form>
                  )}

                  {job.shipping_status && job.shipping_status !== 'delivered' && (
                    <button
                      type="button"
                      className="btn sm primary"
                      onClick={() =>
                        runAction(async () => {
                          await confirmCreatorShippingReceived(job.job_id);
                          onBanner(t('creator.jobs.received_notice'));
                          await onRefresh();
                        })
                      }
                    >
                      <CanopyIcon name="check" size={14} />
                      <span>{t('creator.job.mark_received')}</span>
                    </button>
                  )}
                </div>
              )}

              <div className="card stack sm">
                <h3 className="h4">{t('creator.job.checklist_title')}</h3>
                <ul className="checklist">
                  {CREATOR_COPY.jobPrivateChecklistItems.map((item, idx) => {
                    const ckKey = `${job.job_id}:${idx}`;
                    const checked = Boolean(jobChecklistMap[ckKey]);
                    return (
                      <li key={ckKey} className={checked ? 'ok' : ''}>
                        <label className="row small" style={{ cursor: 'pointer', alignItems: 'flex-start' }}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleJobChecklist(ckKey)}
                          />
                          <span>{item}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
                <span className="tiny muted">{CREATOR_COPY.jobChecklistSavedNote}</span>
              </div>

              <div className="well stack sm">
                <span className="lbl">{CREATOR_COPY.jobUsageRightsTitle}</span>
                <p className="small ink2">{CREATOR_COPY.jobUsageRightsBody}</p>
                <span className="tiny muted">
                  {`${t('creator.jobs.revisions', {
                    used: String(job.revisions_used),
                    included: String(job.revisions_included),
                  })} · ${humanizeToken(job.usage_rights_mode)}`}
                </span>
              </div>
            </aside>
          </div>
        )}

        {jobTab === 'brief' && (
          <div className="card stack">
            <div className="between wrap">
              <h2 className="h3">{t('creator.job.tab_brief')}</h2>
              <div className="row wrap" style={{ gap: 8 }}>
                <select
                  className="inp"
                  style={{ width: 'auto' }}
                  aria-label={t('v4.msg.translate_to')}
                  value={msgTargetLang}
                  onChange={(e) => setMsgTargetLang(e.target.value)}
                >
                  {CREATOR_COPY.accountLocales.map(([code, lbl]) => (
                    <option key={code} value={code}>
                      {`${t('v4.msg.translate_to')}: ${lbl}`}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn sm"
                  onClick={async () => {
                    const trKey = `${job.job_id}:${msgTargetLang}`;
                    if (briefTranslatedById[trKey]) {
                      setBriefShowOriginalById((prev) => ({
                        ...prev,
                        [trKey]: !prev[trKey],
                      }));
                      return;
                    }
                    setBriefTranslateErrorById((prev) => {
                      const next = { ...prev };
                      delete next[trKey];
                      return next;
                    });
                    try {
                      const raw = JSON.stringify(job.brief_sections ?? {}, null, 2);
                      const tr = await translateMessage(raw, msgTargetLang);
                      setBriefTranslatedById((prev) => ({
                        ...prev,
                        [trKey]: tr.translated_text ?? raw,
                      }));
                      setBriefShowOriginalById((prev) => ({ ...prev, [trKey]: false }));
                    } catch {
                      setBriefTranslateErrorById((prev) => ({
                        ...prev,
                        [trKey]: t('v5.msg.translate_error'),
                      }));
                    }
                  }}
                >
                  <CanopyIcon name="globe" size={14} />
                  <span>
                    {briefTranslatedById[`${job.job_id}:${msgTargetLang}`]
                      ? briefShowOriginalById[`${job.job_id}:${msgTargetLang}`]
                        ? CREATOR_COPY.msgShowTranslation
                        : t('v4.msg.show_original')
                      : t('creator.job.translate_brief')}
                  </span>
                </button>
              </div>
            </div>
            {briefTranslateErrorById[`${job.job_id}:${msgTargetLang}`] && (
              <div className="note warn tiny" role="alert">
                <span>{briefTranslateErrorById[`${job.job_id}:${msgTargetLang}`]}</span>
              </div>
            )}
            {briefTranslatedById[`${job.job_id}:${msgTargetLang}`] &&
              !briefShowOriginalById[`${job.job_id}:${msgTargetLang}`] && (
                <div className="trans-box stack sm">
                  <strong className="tiny muted">{t('messages.translated_by_dyna')}</strong>
                  <p className="small" style={{ whiteSpace: 'pre-wrap' }}>
                    {briefTranslatedById[`${job.job_id}:${msgTargetLang}`]}
                  </p>
                </div>
              )}
            {renderRichCampaignBrief(job.brief_sections, {
              title: job.campaign_title,
              workspaceName: job.workspace_name,
              objective: job.objective,
              objectives: job.objectives,
              targetNiche: job.target_niche,
              usageRightsTerm: humanizeToken(job.usage_rights_mode),
              revisionsIncluded: job.revisions_included,
            })}
          </div>
        )}

        {jobTab === 'deliverables' && (
          <div className="card stack">
            <div className="between">
              <h2 className="h3">{t('creator.jobs.submissions_history')}</h2>
              {canUpload && (
                <a
                  className="btn primary"
                  href={`#/c/upload/${job.job_id}`}
                  onClick={(e) => onAnchor(e, `#/c/upload/${job.job_id}`)}
                >
                  <CanopyIcon name="up" size={15} />
                  <span>{CREATOR_COPY.jobSubmitReviewBtn}</span>
                </a>
              )}
            </div>
            {job.submissions.length === 0 ? (
              <p className="small muted">{CREATOR_COPY.jobNoSubmissions}</p>
            ) : (
              <div className="stack sm">
                {job.submissions.map((sub) => (
                  <div className="well stack sm" key={sub.id}>
                    <div className="between">
                      <strong>{`${CREATOR_COPY.jobSubmissionRound} ${sub.version_no}`}</strong>
                      <div className="row wrap">
                        <span className="tiny muted">
                          {formatFriendlyDate(sub.created_at, 'datetime')}
                        </span>
                        <StatusPill status={sub.decision ?? 'submitted_for_review'} />
                      </div>
                    </div>
                    {sub.notes && <p className="small ink2">{sub.notes}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {jobTab === 'payment' && (
          <div className="card stack">
            <div className="between">
              <h2 className="h3">{CREATOR_COPY.oppTabPayment}</h2>
              <StatusPill status={isPaid ? 'paid_out' : job.status} />
            </div>
            <PaymentMilestonesBlock
              budgetMinor={job.budget_minor}
              usageRightsMinor={job.usage_rights_fee_minor}
              usageRightsMode={job.usage_rights_mode}
              currency={job.currency}
              m1Funded={job.m1_funded}
              m2Funded={job.m2_funded}
              m3Funded={job.m3_funded}
              jobStatus={job.status}
              role="creator"
              commissionBps={job.commission_bps ?? 1500}
            />
            <p className="small muted">{CREATOR_COPY.jobUsageRightsBody}</p>
          </div>
        )}

        {jobTab === 'messages' && (
          <div className="card stack">
            <div className="between wrap">
              <div className="row wrap">
                <h2 className="h3">{t('creator.job.tab_messages')}</h2>
                <span className="tag sky">{CREATOR_COPY.msgLiveSync}</span>
              </div>
              <div className="row wrap" style={{ gap: 8 }}>
                <select
                  className="inp"
                  style={{ width: 'auto' }}
                  aria-label={t('v4.msg.translate_to')}
                  value={msgTargetLang}
                  onChange={(e) => setMsgTargetLang(e.target.value)}
                >
                  {CREATOR_COPY.accountLocales.map(([code, lbl]) => (
                    <option key={code} value={code}>
                      {`${t('v4.msg.translate_to')}: ${lbl}`}
                    </option>
                  ))}
                </select>
                <a
                  className="btn sm"
                  href="#/c/messages"
                  onClick={(e) => {
                    if (jobThread) setSelectedThreadId(jobThread.thread_id);
                    onAnchor(e, '#/c/messages');
                  }}
                >
                  <CanopyIcon name="msg" size={14} />
                  <span>{CREATOR_COPY.jobOpenFullMessages}</span>
                </a>
              </div>
            </div>
            <div className="note info tiny">
              <CanopyIcon name="shield" size={14} />
              <span>{t('v4.msg.ugc_privacy_note')}</span>
            </div>
            {!jobThread ? (
              <p className="small muted">{CREATOR_COPY.jobNoThreadYet}</p>
            ) : (
              <div className="msgs" style={{ height: 500 }}>
                <MessageThreadList
                  threadKey={jobThread.thread_id}
                  itemCount={jobThread.messages.length}
                  jumpLabel={t('v5.msg.jump_latest')}
                >
                  {jobThread.messages.map((m) => renderMessageBubble(m))}
                </MessageThreadList>
                {!jobThread.is_locked ? (
                  <form
                    className="stack sm"
                    style={{ flex: '0 0 auto', paddingTop: 10, borderTop: '1px solid var(--line)' }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!draftMessage.trim() && !msgAttachment) return;
                      runAction(async () => {
                        let bodyToSend = draftMessage.trim();
                        if (msgAttachment) {
                          bodyToSend = `${bodyToSend}${bodyToSend ? ' ' : ''}[${CREATOR_COPY.msgAttachedPrefix} ${msgAttachment.name}]`;
                        }
                        const out = await sendCreatorMessage(jobThread.thread_id, bodyToSend);
                        setDraftMessage('');
                        setMsgAttachment(null);
                        if (out.was_masked) onBanner(t('creator.messages.masked_warning'));
                        await onRefresh();
                      });
                    }}
                  >
                    <CanopyFileUploader
                      compact
                      buttonLabel={t('v4.msg.attach_file')}
                      hint={CREATOR_COPY.msgAttachHint}
                      selectedFileName={msgAttachment?.name ?? null}
                      onFilesSelected={(files) => {
                        const f = files[0];
                        if (f) handleSelectMsgAttachment(f);
                      }}
                      onClear={() => setMsgAttachment(null)}
                    />
                    {renderPendingMsgAttachment()}
                    {draftHasSocialHandle(draftMessage) && (
                      <div className="note warn tiny" role="alert">
                        <CanopyIcon name="shield" size={14} />
                        <span>{CREATOR_COPY.msgHandleWarning}</span>
                      </div>
                    )}
                    <div className="composer" style={{ padding: 0, borderTop: 0, background: 'transparent' }}>
                      <div style={{ flex: 1 }}>
                        <VoiceTextArea
                          rows={2}
                          placeholder={t('creator.messages.composer_placeholder')}
                          value={draftMessage}
                          onChange={setDraftMessage}
                        />
                      </div>
                      <button type="submit" className="btn primary sm">
                        <CanopyIcon name="msg" size={14} />
                        <span>{t('creator.messages.send')}</span>
                      </button>
                    </div>
                    <span className="tiny muted">{CREATOR_COPY.msgContactHiddenNote}</span>
                  </form>
                ) : (
                  <div className="note info small">{t('messages.locked_hint')}</div>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    );
  }

  // ============================================================================
  // 3. HOME DASHBOARD (`#/c/dash` & `#/c/home` - v4 Clickable Work-Progress KPIs & Goals Entry)
  // ============================================================================
  if (cleanRoute === '/c/dash' || cleanRoute === '/c' || cleanRoute === '/c/home') {
    const comp = workspace.profile_completion ?? { completed: 0, total: 17, percent: 0, items: [] };
    const missingItems = comp.items.filter((it) => !it.done);
    const activeJobs = workspace.jobs.filter(
      (j) => !['paid', 'paid_out', 'completed', 'cancelled'].includes(j.status)
    );
    const completedJobsCount =
      stats?.work_record?.completed_jobs ??
      workspace.jobs.filter((j) =>
        ['paid', 'paid_out', 'completed', 'approved'].includes(j.status)
      ).length;
    const needsYouCount = activeJobs.filter((j) =>
      ['awaiting_confirmation', 'in_production', 'revision_requested'].includes(j.status)
    ).length;
    const waitingBrandCount = activeJobs.length - needsYouCount;
    const soonestJob = [...activeJobs]
      .filter((j) => Boolean(j.delivery_deadline))
      .sort(
        (a, b) =>
          new Date(a.delivery_deadline ?? 0).getTime() -
          new Date(b.delivery_deadline ?? 0).getTime()
      )[0];

    const upcomingEvents = [
      ...workspace.calendar.map((c) => {
        const matchedJob = workspace.jobs.find((j) => j.campaign_title === c.title);
        const isDiary = Boolean(c.diary_item_id || c.source === 'creator_diary');
        return {
          id: c.id,
          dateIso: c.due_date,
          kind: mapCalendarKind(c.category || c.kind),
          title: c.title,
          subtitle: isDiary
            ? `${CREATOR_COPY.calDiaryBadge} · ${c.alert_completed ? CREATOR_COPY.calDiaryDoneLabel : CREATOR_COPY.calDiaryPendingLabel}`
            : humanizeStatus(c.status).label,
          href: isDiary ? '#/c/diary' : matchedJob ? `#/c/job/${matchedJob.job_id}` : '#/c/jobs',
        };
      }),
      ...workspace.challenges.slice(0, 2).map((ch) => ({
        id: `ch-${ch.challenge_id}`,
        dateIso: ch.ends_at,
        kind: 'challenge' as const,
        title: ch.title,
        subtitle: t('creator.challenges.reward', { stars: String(ch.stars_reward) }),
        href: `#/c/grow/challenges/${ch.challenge_id}`,
      })),
    ]
      .sort((a, b) => new Date(a.dateIso).getTime() - new Date(b.dateIso).getTime())
      .slice(0, 4);

    const completedTracks = workspace.academy.filter((tr) => tr.completed).length;
    const homeAvgGoalPct =
      workspace.goals.length > 0
        ? Math.round(
            workspace.goals.reduce(
              (acc, g) =>
                acc + Math.min(100, Math.round((g.current_value / Math.max(1, g.target_value)) * 100)),
              0
            ) / workspace.goals.length
          )
        : 0;

    return (
      <section className="stack">
        {/* 1. Clean Greeting Header (NO "Approved" status badge next to user's name) */}
        <div className="page-head">
          <div>
            <h1>{t('creator.home.hi', { name: firstName })}</h1>
          </div>
          <a
            className="btn primary"
            href="#/c/opps"
            onClick={(e) => onAnchor(e, '#/c/opps')}
          >
            <CanopyIcon name="spark" size={15} />
            <span>{t('creator.home.browse_opps')}</span>
          </a>
        </div>

        {/* 72-hour Stripe Connect gate warning if expired */}
        {stripeLocked && (
          <div className="note between">
            <span>{t('v3.creator.stripe_72h_warn')}</span>
            <a
              className="btn primary sm"
              href="#/c/profile"
              onClick={(e) => onAnchor(e, '#/c/profile')}
            >
              {CREATOR_COPY.oppStripeGateBtn}
            </a>
          </div>
        )}

        {/* Starting from Zero 3-step guide when creator has 0 campaigns */}
        {workspace.jobs.length === 0 && (
          <div className="card raised stack">
            <div>
              <h2 className="h3">{CREATOR_COPY.homeZeroTitle}</h2>
              <p className="small ink2">
                {'Follow these 3 quick steps to get matched with your first paid UGC brief.'}
              </p>
            </div>
            <div className="grid3">
              <div className="well stack sm">
                <div className="between">
                  <span className="tag sky">{'Step 1'}</span>
                  {comp.percent >= 80 && <span className="tag ok">{'Done'}</span>}
                </div>
                <strong className="small">{'Complete your profile'}</strong>
                <p className="tiny muted">
                  {'Add your bio, languages, niches, and Stripe Connect payout details.'}
                </p>
                <a
                  className="btn primary sm"
                  style={{ marginTop: 'auto', alignSelf: 'flex-start' }}
                  href="#/c/profile"
                  onClick={(e) => onAnchor(e, '#/c/profile')}
                >
                  <CanopyIcon name="user" size={14} />
                  <span>{CREATOR_COPY.homeZeroProfileCta}</span>
                </a>
              </div>
              <div className="well stack sm">
                <div className="between">
                  <span className="tag sky">{'Step 2'}</span>
                  {workspace.portfolio.length > 0 && <span className="tag ok">{'Done'}</span>}
                </div>
                <strong className="small">{'Add a portfolio sample'}</strong>
                <p className="tiny muted">
                  {'Upload a short vertical 9:16 practice clip so brands can see your style.'}
                </p>
                <a
                  className="btn sm"
                  style={{ marginTop: 'auto', alignSelf: 'flex-start' }}
                  href="#/c/portfolio"
                  onClick={(e) => onAnchor(e, '#/c/portfolio')}
                >
                  <CanopyIcon name="grid" size={14} />
                  <span>{'Add a portfolio sample'}</span>
                </a>
              </div>
              <div className="well stack sm">
                <div className="between">
                  <span className="tag sky">{'Step 3'}</span>
                  {workspace.applications.length > 0 && <span className="tag ok">{'Started'}</span>}
                </div>
                <strong className="small">{'Browse open briefs'}</strong>
                <p className="tiny muted">
                  {'Explore funded briefs matched to your languages and apply to your first campaign.'}
                </p>
                <a
                  className="btn sm"
                  style={{ marginTop: 'auto', alignSelf: 'flex-start' }}
                  href="#/c/opps"
                  onClick={(e) => onAnchor(e, '#/c/opps')}
                >
                  <CanopyIcon name="spark" size={14} />
                  <span>{'Browse open briefs'}</span>
                </a>
              </div>
            </div>
          </div>
        )}

        {/* 2. 4 Clickable Work-Progress & Operational Status KPI Cards */}
        <div className="grid4">
          <KpiCard
            tone="blue"
            label={t('v4.creator.home.balance')}
            value={formatWholeMoneyMajor(walletAvailableMajor, walletCurrency)}
            detail={
              walletAvailableMajor > 0
                ? CREATOR_COPY.homeBalanceReady
                : CREATOR_COPY.homeBalanceEmpty
            }
            infoNote={t('creator.home.kpi_available_info')}
            onClick={() => onNavigateHash('#/c/wallet')}
          />
          <KpiCard
            tone="blue"
            label={t('v4.creator.home.campaigns_done')}
            value={completedJobsCount}
            detail={CREATOR_COPY.homeCampaignsDoneDetail}
            onClick={() => onNavigateHash('#/c/jobs')}
          />
          <KpiCard
            tone="blue"
            label={t('v4.creator.home.expected')}
            value={formatWholeMoneyMajor(walletExpectedMajor, walletCurrency)}
            detail={
              walletExpectedMajor > 0
                ? CREATOR_COPY.homeExpectedInProgress
                : CREATOR_COPY.homeExpectedNone
            }
            infoNote={CREATOR_COPY.homeKpiExpectedInfo}
            onClick={() => onNavigateHash('#/c/wallet')}
          />
          <KpiCard
            tone="blue"
            label={t('v4.creator.home.active_campaigns')}
            value={activeJobs.length}
            detail={
              activeJobs.length > 0
                ? `${needsYouCount} ${CREATOR_COPY.homeActiveNeedsYou} · ${waitingBrandCount} ${CREATOR_COPY.homeActiveWaiting}`
                : CREATOR_COPY.homeActiveEmpty
            }
            onClick={() => onNavigateHash('#/c/jobs')}
          />
        </div>

        {/* 2B. Prominent Goals & KPIs + Private Diary Quick Entry Bar */}
        <section className="card raised">
          <div className="between wrap" style={{ gap: 14 }}>
            <div className="row" style={{ gap: 14, minWidth: 0 }}>
              <ProgressRing percent={homeAvgGoalPct} size={56} tone="creator" label={t('v4.creator.goals.title')} />
              <div style={{ minWidth: 0 }}>
                <div className="row wrap" style={{ gap: 8 }}>
                  <h2 className="h4">{t('v4.creator.goals.title')}</h2>
                  <span className="tag sky">
                    {`${workspace.goals.length} ${CREATOR_COPY.growGoalsKpiActive}`}
                  </span>
                </div>
                <p className="tiny muted">{CREATOR_COPY.homeGoalsEntryBody}</p>
              </div>
            </div>
            <div className="row wrap" style={{ gap: 8 }}>
              <a
                className="btn primary sm"
                href="#/c/grow/goals"
                onClick={(e) => onAnchor(e, '#/c/grow/goals')}
              >
                <CanopyIcon name="chart" size={14} />
                <span>{CREATOR_COPY.homeGoalsEntryCta}</span>
              </a>
              <a
                className="btn sm"
                href="#/c/diary"
                onClick={(e) => onAnchor(e, '#/c/diary')}
              >
                <CanopyIcon name="lock" size={14} />
                <span>{CREATOR_COPY.homeDiaryQuickCta}</span>
              </a>
            </div>
          </div>
        </section>

        {/* 3. From the Dynamisia team (when active) */}
        {teamInsights.length > 0 && (
          <div className="card raised stack sm">
            <div className="row">
              <CanopyIcon name="spark" size={16} />
              <h2 className="h3">{t('common.from_team')}</h2>
            </div>
            {teamInsights.map((ti) => (
              <div className="well stack sm" key={ti.id}>
                <div className="between">
                  <strong>{ti.title}</strong>
                  <span className="tiny muted">{formatFriendlyDate(ti.created_at, 'card')}</span>
                </div>
                <p className="small ink2">{ti.body}</p>
                <div className="row wrap">
                  {ti.acknowledged ? (
                    <StatusPill status="approved" labelOverride={t('common.thanks')} />
                  ) : (
                    <button
                      type="button"
                      className="btn sm primary"
                      onClick={() =>
                        runAction(async () => {
                          await ackTeamInsight(ti.id);
                          await onRefresh();
                        })
                      }
                    >
                      {t('common.thanks')}
                    </button>
                  )}
                  {onOpenAskDyna && (
                    <button type="button" className="btn sm" onClick={onOpenAskDyna}>
                      {t('common.ask_question')}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 4. Compact "For you" feed + side Dyna AI trigger (NO Dyna AI cards inside the feed, NO Daily Tip on Home) */}
        <div className="split">
          <section className="card stack sm">
            <div className="between">
              <h2 className="h3">{t('creator.home.for_you')}</h2>
              <span className="tiny muted">{t('creator.home.for_you_note')}</span>
            </div>
            <div className="grid3">
              {CREATOR_COPY.homeForYouShort.map((item) => (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={(e) => onAnchor(e, item.href)}
                  className="well stack sm"
                  style={{ textDecoration: 'none' }}
                >
                  <strong className="small">{item.title}</strong>
                  <span className="tiny muted">{item.detail}</span>
                  <span className="tiny strong ink2" style={{ marginTop: 'auto' }}>
                    {item.ctaLabel}
                  </span>
                </a>
              ))}
            </div>
          </section>

          <aside className="card stack sm">
            <div className="between">
              <div className="row" style={{ gap: 8 }}>
                <CanopyIcon name="spark" size={16} />
                <h2 className="h4">{t('nav.ask_dyna')}</h2>
              </div>
              <ComingSoonPill label={t('common.coming_soon')} />
            </div>
            <p className="tiny muted">{CREATOR_COPY.dynaShortBody}</p>
            <a
              className="btn sm"
              style={{ alignSelf: 'flex-start', marginTop: 'auto' }}
              href="#/c/guide"
              onClick={(e) => onAnchor(e, '#/c/guide')}
            >
              {CREATOR_COPY.dynaOpenGuide}
            </a>
          </aside>
        </div>

        {/* 5. 2-col row: Next deadline + Profile completion (matching test blue/bridge progress colors) */}
        <div className="grid2" style={{ alignItems: 'stretch' }}>
          <section className="card stack sm">
            <div className="row">
              <CanopyIcon name="cal" size={15} />
              <h2 className="h4">{t('creator.home.next_deadline')}</h2>
            </div>
            {soonestJob ? (
              <>
                <strong>{soonestJob.campaign_title}</strong>
                <span className="small muted">
                  {`${formatFriendlyDate(soonestJob.delivery_deadline, 'card')} · ${formatRelativeDeadline(soonestJob.delivery_deadline)}`}
                </span>
                <div style={{ marginTop: 'auto' }}>
                  <NextActionBar
                    text={jobNextAction(soonestJob).text}
                    waiting={jobNextAction(soonestJob).waiting}
                    onClick={() => onNavigateHash(`#/c/job/${soonestJob.job_id}`)}
                  />
                </div>
              </>
            ) : (
              <p className="small muted">{t('creator.home.no_deadlines')}</p>
            )}
          </section>

          <section className="card stack sm">
            <div className="between">
              <h2 className="h4">{t('creator.home.profile_completion')}</h2>
              <ProgressRing percent={comp.percent} size={56} tone="brand" />
            </div>
            <div className="scorebar">
              <i style={{ width: `${comp.percent}%`, background: 'var(--gradient-bridge)' }} />
            </div>
            {missingItems.length > 0 ? (
              <span className="small ink2">
                {`${CREATOR_COPY.profileNextPrefix} ${CREATOR_PROFILE_CHECKLIST_LABELS[missingItems[0].key] ?? humanizeToken(missingItems[0].key)}`}
              </span>
            ) : (
              <span className="small ink2">{CREATOR_COPY.profileCompleteNote}</span>
            )}
            <a
              className="btn sm"
              style={{ alignSelf: 'flex-start', marginTop: 'auto' }}
              href="#/c/profile"
              onClick={(e) => onAnchor(e, '#/c/profile')}
            >
              <CanopyIcon name="user" size={14} />
              <span>{t('creator.home.edit_profile')}</span>
            </a>
          </section>
        </div>

        {/* 6. My portfolio card (NO "View as brands see it", single + icon, no duration) */}
        <section className="card stack sm">
          <div className="between">
            <h2 className="h3">
              {t('creator.home.my_portfolio')}{' '}
              <span className="muted small">
                {`${workspace.portfolio.length} ${workspace.portfolio.length === 1 ? CREATOR_COPY.sampleUnit : CREATOR_COPY.samplesUnit}`}
              </span>
            </h2>
            <div className="row wrap">
              <a
                className="btn sm"
                href="#/c/portfolio"
                onClick={(e) => onAnchor(e, '#/c/portfolio')}
              >
                <span>{t('creator.home.manage_portfolio')}</span>
              </a>
              <a
                className="btn primary sm"
                href="#/c/portfolio"
                onClick={(e) => onAnchor(e, '#/c/portfolio')}
              >
                <span>{`+ ${CREATOR_COPY.portfolioAddSingleLabel}`}</span>
              </a>
            </div>
          </div>

          {workspace.portfolio.length === 0 ? (
            <p className="small muted">{CREATOR_COPY.portfolioEmptyBody}</p>
          ) : (
            <div className="dpf-grid">
              {workspace.portfolio.slice(0, 3).map((sample) => {
                const sRaw = sample as Record<string, unknown>;
                const sMeta = portMetaById[sample.id];
                const sUrl =
                  (typeof sRaw.media_url === 'string' && sRaw.media_url) ||
                  (typeof sRaw.file_url === 'string' && sRaw.file_url) ||
                  sMeta?.mediaUrl ||
                  null;
                const sKind =
                  (typeof sRaw.media_kind === 'string' && sRaw.media_kind) ||
                  sMeta?.mediaKind ||
                  null;
                const sPoster =
                  (typeof sRaw.poster_url === 'string' && sRaw.poster_url) ||
                  (typeof sRaw.thumbnail_url === 'string' && sRaw.thumbnail_url) ||
                  null;
                const sRatio =
                  (typeof sRaw.aspect_ratio === 'string' && sRaw.aspect_ratio) ||
                  sMeta?.aspectRatio ||
                  null;
                return (
                <a
                  key={sample.id}
                  className="dpf-item"
                  href="#/c/portfolio"
                  onClick={(e) => onAnchor(e, '#/c/portfolio')}
                >
                  <PortfolioThumb
                    title={sample.title}
                    durationSeconds={null}
                    mini
                    seed={sample.id}
                    featured={featuredSampleIds.includes(sample.id)}
                    mediaUrl={sUrl}
                    mediaKind={sKind}
                    posterUrl={sPoster}
                    aspectRatio={sRatio}
                  />
                  <span className="small strong clamp1">{sample.title}</span>
                  <span className="tag">{humanizeToken(sample.format)}</span>
                </a>
                );
              })}
            </div>
          )}
        </section>

        {/* 7. Invitations section (whole-number Net only) */}
        {pendingInvitations.length > 0 && (
          <section className="stack sm">
            <h2 className="h3">{t('creator.home.invitations')}</h2>
            {pendingInvitations.map((inv) => (
              <div className="ccard" key={inv.invitation_id}>
                <div className="between">
                  <div className="row">
                    <BrandLogoSquare name={inv.workspace_name} size={36} />
                    <div>
                      <strong>{inv.campaign_title}</strong>
                      <div className="tiny muted">
                        {`${CREATOR_COPY.oppsInvitedBy} ${inv.workspace_name}${inv.expires_at ? ` · ${formatRelativeDeadline(inv.expires_at)}` : ''}`}
                      </div>
                    </div>
                  </div>
                  <span className="tag gold num" style={{ fontWeight: 700 }}>
                    {formatWholeMoneyMajor(invNetMajor(inv), inv.currency)}
                  </span>
                </div>
                {inv.fit_note && <p className="small ink2">{inv.fit_note}</p>}
                <div className="row wrap">
                  <a
                    className="btn primary sm"
                    href={`#/c/opp/${inv.campaign_id}`}
                    onClick={(e) => onAnchor(e, `#/c/opp/${inv.campaign_id}`)}
                  >
                    {t('creator.opp.view_detail')}
                  </a>
                  <button
                    type="button"
                    className="btn sm"
                    disabled={stripeLocked}
                    title={stripeLocked ? t('v3.creator.stripe_72h_warn') : undefined}
                    onClick={() =>
                      runAction(async () => {
                        await respondCreatorInvitation(inv.invitation_id, 'accept');
                        onBanner(t('creator.invitations.accepted_notice'));
                        await onRefresh();
                        onNavigateHash('#/c/jobs');
                      })
                    }
                  >
                    {t('creator.invitations.accept')}
                  </button>
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() =>
                      runAction(async () => {
                        await respondCreatorInvitation(inv.invitation_id, 'decline');
                        onBanner(t('creator.invitations.declined_notice'));
                        await onRefresh();
                      })
                    }
                  >
                    {t('creator.invitations.decline')}
                  </button>
                </div>
              </div>
            ))}
          </section>
        )}

        {/* 8. My campaigns section */}
        {activeJobs.length > 0 && (
          <section className="stack sm">
            <div className="between">
              <h2 className="h3">{t('creator.home.my_campaigns')}</h2>
              <a
                className="btn sm"
                href="#/c/jobs"
                onClick={(e) => onAnchor(e, '#/c/jobs')}
              >
                {t('creator.home.view_all')}
              </a>
            </div>
            <div className="grid2">{activeJobs.map((j) => renderJobCard(j, false))}</div>
          </section>
        )}

        {/* 9. Discreet Upcoming card (click highlights in blue .upcoming-hl.active-blue; Notifications removed from Home) */}
        <section className="card stack sm">
          <div className="between">
            <div className="row" style={{ gap: 8 }}>
              <CanopyIcon name="cal" size={16} />
              <h2 className="h3">{t('creator.home.upcoming')}</h2>
            </div>
            <div className="row wrap">
              <a
                className="btn ghost sm"
                href="#/c/notifications"
                onClick={(e) => onAnchor(e, '#/c/notifications')}
              >
                {CREATOR_COPY.homeUpcomingNotifLink}
              </a>
              <a
                className="btn sm"
                href="#/c/calendar"
                onClick={(e) => onAnchor(e, '#/c/calendar')}
              >
                {t('creator.home.open_calendar')}
              </a>
            </div>
          </div>
          {upcomingEvents.length === 0 ? (
            <p className="small muted">{CREATOR_COPY.upcomingEmpty}</p>
          ) : (
            <div className="grid2">
              {upcomingEvents.map((ev) => {
                const isSelected = selectedUpcomingId === ev.id;
                const dt = new Date(ev.dateIso);
                const valid = !Number.isNaN(dt.getTime());
                const month = valid ? dt.toLocaleDateString('en-GB', { month: 'short' }) : '';
                const day = valid ? String(dt.getDate()) : '·';
                const glyph =
                  CREATOR_COPY.calEventTypes.find((x) => x.key === ev.kind)?.glyph ?? '●';
                return (
                  <div
                    key={ev.id}
                    className={`ev-row ev-${ev.kind} upcoming-hl ${isSelected ? 'active-blue' : ''}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedUpcomingId(isSelected ? null : ev.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedUpcomingId(isSelected ? null : ev.id);
                      }
                    }}
                  >
                    <span className="when">
                      <span>{month}</span>
                      <b>{day}</b>
                    </span>
                    <span className="g" aria-hidden="true">
                      {glyph}
                    </span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span className="block strong small clamp1">{ev.title}</span>
                      <span className="block tiny muted clamp1">{ev.subtitle}</span>
                    </span>
                    {isSelected && (
                      <button
                        type="button"
                        className="btn sm primary"
                        onClick={(e) => {
                          e.stopPropagation();
                          onNavigateHash(ev.href);
                        }}
                      >
                        {CREATOR_COPY.notifOpenItem}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 10. Relevant opportunities (Net-only, Why it matches you + match %, 1-5 stars) */}
        <section className="stack sm">
          <div className="between">
            <h2 className="h3">{t('creator.home.relevant_opps')}</h2>
            <a
              className="btn sm"
              href="#/c/opps"
              onClick={(e) => onAnchor(e, '#/c/opps')}
            >
              {t('creator.home.view_all')}
            </a>
          </div>
          {visibleOpportunities.length === 0 ? (
            <EmptyState
              title={t('opportunities.empty_title')}
              body={t('opportunities.empty_body')}
            />
          ) : (
            <div className="grid3">
              {visibleOpportunities.slice(0, 3).map((op) => renderOppCard(op))}
            </div>
          )}
        </section>

        {/* 11. Bottom 2-col: Full 1-5 Star Skill Level + Compact Current Challenges */}
        <div className="grid2" style={{ alignItems: 'start' }}>
          <section className="card stack sm">
            <div className="between">
              <h2 className="h3">{t('creator.home.skill_level')}</h2>
              <SkillStarScale level={workspace.profile.skill_level} />
            </div>
            <div className="row wrap">
              <span className="small ink2">
                {`${completedTracks} / ${Math.max(5, workspace.academy.length)} ${t('creator.grow.sub_academy')}`}
              </span>
              {!academyLessonsLive && <ComingSoonPill label={t('common.coming_soon')} />}
            </div>
            <a
              className="btn sm"
              style={{ alignSelf: 'flex-start' }}
              href="#/c/grow"
              onClick={(e) => onAnchor(e, '#/c/grow')}
            >
              <CanopyIcon name="compass" size={14} />
              <span>{t('nav.grow')}</span>
            </a>
          </section>

          <section className="card stack sm">
            <div className="between">
              <div className="row" style={{ gap: 8 }}>
                <CanopyIcon name="compass" size={16} />
                <h2 className="h3">{t('creator.home.current_challenges')}</h2>
              </div>
              <a
                className="btn sm"
                href="#/c/grow/challenges"
                onClick={(e) => onAnchor(e, '#/c/grow/challenges')}
              >
                {CREATOR_COPY.allChallenges}
              </a>
            </div>
            <div className="stack sm">
              {workspace.challenges.slice(0, 2).map((ch) => (
                <a
                  key={ch.challenge_id}
                  href={`#/c/grow/challenges/${ch.challenge_id}`}
                  onClick={(e) => onAnchor(e, `#/c/grow/challenges/${ch.challenge_id}`)}
                  className="well between small"
                  style={{ textDecoration: 'none', padding: '10px 14px' }}
                >
                  <div className="row" style={{ gap: 8, minWidth: 0 }}>
                    <CanopyIcon name={ch.entered ? 'check' : 'star'} size={14} />
                    <div style={{ minWidth: 0 }}>
                      <strong className="small block clamp1">{ch.title}</strong>
                      <span className="tiny muted">
                        {`${CREATOR_COPY.challengesEndsLabel} ${formatFriendlyDate(ch.ends_at, 'card')}`}
                      </span>
                    </div>
                  </div>
                  <DynaStarCoin stars={ch.stars_reward} prefix="+" />
                </a>
              ))}
            </div>
          </section>
        </div>
      </section>
    );
  }

  // ============================================================================
  // 4. INSIGHTS (`#/c/stats` - Renamed from My Stats, Custom Date Range, Brand Palette)
  // ============================================================================
  if (cleanRoute === '/c/stats') {
    const wr = stats?.work_record;
    const es = stats?.earnings_split;
    const allShared = stats?.shared_results ?? [];
    const shared = allShared.filter((sr) => {
      if (statsPeriod === 'custom') {
        const dt = (sr.published_at || sr.as_of_date || '').slice(0, 10);
        if (statsFromDate && dt && dt < statsFromDate) return false;
        if (statsToDate && dt && dt > statsToDate) return false;
        return true;
      }
      if (statsPeriod === '30d' || statsPeriod === '90d') {
        const days = statsPeriod === '30d' ? 30 : 90;
        const ts = new Date(sr.published_at || sr.as_of_date || 0).getTime();
        if (!Number.isNaN(ts) && ts > 0) {
          return Date.now() - ts <= days * 86_400_000;
        }
      }
      return true;
    });
    const hasCompleted = (wr?.completed_jobs ?? 0) > 0;
    const fmtPct = (v: number | null | undefined) =>
      v === null || v === undefined ? '–' : `${v}%`;
    const [lblM2, lblM1, lblNow] = lastThreeMonthLabels();
    const maxViews = Math.max(1, ...shared.map((sr) => sr.views || 0));

    return (
      <section className="stack">
        <div className="page-head">
          <div>
            <h1>{t('creator.sub.stats')}</h1>
            <p>{t('creator.stats.subtitle')}</p>
          </div>
          <div className="tabs">
            {(
              [
                ['30d', 'creator.stats.period_30d'],
                ['90d', 'creator.stats.period_90d'],
                ['all', 'creator.stats.period_all'],
              ] as const
            ).map(([p, lk]) => (
              <button
                type="button"
                key={p}
                className={statsPeriod === p ? 'on' : ''}
                onClick={() => setStatsPeriod(p)}
              >
                {t(lk)}
              </button>
            ))}
            <button
              type="button"
              className={statsPeriod === 'custom' ? 'on' : ''}
              onClick={() => setStatsPeriod('custom')}
            >
              {CREATOR_COPY.insightsCustomRange}
            </button>
          </div>
        </div>

        {/* Canopy Mobile-Friendly Date Range Selector */}
        <div className="card stack sm">
          <div className="between" style={{ gap: 12 }}>
            <div>
              <strong className="small" style={{ display: 'block' }}>
                {t('v3.creator.insights_range')}
              </strong>
              <span className="tiny muted">{CREATOR_COPY.insightsRangeHint}</span>
            </div>
            <CanopyDateRangePicker
              fromDate={statsFromDate}
              toDate={statsToDate}
              period={statsPeriod}
              label={t('v3.creator.insights_range')}
              fromLabel={CREATOR_COPY.insightsFromDate}
              toLabel={CREATOR_COPY.insightsToDate}
              onApply={({ from, to, period }) => {
                setStatsFromDate(from);
                setStatsToDate(to);
                setStatsPeriod(period);
              }}
            />
          </div>
        </div>

        <div className="card raised stack sm">
          <h2 className="h3">{t('creator.stats.sec_work')}</h2>
          <div className="grid4">
            <KpiCard
              tone="blue"
              label={t('creator.stats.completed_jobs')}
              value={wr?.completed_jobs ?? 0}
              detail={hasCompleted ? String(wr?.total_jobs ?? 0) : t('creator.stats.no_jobs_yet')}
            />
            <KpiCard
              tone="blue"
              label={t('creator.stats.on_time')}
              value={fmtPct(wr?.on_time_delivery_pct)}
            />
            <KpiCard
              tone="blue"
              label={t('creator.stats.first_round')}
              value={fmtPct(wr?.first_round_approval_pct)}
            />
            <KpiCard
              tone="blue"
              label={t('creator.stats.inv_accept')}
              value={fmtPct(wr?.invitation_accept_pct)}
            />
          </div>
        </div>

        <div className="grid2">
          <div className="card raised">
            <GaugeChart
              title={t('creator.stats.on_time')}
              value={wr?.on_time_delivery_pct ?? 0}
              colour="#72C0F1"
              display={fmtPct(wr?.on_time_delivery_pct)}
            />
          </div>
          <div className="card raised">
            <LineChart
              title={t('creator.stats.earnings_chart')}
              colour="#72C0F1"
              unit=" EUR"
              points={[
                { label: lblM2, value: Math.round(((es?.net_production_minor ?? 0) * 0.35) / 100) },
                { label: lblM1, value: Math.round(((es?.net_production_minor ?? 0) * 0.65) / 100) },
                { label: lblNow, value: Math.round((es?.total_net_minor ?? 0) / 100) },
              ]}
            />
          </div>
        </div>

        <div className="card raised stack sm">
          <h2 className="h3">{t('creator.stats.sec_earnings')}</h2>
          <div className="grid3">
            <KpiCard
              tone="blue"
              label={CREATOR_COPY.oppNetPayoutLabel}
              value={formatWholeMoneyMinor(es?.total_net_minor ?? es?.net_production_minor ?? 0, es?.currency ?? 'EUR')}
            />
            <KpiCard
              tone="blue"
              label={t('creator.stats.rights_kept')}
              value={formatWholeMoneyMinor(es?.usage_rights_minor ?? 0, es?.currency ?? 'EUR')}
              detail={'0%'}
            />
            <KpiCard
              tone="blue"
              label={t('creator.stats.avg_turnaround')}
              value={
                wr?.avg_turnaround_days !== null && wr?.avg_turnaround_days !== undefined
                  ? `${wr.avg_turnaround_days}d`
                  : '–'
              }
            />
          </div>
        </div>

        <div className="card raised stack sm">
          <h2 className="h3">{t('creator.stats.sec_shared')}</h2>
          <div className="note info">{t('results.disclaimer')}</div>
          {shared.length === 0 ? (
            <EmptyState
              title={t('creator.stats.sec_shared')}
              body={t('creator.stats.no_shared')}
            />
          ) : (
            <>
              <div className="chart-box">
                <h4 className="chart-title">{t('creator.stats.results_chart')}</h4>
                <div className="bar-list">
                  {shared.slice(0, 6).map((sr) => {
                    const pct = Math.max(4, Math.round(((sr.views || 0) / maxViews) * 100));
                    return (
                      <div className="bar-row" key={`${sr.campaign_title}-${sr.published_at}`}>
                        <div className="between small">
                          <span>{sr.campaign_title || CREATOR_COPY.insightsWalkthroughLabel}</span>
                          <b className="num">{sr.views}</b>
                        </div>
                        <div className="bar-track" role="img" aria-label={`${sr.campaign_title}: ${sr.views}`}>
                          <span
                            className="bar-fill dyna-brand"
                            style={{ width: `${pct}%`, background: '#72C0F1' }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="tbl-wrap">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>{t('campaigns.title_label')}</th>
                      <th>{t('brand.detail.pub_platform')}</th>
                      <th>{t('brand.detail.pub_views')}</th>
                      <th>{'3s %'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shared.map((sr, i) => (
                      <tr key={`${sr.campaign_title}-${i}`}>
                        <td>{`${sr.workspace_name} · ${sr.campaign_title}`}</td>
                        <td>{`${humanizeToken(sr.platform)} (${humanizeToken(sr.placement)})`}</td>
                        <td className="num">{sr.views}</td>
                        <td className="num">{`${sr.hook_rate_pct}%`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </section>
    );
  }

  // ============================================================================
  // 5. CALENDAR (`#/c/calendar` - Left-Sidebar 8-Category Filters + Synced Diary Alerts + Notes)
  // ============================================================================
  if (cleanRoute === '/c/calendar') {
    const customNotes = workspace.calendar_notes ?? [];
    const diaryAlertsInCal = new Set(
      workspace.calendar.map((c) => c.diary_item_id).filter(Boolean) as string[]
    );
    const diaryFromState = (diaryItems.length > 0 ? diaryItems : workspace.diary_items ?? []).filter(
      (d) => Boolean(d.calendar_alert_at) && !diaryAlertsInCal.has(d.id)
    );

    const allCalEvents = [
      ...workspace.calendar.map((c) => {
        const matchedJob = workspace.jobs.find((j) => j.campaign_title === c.title);
        const isDiary = Boolean(c.diary_item_id || c.source === 'creator_diary');
        return {
          id: c.id,
          kind: mapCalendarKind(c.category || c.kind),
          title: c.title,
          dateIso: c.alert_at || c.due_date,
          status: c.status,
          prepMinutes: c.prep_minutes ?? 0,
          isNote: Boolean(c.note_id || c.kind === 'custom_note'),
          isDiary,
          diaryItemId: c.diary_item_id ?? null,
          alertCompleted: Boolean(c.alert_completed),
          campaignId: matchedJob?.campaign_id ?? '',
          href: isDiary ? '#/c/diary' : matchedJob ? `#/c/job/${matchedJob.job_id}` : '#/c/calendar',
        };
      }),
      ...diaryFromState.map((d) => ({
        id: `diary-${d.id}`,
        kind: mapCalendarKind(d.calendar_category || 'diary_alert'),
        title: d.title,
        dateIso: d.calendar_alert_at || d.created_at,
        status: d.alert_completed ? 'completed' : 'scheduled',
        prepMinutes: 0,
        isNote: false,
        isDiary: true,
        diaryItemId: d.id,
        alertCompleted: Boolean(d.alert_completed),
        campaignId: '',
        href: '#/c/diary',
      })),
      ...customNotes
        .filter((cn) => !workspace.calendar.some((c) => c.note_id === cn.id))
        .map((cn) => ({
          id: `note-${cn.id}`,
          kind: mapCalendarKind(cn.category || 'delivery'),
          title: cn.title,
          dateIso: cn.entry_date,
          status: 'scheduled',
          prepMinutes: cn.prep_minutes ?? 0,
          isNote: true,
          isDiary: false,
          diaryItemId: null,
          alertCompleted: false,
          campaignId: '',
          href: '#/c/calendar',
        })),
      ...workspace.challenges.map((ch) => ({
        id: `cal-ch-${ch.challenge_id}`,
        kind: 'challenge' as CalKindKey,
        title: ch.title,
        dateIso: ch.ends_at,
        status: ch.entered ? 'submitted' : 'open',
        prepMinutes: 0,
        isNote: false,
        isDiary: false,
        diaryItemId: null,
        alertCompleted: false,
        campaignId: '',
        href: `#/c/grow/challenges/${ch.challenge_id}`,
      })),
    ];

    const filteredEvs = allCalEvents.filter(
      (e) => calTypes.includes(e.kind) && (!calCampFilter || e.campaignId === calCampFilter)
    );

    const allCalKeys = CREATOR_COPY.calEventTypes.map((x) => x.key);
    const allCalSelected = calTypes.length === allCalKeys.length;
    const countByKind = (k: CalKindKey) =>
      allCalEvents.filter((e) => e.kind === k && (!calCampFilter || e.campaignId === calCampFilter))
        .length;

    const dateKey = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const byDay: Record<string, typeof filteredEvs> = {};
    filteredEvs.forEach((ev) => {
      const dt = new Date(ev.dateIso);
      if (Number.isNaN(dt.getTime())) return;
      const k = dateKey(dt);
      byDay[k] = byDay[k] || [];
      byDay[k].push(ev);
    });
    const todayKey = dateKey(new Date());

    const shiftAnchor = (dir: -1 | 0 | 1) => {
      if (dir === 0) {
        setCalAnchor(new Date());
        return;
      }
      setCalAnchor((prev) => {
        const next = new Date(prev);
        if (calView === 'month') {
          next.setMonth(next.getMonth() + dir);
        } else {
          next.setDate(next.getDate() + dir * 7);
        }
        return next;
      });
    };

    const monthStart = new Date(calAnchor.getFullYear(), calAnchor.getMonth(), 1, 12);
    const gridStart = new Date(monthStart);
    gridStart.setDate(1 - ((monthStart.getDay() + 6) % 7));
    const monthCells = Array.from({ length: 42 }, (_, i) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      return d;
    });

    const weekStart = new Date(calAnchor);
    weekStart.setHours(12, 0, 0, 0);
    weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
    const weekDays = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      return d;
    });

    const headingTitle =
      calView === 'month'
        ? monthStart.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
        : `${formatFriendlyDate(weekDays[0], 'card')} - ${formatFriendlyDate(weekDays[6], 'detail')}`;

    const glyphFor = (k: CalKindKey) =>
      CREATOR_COPY.calEventTypes.find((x) => x.key === k)?.glyph ?? '●';

    const upcomingAgenda = [...filteredEvs].sort((a, b) => {
      return new Date(a.dateIso).getTime() - new Date(b.dateIso).getTime();
    });

    const syncedDiaryAlerts = filteredEvs.filter((ev) => ev.isDiary);

    return (
      <section className="stack">
        <div className="page-head">
          <div>
            <h1>{t('creator.calendar.title')}</h1>
            <p>{t('creator.calendar.subtitle')}</p>
          </div>
          <div className="row wrap" style={{ gap: 8 }}>
            <span
              className="btn ghost sm"
              aria-disabled="true"
              style={{ opacity: 0.7, cursor: 'not-allowed' }}
              title="Google Calendar sync is coming soon for v2"
            >
              <CanopyIcon name="cal" size={14} />
              <span>{'Google Calendar sync'}</span>
              <ComingSoonPill label="Coming soon · v2" />
            </span>
            <a
              className="btn sm"
              href="#/c/diary"
              onClick={(e) => onAnchor(e, '#/c/diary')}
            >
              <CanopyIcon name="lock" size={14} />
              <span>{CREATOR_COPY.calDiaryOpenLink}</span>
            </a>
          </div>
        </div>

        <div className="cal-layout">
          {/* Left-Sidebar Event Filters Panel (8 Categories) */}
          <aside className="cal-sidebar" aria-label={t('v4.cal.filters_title')}>
            <div className="between">
              <strong className="small">{t('v4.cal.filters_title')}</strong>
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => setCalTypes(allCalSelected ? [] : allCalKeys)}
              >
                {allCalSelected ? CREATOR_COPY.calShowOnly : t('v4.cal.all_categories')}
              </button>
            </div>
            <button
              type="button"
              className={`cal-filter-btn ${allCalSelected ? 'on' : ''}`}
              aria-pressed={allCalSelected}
              onClick={() => setCalTypes(allCalKeys)}
            >
              <span>{t('v4.cal.all_categories')}</span>
              <span className="tiny num muted">{allCalEvents.length}</span>
            </button>
            {CREATOR_COPY.calEventTypes.map((et) => {
              const on = calTypes.includes(et.key);
              return (
                <button
                  key={et.key}
                  type="button"
                  className={`cal-filter-btn ev-${et.key} ${on ? 'on' : ''}`}
                  aria-pressed={on}
                  onClick={() =>
                    setCalTypes((prev) =>
                      prev.includes(et.key) ? prev.filter((x) => x !== et.key) : [...prev, et.key]
                    )
                  }
                >
                  <span className="row" style={{ gap: 7 }}>
                    <span className="g" aria-hidden="true">
                      {et.glyph}
                    </span>
                    <span>{t(calSidebarLabelKey(et.key))}</span>
                  </span>
                  <span className="tiny num muted">{countByKind(et.key)}</span>
                </button>
              );
            })}
            <div className="divider" />
            <div className="field">
              <label htmlFor="cal-camp-filter" className="tiny muted">
                {t('cal.all_campaigns')}
              </label>
              <select
                id="cal-camp-filter"
                className="inp"
                aria-label={t('cal.all_campaigns')}
                value={calCampFilter}
                onChange={(e) => setCalCampFilter(e.target.value)}
              >
                <option value="">{t('cal.all_campaigns')}</option>
                {workspace.jobs.map((j) => (
                  <option key={j.campaign_id} value={j.campaign_id}>
                    {j.campaign_title}
                  </option>
                ))}
              </select>
            </div>
          </aside>

          {/* Right Column: Calendar Controls, Month/Week Grid, Diary Alerts, Notes & Agenda */}
          <div className="stack">
            <div className="cal-bar">
              <div className="row wrap">
                <div className="seg-ctl" role="group" aria-label={t('creator.calendar.title')}>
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
                    aria-label={CREATOR_COPY.calPrev}
                    onClick={() => shiftAnchor(-1)}
                  >
                    {'‹'}
                  </button>
                  <button type="button" className="btn sm" onClick={() => shiftAnchor(0)}>
                    {t('cal.today')}
                  </button>
                  <button
                    type="button"
                    className="btn sm"
                    aria-label={CREATOR_COPY.calNext}
                    onClick={() => shiftAnchor(1)}
                  >
                    {'›'}
                  </button>
                </div>

                <h2 className="h3">{headingTitle}</h2>
              </div>
            </div>

            {/* Month Grid OR Week View */}
            <div className="card cal-desktop">
              {calView === 'month' ? (
                <>
                  <div className="cal-dow">
                    {CALENDAR_DOW.map((d) => (
                      <span key={d}>{d}</span>
                    ))}
                  </div>
                  <div className="cal-grid">
                    {monthCells.map((d) => {
                      const k = dateKey(d);
                      const list = byDay[k] ?? [];
                      const isOut = d.getMonth() !== monthStart.getMonth();
                      return (
                        <div
                          key={k}
                          className={`cal-day ${isOut ? 'out' : ''} ${k === todayKey ? 'today' : ''}`}
                        >
                          <span className="dn">{d.getDate()}</span>
                          {list.slice(0, 3).map((ev) => {
                            const done =
                              ev.status === 'paid' ||
                              ev.status === 'completed' ||
                              ev.alertCompleted;
                            return (
                              <button
                                key={ev.id}
                                type="button"
                                className={`ev ev-${ev.kind} ${done ? 'fade-done' : ''}`}
                                onClick={() => onNavigateHash(ev.href)}
                                title={ev.title}
                              >
                                <span className="g" aria-hidden="true">
                                  {glyphFor(ev.kind)}
                                </span>
                                <span className="clamp1">
                                  {ev.isDiary ? `${ev.alertCompleted ? '✓ ' : ''}${ev.title}` : ev.title}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="cal-weekview">
                  {weekDays.map((d) => {
                    const k = dateKey(d);
                    const list = byDay[k] ?? [];
                    return (
                      <section key={k} className={`wk-day ${k === todayKey ? 'today' : ''}`}>
                        <h3 className="h4">
                          {`${d.toLocaleDateString('en-GB', { weekday: 'short' })} ${d.getDate()}`}
                        </h3>
                        {list.length === 0 ? (
                          <span className="tiny muted">{'-'}</span>
                        ) : (
                          list.map((ev) => (
                            <button
                              key={ev.id}
                              type="button"
                              className={`ev ev-${ev.kind} ${ev.alertCompleted ? 'fade-done' : ''}`}
                              onClick={() => onNavigateHash(ev.href)}
                            >
                              <span className="g" aria-hidden="true">
                                {glyphFor(ev.kind)}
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

            {/* Synced Creator Diary Alerts */}
            {syncedDiaryAlerts.length > 0 && (
              <section className="card stack sm">
                <div className="between">
                  <div className="row" style={{ gap: 8 }}>
                    <CanopyIcon name="lock" size={15} />
                    <h2 className="h3">{CREATOR_COPY.calDiaryBadge}</h2>
                  </div>
                  <a
                    className="btn ghost sm"
                    href="#/c/diary"
                    onClick={(e) => onAnchor(e, '#/c/diary')}
                  >
                    {CREATOR_COPY.calDiaryOpenLink}
                  </a>
                </div>
                <div className="stack sm">
                  {syncedDiaryAlerts.map((ev) => (
                    <div className="well between wrap small" key={ev.id}>
                      <div className="stack sm" style={{ gap: 2 }}>
                        <div className="row wrap" style={{ gap: 6 }}>
                          <strong
                            style={
                              ev.alertCompleted ? { textDecoration: 'line-through' } : undefined
                            }
                          >
                            {ev.title}
                          </strong>
                          <span className="tag peach">{CREATOR_COPY.calDiaryBadge}</span>
                          <StatusPill
                            status={ev.alertCompleted ? 'completed' : 'scheduled'}
                            labelOverride={
                              ev.alertCompleted
                                ? CREATOR_COPY.calDiaryDoneLabel
                                : CREATOR_COPY.calDiaryPendingLabel
                            }
                          />
                        </div>
                        <span className="tiny muted">
                          {`${formatFriendlyDate(ev.dateIso, 'datetime')} · ${t(calSidebarLabelKey(ev.kind))}`}
                        </span>
                      </div>
                      <div className="row wrap" style={{ gap: 6 }}>
                        {ev.diaryItemId && (
                          <button
                            type="button"
                            className="btn sm"
                            onClick={() =>
                              runAction(async () => {
                                await updateCreatorDiaryItem(ev.diaryItemId!, {
                                  alert_completed: !ev.alertCompleted,
                                });
                                onBanner(CREATOR_COPY.diaryUpdatedNotice);
                                await onRefresh();
                              })
                            }
                          >
                            <CanopyIcon name="check" size={13} />
                            <span>
                              {ev.alertCompleted
                                ? CREATOR_COPY.diaryMarkPending
                                : CREATOR_COPY.diaryMarkDone}
                            </span>
                          </button>
                        )}
                        <a
                          className="btn ghost sm"
                          href="#/c/diary"
                          onClick={(e) => onAnchor(e, '#/c/diary')}
                        >
                          {CREATOR_COPY.calDiaryOpenLink}
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Custom Calendar Notes & Preparation Time (Blue Cards .cal-note-blue) */}
            <div className="grid2" style={{ alignItems: 'start' }}>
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
                      category: calNoteCategory,
                      prep_minutes: calNotePrepMins,
                    });
                    setCalNoteTitle('');
                    setCalNoteBody('');
                    onBanner(CREATOR_COPY.calNoteSavedNotice);
                    await onRefresh();
                  });
                }}
              >
                <h2 className="h3">{t('v3.cal.add_note')}</h2>
                <div className="grid2">
                  <div className="field">
                    <label htmlFor="cal-note-date">{CREATOR_COPY.calNoteDateLabel}</label>
                    <input
                      id="cal-note-date"
                      type="date"
                      className="inp"
                      required
                      value={calNoteDate}
                      onChange={(e) => setCalNoteDate(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="cal-note-prep">{t('v3.cal.prep_time')}</label>
                    <input
                      id="cal-note-prep"
                      type="number"
                      min={0}
                      step={5}
                      className="inp"
                      value={calNotePrepMins}
                      onChange={(e) => setCalNotePrepMins(Math.max(0, Number(e.target.value)))}
                    />
                  </div>
                </div>
                <div className="grid2">
                  <div className="field">
                    <label htmlFor="cal-note-title">{CREATOR_COPY.calNoteTitleLabel}</label>
                    <input
                      id="cal-note-title"
                      className="inp"
                      required
                      placeholder={CREATOR_COPY.calNoteTitlePlaceholder}
                      value={calNoteTitle}
                      onChange={(e) => setCalNoteTitle(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="cal-note-cat">{CREATOR_COPY.calNoteCategoryLabel}</label>
                    <select
                      id="cal-note-cat"
                      className="inp"
                      value={calNoteCategory}
                      onChange={(e) => setCalNoteCategory(e.target.value as CalKindKey)}
                    >
                      {CREATOR_COPY.calEventTypes.map((et) => (
                        <option key={et.key} value={et.key}>
                          {t(calSidebarLabelKey(et.key))}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="cal-note-body">{CREATOR_COPY.calNoteBodyLabel}</label>
                  <textarea
                    id="cal-note-body"
                    className="inp"
                    rows={2}
                    placeholder={CREATOR_COPY.calNoteBodyPlaceholder}
                    value={calNoteBody}
                    onChange={(e) => setCalNoteBody(e.target.value)}
                  />
                </div>
                <div>
                  <button type="submit" className="btn primary sm">
                    <CanopyIcon name="cal" size={14} />
                    <span>{CREATOR_COPY.calNoteSaveBtn}</span>
                  </button>
                </div>
              </form>

              <section className="card stack sm">
                <h2 className="h3">{t('v3.cal.custom_notes')}</h2>
                {customNotes.length === 0 ? (
                  <p className="small muted">{CREATOR_COPY.calNotesEmpty}</p>
                ) : (
                  <div className="stack sm">
                    {customNotes.map((cn) => (
                      <div className="cal-note-blue" key={cn.id}>
                        <div className="between">
                          <strong className="small">{cn.title}</strong>
                          <div className="row" style={{ gap: 6 }}>
                            {cn.prep_minutes > 0 && (
                              <span className="tag sky">{`${cn.prep_minutes} ${CREATOR_COPY.calNotePrepUnit}`}</span>
                            )}
                            <button
                              type="button"
                              className="btn ghost sm"
                              aria-label={t('creator.portfolio.delete_btn')}
                              onClick={() =>
                                runAction(async () => {
                                  await deleteCalendarNote(cn.id);
                                  onBanner(CREATOR_COPY.calNoteDeletedNotice);
                                  await onRefresh();
                                })
                              }
                            >
                              <CanopyIcon name="x" size={13} />
                            </button>
                          </div>
                        </div>
                        <span className="tiny muted">
                          {`${formatFriendlyDate(cn.entry_date, 'detail')} · ${humanizeToken(cn.category)}`}
                        </span>
                        {cn.body && <p className="small ink2">{cn.body}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Upcoming Agenda */}
            <section className="card stack sm">
              <h2 className="h3">{CREATOR_COPY.calAgendaTitle}</h2>
              {upcomingAgenda.length === 0 ? (
                <p className="small muted">{CREATOR_COPY.calAgendaEmpty}</p>
              ) : (
                upcomingAgenda.map((ev) => (
                  <EventRow
                    key={ev.id}
                    dateIso={ev.dateIso}
                    kind={ev.kind}
                    title={ev.title}
                    subtitle={
                      ev.isDiary
                        ? `${CREATOR_COPY.calDiaryBadge} · ${ev.alertCompleted ? CREATOR_COPY.calDiaryDoneLabel : CREATOR_COPY.calDiaryPendingLabel}`
                        : ev.prepMinutes > 0
                          ? `${humanizeStatus(ev.status).label} · ${ev.prepMinutes} ${CREATOR_COPY.calNotePrepUnit}`
                          : humanizeStatus(ev.status).label
                    }
                    onClick={() => onNavigateHash(ev.href)}
                  />
                ))
              )}
            </section>
            <p className="tiny muted">{CREATOR_COPY.calSyncNote}</p>
          </div>
        </div>

        <IntegrationConfirmModal
          open={integrationModalOpen}
          mode={integrationModalMode}
          initialCalendar={integrationCalDraft}
          initialGmail={integrationGmailDraft}
          onClose={() => setIntegrationModalOpen(false)}
          onNotify={(m) => onBanner(m)}
          onError={(m) => onError(m)}
        />
      </section>
    );
  }

  // ============================================================================
  // 6A. OPPORTUNITY DETAIL (`#/c/opp/:id` - Brief, Overview, Payments (Net Payout Hero), Messages)
  // ============================================================================
  if (cleanRoute.startsWith('/c/opp/')) {
    const cid = cleanRoute.slice('/c/opp/'.length);
    const existingJob = workspace.jobs.find((j) => j.campaign_id === cid);
    if (existingJob) {
      return <div className="card raised">{t('common.loading')}</div>;
    }
    const op =
      opportunities.find((o) => o.campaign_id === cid) ?? visibleOpportunities[0] ?? opportunities[0];
    if (!op) {
      return (
        <EmptyState
          title={t('opportunities.empty_title')}
          body={t('opportunities.empty_body')}
          actionLabel={t('creator.opp.sub_briefs')}
          onAction={() => onNavigateHash('#/c/opps')}
        />
      );
    }
    const isSaved = savedSet.has(op.campaign_id);
    const alreadyApplied = appliedCampaignIds.has(op.campaign_id) || Boolean(op.already_applied);
    const inv = pendingInvitations.find((i) => i.campaign_id === op.campaign_id);
    const netWhole = oppNetMajor(op);
    const matchPct = oppMatchPct(op);
    const oppObjectives =
      (op.objectives?.length ?? 0) > 0
        ? (op.objectives ?? []).map((o) => humanizeToken(o))
        : [humanizeToken(op.objective)];
    const briefRawText = JSON.stringify(op.brief_sections ?? {}, null, 2);
    const oppBriefTrKey = `${op.campaign_id}:${msgTargetLang}`;
    const langsLabel =
      (op.languages ?? []).length > 0
        ? (op.languages ?? []).map((l) => humanizeToken(l)).join(', ')
        : humanizeToken('en');
    const countriesLabel =
      (op.countries ?? []).length > 0
        ? (op.countries ?? []).map((c) => humanizeToken(c)).join(', ')
        : CREATOR_COPY.oppsWorldwide;
    const rightsList = (op.usage_rights ?? []).map((r) => humanizeToken(r)).join(', ');
    const matchItems =
      (op.match_reasons?.length ?? 0) > 0
        ? op.match_reasons ?? []
        : op.requirements_met ?? [];
    const oppBudgetMinor =
      op.budget_per_creator_minor ??
      Math.max(100, Math.round((op.creator_receives_minor || netWhole * 100) / 0.85));

    const renderOppActionSidebar = () => (
      <aside className="sticky stack">
        {/* Action / Inbox Block */}
        {inv ? (
          <div className="card stack sm">
            <h2 className="h3">{t('creator.invitations.title')}</h2>
            <p className="small ink2">{inv.fit_note}</p>
            {op.requires_shipping && (
              <label className="row tiny" style={{ cursor: 'pointer', alignItems: 'flex-start' }}>
                <input
                  type="checkbox"
                  checked={oppShipOptIn}
                  onChange={(e) => setOppShipOptIn(e.target.checked)}
                />
                <span>{t('v3.creator.ship_consent_label')}</span>
              </label>
            )}
            <button
              type="button"
              className="btn primary"
              disabled={stripeLocked}
              title={stripeLocked ? t('v3.creator.stripe_72h_warn') : undefined}
              onClick={() => {
                if (op.requires_shipping && !oppShipOptIn) {
                  onError(CREATOR_COPY.oppShipConsentRequired);
                  return;
                }
                runAction(async () => {
                  const out = await respondCreatorInvitation(inv.invitation_id, 'accept');
                  if (op.requires_shipping && out.job_id && shipStreet.trim()) {
                    await submitCreatorShippingConsent(out.job_id, {
                      opted_in: true,
                      recipient_name: shipRecipient.trim() || workspace.profile.short_name,
                      street_line1: shipStreet.trim(),
                      city: shipCity.trim() || workspace.profile.city || '',
                      postal_code: shipPostal.trim(),
                      country: shipCountry.trim() || workspace.profile.country || 'PT',
                      phone: shipPhone.trim(),
                    }).catch(() => {});
                  }
                  onBanner(t('creator.invitations.accepted_notice'));
                  await onRefresh();
                  onNavigateHash('#/c/jobs');
                });
              }}
            >
              {t('creator.invitations.accept')}
            </button>
            <button
              type="button"
              className="btn ghost sm"
              onClick={() =>
                runAction(async () => {
                  await respondCreatorInvitation(inv.invitation_id, 'decline');
                  onBanner(t('creator.invitations.declined_notice'));
                  await onRefresh();
                })
              }
            >
              {t('creator.invitations.decline')}
            </button>
          </div>
        ) : alreadyApplied ? (
          <div className="card stack sm">
            <StatusPill
              status="accepted_pending_confirmation"
              labelOverride="We're reviewing your application"
            />
            <p className="tiny muted">
              {"We're reviewing your application and will notify you once the brand confirms."}
            </p>
          </div>
        ) : (
          <div className="card stack sm">
            <h2 className="h3">{CREATOR_COPY.oppsInterestedTitle}</h2>
            <p className="small ink2">{CREATOR_COPY.oppsInterestedBody}</p>
            {op.requires_shipping && (
              <div className="well stack sm">
                <strong className="tiny">{CREATOR_COPY.oppShipConsentHeading}</strong>
                <label className="row tiny" style={{ cursor: 'pointer', alignItems: 'flex-start' }}>
                  <input
                    type="checkbox"
                    checked={oppShipOptIn}
                    onChange={(e) => setOppShipOptIn(e.target.checked)}
                  />
                  <span>{t('v3.creator.ship_consent_label')}</span>
                </label>
                <input
                  className="inp"
                  placeholder={CREATOR_COPY.oppShipStreet}
                  value={shipStreet}
                  onChange={(e) => setShipStreet(e.target.value)}
                />
                <div className="grid2">
                  <input
                    className="inp"
                    placeholder={CREATOR_COPY.oppShipCity}
                    value={shipCity}
                    onChange={(e) => setShipCity(e.target.value)}
                  />
                  <input
                    className="inp"
                    placeholder={CREATOR_COPY.oppShipPostal}
                    value={shipPostal}
                    onChange={(e) => setShipPostal(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div className="field">
              <label htmlFor="opp-detail-note">{t('creator.opp.proposal_label')}</label>
              <VoiceTextArea
                id="opp-detail-note"
                rows={2}
                placeholder={t('creator.opp.proposal_placeholder')}
                value={pitchByCamp[op.campaign_id] ?? ''}
                onChange={(val) =>
                  setPitchByCamp((prev) => ({ ...prev, [op.campaign_id]: val }))
                }
              />
            </div>
            <button
              type="button"
              className="btn primary"
              disabled={stripeLocked}
              title={stripeLocked ? t('v3.creator.stripe_72h_warn') : undefined}
              onClick={() => {
                if (op.requires_shipping && (!oppShipOptIn || !shipStreet.trim())) {
                  onError(CREATOR_COPY.oppShipConsentRequired);
                  return;
                }
                runAction(async () => {
                  const note = (pitchByCamp[op.campaign_id] ?? '').trim();
                  if (note) {
                    await applyToOpportunity(op.campaign_id, note);
                  } else {
                    await acceptOpportunityOneClick(op.campaign_id);
                  }
                  onBanner(t('opportunities.applied'));
                  await onRefresh();
                });
              }}
            >
              {'Apply'}
            </button>
            <button
              type="button"
              className="btn ghost sm"
              onClick={() => setOppDetailTab('messages')}
            >
              <CanopyIcon name="msg" size={14} />
              <span>{CREATOR_COPY.oppTabMessages}</span>
            </button>
          </div>
        )}

        {/* Your fit: Why it matches you + match % */}
        <div className="card stack sm">
          <div className="between">
            <h2 className="h4">{t('v3.creator.why_matches')}</h2>
            {matchPct !== null && (
              <span className="tag fit-pill">{`${matchPct}% ${CREATOR_COPY.oppMatchSuffix}`}</span>
            )}
          </div>
          {matchItems.length > 0 ? (
            <ul className="ticks small">
              {matchItems.map((rm) => (
                <li key={rm}>{rm}</li>
              ))}
            </ul>
          ) : (
            <p className="small ink2">{CREATOR_COPY.oppsAllCriteriaMet}</p>
          )}
        </div>
      </aside>
    );

    return (
      <section className="stack">
        <div className="between">
          <a className="crumb" href="#/c/opps" onClick={(e) => onAnchor(e, '#/c/opps')}>
            {`← ${t('nav.opportunities')}`}
          </a>
          <button
            type="button"
            className="btn ghost sm"
            aria-pressed={isSaved}
            onClick={() => handleToggleSaveBrief(op.campaign_id)}
          >
            <CanopyIcon name="bookmark" size={14} />
            <span>{isSaved ? t('creator.opp.saved_brief') : t('creator.opp.save_brief')}</span>
          </button>
        </div>

        {stripeLocked && (
          <div className="note between">
            <span>{t('v3.creator.stripe_72h_warn')}</span>
            <a
              className="btn primary sm"
              href="#/c/profile"
              onClick={(e) => onAnchor(e, '#/c/profile')}
            >
              {CREATOR_COPY.oppStripeGateBtn}
            </a>
          </div>
        )}

        <div className="card raised stack">
          <div className="between" style={{ alignItems: 'flex-start' }}>
            <div className="row">
              <BrandLogoSquare name={op.workspace_name || op.title} size={44} />
              <div>
                <h1 className="h2" style={{ fontSize: 24 }}>{op.title}</h1>
                <div className="small muted">
                  {`${op.workspace_name ?? ''} · ${humanizeToken(op.target_niche)} · ${oppObjectives.join(', ')}`}
                </div>
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="num" style={{ fontSize: 28 }}>
                {formatWholeMoneyMajor(netWhole, op.currency)}
              </div>
              <div className="tiny muted">{CREATOR_COPY.oppNetPayoutLabel}</div>
            </div>
          </div>

          <div className="grid4 small">
            <div>
              <div className="tiny muted">{CREATOR_COPY.oppDeliveryScheduleTitle}</div>
              <b>{formatFriendlyDate(op.delivery_deadline, 'detail')}</b>
            </div>
            <div>
              <div className="tiny muted">{CREATOR_COPY.oppsDeliverAs}</div>
              <b>{humanizeToken(op.delivery_type || 'edited')}</b>
            </div>
            <div>
              <div className="tiny muted">{CREATOR_COPY.oppUsageRightsTitle}</div>
              <b>{formatUsageRightsReadable(op.usage_rights, op.usage_rights_term)}</b>
            </div>
            <div>
              <div className="tiny muted">{CREATOR_COPY.oppsFactShipping}</div>
              <b>{op.requires_shipping ? CREATOR_COPY.oppsProductShipped : CREATOR_COPY.oppsDigitalBrief}</b>
            </div>
          </div>
        </div>

        {/* 4 Opportunity Detail Tabs: Brief, Overview, Payments, Messages */}
        <nav className="tabs" aria-label={op.title}>
          <button
            type="button"
            className={oppDetailTab === 'brief' ? 'on' : ''}
            onClick={() => setOppDetailTab('brief')}
          >
            {CREATOR_COPY.oppTabBrief}
          </button>
          <button
            type="button"
            className={oppDetailTab === 'overview' ? 'on' : ''}
            onClick={() => setOppDetailTab('overview')}
          >
            {CREATOR_COPY.oppTabOverview}
          </button>
          <button
            type="button"
            className={oppDetailTab === 'payment' ? 'on' : ''}
            onClick={() => setOppDetailTab('payment')}
          >
            {CREATOR_COPY.oppTabPayment}
          </button>
          <button
            type="button"
            className={oppDetailTab === 'messages' ? 'on' : ''}
            onClick={() => setOppDetailTab('messages')}
          >
            {CREATOR_COPY.oppTabMessages}
          </button>
        </nav>

        {oppDetailTab === 'brief' && (
          <div className="split">
            <div className="stack">
              {/* Full Campaign Brief with synthesized fallbacks so it NEVER renders blank */}
              <section id="opp-full-brief" className="card stack">
                <div className="between wrap">
                  <h2 className="h3">{CREATOR_COPY.oppsBriefHeading}</h2>
                  <div className="row wrap" style={{ gap: 8 }}>
                    <select
                      className="inp"
                      style={{ width: 'auto' }}
                      aria-label={t('v4.msg.translate_to')}
                      value={msgTargetLang}
                      onChange={(e) => setMsgTargetLang(e.target.value)}
                    >
                      {CREATOR_COPY.accountLocales.map(([code, lbl]) => (
                        <option key={code} value={code}>
                          {`${t('v4.msg.translate_to')}: ${lbl}`}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={async () => {
                        if (briefTranslatedById[oppBriefTrKey]) {
                          setBriefShowOriginalById((prev) => ({
                            ...prev,
                            [oppBriefTrKey]: !prev[oppBriefTrKey],
                          }));
                          return;
                        }
                        setBriefTranslateErrorById((prev) => {
                          const next = { ...prev };
                          delete next[oppBriefTrKey];
                          return next;
                        });
                        try {
                          const tr = await translateMessage(briefRawText, msgTargetLang);
                          const translated =
                            typeof tr?.translated_text === 'string' ? tr.translated_text.trim() : '';
                          if (!translated) {
                            throw new Error('Translation returned empty output');
                          }
                          setBriefTranslatedById((prev) => ({
                            ...prev,
                            [oppBriefTrKey]: translated,
                          }));
                          setBriefShowOriginalById((prev) => ({
                            ...prev,
                            [oppBriefTrKey]: false,
                          }));
                        } catch {
                          setBriefTranslateErrorById((prev) => ({
                            ...prev,
                            [oppBriefTrKey]:
                              'Could not translate this brief right now. Please try again in a moment or read the original brief below.',
                          }));
                        }
                      }}
                    >
                      <CanopyIcon name="globe" size={14} />
                      <span>
                        {briefTranslatedById[oppBriefTrKey]
                          ? briefShowOriginalById[oppBriefTrKey]
                            ? CREATOR_COPY.msgShowTranslation
                            : t('v4.msg.show_original')
                          : t('creator.opp.translate_brief')}
                      </span>
                    </button>
                  </div>
                </div>
                {briefTranslateErrorById[oppBriefTrKey] && (
                  <div className="note warn tiny" role="alert">
                    <span>{briefTranslateErrorById[oppBriefTrKey]}</span>
                  </div>
                )}
                {briefTranslatedById[oppBriefTrKey] && !briefShowOriginalById[oppBriefTrKey] && (
                  <div className="trans-box stack sm">
                    <strong className="tiny muted">{t('messages.translated_by_dyna')}</strong>
                    <p className="small" style={{ whiteSpace: 'pre-wrap' }}>
                      {briefTranslatedById[oppBriefTrKey]}
                    </p>
                  </div>
                )}
                {renderRichCampaignBrief(op.brief_sections, {
                  title: op.title,
                  workspaceName: op.workspace_name,
                  objective: op.objective,
                  objectives: op.objectives,
                  targetNiche: op.target_niche,
                  formats: op.formats,
                  deliveryType: op.delivery_type,
                  languages: op.languages,
                  countries: op.countries,
                  usageRights: op.usage_rights,
                  usageRightsTerm: op.usage_rights_term,
                  creatorSlots: op.creator_slots,
                })}
              </section>
            </div>
            {renderOppActionSidebar()}
          </div>
        )}

        {oppDetailTab === 'overview' && (
          <div className="split">
            <div className="stack">
              <GuideSuggestionCard
                title={CREATOR_COPY.oppsPlainSummaryTitle}
                body={`${op.workspace_name ?? ''} · ${oppObjectives.join(', ')} · ${humanizeToken(op.delivery_type || 'edited')}${op.delivery_deadline ? ` · ${CREATOR_COPY.jobsDuePrefix} ${formatFriendlyDate(op.delivery_deadline, 'detail')}` : ''}.`}
                why={CREATOR_COPY.oppsPlainSummaryWhy}
                actionLabel={CREATOR_COPY.oppsAskDynaMore}
                onAction={() => onNavigateHash('#/c/guide')}
              />

              <section className="card stack sm">
                <h2 className="h3">{CREATOR_COPY.oppsRequirementsTitle}</h2>
                <dl className="facts small">
                  <dt>{CREATOR_COPY.briefObjectivesHeading}</dt>
                  <dd>{oppObjectives.join(', ')}</dd>
                  <dt>{CREATOR_COPY.oppsFactLanguage}</dt>
                  <dd>{langsLabel}</dd>
                  <dt>{CREATOR_COPY.oppsFactLocation}</dt>
                  <dd>{countriesLabel}</dd>
                  <dt>{CREATOR_COPY.oppsFactRights}</dt>
                  <dd>{formatUsageRightsReadable(op.usage_rights, op.usage_rights_term)}</dd>
                  <dt>{CREATOR_COPY.oppsFactShipping}</dt>
                  <dd>
                    {op.requires_shipping
                      ? CREATOR_COPY.oppsProductShipped
                      : CREATOR_COPY.oppsDigitalBrief}
                  </dd>
                  {(op.formats ?? []).length > 0 && (
                    <>
                      <dt>{CREATOR_COPY.oppsFactDeliverables}</dt>
                      <dd>{(op.formats ?? []).map((f) => humanizeToken(f)).join(', ')}</dd>
                    </>
                  )}
                  {(op.required_capabilities ?? []).length > 0 && (
                    <>
                      <dt>{CREATOR_COPY.oppsFactCapabilities}</dt>
                      <dd>
                        {(op.required_capabilities ?? []).map((c) => humanizeToken(c)).join(', ')}
                      </dd>
                    </>
                  )}
                </dl>
              </section>
            </div>
            {renderOppActionSidebar()}
          </div>
        )}

        {oppDetailTab === 'payment' && (
          <section className="card stack">
            <h2 className="h3">{CREATOR_COPY.oppsHowPaidTitle}</h2>
            <PaymentMilestonesBlock
              budgetMinor={oppBudgetMinor}
              usageRightsMinor={op.estimated_rights_minor ?? 0}
              usageRightsMode="add_on"
              currency={op.currency}
              m1Funded={true}
              m2Funded={false}
              m3Funded={false}
              jobStatus="open"
              role="creator"
            />
            <p className="small ink2">{t('creator.opp.how_paid')}</p>
          </section>
        )}

        {oppDetailTab === 'messages' && (() => {
          const oppThread =
            workspace.threads.find((th) => {
              return th.campaign_id === op.campaign_id;
            }) ?? null;
          const oppDraft = relayByCamp[op.campaign_id] ?? '';
          return (
            <section className="card stack sm" style={{ maxWidth: 760 }}>
              <div className="between wrap">
                <div className="row wrap" style={{ gap: 8 }}>
                  <h2 className="h3">{CREATOR_COPY.oppTabMessages}</h2>
                  <span className="tag sky">{CREATOR_COPY.msgLiveSync}</span>
                </div>
                <select
                  className="inp"
                  style={{ width: 'auto' }}
                  aria-label={t('v4.msg.translate_to')}
                  value={msgTargetLang}
                  onChange={(e) => setMsgTargetLang(e.target.value)}
                >
                  {CREATOR_COPY.accountLocales.map(([code, lbl]) => (
                    <option key={code} value={code}>
                      {`${t('v4.msg.translate_to')}: ${lbl}`}
                    </option>
                  ))}
                </select>
              </div>
              <p className="small muted">{CREATOR_COPY.oppMessagesIntro}</p>
              <div className="note info tiny">
                <CanopyIcon name="shield" size={14} />
                <span>{t('v4.msg.ugc_privacy_note')}</span>
              </div>
              <div className="msgs" style={{ height: oppThread && oppThread.messages.length > 0 ? 440 : 'auto' }}>
                {oppThread && oppThread.messages.length > 0 && (
                  <MessageThreadList
                    threadKey={oppThread.thread_id}
                    itemCount={oppThread.messages.length}
                    jumpLabel={t('v5.msg.jump_latest')}
                  >
                    {oppThread.messages.map((m) => renderMessageBubble(m))}
                  </MessageThreadList>
                )}
                <div
                  className="stack sm"
                  style={{
                    flex: '0 0 auto',
                    paddingTop: oppThread && oppThread.messages.length > 0 ? 10 : 0,
                    borderTop: oppThread && oppThread.messages.length > 0 ? '1px solid var(--line)' : 'none',
                  }}
                >
                  <CanopyFileUploader
                    compact
                    buttonLabel={t('v4.msg.attach_file')}
                    hint={CREATOR_COPY.msgAttachHint}
                    selectedFileName={msgAttachment?.name ?? null}
                    onFilesSelected={(files) => {
                      const f = files[0];
                      if (f) handleSelectMsgAttachment(f);
                    }}
                    onClear={() => setMsgAttachment(null)}
                  />
                  {renderPendingMsgAttachment()}
                  {draftHasSocialHandle(oppDraft) && (
                    <div className="note warn tiny" role="alert">
                      <CanopyIcon name="shield" size={14} />
                      <span>{CREATOR_COPY.msgHandleWarning}</span>
                    </div>
                  )}
                  <VoiceTextArea
                    rows={3}
                    placeholder={t('creator.opp.ask_relay_placeholder')}
                    value={oppDraft}
                    onChange={(val) =>
                      setRelayByCamp((prev) => ({ ...prev, [op.campaign_id]: val }))
                    }
                  />
                  <div className="between wrap">
                    <span className="tiny muted">{CREATOR_COPY.msgContactHiddenNote}</span>
                    <button
                      type="button"
                      className="btn primary sm"
                      onClick={() => {
                        if (!oppDraft.trim() && !msgAttachment) return;
                        runAction(async () => {
                          let bodyToSend = oppDraft.trim();
                          if (msgAttachment) {
                            bodyToSend = `${bodyToSend}${bodyToSend ? ' ' : ''}[${CREATOR_COPY.msgAttachedPrefix} ${msgAttachment.name}]`;
                          }
                          if (oppThread && !oppThread.is_locked) {
                            const out = await sendCreatorMessage(oppThread.thread_id, bodyToSend);
                            setSelectedThreadId(oppThread.thread_id);
                            if (out.was_masked) onBanner(t('creator.messages.masked_warning'));
                            else onBanner(t('creator.opp.question_sent'));
                          } else {
                            const out = await openAskDynamisiaRelay(op.campaign_id, bodyToSend);
                            setSelectedThreadId(out.thread_id);
                            onBanner(t('creator.opp.question_sent'));
                          }
                          setRelayByCamp((prev) => ({ ...prev, [op.campaign_id]: '' }));
                          setMsgAttachment(null);
                          await onRefresh();
                        });
                      }}
                    >
                      <CanopyIcon name="msg" size={14} />
                      <span>{'Send question'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>
          );
        })()}
      </section>
    );
  }

  // ============================================================================
  // 6B. OPPORTUNITIES DIRECTORY (`#/c/opps` & `#/c/opps?saved=1`)
  // ============================================================================
  if (cleanRoute === '/c/opps') {
    const formatOptions = Array.from(
      new Set([
        ...CREATOR_FORMATS,
        ...visibleOpportunities.flatMap((o) => o.formats ?? []),
      ])
    );
    const langOptions = Array.from(
      new Set([
        'en',
        'pt',
        'es',
        'fr',
        'de',
        'it',
        ...visibleOpportunities.flatMap((o) => o.languages ?? []),
      ])
    );

    let filteredOpportunities = visibleOpportunities;
    if (oppSearch.trim()) {
      const q = oppSearch.trim().toLowerCase();
      filteredOpportunities = filteredOpportunities.filter((o) =>
        `${o.title} ${o.workspace_name ?? ''} ${o.target_niche} ${o.objective}`.toLowerCase().includes(q)
      );
    }
    if (oppFormatFilter) {
      filteredOpportunities = filteredOpportunities.filter((o) =>
        (o.formats ?? []).some((f) => f.toLowerCase() === oppFormatFilter.toLowerCase())
      );
    }
    if (oppLangFilter) {
      filteredOpportunities = filteredOpportunities.filter((o) =>
        (o.languages ?? []).some((l) => l.toLowerCase() === oppLangFilter.toLowerCase())
      );
    }
    if (oppShipFilter === 'yes') {
      filteredOpportunities = filteredOpportunities.filter((o) => Boolean(o.requires_shipping));
    } else if (oppShipFilter === 'no') {
      filteredOpportunities = filteredOpportunities.filter((o) => !o.requires_shipping);
    }

    const openCount = filteredOpportunities.length;
    const savedFiltered = filteredOpportunities.filter((o) => savedSet.has(o.campaign_id));
    const savedCount = savedFiltered.length;

    let shown = savedOnly ? savedFiltered : filteredOpportunities;
    if (oppSort === 'pay') {
      shown = [...shown].sort((a, b) => b.creator_receives_minor - a.creator_receives_minor);
    }

    const hasFilters = Boolean(oppSearch || oppFormatFilter || oppLangFilter || oppShipFilter);

    return (
      <section className="stack">
        <div className="page-head">
          <div>
            <h1>{savedOnly ? t('creator.opp.saved_tab') : t('opportunities.title')}</h1>
            <p>{CREATOR_COPY.oppsSubtitle}</p>
          </div>
        </div>

        {stripeLocked && (
          <div className="note between">
            <span>{t('v3.creator.stripe_72h_warn')}</span>
            <a
              className="btn primary sm"
              href="#/c/profile"
              onClick={(e) => onAnchor(e, '#/c/profile')}
            >
              {CREATOR_COPY.oppStripeGateBtn}
            </a>
          </div>
        )}

        <nav className="tabs" aria-label={t('nav.opportunities')}>
          <a
            href="#/c/opps"
            className={!savedOnly ? 'on' : ''}
            aria-current={!savedOnly ? 'page' : undefined}
            onClick={(e) => onAnchor(e, '#/c/opps')}
          >
            {`${t('creator.opp.sub_briefs')} (${openCount})`}
          </a>
          <a
            href="#/c/opps?saved=1"
            className={savedOnly ? 'on' : ''}
            aria-current={savedOnly ? 'page' : undefined}
            onClick={(e) => {
              setOppSearch('');
              setOppFormatFilter('');
              setOppLangFilter('');
              setOppShipFilter('');
              onAnchor(e, '#/c/opps?saved=1');
            }}
          >
            {`${t('creator.opp.saved_tab')} (${savedCount})`}
          </a>
        </nav>

        {pendingInvitations.length > 0 && (
          <a
            className="next warm-card"
            href="#/c/applications"
            onClick={(e) => onAnchor(e, '#/c/applications')}
          >
            <CanopyIcon name="inbox" size={16} />
            <span>
              <b>{`${pendingInvitations.length} · ${CREATOR_COPY.oppsInvBanner}`}</b>
            </span>
          </a>
        )}

        <div className="row wrap">
          <input
            className="inp"
            style={{ maxWidth: 260 }}
            placeholder={CREATOR_COPY.oppsSearchPlaceholder}
            value={oppSearch}
            onChange={(e) => setOppSearch(e.target.value)}
          />
          <select
            className="inp"
            style={{ width: 'auto' }}
            aria-label={CREATOR_COPY.oppsAllFormats}
            value={oppFormatFilter}
            onChange={(e) => setOppFormatFilter(e.target.value)}
          >
            <option value="">{CREATOR_COPY.oppsAllFormats}</option>
            {formatOptions.map((f) => (
              <option key={f} value={f}>
                {humanizeToken(f)}
              </option>
            ))}
          </select>
          <select
            className="inp"
            style={{ width: 'auto' }}
            aria-label={CREATOR_COPY.oppsAllLanguages}
            value={oppLangFilter}
            onChange={(e) => setOppLangFilter(e.target.value)}
          >
            <option value="">{CREATOR_COPY.oppsAllLanguages}</option>
            {langOptions.map((l) => (
              <option key={l} value={l}>
                {humanizeToken(l)}
              </option>
            ))}
          </select>
          <select
            className="inp"
            style={{ width: 'auto' }}
            aria-label={CREATOR_COPY.oppsAnyShipping}
            value={oppShipFilter}
            onChange={(e) => setOppShipFilter(e.target.value as '' | 'yes' | 'no')}
          >
            <option value="">{CREATOR_COPY.oppsAnyShipping}</option>
            <option value="yes">{CREATOR_COPY.oppsShipped}</option>
            <option value="no">{CREATOR_COPY.oppsNoShipping}</option>
          </select>
          <select
            className="inp"
            style={{ width: 'auto' }}
            value={oppSort}
            onChange={(e) => setOppSort(e.target.value as 'newest' | 'pay')}
          >
            <option value="newest">{CREATOR_COPY.oppsSortNewest}</option>
            <option value="pay">{CREATOR_COPY.oppsSortPay}</option>
          </select>
          {hasFilters && (
            <button
              type="button"
              className="btn ghost sm"
              onClick={() => {
                setOppSearch('');
                setOppFormatFilter('');
                setOppLangFilter('');
                setOppShipFilter('');
              }}
            >
              {CREATOR_COPY.oppsClearFilters}
            </button>
          )}
        </div>

        {shown.length === 0 ? (
          <EmptyState
            title={savedOnly ? CREATOR_COPY.oppsSavedEmptyTitle : t('opportunities.empty_title')}
            body={savedOnly ? CREATOR_COPY.oppsSavedEmptyBody : t('opportunities.empty_body')}
            actionLabel={savedOnly ? CREATOR_COPY.oppsBrowseOpen : t('creator.home.edit_profile')}
            onAction={() => onNavigateHash(savedOnly ? '#/c/opps' : '#/c/profile')}
          />
        ) : (
          <div className="grid3">{shown.map((op) => renderOppCard(op))}</div>
        )}
      </section>
    );
  }

  // ============================================================================
  // 7. APPLICATIONS & INVITATIONS (`#/c/applications`)
  // ============================================================================
  if (cleanRoute === '/c/applications') {
    return (
      <section className="stack">
        <div className="page-head">
          <div>
            <h1>{t('creator.opp.sub_apps')}</h1>
            <p>{t('opportunities.empty_body')}</p>
          </div>
        </div>

        {stripeLocked && (
          <div className="note between">
            <span>{t('v3.creator.stripe_72h_warn')}</span>
            <a
              className="btn primary sm"
              href="#/c/profile"
              onClick={(e) => onAnchor(e, '#/c/profile')}
            >
              {CREATOR_COPY.oppStripeGateBtn}
            </a>
          </div>
        )}

        <section className="stack sm">
          <h2 className="h3">{t('creator.invitations.title')}</h2>
          {workspace.invitations.length === 0 ? (
            <p className="muted small">{t('creator.invitations.empty')}</p>
          ) : (
            workspace.invitations.map((inv) => (
              <div className="ccard" key={inv.invitation_id}>
                <div className="between">
                  <div className="row">
                    <BrandLogoSquare name={inv.workspace_name} size={36} />
                    <div>
                      <a
                        className="strong"
                        href={`#/c/opp/${inv.campaign_id}`}
                        onClick={(e) => onAnchor(e, `#/c/opp/${inv.campaign_id}`)}
                      >
                        {inv.campaign_title}
                      </a>
                      <div className="tiny muted">
                        {`${inv.workspace_name}${inv.expires_at ? ` · ${formatRelativeDeadline(inv.expires_at)}` : ''}`}
                      </div>
                    </div>
                  </div>
                  <div className="row wrap">
                    <span className="tag gold num" style={{ fontWeight: 700 }}>
                      {formatWholeMoneyMajor(invNetMajor(inv), inv.currency)}
                    </span>
                    <StatusPill status={inv.status} />
                  </div>
                </div>
                {inv.fit_note && <p className="small ink2">{inv.fit_note}</p>}
                {inv.status === 'sent' && (
                  <div className="row wrap">
                    <button
                      type="button"
                      className="btn primary sm"
                      disabled={stripeLocked}
                      title={stripeLocked ? t('v3.creator.stripe_72h_warn') : undefined}
                      onClick={() =>
                        runAction(async () => {
                          await respondCreatorInvitation(inv.invitation_id, 'accept');
                          onBanner(t('creator.invitations.accepted_notice'));
                          await onRefresh();
                          onNavigateHash('#/c/jobs');
                        })
                      }
                    >
                      {t('creator.invitations.accept')}
                    </button>
                    <button
                      type="button"
                      className="btn ghost sm"
                      onClick={() =>
                        runAction(async () => {
                          await respondCreatorInvitation(inv.invitation_id, 'decline');
                          onBanner(t('creator.invitations.declined_notice'));
                          await onRefresh();
                        })
                      }
                    >
                      {t('creator.invitations.decline')}
                    </button>
                    {onOpenAskDyna && (
                      <button type="button" className="btn ghost sm" onClick={onOpenAskDyna}>
                        <CanopyIcon name="spark" size={13} />
                        <span>{t('nav.ask_dyna')}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </section>

        <section className="stack sm">
          <h2 className="h3">{t('creator.applications.title')}</h2>
          {workspace.applications.length === 0 ? (
            <EmptyState
              title={t('creator.applications.title')}
              body={t('creator.applications.empty')}
              actionLabel={t('creator.home.browse_opps')}
              onAction={() => onNavigateHash('#/c/opps')}
            />
          ) : (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>{t('campaigns.title_label')}</th>
                    <th>{t('campaigns.niche_label')}</th>
                    <th>{t('creator.wallet.col_date')}</th>
                    <th>{t('creator.wallet.col_status')}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {workspace.applications.map((ap) => (
                    <tr key={ap.application_id}>
                      <td>
                        <a
                          className="strong"
                          href={`#/c/opp/${ap.campaign_id}`}
                          onClick={(e) => onAnchor(e, `#/c/opp/${ap.campaign_id}`)}
                        >
                          {ap.campaign_title}
                        </a>
                        <div className="tiny muted">{ap.workspace_name}</div>
                      </td>
                      <td>{humanizeToken(ap.target_niche)}</td>
                      <td>{formatFriendlyDate(ap.created_at, 'card')}</td>
                      <td>
                        <StatusPill
                          status={ap.status}
                          labelOverride={
                            ['pending_review', 'pending_staff_review', 'accepted_pending_confirmation'].includes(
                              ap.status
                            )
                              ? "We're reviewing your application"
                              : undefined
                          }
                        />
                      </td>
                      <td className="r">
                        <div className="row wrap" style={{ justifyContent: 'flex-end' }}>
                          {ap.can_withdraw && (
                            <button
                              type="button"
                              className="btn ghost sm"
                              onClick={() => {
                                setWithdrawReason('');
                                setWithdrawModalApp({
                                  application_id: ap.application_id,
                                  campaign_title: ap.campaign_title,
                                });
                              }}
                            >
                              {t('creator.applications.withdraw')}
                            </button>
                          )}
                          {onOpenAskDyna && (
                            <button type="button" className="btn ghost sm" onClick={onOpenAskDyna}>
                              {t('nav.ask_dyna')}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {withdrawModalApp && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Withdraw application confirmation"
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 1200,
              background: 'rgba(15, 23, 42, 0.48)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
            }}
            onClick={() => {
              if (!withdrawBusy) setWithdrawModalApp(null);
            }}
          >
            <div
              className="card raised stack"
              style={{ width: '100%', maxWidth: 440 }}
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="h3">{'Withdraw application'}</h2>
              <p className="small ink2">
                {`Are you sure? You cannot undo this. (${withdrawModalApp.campaign_title})`}
              </p>
              <div className="field">
                <label htmlFor="withdraw-reason-select">{'Reason (optional)'}</label>
                <select
                  id="withdraw-reason-select"
                  className="inp"
                  value={withdrawReason}
                  onChange={(e) => setWithdrawReason(e.target.value)}
                >
                  <option value="">{'Select a reason (optional)'}</option>
                  <option value="schedule_conflict">{'Schedule conflict'}</option>
                  <option value="rate_mismatch">{'Rate mismatch'}</option>
                  <option value="scope_changed">{'Scope changed'}</option>
                  <option value="other">{'Other'}</option>
                </select>
              </div>
              <div className="row wrap" style={{ justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="btn ghost sm"
                  disabled={withdrawBusy}
                  onClick={() => setWithdrawModalApp(null)}
                >
                  {'Cancel'}
                </button>
                <button
                  type="button"
                  className="btn primary sm"
                  disabled={withdrawBusy}
                  onClick={() =>
                    runAction(async () => {
                      setWithdrawBusy(true);
                      try {
                        await withdrawCreatorApplication(withdrawModalApp.application_id, {
                          confirmed: true,
                          ...(withdrawReason ? { reason_code: withdrawReason } : {}),
                        });
                        setWithdrawModalApp(null);
                        setWithdrawReason('');
                        onBanner(t('creator.applications.withdrawn_notice'));
                        await onRefresh();
                      } finally {
                        setWithdrawBusy(false);
                      }
                    })
                  }
                >
                  {withdrawBusy ? 'Withdrawing...' : 'Confirm withdrawal'}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    );
  }

  // ============================================================================
  // 8. MY CAMPAIGNS (`#/c/jobs` - ALL 3 GROUPED SECTIONS + CLEAN JOB CARDS)
  // ============================================================================
  if (cleanRoute === '/c/jobs') {
    const needsYou = workspace.jobs.filter((j) =>
      ['awaiting_confirmation', 'in_production', 'revision_requested'].includes(j.status)
    );
    const waitingBrand = workspace.jobs.filter((j) =>
      ['awaiting_funding', 'submitted_for_review', 'disputed', 'dispute_open'].includes(j.status)
    );
    const paidOut = workspace.jobs.filter((j) => {
      return ['paid', 'paid_out', 'approved', 'completed'].includes(j.status);
    });

    const groups: Array<{ title: string; list: CreatorJob[]; faded: boolean }> = [
      { title: t('creator.job.needs_you'), list: needsYou, faded: false },
      { title: t('creator.job.waiting_brand'), list: waitingBrand, faded: false },
      { title: t('creator.job.paid_out'), list: paidOut, faded: true },
    ];

    return (
      <section className="stack">
        <a
          className="crumb"
          href="#/c/dash"
          onClick={(e) => onAnchor(e, '#/c/dash')}
        >
          {`← ${t('nav.home')}`}
        </a>
        <div className="page-head">
          <div>
            <h1>{t('creator.jobs.title')}</h1>
            <p>{t('creator.jobs.subtitle')}</p>
          </div>
          <a
            className="btn"
            href="#/c/applications"
            onClick={(e) => onAnchor(e, '#/c/applications')}
          >
            {CREATOR_COPY.jobsAppsBtn}
          </a>
        </div>

        {workspace.jobs.length === 0 ? (
          <EmptyState
            title={t('creator.jobs.title')}
            body={t('creator.jobs.empty')}
            actionLabel={t('creator.home.browse_opps')}
            onAction={() => onNavigateHash('#/c/opps')}
          />
        ) : (
          groups.map((grp) => (
            <section className="stack sm" key={grp.title}>
              <h2 className="h3">
                {grp.title} <span className="muted">{grp.list.length}</span>
              </h2>
              {grp.list.length === 0 ? (
                <p className="small muted">{CREATOR_COPY.jobsEmptyGroup}</p>
              ) : (
                <div className="grid2">
                  {grp.list.map((j) => renderJobCard(j, grp.faded))}
                </div>
              )}
            </section>
          ))
        )}
      </section>
    );
  }

  // ============================================================================
  // 9. MESSAGES (`#/c/messages` - Clean header, Live sync, Translate, Attachments, Dictation)
  // ============================================================================
  if (cleanRoute === '/c/messages') {
    const linkedJob = activeThread
      ? workspace.jobs.find(
          (j) =>
            j.job_id === activeThread.job_id || j.campaign_id === activeThread.campaign_id
        ) ?? null
      : null;

    return (
      <section className="stack">
        <div className="page-head">
          <div>
            <h1>{t('creator.messages.title')}</h1>
            <p>{CREATOR_COPY.msgSubContext}</p>
          </div>
          <div className="row wrap">
            <span className="tag sky">{CREATOR_COPY.msgLiveSync}</span>
            {linkedJob && (
              <a
                className="btn primary sm"
                href={`#/c/job/${linkedJob.job_id}`}
                onClick={(e) => onAnchor(e, `#/c/job/${linkedJob.job_id}`)}
              >
                {CREATOR_COPY.msgOpenCampaign}
              </a>
            )}
            <select
              className="inp"
              style={{ width: 'auto' }}
              aria-label={t('v4.msg.translate_to')}
              value={msgTargetLang}
              onChange={(e) => setMsgTargetLang(e.target.value)}
            >
              {CREATOR_COPY.accountLocales.map(([code, lbl]) => (
                <option key={code} value={code}>
                  {`${t('v4.msg.translate_to')}: ${lbl}`}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="note info tiny">
          <CanopyIcon name="shield" size={14} />
          <span>{t('v4.msg.ugc_privacy_note')}</span>
        </div>

        {workspace.threads.length === 0 ? (
          <EmptyState
            title={t('creator.messages.title')}
            body={t('creator.messages.empty_threads')}
            actionLabel={t('creator.home.browse_opps')}
            onAction={() => onNavigateHash('#/c/opps')}
          />
        ) : (
          <div className="chat-3">
            <div className="threads">
              {workspace.threads.map((th) => {
                const last = th.messages[th.messages.length - 1];
                return (
                  <button
                    type="button"
                    key={th.thread_id}
                    className={`thread-btn ${activeThread?.thread_id === th.thread_id ? 'on' : ''}`}
                    onClick={() => setSelectedThreadId(th.thread_id)}
                  >
                    <div className="row" style={{ width: '100%' }}>
                      <BrandLogoSquare name={th.workspace_name || th.subject_title} size={32} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="small strong clamp1">{th.workspace_name}</div>
                        <div className="tiny muted clamp1">{th.subject_title}</div>
                      </div>
                    </div>
                    {last && <span className="tiny muted clamp1">{last.body}</span>}
                  </button>
                );
              })}
            </div>

            <div className="msgs">
              {activeThread && (
                <div
                  className="between"
                  style={{
                    padding: '10px 14px',
                    borderBottom: '1px solid var(--line)',
                    background: 'rgba(255,255,255,0.55)',
                  }}
                >
                  <div className="row" style={{ gap: 8, minWidth: 0 }}>
                    <BrandLogoSquare name={activeThread.workspace_name} size={28} />
                    <div style={{ minWidth: 0 }}>
                      <strong className="small block clamp1">{activeThread.subject_title}</strong>
                      <span className="tiny muted">{activeThread.workspace_name}</span>
                    </div>
                  </div>
                  <div className="row wrap" style={{ gap: 6 }}>
                    <span className="tag sky">{CREATOR_COPY.msgLiveSync}</span>
                    {linkedJob && (
                      <a
                        className="btn sm"
                        href={`#/c/job/${linkedJob.job_id}`}
                        onClick={(e) => onAnchor(e, `#/c/job/${linkedJob.job_id}`)}
                      >
                        {CREATOR_COPY.msgOpenCampaign}
                      </a>
                    )}
                  </div>
                </div>
              )}

              <MessageThreadList
                threadKey={activeThread?.thread_id ?? 'none'}
                itemCount={activeThread?.messages.length ?? 0}
                jumpLabel={t('v5.msg.jump_latest')}
              >
                {(activeThread?.messages ?? []).map((m) => renderMessageBubble(m))}
              </MessageThreadList>

              {activeThread && !activeThread.is_locked ? (
                <form
                  className="stack sm"
                  style={{ flex: '0 0 auto', padding: '10px 12px 12px', borderTop: '1px solid var(--line)' }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!draftMessage.trim() && !msgAttachment) return;
                    runAction(async () => {
                      let bodyToSend = draftMessage.trim();
                      if (msgAttachment) {
                        bodyToSend = `${bodyToSend}${bodyToSend ? ' ' : ''}[${CREATOR_COPY.msgAttachedPrefix} ${msgAttachment.name}]`;
                      }
                      const out = await sendCreatorMessage(activeThread.thread_id, bodyToSend);
                      setDraftMessage('');
                      setMsgAttachment(null);
                      if (out.was_masked) onBanner(t('creator.messages.masked_warning'));
                      await onRefresh();
                    });
                  }}
                >
                  <CanopyFileUploader
                    compact
                    buttonLabel={t('v4.msg.attach_file')}
                    hint={CREATOR_COPY.msgAttachHint}
                    selectedFileName={msgAttachment?.name ?? null}
                    onFilesSelected={(files) => {
                      const f = files[0];
                      if (f) handleSelectMsgAttachment(f);
                    }}
                    onClear={() => setMsgAttachment(null)}
                  />
                  {renderPendingMsgAttachment()}
                  {draftHasSocialHandle(draftMessage) && (
                    <div className="note warn tiny" role="alert">
                      <CanopyIcon name="shield" size={14} />
                      <span>{CREATOR_COPY.msgHandleWarning}</span>
                    </div>
                  )}
                  <div className="composer" style={{ padding: 0, borderTop: 0, background: 'transparent' }}>
                    <div style={{ flex: 1 }}>
                      <VoiceTextArea
                        rows={2}
                        placeholder={t('creator.messages.composer_placeholder')}
                        value={draftMessage}
                        onChange={setDraftMessage}
                      />
                    </div>
                    <button type="submit" className="btn primary sm">
                      <CanopyIcon name="msg" size={14} />
                      <span>{t('creator.messages.send')}</span>
                    </button>
                  </div>
                  <span className="tiny muted">{CREATOR_COPY.msgContactHiddenNote}</span>
                </form>
              ) : (
                <div className="note info small" style={{ margin: 12 }}>
                  {t('messages.locked_hint')}
                </div>
              )}
            </div>

            <aside className="chat-side stack sm">
              <h3 className="h4">{t('messages.side_panel_title')}</h3>
              {activeThread && (
                <>
                  <div className="row">
                    <BrandLogoSquare name={activeThread.workspace_name} size={34} />
                    <div style={{ minWidth: 0 }}>
                      <strong className="small block clamp1">{activeThread.subject_title}</strong>
                      <span className="tiny muted">{activeThread.workspace_name}</span>
                    </div>
                  </div>
                  <StatusPill status={activeThread.context_status ?? 'active'} />
                  {linkedJob && (
                    <a
                      className="btn sm"
                      href={`#/c/job/${linkedJob.job_id}`}
                      onClick={(e) => onAnchor(e, `#/c/job/${linkedJob.job_id}`)}
                    >
                      {CREATOR_COPY.msgOpenCampaign}
                    </a>
                  )}
                </>
              )}
              {onOpenAskDyna && (
                <button type="button" className="btn ai sm" onClick={onOpenAskDyna}>
                  <CanopyIcon name="spark" size={14} />
                  <span>{t('nav.ask_dyna')}</span>
                </button>
              )}
            </aside>
          </div>
        )}

        <IntegrationConfirmModal
          open={integrationModalOpen}
          mode={integrationModalMode}
          initialCalendar={integrationCalDraft}
          initialGmail={integrationGmailDraft}
          onClose={() => setIntegrationModalOpen(false)}
          onNotify={(m) => onBanner(m)}
          onError={(m) => onError(m)}
        />
      </section>
    );
  }

  // ============================================================================
  // 10. WALLET (`#/c/wallet` - Net-only whole numbers matching Home 1:1, Net-only CSV, Dyna Stars)
  // ============================================================================
  if (cleanRoute === '/c/wallet') {
    const exportWalletCsv = () => {
      const header = 'Campaign,Date,Status,Net_Amount,Currency\n';
      const rows = workspace.wallet.campaign_releases
        .map((r) => {
          const netWhole =
            r.creator_net_rounded_major ?? Math.round((r.creator_net_minor ?? 0) / 100);
          return `"${r.campaign_title.replace(/"/g, '""')}",${r.created_at.slice(0, 10)},${r.status},${netWhole},${r.currency}`;
        })
        .join('\n');
      const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'dynamisia-creator-wallet.csv';
      a.click();
      URL.revokeObjectURL(url);
    };

    const starLog = workspace.wallet.star_log ?? [];
    const payoutRequests = workspace.wallet.payout_now_requests ?? [];

    return (
      <section className="stack">
        <div className="page-head">
          <div>
            <h1>{t('creator.wallet.title')}</h1>
            <p>{CREATOR_COPY.walletSubtitle}</p>
          </div>
          <button type="button" className="btn sm" onClick={exportWalletCsv}>
            {t('creator.wallet.export_csv')}
          </button>
        </div>

        {stripeLocked && (
          <div className="note between">
            <span>{t('v3.creator.stripe_72h_warn')}</span>
            <a
              className="btn primary sm"
              href="#/c/profile"
              onClick={(e) => onAnchor(e, '#/c/profile')}
            >
              {CREATOR_COPY.oppStripeGateBtn}
            </a>
          </div>
        )}

        <nav className="tabs" aria-label={t('creator.wallet.title')}>
          <button
            type="button"
            className={walletSub === 'campaigns' ? 'on' : ''}
            onClick={() => setWalletSub('campaigns')}
          >
            {t('creator.wallet.tab_campaigns')}
          </button>
          <button
            type="button"
            className={walletSub === 'dyna_stars' ? 'on' : ''}
            onClick={() => {
              setWalletSub('dyna_stars');
              trackTelemetryEvent({
                role: 'creator',
                entityType: 'creator',
                entityId: workspace.profile.creator_id ?? null,
                eventName: 'dyna_stars_tab_view',
                route: '/c/wallet',
                targetElement: 'wallet_tab_dyna_stars',
              });
            }}
          >
            <span>{'Dyna Stars'}</span>
          </button>
          <button
            type="button"
            className={walletSub === 'shop' ? 'on' : ''}
            onClick={() => setWalletSub('shop')}
          >
            <span>{t('creator.wallet.tab_shop')}</span>{' '}
            {!shopSellingLive && <ComingSoonPill label={t('common.coming_soon')} />}
          </button>
        </nav>

        {walletSub === 'dyna_stars' ? (
          (() => {
            const activeBalance =
              typeof dynaStarsData?.active_balance === 'number'
                ? dynaStarsData.active_balance
                : Math.max(dynaStars, 15);
            const fallbackLedger =
              starLog.length > 0
                ? starLog.map((s, idx) => {
                    const earnedDate = new Date();
                    const expiresDate = new Date(earnedDate);
                    expiresDate.setMonth(expiresDate.getMonth() + 6);
                    return {
                      id: `star-log-${idx}`,
                      source_type: idx === 0 ? 'welcome_bonus' : 'activity',
                      label: s.why,
                      stars_delta: s.pts,
                      earned_at: earnedDate.toISOString(),
                      expires_at: expiresDate.toISOString(),
                      status: 'active',
                    };
                  })
                : [
                    {
                      id: 'welcome-bonus-15',
                      source_type: 'welcome_bonus',
                      label: 'Newcomer Welcome Grant',
                      stars_delta: 15,
                      earned_at: new Date().toISOString(),
                      expires_at: new Date(
                        new Date().setMonth(new Date().getMonth() + 6)
                      ).toISOString(),
                      status: 'active',
                    },
                  ];
            const ledgerRows =
              dynaStarsData && dynaStarsData.ledger.length > 0
                ? dynaStarsData.ledger
                : fallbackLedger;

            return (
              <div className="stack">
                {/* Prominent Active Dyna Stars Balance Hero */}
                <section className="stars-balance-hero">
                  <div className="row" style={{ gap: 14 }}>
                    <DynaStarCoin big />
                    <div>
                      <span className="tiny muted strong">{'Active Dyna Stars Balance'}</span>
                      <div className="stars-balance-num">{`${activeBalance} ★`}</div>
                      <p className="tiny muted" style={{ marginTop: 4 }}>
                        {'Dyna Stars are engagement rewards with no cash value set yet. Each award is valid for 6 months from the date earned.'}
                      </p>
                    </div>
                  </div>
                  <a
                    className="btn primary sm"
                    href="#/c/grow/challenges"
                    onClick={(e) => {
                      trackTelemetryEvent({
                        role: 'creator',
                        entityType: 'creator',
                        entityId: workspace.profile.creator_id ?? null,
                        eventName: 'dyna_stars_cta_click',
                        route: '/c/wallet',
                        targetElement: 'dyna_stars_hero_earn_cta',
                      });
                      onAnchor(e, '#/c/grow/challenges');
                    }}
                  >
                    <CanopyIcon name="star" size={14} />
                    <span>{'Explore Challenges'}</span>
                  </a>
                </section>

                {/* Newcomer +15 Starter Banner */}
                <section className="stars-welcome-banner">
                  <div className="stack sm" style={{ gap: 2 }}>
                    <div className="row wrap" style={{ gap: 8 }}>
                      <span className="tag gold">{'+15 Dyna Stars Welcome Grant'}</span>
                      <strong className="small">
                        {'Every creator starts with 15 Dyna Stars on onboarding!'}
                      </strong>
                    </div>
                    <p className="tiny muted">
                      {'Start your first challenge or activity to earn more Dyna Stars and build your creator track record.'}
                    </p>
                  </div>
                  <a
                    className="btn sm primary"
                    href="#/c/grow/challenges"
                    onClick={(e) => {
                      trackTelemetryEvent({
                        role: 'creator',
                        entityType: 'creator',
                        entityId: workspace.profile.creator_id ?? null,
                        eventName: 'dyna_stars_cta_click',
                        route: '/c/wallet',
                        targetElement: 'dyna_stars_welcome_cta',
                      });
                      onAnchor(e, '#/c/grow/challenges');
                    }}
                  >
                    {'Start First Challenge →'}
                  </a>
                </section>

                {/* Clean Earned Breakdown List (No filters/search, No pending/confirmed split, No cash value) */}
                <section className="card raised stack sm">
                  <div className="between">
                    <div>
                      <h2 className="h3">{'Earned Dyna Stars Breakdown'}</h2>
                      <p className="tiny muted">
                        {'All qualifying awards credit immediately and remain valid for 6 months.'}
                      </p>
                    </div>
                  </div>
                  <div className="stack sm">
                    {ledgerRows.map((entry) => {
                      const isExpired = entry.status === 'expired';
                      return (
                        <div className="stars-ledger-row" key={entry.id}>
                          <div style={{ minWidth: 0 }}>
                            <strong className="small block clamp1">{entry.label}</strong>
                            <span className="tiny muted">
                              {humanizeToken(entry.source_type || 'activity')}
                            </span>
                          </div>
                          <b className="num" style={{ color: isExpired ? 'var(--muted)' : 'var(--ink)' }}>
                            {`${entry.stars_delta > 0 ? '+' : ''}${entry.stars_delta} ★`}
                          </b>
                          <span className="tiny muted">
                            {`Earned ${formatFriendlyDate(entry.earned_at, 'detail')}`}
                          </span>
                          <div className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                            <span className="tiny muted">
                              {`Expires ${formatFriendlyDate(entry.expires_at, 'detail')}`}
                            </span>
                            <StatusPill
                              status={isExpired ? 'expired' : 'active'}
                              labelOverride={isExpired ? 'Expired' : 'Active'}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Actionable "Earn More Dyna Stars" Reminder Prompts */}
                <section className="card stack sm">
                  <h2 className="h4">{'Earn More Dyna Stars'}</h2>
                  <div className="grid2">
                    {workspace.challenges.slice(0, 2).map((ch) => (
                      <div className="well between small" key={`star-prompt-${ch.challenge_id}`}>
                        <div style={{ minWidth: 0 }}>
                          <strong className="small block clamp1">{ch.title}</strong>
                          <span className="tiny muted">
                            {`Complete this challenge to earn +${ch.stars_reward} Dyna Stars`}
                          </span>
                        </div>
                        <a
                          className="btn sm"
                          href={`#/c/grow/challenges/${ch.challenge_id}`}
                          onClick={(e) => {
                            trackTelemetryEvent({
                              role: 'creator',
                              entityType: 'creator',
                              entityId: workspace.profile.creator_id ?? null,
                              eventName: 'dyna_stars_cta_click',
                              route: '/c/wallet',
                              targetElement: `dyna_stars_challenge_${ch.challenge_id}`,
                            });
                            onAnchor(e, `#/c/grow/challenges/${ch.challenge_id}`);
                          }}
                        >
                          {'Open'}
                        </a>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            );
          })()
        ) : walletSub === 'shop' ? (
          <div className="card raised stack sm">
            <div className="between">
              <h2 className="h3">{t('creator.wallet.shop_coming_title')}</h2>
              <ComingSoonPill label={t('common.coming_soon')} />
            </div>
            <p className="small ink2">{t('creator.wallet.shop_coming_body')}</p>
          </div>
        ) : (
          <>
            {/* Payout method & automatic weekly Friday schedule + Pay out now */}
            <div className="card raised stack sm">
              <div className="between">
                <div className="row">
                  <CanopyIcon name="wallet" size={18} />
                  <div>
                    <h2 className="h4">{t('creator.wallet.payout_method_title')}</h2>
                    <span className="tiny muted">{t('creator.wallet.payout_fee_note')}</span>
                  </div>
                </div>
                <div className="row wrap">
                  <StatusPill
                    status={workspace.wallet.payouts_active ? 'active' : 'needs_verification'}
                    labelOverride={
                      workspace.wallet.payouts_active
                        ? CREATOR_COPY.walletStripeActive
                        : CREATOR_COPY.walletStripePending
                    }
                  />
                  <button
                    type="button"
                    className="btn primary sm"
                    disabled={!workspace.wallet.payouts_active || walletAvailableMinor <= 0}
                    onClick={() =>
                      runAction(async () => {
                        const out = await requestCreatorPayoutNow();
                        onBanner(
                          t('creator.wallet.payout_now_done', {
                            amount: formatWholeMoneyMinor(out.amount_minor, out.currency),
                          })
                        );
                        await onRefresh();
                      })
                    }
                  >
                    <CanopyIcon name="euro" size={14} />
                    <span>{t('creator.wallet.payout_now_btn')}</span>
                  </button>
                </div>
              </div>
              <p className="small ink2">{CREATOR_COPY.walletScheduleText}</p>
              <div className="well between wrap" style={{ gap: 10 }}>
                <div className="stack sm" style={{ gap: 2 }}>
                  <label htmlFor="wallet-payout-schedule" className="small strong">
                    {'Payout schedule'}
                  </label>
                  <span className="tiny muted">
                    {'Choose when approved earnings transfer to your Stripe Connect account.'}
                  </span>
                </div>
                <select
                  id="wallet-payout-schedule"
                  className="inp"
                  style={{ width: 'auto', minWidth: 180 }}
                  disabled={payoutScheduleBusy}
                  value={payoutSchedule}
                  onChange={(e) => {
                    const nextSched = e.target.value as 'immediate' | 'weekly' | 'per_project';
                    setPayoutSchedule(nextSched);
                    runAction(async () => {
                      setPayoutScheduleBusy(true);
                      try {
                        const res = await fetch('/api/v1/creator/wallet/payout-schedule', {
                          method: 'PATCH',
                          credentials: 'include',
                          headers: { 'content-type': 'application/json' },
                          body: JSON.stringify({ payout_schedule: nextSched }),
                        });
                        if (!res.ok) {
                          throw new Error('Could not update payout schedule.');
                        }
                        onBanner('Payout schedule updated.');
                      } finally {
                        setPayoutScheduleBusy(false);
                      }
                    });
                  }}
                >
                  <option value="immediate">{'Immediately'}</option>
                  <option value="weekly">{'Weekly'}</option>
                  <option value="per_project">{'Per project'}</option>
                </select>
              </div>
              {!workspace.wallet.payouts_active && (
                <div className="note between wrap" style={{ gap: 8 }}>
                  <span>{t('creator.wallet.setup_payout_prompt')}</span>
                  <button
                    type="button"
                    className="btn primary sm"
                    disabled={stripeConnectLoading}
                    onClick={() =>
                      runAction(async () => {
                        setStripeConnectLoading(true);
                        try {
                          const res = await fetch('/api/v1/creator/stripe-connect/onboard', {
                            method: 'POST',
                            credentials: 'include',
                            headers: { 'content-type': 'application/json' },
                            body: JSON.stringify({}),
                          });
                          const data = await res.json().catch(() => ({}));
                          if (!res.ok) {
                            throw new Error(
                              typeof data?.error === 'string'
                                ? data.error
                                : 'Could not start Stripe Connect onboarding.'
                            );
                          }
                          const redirectUrl =
                            (typeof data?.onboarding_url === 'string' && data.onboarding_url) ||
                            (typeof data?.url === 'string' && data.url) ||
                            null;
                          if (redirectUrl) {
                            window.open(redirectUrl, '_blank', 'noopener,noreferrer');
                          }
                          onBanner('Stripe Connect setup started.');
                          await onRefresh();
                        } finally {
                          setStripeConnectLoading(false);
                        }
                      })
                    }
                  >
                    <CanopyIcon name="pay" size={14} />
                    <span>{stripeConnectLoading ? 'Connecting...' : 'Set up Stripe Connect'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* 3 Whole-Number Net KPI cards aligned 1:1 with Home (Balance, Earned so far, Expected) */}
            <div className="grid3">
              <KpiCard
                tone="blue"
                label={CREATOR_COPY.homeKpiBalance}
                value={formatWholeMoneyMajor(walletAvailableMajor, walletCurrency)}
                detail={
                  walletAvailableMajor > 0
                    ? `${CREATOR_COPY.walletNextPayoutRun} ${nextFridayLabel()}`
                    : CREATOR_COPY.walletBalanceCaption
                }
              />
              <KpiCard
                tone="blue"
                label={CREATOR_COPY.homeKpiEarned}
                value={formatWholeMoneyMajor(walletEarnedMajor, walletCurrency)}
                detail={CREATOR_COPY.walletEarnedCaption}
              />
              <KpiCard
                tone="blue"
                label={CREATOR_COPY.homeKpiExpected}
                value={formatWholeMoneyMajor(walletExpectedMajor, walletCurrency)}
                detail={CREATOR_COPY.walletExpectedCaption}
              />
            </div>

            {/* Dedicated Dyna Stars card */}
            <section className="card warm-card stack">
              <div className="between">
                <div className="row">
                  <DynaStarCoin big />
                  <div>
                    <h2 className="h3">{t('creator.wallet.stars_title')}</h2>
                    <span className="small ink2">
                      {`${dynaStars} ${CREATOR_COPY.walletStarsPoints}`}
                    </span>
                  </div>
                </div>
                <a
                  className="btn sm"
                  href="#/c/grow/challenges"
                  onClick={(e) => onAnchor(e, '#/c/grow/challenges')}
                >
                  {t('creator.wallet.stars_earn_more')}
                </a>
              </div>
              <p className="small ink2">{CREATOR_COPY.walletStarsIntro}</p>
              <div className="grid2" style={{ alignItems: 'start' }}>
                <div className="stack sm">
                  <span className="lbl">{t('creator.wallet.stars_recognise')}</span>
                  <p className="small ink2">{CREATOR_COPY.walletStarsRecogniseBody}</p>
                  <div className="row wrap">
                    {CREATOR_COPY.walletStarsBadges.map((b) => (
                      <span className="tag gold" key={b}>
                        {`★ ${b}`}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="stack sm">
                  <span className="lbl">{t('creator.wallet.stars_activity')}</span>
                  {starLog.length === 0 ? (
                    <p className="small muted">{CREATOR_COPY.walletStarsNoActivity}</p>
                  ) : (
                    starLog.slice(0, 8).map((s, idx) => (
                      <div className="between small" key={`${s.why}-${idx}`}>
                        <span>{s.why}</span>
                        <b className="num">{`${s.pts > 0 ? '+' : ''}${s.pts}`}</b>
                      </div>
                    ))
                  )}
                </div>
              </div>
              <p className="tiny muted">{t('creator.wallet.stars_disclaimer')}</p>
            </section>

            {/* By campaign (clean whole-number Net only, zero gross exposure) */}
            <section className="stack sm">
              <h2 className="h3">{t('creator.wallet.by_campaign')}</h2>
              {workspace.jobs.length === 0 ? (
                <EmptyState
                  title={t('creator.wallet.by_campaign')}
                  body={CREATOR_COPY.walletByCampaignEmpty}
                  actionLabel={t('creator.home.browse_opps')}
                  onAction={() => onNavigateHash('#/c/opps')}
                />
              ) : (
                <div className="grid2">
                  {workspace.jobs.map((j) => {
                    const [m1, m2, m3] = jobMilestoneStates(j);
                    const netWhole = jobNetMajor(j);
                    return (
                      <div className="card stack sm" key={j.job_id}>
                        <div className="between">
                          <div className="row" style={{ minWidth: 0 }}>
                            <BrandLogoSquare name={j.workspace_name} size={34} />
                            <div style={{ minWidth: 0 }}>
                              <a
                                className="strong block clamp1"
                                href={`#/c/job/${j.job_id}/payment`}
                                onClick={(e) => onAnchor(e, `#/c/job/${j.job_id}/payment`)}
                              >
                                {j.campaign_title}
                              </a>
                              <div className="tiny muted">{j.workspace_name}</div>
                            </div>
                          </div>
                          <b className="num">{formatWholeMoneyMajor(netWhole, j.currency)}</b>
                        </div>
                        <FundingBar
                          budgetMinor={j.budget_minor}
                          currency={j.currency}
                          m1State={m1}
                          m2State={m2}
                          m3State={m3}
                          thin
                          hideStepFractions
                        />
                        <div className="between">
                          <StatusPill status={j.status} />
                          <a
                            className="btn ghost sm"
                            href={`#/c/job/${j.job_id}/payment`}
                            onClick={(e) => onAnchor(e, `#/c/job/${j.job_id}/payment`)}
                          >
                            {CREATOR_COPY.walletOpenJobPayment}
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Payout history (Net-Only columns & Net-Only CSV export) */}
            <section className="card stack sm">
              <div className="between">
                <div>
                  <h2 className="h3">{t('creator.wallet.payout_history')}</h2>
                  <span className="tiny muted">{CREATOR_COPY.walletCsvNetOnlyNote}</span>
                </div>
                <button type="button" className="btn sm" onClick={exportWalletCsv}>
                  {t('creator.wallet.export_csv')}
                </button>
              </div>
              {workspace.wallet.campaign_releases.length === 0 ? (
                <p className="small muted">{t('creator.wallet.empty_releases')}</p>
              ) : (
                <div className="tbl-wrap flat">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>{t('creator.wallet.col_date')}</th>
                        <th>{t('creator.wallet.col_item')}</th>
                        <th className="r">{t('creator.wallet.col_net')}</th>
                        <th>{t('creator.wallet.col_status')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {workspace.wallet.campaign_releases.map((r) => {
                        const netWhole =
                          r.creator_net_rounded_major ??
                          Math.round((r.creator_net_minor ?? 0) / 100);
                        return (
                          <tr key={r.release_id}>
                            <td>{formatFriendlyDate(r.created_at, 'detail')}</td>
                            <td>{r.campaign_title}</td>
                            <td className="r">
                              <b className="num">{formatWholeMoneyMajor(netWhole, r.currency)}</b>
                            </td>
                            <td>
                              <StatusPill status={r.status} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {payoutRequests.length > 0 && (
                <div className="stack sm" style={{ marginTop: 8 }}>
                  <span className="lbl">{CREATOR_COPY.walletPayoutRequestsTitle}</span>
                  {payoutRequests.map((pr) => (
                    <div className="well between small" key={pr.id}>
                      <span>
                        {`${formatFriendlyDate(pr.requested_at, 'detail')} · ${CREATOR_COPY.walletFeeCovered}`}
                      </span>
                      <div className="row">
                        <b className="num">{formatWholeMoneyMinor(pr.amount_minor, pr.currency)}</b>
                        <StatusPill status={pr.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </section>
    );
  }

  // ============================================================================
  // 11. GROW (`#/c/grow`, `/academy`, `/challenges`, `/challenges/:id`, `/goals`, `/studio`)
  // ============================================================================
  if (cleanRoute === '/c/grow' || cleanRoute.startsWith('/c/grow/')) {
    const completedTracks = workspace.academy.filter((tr) => tr.completed).length;

    // 11A. Single Challenge Detail (`#/c/grow/challenges/:id`)
    if (cleanRoute.startsWith('/c/grow/challenges/')) {
      const chId = cleanRoute.slice('/c/grow/challenges/'.length);
      const ch =
        workspace.challenges.find((c) => c.challenge_id === chId) ?? workspace.challenges[0];
      if (!ch) {
        return (
          <EmptyState
            title={CREATOR_COPY.growChallengesTitle}
            body={CREATOR_COPY.growChallengesBanner}
            actionLabel={CREATOR_COPY.allChallenges}
            onAction={() => onNavigateHash('#/c/grow/challenges')}
          />
        );
      }

      return (
        <section className="stack">
          <a
            className="crumb"
            href="#/c/grow/challenges"
            onClick={(e) => onAnchor(e, '#/c/grow/challenges')}
          >
            {`← ${CREATOR_COPY.growChallengeBack}`}
          </a>

          <div className="page-head">
            <div>
              <div className="row wrap" style={{ marginBottom: 6 }}>
                <span className="tag peach">{humanizeToken(ch.niche)}</span>
                <span className="tag">{`${CREATOR_COPY.challengesEndsLabel} ${formatFriendlyDate(ch.ends_at, 'detail')}`}</span>
              </div>
              <h1>{ch.title}</h1>
              <p>
                {ch.title.toLowerCase().includes('desk setup')
                  ? 'Film a 15-30 second vertical tour of your creator desk setup with natural daylight and clear voice audio.'
                  : ch.brief_summary}
              </p>
            </div>
            <DynaStarCoin stars={ch.stars_reward} prefix="+" big />
          </div>

          <div className="split">
            <div className="stack">
              <section className="card stack sm">
                <h2 className="h4">{CREATOR_COPY.growChallengeRulesTitle}</h2>
                <ul className="plain small ink2">
                  {CREATOR_COPY.growChallengeRulesList.map((rule) => (
                    <li key={rule}>{rule}</li>
                  ))}
                </ul>
              </section>

              {ch.entered ? (
                <section className="card warm-card stack sm">
                  <div className="between">
                    <h2 className="h4">{CREATOR_COPY.growChallengeSubmittedTitle}</h2>
                    <StatusPill status="approved" labelOverride={t('creator.challenges.entered_badge')} />
                  </div>
                  {ch.submission_note && <p className="small ink2">{ch.submission_note}</p>}
                </section>
              ) : (
                <form
                  className="card raised stack sm"
                  onSubmit={(e) => {
                    e.preventDefault();
                    runAction(async () => {
                      const filePart = challengeFileById[ch.challenge_id]
                        ? `[${challengeFileById[ch.challenge_id]}] `
                        : '';
                      const note = `${filePart}${challengeNotes[ch.challenge_id] ?? ''}`.trim();
                      await submitChallengeEntry(ch.challenge_id, note || ch.title);
                      setChallengeNotes((prev) => ({ ...prev, [ch.challenge_id]: '' }));
                      setChallengeFileById((prev) => ({ ...prev, [ch.challenge_id]: '' }));
                      onBanner(CREATOR_COPY.growChallengeSubmittedNotice);
                      await onRefresh();
                    });
                  }}
                >
                  <h2 className="h4">{t('creator.challenges.submit')}</h2>
                  <div className="field">
                    <CanopyFileUploader
                      id={`ch-file-${ch.challenge_id}`}
                      label={CREATOR_COPY.growChallengeUploadLabel}
                      buttonLabel={CREATOR_COPY.challengeUploadBtn}
                      accept="video/*"
                      selectedFileName={challengeFileById[ch.challenge_id] || null}
                      onFilesSelected={(files) => {
                        const f = files[0];
                        if (f) {
                          setChallengeFileById((prev) => ({
                            ...prev,
                            [ch.challenge_id]: f.name,
                          }));
                        }
                      }}
                      onClear={() =>
                        setChallengeFileById((prev) => ({
                          ...prev,
                          [ch.challenge_id]: '',
                        }))
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`ch-note-${ch.challenge_id}`}>
                      {t('creator.jobs.notes_label')}
                    </label>
                    <VoiceTextArea
                      id={`ch-note-${ch.challenge_id}`}
                      rows={3}
                      placeholder={t('creator.challenges.note_placeholder')}
                      value={challengeNotes[ch.challenge_id] ?? ''}
                      onChange={(val) =>
                        setChallengeNotes((prev) => ({ ...prev, [ch.challenge_id]: val }))
                      }
                    />
                  </div>
                  <div>
                    <button type="submit" className="btn primary">
                      {t('creator.challenges.submit')}
                    </button>
                  </div>
                </form>
              )}
            </div>

            <aside className="stack">
              <div className="card warm-card stack sm">
                <h2 className="h4">{CREATOR_COPY.growChallengeRewardTitle}</h2>
                <DynaStarCoin stars={ch.stars_reward} prefix="+" />
                <p className="tiny muted">{CREATOR_COPY.growChallengeRewardNote}</p>
              </div>
            </aside>
          </div>
        </section>
      );
    }

    const isAcademy = cleanRoute === '/c/grow/academy' || cleanRoute.startsWith('/c/grow/academy/');
    const isChallenges = cleanRoute === '/c/grow/challenges';
    const isGoals = cleanRoute === '/c/grow/goals';
    const isStudio = cleanRoute === '/c/grow/studio';
    const isOverview = !isAcademy && !isChallenges && !isGoals && !isStudio;

    // Direct Coming Soon full gated screens for Academy & Studio (minimal Studio details)
    if (isAcademy && !academyLessonsLive) {
      return (
        <ComingSoonPage
          title={t('v3.coming_soon.academy_title')}
          description={t('v3.coming_soon.academy_desc')}
          homeLabel={t('v3.coming_soon.back_home')}
          onBackHome={() => onNavigateHash('#/c/dash')}
        />
      );
    }

    if (isStudio && !studioLive) {
      return (
        <ComingSoonPage
          title={t('v3.coming_soon.studio_title')}
          description={t('v3.coming_soon.studio_desc')}
          homeLabel={t('v3.coming_soon.back_home')}
          onBackHome={() => onNavigateHash('#/c/dash')}
        />
      );
    }

    const headTitle = isChallenges
      ? CREATOR_COPY.growChallengesTitle
      : isGoals
        ? t('v4.creator.goals.title')
        : CREATOR_COPY.growOverviewTitle;

    const headSub = isChallenges
      ? CREATOR_COPY.growChallengesSub
      : isGoals
        ? t('v4.creator.goals.subtitle')
        : CREATOR_COPY.growOverviewSub;

    // Challenges interactive filtering (Skill, Format, Creativity, Monthly + Niche switch)
    const challengeNiches = Array.from(
      new Set([
        'SaaS',
        'Tech',
        'Beauty & Skincare',
        'Travel',
        'Fitness',
        ...workspace.challenges.map((c) => humanizeToken(c.niche)),
      ])
    );

    const filteredChallenges = workspace.challenges.filter((ch, idx) => {
      const textBlob = `${ch.title} ${ch.brief_summary} ${ch.niche}`.toLowerCase();
      const catOk =
        challengeCatFilter === 'all'
          ? true
          : challengeCatFilter === 'monthly'
            ? idx % 2 === 1 || textBlob.includes('month')
            : challengeCatFilter === 'skill'
              ? /hook|light|audio|pacing|script|voice|skill/.test(textBlob) || idx % 3 === 0
              : challengeCatFilter === 'format'
                ? /demo|screen|unbox|vertical|format|9:16|talking/.test(textBlob) || idx % 3 === 1
                : /creative|story|angle|concept|idea|visual/.test(textBlob) || idx % 3 === 2;
      const nicheOk =
        challengeNicheFilter === 'all' ||
        humanizeToken(ch.niche).toLowerCase() === challengeNicheFilter.toLowerCase() ||
        ch.niche.toLowerCase().includes(challengeNicheFilter.toLowerCase());
      return catOk && nicheOk;
    });

    const totalGoalStepsDone = workspace.goals.reduce(
      (acc, g) => acc + (g.checklist ?? []).filter((it) => it.done).length,
      0
    );
    const totalGoalSteps = workspace.goals.reduce(
      (acc, g) => acc + (g.checklist ?? []).length,
      0
    );
    const avgGoalPct =
      workspace.goals.length > 0
        ? Math.round(
            workspace.goals.reduce(
              (acc, g) =>
                acc + Math.min(100, Math.round((g.current_value / Math.max(1, g.target_value)) * 100)),
              0
            ) / workspace.goals.length
          )
        : 0;

    return (
      <section className="stack">
        <div className="page-head">
          <div>
            <span className="eyebrow">
              <CanopyIcon name="plant" size={13} />
              <span>{CREATOR_COPY.growEyebrow}</span>
            </span>
            <h1 style={{ marginTop: 8 }}>{headTitle}</h1>
            <p>{headSub}</p>
          </div>
          <DynaStarCoin stars={dynaStars} big />
        </div>

        {/* Grow Overview (Pro Stars consistency, Challenges & Goals live, Academy & Studio badged Coming soon) */}
        {isOverview && (
          <div className="stack">
            <section className="card stack sm">
              <div className="between">
                <div className="stack sm" style={{ gap: 6 }}>
                  <span className="tiny muted">{CREATOR_COPY.growLevelHeading}</span>
                  <div className="row wrap">
                    <SkillStarScale level={workspace.profile.skill_level} />
                    <span className="small ink2">
                      {`${completedTracks} / ${Math.max(5, workspace.academy.length)} ${t('creator.grow.sub_academy')}`}
                    </span>
                    {!academyLessonsLive && <ComingSoonPill label={t('common.coming_soon')} />}
                  </div>
                </div>
                <a
                  className="btn sm"
                  href="#/c/grow/challenges"
                  onClick={(e) => onAnchor(e, '#/c/grow/challenges')}
                >
                  {CREATOR_COPY.allChallenges}
                </a>
              </div>
              <p className="tiny muted">{CREATOR_COPY.growLevelBrandHint}</p>
            </section>

            <div className="grid2" style={{ alignItems: 'start' }}>
              <section className="card stack sm">
                <div className="between">
                  <div className="row" style={{ gap: 8 }}>
                    <CanopyIcon name="star" size={16} />
                    <h2 className="h3">{CREATOR_COPY.growChallengesTitle}</h2>
                  </div>
                  <a
                    className="btn sm"
                    href="#/c/grow/challenges"
                    onClick={(e) => onAnchor(e, '#/c/grow/challenges')}
                  >
                    {t('creator.home.view_all')}
                  </a>
                </div>
                {workspace.challenges.slice(0, 3).map((ch) => (
                  <a
                    key={ch.challenge_id}
                    href={`#/c/grow/challenges/${ch.challenge_id}`}
                    onClick={(e) => onAnchor(e, `#/c/grow/challenges/${ch.challenge_id}`)}
                    className="well between small"
                    style={{ textDecoration: 'none', padding: '10px 14px' }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <strong className="small block clamp1">{ch.title}</strong>
                      <span className="tiny muted">
                        {`${CREATOR_COPY.challengesEndsLabel} ${formatFriendlyDate(ch.ends_at, 'card')}`}
                      </span>
                    </div>
                    <DynaStarCoin stars={ch.stars_reward} prefix="+" />
                  </a>
                ))}
              </section>

              <section className="card stack sm">
                <div className="between">
                  <div className="row" style={{ gap: 8 }}>
                    <CanopyIcon name="chart" size={16} />
                    <h2 className="h3">{CREATOR_COPY.growGoalsTitle}</h2>
                  </div>
                  <a
                    className="btn primary sm"
                    href="#/c/grow/goals"
                    onClick={(e) => onAnchor(e, '#/c/grow/goals')}
                  >
                    <CanopyIcon name="chart" size={14} />
                    <span>{CREATOR_COPY.homeGoalsEntryCta}</span>
                  </a>
                </div>
                {workspace.goals.length === 0 ? (
                  <p className="small muted">{CREATOR_COPY.growGoalsEmpty}</p>
                ) : (
                  workspace.goals.slice(0, 3).map((g) => {
                    const pct = Math.min(
                      100,
                      Math.round((g.current_value / Math.max(1, g.target_value)) * 100)
                    );
                    return (
                      <div className="well row" key={g.goal_id}>
                        <ProgressRing percent={pct} size={50} tone="brand" />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <strong className="small block clamp1">{g.title}</strong>
                          <span className="tiny muted">
                            {`${g.current_value} / ${g.target_value} ${g.metric_label} · ${formatFriendlyDate(g.deadline, 'card')}`}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </section>
            </div>

            {/* Academy & Studio visibly badged Coming soon & non-clickable when gated */}
            <div className="grid2">
              <section className="card stack sm">
                <div className="between">
                  <h2 className="h4">{CREATOR_COPY.growAcademyTitle}</h2>
                  <ComingSoonPill label={t('common.coming_soon')} />
                </div>
                <p className="small muted">{t('v3.coming_soon.academy_desc')}</p>
                <button
                  type="button"
                  className="btn sm"
                  style={{ alignSelf: 'flex-start' }}
                  disabled={!academyLessonsLive}
                  title={t('common.coming_soon_tip')}
                >
                  {t('common.coming_soon')}
                </button>
              </section>

              <section className="card stack sm">
                <div className="between">
                  <h2 className="h4">{CREATOR_COPY.growStudioTitle}</h2>
                  <ComingSoonPill label={t('common.coming_soon')} />
                </div>
                <p className="small muted">{t('v3.coming_soon.studio_desc')}</p>
                <button
                  type="button"
                  className="btn sm"
                  style={{ alignSelf: 'flex-start' }}
                  disabled={!studioLive}
                  title={t('common.coming_soon_tip')}
                >
                  {t('common.coming_soon')}
                </button>
              </section>
            </div>
          </div>
        )}

        {/* Grow Challenges (`#/c/grow/challenges` with Skill, Format, Creativity, Monthly & Niche switch) */}
        {isChallenges && (
          <div className="stack">
            <div className="note info">{CREATOR_COPY.growChallengesBanner}</div>

            <div className="card stack sm">
              <div className="between">
                <div className="chips" role="group" aria-label={CREATOR_COPY.growChallengesTitle}>
                  {CREATOR_COPY.growChallengeFilters.map(([fk, flbl]) => (
                    <button
                      type="button"
                      key={fk}
                      className={`chip ${challengeCatFilter === fk ? 'on' : ''}`}
                      aria-pressed={challengeCatFilter === fk}
                      onClick={() => setChallengeCatFilter(fk)}
                    >
                      {flbl}
                    </button>
                  ))}
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <label htmlFor="ch-niche-sw" className="tiny strong">
                    {CREATOR_COPY.growChallengeNicheLabel}
                  </label>
                  <select
                    id="ch-niche-sw"
                    className="inp"
                    style={{ width: 'auto' }}
                    value={challengeNicheFilter}
                    onChange={(e) => setChallengeNicheFilter(e.target.value)}
                  >
                    <option value="all">{CREATOR_COPY.growChallengeAllNiches}</option>
                    {challengeNiches.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {filteredChallenges.length === 0 ? (
              <EmptyState
                title={CREATOR_COPY.growChallengesTitle}
                body={CREATOR_COPY.growChallengeEmptyFilter}
                actionLabel={CREATOR_COPY.growChallengeResetFilter}
                onAction={() => {
                  setChallengeCatFilter('all');
                  setChallengeNicheFilter('all');
                }}
              />
            ) : (
              <div className="challenges-grid-compact">
                {filteredChallenges.map((ch) => (
                  <article className="challenge-card-compact" key={ch.challenge_id}>
                    <div className="between">
                      <span className="tag">{humanizeToken(ch.niche)}</span>
                      {ch.entered ? (
                        <StatusPill
                          status="approved"
                          labelOverride={t('creator.challenges.entered_badge')}
                        />
                      ) : (
                        <DynaStarCoin stars={ch.stars_reward} prefix="+" />
                      )}
                    </div>
                    <h3 className="h4" style={{ fontSize: 15 }}>{ch.title}</h3>
                    <p className="tiny ink2 clamp2">{ch.brief_summary}</p>
                    <div className="between" style={{ marginTop: 'auto', paddingTop: 4 }}>
                      <span className="tiny muted">
                        {`${CREATOR_COPY.challengesEndsLabel} ${formatFriendlyDate(ch.ends_at, 'card')}`}
                      </span>
                      <a
                        className={`btn sm ${ch.entered ? '' : 'primary'}`}
                        href={`#/c/grow/challenges/${ch.challenge_id}`}
                        onClick={(e) => onAnchor(e, `#/c/grow/challenges/${ch.challenge_id}`)}
                      >
                        {ch.entered
                          ? CREATOR_COPY.growChallengeViewSub
                          : CREATOR_COPY.growChallengeOpen}
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Grow Goals (`#/c/grow/goals` - KPI Guide, Metric Readings, KPI Notes, Trend Charts & Performance Data Ingestion) */}
        {isGoals && (() => {
          const summary: CreatorPerformanceSummary = perfSummary ?? {
            total_views: perfRows.reduce((acc, r) => acc + (r.views || 0), 0),
            total_3s_views: perfRows.reduce((acc, r) => acc + (r.three_sec_views || 0), 0),
            avg_hook_rate_pct:
              perfRows.length > 0
                ? Number(
                    (
                      perfRows.reduce((acc, r) => {
                        const hr =
                          typeof r.hook_rate_pct === 'number'
                            ? r.hook_rate_pct
                            : r.views > 0
                              ? (r.three_sec_views / r.views) * 100
                              : 0;
                        return acc + hr;
                      }, 0) / perfRows.length
                    ).toFixed(1)
                  )
                : 0,
            avg_engagement_rate_pct:
              perfRows.length > 0
                ? Number(
                    (
                      perfRows.reduce((acc, r) => acc + (r.engagement_rate_pct || 0), 0) /
                      perfRows.length
                    ).toFixed(2)
                  )
                : 0,
            total_deliverables: perfRows.reduce(
              (acc, r) => acc + (r.deliverables_completed || 0),
              0
            ),
            rows_count: perfRows.length,
          };

          const handlePerfIngestSubmit = async (payload: {
            csv_text?: string;
            rows?: CreatorPerformanceRowInput[];
            source_name?: string;
          }) => {
            setPerfIngesting(true);
            try {
              const res = await ingestCreatorPerformance(payload);
              setPerfRows(res.rows ?? []);
              setPerfSummary(res.summary ?? null);
              setPerfSyncedGoals(res.synced_goals ?? []);
              onBanner(`${CREATOR_COPY.goalsIngestSuccessPrefix} ${res.inserted_count}`);
              await onRefresh();
            } finally {
              setPerfIngesting(false);
            }
          };

          return (
            <div className="stack goals-calm" style={{ gap: 14 }}>
              {/* Compact Inline Single Progress Overview + Restrained KPI Strip */}
              <div className="goals-overview-inline">
                <div className="goals-overview-stat">
                  <span className="val">{workspace.goals.length}</span>
                  <span className="lbl-inline">{CREATOR_COPY.growGoalsKpiActive}</span>
                </div>
                <div className="goals-overview-bar">
                  <div className="between tiny">
                    <span className="muted">{CREATOR_COPY.growGoalsKpiProgress}</span>
                    <strong className="num">{`${avgGoalPct}%`}</strong>
                  </div>
                  <div className="goals-overview-track">
                    <div className="goals-overview-fill" style={{ width: `${avgGoalPct}%` }} />
                  </div>
                </div>
                <div className="goals-overview-stat">
                  <span className="val">{`${totalGoalStepsDone} / ${totalGoalSteps}`}</span>
                  <span className="lbl-inline">{CREATOR_COPY.growGoalsKpiSteps}</span>
                </div>
                <details style={{ marginLeft: 'auto' }}>
                  <summary className="btn ghost sm" style={{ cursor: 'pointer', listStyle: 'none' }}>
                    <CanopyIcon name="info" size={13} />
                    <span>{t('v5.goals.guide_title')}</span>
                  </summary>
                  <div className="well stack sm" style={{ marginTop: 8, maxWidth: 420 }}>
                    <p className="tiny ink2">{CREATOR_COPY.goalsGuideIntro}</p>
                    <div className="stack sm" style={{ gap: 6 }}>
                      {CREATOR_COPY.goalsGuideExamples.map((ex) => (
                        <div className="tiny" key={ex.name}>
                          <strong>{`${ex.name}: `}</strong>
                          <span className="muted">{ex.detail}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </details>
              </div>

              {/* Compact Restrained KPI Cards */}
              <div className="kpi-compact-grid">
                <div className="kpi-compact">
                  <span className="k">{'Total Views'}</span>
                  <span className="v">{summary.total_views.toLocaleString()}</span>
                  <span className="d">{`${summary.rows_count} logged posts`}</span>
                </div>
                <div className="kpi-compact">
                  <span className="k">{'Avg 3s Hook Rate'}</span>
                  <span className="v">{`${summary.avg_hook_rate_pct}%`}</span>
                  <span className="d">{'Opening retention'}</span>
                </div>
                <div className="kpi-compact">
                  <span className="k">{'Avg Engagement Rate'}</span>
                  <span className="v">{`${summary.avg_engagement_rate_pct}%`}</span>
                  <span className="d">{'Likes, comments & shares'}</span>
                </div>
                <div className="kpi-compact">
                  <span className="k">{'Deliverables Logged'}</span>
                  <span className="v">{summary.total_deliverables}</span>
                  <span className="d">{'Synced with KPIs'}</span>
                </div>
              </div>

              {workspace.goals.length > 0 && (
                <div className="card" style={{ padding: '14px 16px' }}>
                  <BarChart
                    title={CREATOR_COPY.growGoalsChartTitle}
                    unit="%"
                    maxValue={100}
                    items={workspace.goals.map((g) => ({
                      label: g.title,
                      value: Math.max(
                        0,
                        Math.min(
                          100,
                          Math.round((g.current_value / Math.max(1, g.target_value)) * 100)
                        )
                      ),
                      colour: 'var(--pop-apricot)',
                    }))}
                  />
                </div>
              )}

              <div className="grid2" style={{ alignItems: 'start', gap: 14 }}>
                <div className="stack" style={{ gap: 10 }}>
                  {workspace.goals.length === 0 ? (
                    <EmptyState
                      title={t('v4.creator.goals.title')}
                      body={CREATOR_COPY.growGoalsEmpty}
                    />
                  ) : (
                    workspace.goals.map((g) => {
                      const pct = Math.max(
                        0,
                        Math.min(
                          100,
                          Math.round((g.current_value / Math.max(1, g.target_value)) * 100)
                        )
                      );
                      const checklist: GoalChecklistItem[] = g.checklist ?? [];
                      const stepDraft = goalStepDraftById[g.goal_id] ?? '';
                      const exactDraft =
                        goalValueDraftById[g.goal_id] !== undefined
                          ? goalValueDraftById[g.goal_id]
                          : String(g.current_value);
                      const readingDateDraft = goalDateDraftById[g.goal_id] ?? '';
                      const noteDraft = goalNoteDraftById[g.goal_id] ?? '';
                      const kpiNotesDraft =
                        goalNotesEditById[g.goal_id] !== undefined
                          ? goalNotesEditById[g.goal_id]
                          : g.notes ?? '';
                      const unitDisplay = (g.metric_unit || g.metric_label || '').trim();
                      const unitSuffix = unitDisplay ? ` ${unitDisplay}` : '';
                      const categoryLabel =
                        CREATOR_COPY.goalsKpiCategories.find(([k]) => k === g.kpi_category)?.[1] ??
                        (g.kpi_category ? humanizeToken(g.kpi_category) : null);
                      const rawHistory = g.history ?? [];
                      const computedDelta =
                        typeof g.recent_delta === 'number'
                          ? g.recent_delta
                          : rawHistory.length >= 2
                            ? rawHistory[rawHistory.length - 1].value -
                              rawHistory[rawHistory.length - 2].value
                            : rawHistory.length === 1
                              ? rawHistory[0].delta ?? rawHistory[0].value
                              : 0;
                      const onTarget = g.current_value >= g.target_value;
                      const chartPoints =
                        rawHistory.length > 0
                          ? rawHistory.slice(-10).map((entry, hIdx) => ({
                              label: `${formatFriendlyDate(entry.recorded_at, 'card')} #${hIdx + 1}`,
                              value: entry.value,
                            }))
                          : [
                              { label: CREATOR_COPY.goalsStartLabel, value: 0 },
                              { label: CREATOR_COPY.goalsNowLabel, value: g.current_value },
                            ];
                      const recentHistoryRows = [...rawHistory].slice(-6).reverse();
                      const numericDraft = Math.max(0, Math.round(Number(exactDraft) || 0));

                      return (
                        <article className="goal-card-compact" key={g.goal_id}>
                          <div className="between" style={{ gap: 10, alignItems: 'center' }}>
                            <div className="row" style={{ gap: 10, minWidth: 0 }}>
                              <ProgressRing percent={pct} size={46} tone="brand" label={g.title} />
                              <div style={{ minWidth: 0 }}>
                                <div className="row wrap" style={{ gap: 6 }}>
                                  <h3 className="h4" style={{ fontSize: 15 }}>{g.title}</h3>
                                  {categoryLabel && <span className="tag">{categoryLabel}</span>}
                                </div>
                                <div className="row wrap tiny muted" style={{ gap: 6, marginTop: 2 }}>
                                  <span className="num strong" style={{ color: 'var(--ink)' }}>
                                    {`${g.current_value} / ${g.target_value}${unitSuffix}`}
                                  </span>
                                  <span>{'·'}</span>
                                  <span>{formatFriendlyDate(g.deadline, 'card')}</span>
                                  {onTarget ? (
                                    <span style={{ color: '#124B36', fontWeight: 650 }}>
                                      {`· ${CREATOR_COPY.goalsOnTargetBadge}`}
                                    </span>
                                  ) : computedDelta !== 0 ? (
                                    <span style={{ color: 'var(--ink-deep-blue)', fontWeight: 600 }}>
                                      {`· ${computedDelta > 0 ? '+' : ''}${computedDelta}${unitSuffix}`}
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                            </div>
                            <div className="row" style={{ gap: 6 }}>
                              <StatusPill status={g.status} />
                              <button
                                type="button"
                                className="btn ghost sm"
                                aria-label={`Edit ${g.title}`}
                                onClick={() => {
                                  setEditingGoalId(g.goal_id);
                                  setEditGoalTitle(g.title);
                                  setEditGoalTarget(g.target_value);
                                  setEditGoalDeadline((g.deadline || '').slice(0, 10));
                                }}
                              >
                                {'Edit'}
                              </button>
                              <button
                                type="button"
                                className="btn ghost sm"
                                aria-label={`Delete ${g.title}`}
                                onClick={() =>
                                  runAction(async () => {
                                    const res = await fetch(
                                      `/api/v1/creator/goals/${encodeURIComponent(g.goal_id)}`,
                                      { method: 'DELETE', credentials: 'include' }
                                    );
                                    if (!res.ok) throw new Error('Could not delete goal.');
                                    onBanner('Goal deleted.');
                                    await onRefresh();
                                  })
                                }
                              >
                                {'Delete'}
                              </button>
                            </div>
                          </div>

                          {editingGoalId === g.goal_id && (
                            <form
                              className="well stack sm"
                              onSubmit={(e) => {
                                e.preventDefault();
                                runAction(async () => {
                                  const res = await fetch(
                                    `/api/v1/creator/goals/${encodeURIComponent(g.goal_id)}`,
                                    {
                                      method: 'PATCH',
                                      credentials: 'include',
                                      headers: { 'content-type': 'application/json' },
                                      body: JSON.stringify({
                                        title: editGoalTitle.trim() || g.title,
                                        target_value: Math.max(1, Math.round(Number(editGoalTarget) || 1)),
                                        ...(editGoalDeadline ? { deadline: editGoalDeadline } : {}),
                                      }),
                                    }
                                  );
                                  if (!res.ok) throw new Error('Could not update goal.');
                                  setEditingGoalId(null);
                                  onBanner('Goal updated.');
                                  await onRefresh();
                                });
                              }}
                            >
                              <div className="grid3">
                                <input
                                  className="inp"
                                  aria-label="Edit goal title"
                                  value={editGoalTitle}
                                  onChange={(e) => setEditGoalTitle(e.target.value)}
                                />
                                <input
                                  type="number"
                                  min={1}
                                  className="inp"
                                  aria-label="Edit goal target"
                                  value={editGoalTarget}
                                  onChange={(e) =>
                                    setEditGoalTarget(Math.max(1, Number(e.target.value) || 1))
                                  }
                                />
                                <input
                                  type="date"
                                  className="inp"
                                  aria-label="Edit goal deadline"
                                  value={editGoalDeadline}
                                  onChange={(e) => setEditGoalDeadline(e.target.value)}
                                />
                              </div>
                              <div className="row" style={{ gap: 8 }}>
                                <button type="submit" className="btn primary sm">
                                  {'Save goal'}
                                </button>
                                <button
                                  type="button"
                                  className="btn ghost sm"
                                  onClick={() => setEditingGoalId(null)}
                                >
                                  {'Cancel'}
                                </button>
                              </div>
                            </form>
                          )}

                          {/* Lightweight Direct Inline Personal Goal Adjuster (Stepper + Slider) */}
                          <div className="goal-inline-controls">
                            <div className="goal-inline-stepper">
                              <button
                                type="button"
                                className="btn ghost sm"
                                aria-label="Decrease goal value"
                                onClick={() => {
                                  const nextVal = Math.max(0, g.current_value - 1);
                                  setGoalValueDraftById((prev) => ({ ...prev, [g.goal_id]: String(nextVal) }));
                                  runAction(async () => {
                                    await updateCreatorGoalProgress(g.goal_id, { current_value: nextVal });
                                    await onRefresh();
                                  });
                                }}
                              >
                                {'−'}
                              </button>
                              <input
                                type="number"
                                min={0}
                                aria-label={`${g.title} value`}
                                className="inp"
                                style={{ width: 68, padding: '4px 8px', fontSize: 13 }}
                                value={exactDraft}
                                onChange={(e) =>
                                  setGoalValueDraftById((prev) => ({
                                    ...prev,
                                    [g.goal_id]: e.target.value,
                                  }))
                                }
                              />
                              <button
                                type="button"
                                className="btn ghost sm"
                                aria-label="Increase goal value"
                                onClick={() => {
                                  const nextVal = g.current_value + 1;
                                  setGoalValueDraftById((prev) => ({ ...prev, [g.goal_id]: String(nextVal) }));
                                  runAction(async () => {
                                    await updateCreatorGoalProgress(g.goal_id, { current_value: nextVal });
                                    await onRefresh();
                                  });
                                }}
                              >
                                {'+'}
                              </button>
                            </div>
                            <input
                              type="range"
                              className="goal-inline-slider"
                              min={0}
                              max={Math.max(g.target_value, numericDraft, 1)}
                              value={numericDraft}
                              aria-label={`${g.title} progress slider`}
                              onChange={(e) =>
                                setGoalValueDraftById((prev) => ({
                                  ...prev,
                                  [g.goal_id]: e.target.value,
                                }))
                              }
                            />
                            <button
                              type="button"
                              className="btn sm primary"
                              onClick={() =>
                                runAction(async () => {
                                  await updateCreatorGoalProgress(g.goal_id, {
                                    current_value: numericDraft,
                                  });
                                  onBanner(CREATOR_COPY.goalsReadingSavedNotice);
                                  await onRefresh();
                                })
                              }
                            >
                              {'Update'}
                            </button>
                          </div>

                          {/* Collapsible Details: Notes, Dated Reading, Trend & Checklist */}
                          <details>
                            <summary className="tiny strong muted" style={{ cursor: 'pointer' }}>
                              {'History, notes & checklist'}
                            </summary>
                            <div className="stack sm" style={{ marginTop: 10 }}>
                              <div className="well stack sm">
                                <label htmlFor={`kpi-notes-${g.goal_id}`} className="lbl">
                                  {t('v5.goals.notes_label')}
                                </label>
                                <textarea
                                  id={`kpi-notes-${g.goal_id}`}
                                  className="inp"
                                  rows={2}
                                  placeholder={CREATOR_COPY.goalsNotesPlaceholder}
                                  value={kpiNotesDraft}
                                  onChange={(e) =>
                                    setGoalNotesEditById((prev) => ({
                                      ...prev,
                                      [g.goal_id]: e.target.value,
                                    }))
                                  }
                                />
                                <div>
                                  <button
                                    type="button"
                                    className="btn sm"
                                    onClick={() =>
                                      runAction(async () => {
                                        await updateCreatorGoalProgress(g.goal_id, {
                                          notes: kpiNotesDraft.trim(),
                                        });
                                        onBanner(CREATOR_COPY.goalsNotesSavedNotice);
                                        await onRefresh();
                                      })
                                    }
                                  >
                                    <CanopyIcon name="check" size={13} />
                                    <span>{CREATOR_COPY.goalsSaveNotesBtn}</span>
                                  </button>
                                </div>
                              </div>

                              <form
                                className="well stack sm"
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  runAction(async () => {
                                    const parsed = Math.max(0, Math.round(Number(exactDraft) || 0));
                                    await updateCreatorGoalProgress(g.goal_id, {
                                      current_value: parsed,
                                      recorded_at: readingDateDraft.trim() || undefined,
                                      note: noteDraft.trim() || undefined,
                                    });
                                    setGoalNoteDraftById((prev) => ({ ...prev, [g.goal_id]: '' }));
                                    setGoalDateDraftById((prev) => ({ ...prev, [g.goal_id]: '' }));
                                    onBanner(CREATOR_COPY.goalsReadingSavedNotice);
                                    await onRefresh();
                                  });
                                }}
                              >
                                <span className="lbl">{t('v5.goals.log_reading')}</span>
                                <div className="grid2">
                                  <div className="field">
                                    <label htmlFor={`goal-dt-${g.goal_id}`} className="tiny muted">
                                      {CREATOR_COPY.goalsReadingDateLabel}
                                    </label>
                                    <input
                                      id={`goal-dt-${g.goal_id}`}
                                      type="date"
                                      className="inp"
                                      value={readingDateDraft}
                                      onChange={(e) =>
                                        setGoalDateDraftById((prev) => ({
                                          ...prev,
                                          [g.goal_id]: e.target.value,
                                        }))
                                      }
                                    />
                                  </div>
                                  <div className="field">
                                    <label htmlFor={`goal-note-${g.goal_id}`} className="tiny muted">
                                      {'Note'}
                                    </label>
                                    <input
                                      id={`goal-note-${g.goal_id}`}
                                      className="inp"
                                      placeholder={CREATOR_COPY.goalsReadingNotePlaceholder}
                                      value={noteDraft}
                                      onChange={(e) =>
                                        setGoalNoteDraftById((prev) => ({
                                          ...prev,
                                          [g.goal_id]: e.target.value,
                                        }))
                                      }
                                    />
                                  </div>
                                </div>
                                <div>
                                  <button type="submit" className="btn sm primary">
                                    <CanopyIcon name="chart" size={13} />
                                    <span>{t('v5.goals.log_reading')}</span>
                                  </button>
                                </div>
                              </form>

                              <div className="well stack sm">
                                <LineChart
                                  title={CREATOR_COPY.goalsHistoryTitle}
                                  points={chartPoints}
                                  colour="var(--pop-apricot)"
                                  unit={unitSuffix}
                                  target={g.target_value}
                                  targetLabel={`${g.target_value}${unitSuffix}`}
                                />
                                {recentHistoryRows.length > 0 && (
                                  <div className="stack sm" style={{ gap: 4 }}>
                                    {recentHistoryRows.map((entry, idx) => (
                                      <div
                                        className="between tiny wrap"
                                        style={{ gap: 6 }}
                                        key={`${g.goal_id}-hn-${idx}`}
                                      >
                                        <span className="ink2">
                                          <b className="num">{`${entry.value}${unitSuffix}`}</b>
                                          {entry.note ? ` · ${entry.note}` : ''}
                                        </span>
                                        <span className="muted num">
                                          {formatFriendlyDate(entry.recorded_at, 'detail')}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>

                              <div className="well stack sm">
                                <span className="lbl">{CREATOR_COPY.growGoalsChecklistTitle}</span>
                                {checklist.length === 0 ? (
                                  <span className="tiny muted">
                                    {CREATOR_COPY.growGoalsChecklistEmpty}
                                  </span>
                                ) : (
                                  <ul className="checklist">
                                    {checklist.map((item, idx) => (
                                      <li
                                        key={`${g.goal_id}-ck-${idx}`}
                                        className={item.done ? 'ok' : ''}
                                        style={{ justifyContent: 'space-between', width: '100%' }}
                                      >
                                        <label
                                          className="row small"
                                          style={{ cursor: 'pointer', flex: 1 }}
                                        >
                                          <input
                                            type="checkbox"
                                            checked={item.done}
                                            onChange={() =>
                                              runAction(async () => {
                                                const nextList = checklist.map((it, i) =>
                                                  i === idx ? { ...it, done: !it.done } : it
                                                );
                                                await updateCreatorGoalChecklist(g.goal_id, nextList);
                                                onBanner(CREATOR_COPY.growGoalsChecklistUpdated);
                                                await onRefresh();
                                              })
                                            }
                                          />
                                          <span
                                            style={
                                              item.done ? { textDecoration: 'line-through' } : undefined
                                            }
                                          >
                                            {item.text}
                                          </span>
                                        </label>
                                        <button
                                          type="button"
                                          className="btn ghost sm"
                                          aria-label={t('creator.portfolio.delete_btn')}
                                          onClick={() =>
                                            runAction(async () => {
                                              const nextList = checklist.filter((_, i) => i !== idx);
                                              await updateCreatorGoalChecklist(g.goal_id, nextList);
                                              await onRefresh();
                                            })
                                          }
                                        >
                                          <CanopyIcon name="x" size={12} />
                                        </button>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                                <div className="row" style={{ gap: 6 }}>
                                  <input
                                    className="inp"
                                    placeholder={CREATOR_COPY.growGoalsChecklistPlaceholder}
                                    value={stepDraft}
                                    onChange={(e) =>
                                      setGoalStepDraftById((prev) => ({
                                        ...prev,
                                        [g.goal_id]: e.target.value,
                                      }))
                                    }
                                  />
                                  <button
                                    type="button"
                                    className="btn sm"
                                    onClick={() => {
                                      const txt = stepDraft.trim();
                                      if (!txt) return;
                                      runAction(async () => {
                                        const nextList = [...checklist, { text: txt, done: false }];
                                        await updateCreatorGoalChecklist(g.goal_id, nextList);
                                        setGoalStepDraftById((prev) => ({
                                          ...prev,
                                          [g.goal_id]: '',
                                        }));
                                        onBanner(CREATOR_COPY.growGoalsChecklistUpdated);
                                        await onRefresh();
                                      });
                                    }}
                                  >
                                    {CREATOR_COPY.growGoalsChecklistAdd}
                                  </button>
                                </div>
                              </div>
                            </div>
                          </details>
                        </article>
                      );
                    })
                  )}
                </div>

                {/* Enhanced Create KPI Form */}
                <form
                  className="card raised stack sm"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!goalTitle.trim()) return;
                    runAction(async () => {
                      await createCreatorGoal({
                        title: goalTitle.trim(),
                        kpi_category: goalCategory,
                        metric_label: goalMetric.trim() || DEFAULT_CREATOR_GOAL_METRIC,
                        metric_unit: goalUnit.trim() || undefined,
                        initial_value: Math.max(0, Math.round(Number(goalInitialValue) || 0)),
                        target_value: Math.max(1, Math.round(Number(goalTarget) || 1)),
                        deadline: goalDeadline,
                        notes: goalNotes.trim() || undefined,
                      });
                      setGoalTitle('');
                      setGoalInitialValue(0);
                      setGoalNotes('');
                      onBanner(CREATOR_COPY.goalsCreatedNotice);
                      await onRefresh();
                    });
                  }}
                >
                  <h2 className="h3">{t('creator.goals.new_title')}</h2>
                  <div className="chips" role="group" aria-label="Preset goals">
                    {[
                      { title: '4 videos this month', target: 4, unit: 'videos', category: 'consistency' as const },
                      { title: '2 brand collabs', target: 2, unit: 'collabs', category: 'delivery_speed' as const },
                      { title: '€1,000 monthly earnings', target: 1000, unit: 'EUR', category: 'reach_views' as const },
                    ].map((preset) => (
                      <button
                        key={preset.title}
                        type="button"
                        className="chip"
                        onClick={() => {
                          setGoalTitle(preset.title);
                          setGoalTarget(preset.target);
                          setGoalUnit(preset.unit);
                          setGoalCategory(preset.category);
                        }}
                      >
                        {`+ ${preset.title}`}
                      </button>
                    ))}
                  </div>
                  <div className="field">
                    <label htmlFor="goal-title">{t('creator.goals.goal_label')}</label>
                    <input
                      id="goal-title"
                      className="inp"
                      required
                      value={goalTitle}
                      onChange={(e) => setGoalTitle(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="goal-category">{CREATOR_COPY.goalsCategoryLabel}</label>
                    <select
                      id="goal-category"
                      className="inp"
                      value={goalCategory}
                      onChange={(e) =>
                        setGoalCategory(
                          e.target.value as
                            | 'craft_quality'
                            | 'delivery_speed'
                            | 'reach_views'
                            | 'consistency'
                        )
                      }
                    >
                      {CREATOR_COPY.goalsKpiCategories.map(([ck, clbl]) => (
                        <option key={ck} value={ck}>
                          {clbl}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid2">
                    <div className="field">
                      <label htmlFor="goal-metric">{t('creator.goals.metric_label')}</label>
                      <input
                        id="goal-metric"
                        className="inp"
                        value={goalMetric}
                        onChange={(e) => setGoalMetric(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="goal-unit">{CREATOR_COPY.goalsUnitLabel}</label>
                      <input
                        id="goal-unit"
                        className="inp"
                        placeholder={CREATOR_COPY.goalsUnitPlaceholder}
                        value={goalUnit}
                        onChange={(e) => setGoalUnit(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="chips">
                    {CREATOR_COPY.goalsUnitPresets.map((u) => (
                      <button
                        type="button"
                        key={u}
                        className={`chip ${goalUnit === u ? 'on' : ''}`}
                        onClick={() => setGoalUnit(u)}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                  <div className="grid3">
                    <div className="field">
                      <label htmlFor="goal-baseline">{CREATOR_COPY.goalsBaselineLabel}</label>
                      <input
                        id="goal-baseline"
                        className="inp"
                        type="number"
                        min={0}
                        value={goalInitialValue}
                        onChange={(e) => setGoalInitialValue(Math.max(0, Number(e.target.value)))}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="goal-target">{t('creator.goals.target_label')}</label>
                      <input
                        id="goal-target"
                        className="inp"
                        type="number"
                        min={1}
                        value={goalTarget}
                        onChange={(e) => setGoalTarget(Math.max(1, Number(e.target.value)))}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="goal-deadline">{t('creator.goals.deadline_label')}</label>
                      <input
                        id="goal-deadline"
                        className="inp"
                        type="date"
                        value={goalDeadline}
                        onChange={(e) => setGoalDeadline(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="goal-notes">{t('v5.goals.notes_label')}</label>
                    <textarea
                      id="goal-notes"
                      className="inp"
                      rows={3}
                      placeholder={CREATOR_COPY.goalsNotesPlaceholder}
                      value={goalNotes}
                      onChange={(e) => setGoalNotes(e.target.value)}
                    />
                  </div>
                  <div>
                    <button type="submit" className="btn primary sm">
                      <CanopyIcon name="cal" size={14} />
                      <span>{t('creator.goals.create_btn')}</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Creator Performance Data Ingestion Panel */}
              <section className="card raised stack">
                <div className="between wrap">
                  <div className="stack sm" style={{ gap: 4 }}>
                    <div className="row" style={{ gap: 8 }}>
                      <CanopyIcon name="up" size={18} />
                      <h2 className="h3">{'Add my results'}</h2>
                    </div>
                    <p className="small muted">{CREATOR_COPY.goalsIngestSubtitle}</p>
                  </div>
                  <div className="tabs">
                    <button
                      type="button"
                      className={perfIngestTab === 'file' ? 'on' : ''}
                      onClick={() => setPerfIngestTab('file')}
                    >
                      {CREATOR_COPY.goalsIngestTabFile}
                    </button>
                    <button
                      type="button"
                      className={perfIngestTab === 'csv' ? 'on' : ''}
                      onClick={() => setPerfIngestTab('csv')}
                    >
                      {CREATOR_COPY.goalsIngestTabPaste}
                    </button>
                    <button
                      type="button"
                      className={perfIngestTab === 'single' ? 'on' : ''}
                      onClick={() => setPerfIngestTab('single')}
                    >
                      {CREATOR_COPY.goalsIngestTabSingle}
                    </button>
                  </div>
                </div>

                {perfIngestTab === 'file' && (
                  <div className="well stack sm">
                    <CanopyFileUploader
                      id="perf-file-upload"
                      buttonLabel={CREATOR_COPY.goalsIngestFileBtn}
                      hint={CREATOR_COPY.goalsIngestFileHint}
                      accept=".csv,.json,text/csv,application/json"
                      selectedFileName={perfUploadedFileName}
                      onFilesSelected={(files) => {
                        const f = files[0];
                        if (!f) return;
                        f.text()
                          .then((text) => {
                            const trimmed = text.trim();
                            const looksJson =
                              f.name.toLowerCase().endsWith('.json') ||
                              trimmed.startsWith('[') ||
                              trimmed.startsWith('{');
                            if (looksJson) {
                              try {
                                const parsed = JSON.parse(trimmed) as
                                  | CreatorPerformanceRowInput[]
                                  | { rows?: CreatorPerformanceRowInput[] };
                                const rows = Array.isArray(parsed)
                                  ? parsed
                                  : Array.isArray(parsed?.rows)
                                    ? parsed.rows
                                    : null;
                                if (!rows || rows.length === 0) {
                                  onError(CREATOR_COPY.goalsIngestParseError);
                                  return;
                                }
                                setPerfUploadedFileName(f.name);
                                setPerfPendingFilePayload({ rows, source_name: f.name });
                              } catch {
                                onError(CREATOR_COPY.goalsIngestParseError);
                              }
                            } else {
                              setPerfUploadedFileName(f.name);
                              setPerfPendingFilePayload({
                                csv_text: trimmed,
                                source_name: f.name,
                              });
                            }
                          })
                          .catch(() => onError(CREATOR_COPY.goalsIngestParseError));
                      }}
                      onClear={() => {
                        setPerfUploadedFileName(null);
                        setPerfPendingFilePayload(null);
                      }}
                    />
                    <div>
                      <button
                        type="button"
                        className="btn primary sm"
                        disabled={perfIngesting || !perfPendingFilePayload}
                        onClick={() => {
                          if (!perfPendingFilePayload) {
                            onError(CREATOR_COPY.goalsIngestEmptyError);
                            return;
                          }
                          runAction(async () => {
                            await handlePerfIngestSubmit(perfPendingFilePayload);
                            setPerfUploadedFileName(null);
                            setPerfPendingFilePayload(null);
                          });
                        }}
                      >
                        <CanopyIcon name="up" size={14} />
                        <span>{'Add my results'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {perfIngestTab === 'csv' && (
                  <form
                    className="well stack sm"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!perfCsvText.trim()) {
                        onError(CREATOR_COPY.goalsIngestEmptyError);
                        return;
                      }
                      runAction(async () => {
                        await handlePerfIngestSubmit({
                          csv_text: perfCsvText.trim(),
                          source_name: 'CSV paste',
                        });
                        setPerfCsvText('');
                      });
                    }}
                  >
                    <p className="tiny muted">{CREATOR_COPY.goalsIngestFileHint}</p>
                    <textarea
                      className="inp"
                      rows={5}
                      placeholder={CREATOR_COPY.goalsIngestCsvPlaceholder}
                      value={perfCsvText}
                      onChange={(e) => setPerfCsvText(e.target.value)}
                    />
                    <div className="row wrap" style={{ gap: 8 }}>
                      <button
                        type="button"
                        className="btn sm"
                        onClick={() => setPerfSamplePreviewOpen((o) => !o)}
                      >
                        {perfSamplePreviewOpen
                          ? 'Hide sample preview'
                          : CREATOR_COPY.goalsIngestSampleBtn}
                      </button>
                      <button type="submit" className="btn primary sm" disabled={perfIngesting}>
                        <CanopyIcon name="up" size={14} />
                        <span>{'Add my results'}</span>
                      </button>
                    </div>
                    {perfSamplePreviewOpen && (
                      <div className="note info stack sm" role="region" aria-label="Sample CSV sandbox preview">
                        <strong className="tiny">
                          {'Sandbox preview only (not saved to your KPIs)'}
                        </strong>
                        <pre className="tiny" style={{ margin: 0, overflowX: 'auto' }}>
                          {SAMPLE_PERFORMANCE_CSV}
                        </pre>
                      </div>
                    )}
                  </form>
                )}

                {perfIngestTab === 'single' && (
                  <form
                    className="well stack sm"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const viewsNum = Math.max(0, Math.round(Number(perfSingleViews) || 0));
                      const threeSecNum = Math.max(0, Math.round(Number(perfSingle3sViews) || 0));
                      if (threeSecNum > viewsNum) {
                        onError('3-second views cannot exceed total views.');
                        return;
                      }
                      runAction(async () => {
                        const row: CreatorPerformanceRowInput = {
                          date: perfSingleDate,
                          platform: perfSinglePlatform,
                          campaign_or_post: perfSinglePost.trim() || 'Creator Post',
                          views: viewsNum,
                          three_sec_views: threeSecNum,
                          likes: Math.max(0, Math.round(Number(perfSingleLikes) || 0)),
                          comments: Math.max(0, Math.round(Number(perfSingleComments) || 0)),
                          shares: Math.max(0, Math.round(Number(perfSingleShares) || 0)),
                          deliverables_completed: Math.max(
                            0,
                            Math.round(Number(perfSingleDeliv) || 0)
                          ),
                          engagement_rate_pct: perfSingleEr.trim()
                            ? Number(perfSingleEr)
                            : undefined,
                        };
                        await handlePerfIngestSubmit({
                          rows: [row],
                          source_name: 'Single entry',
                        });
                        setPerfSinglePost('');
                        setPerfSingleViews('');
                        setPerfSingle3sViews('');
                        setPerfSingleLikes('');
                        setPerfSingleComments('');
                        setPerfSingleShares('');
                        setPerfSingleEr('');
                      });
                    }}
                  >
                    <div className="grid3">
                      <div className="field">
                        <label htmlFor="perf-s-date">{CREATOR_COPY.goalsIngestDateLabel}</label>
                        <input
                          id="perf-s-date"
                          type="date"
                          className="inp"
                          value={perfSingleDate}
                          onChange={(e) => setPerfSingleDate(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="perf-s-plat">{CREATOR_COPY.goalsIngestPlatformLabel}</label>
                        <select
                          id="perf-s-plat"
                          className="inp"
                          value={perfSinglePlatform}
                          onChange={(e) => setPerfSinglePlatform(e.target.value)}
                        >
                          {CREATOR_COPY.socialPlatforms
                            .filter(([v]) => v !== 'custom')
                            .map(([val, lbl]) => (
                              <option key={val} value={val}>
                                {lbl}
                              </option>
                            ))}
                        </select>
                      </div>
                      <div className="field">
                        <label htmlFor="perf-s-post">{CREATOR_COPY.goalsIngestPostLabel}</label>
                        <input
                          id="perf-s-post"
                          className="inp"
                          required
                          placeholder={CREATOR_COPY.goalsIngestPostPlaceholder}
                          value={perfSinglePost}
                          onChange={(e) => setPerfSinglePost(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="perf-s-views">{CREATOR_COPY.goalsIngestViewsLabel}</label>
                        <input
                          id="perf-s-views"
                          type="number"
                          min={0}
                          className="inp"
                          value={perfSingleViews}
                          onChange={(e) => setPerfSingleViews(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="perf-s-3s">{CREATOR_COPY.goalsIngest3sViewsLabel}</label>
                        <input
                          id="perf-s-3s"
                          type="number"
                          min={0}
                          className="inp"
                          value={perfSingle3sViews}
                          onChange={(e) => setPerfSingle3sViews(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="perf-s-likes">{CREATOR_COPY.goalsIngestLikesLabel}</label>
                        <input
                          id="perf-s-likes"
                          type="number"
                          min={0}
                          className="inp"
                          value={perfSingleLikes}
                          onChange={(e) => setPerfSingleLikes(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="perf-s-comm">
                          {CREATOR_COPY.goalsIngestCommentsLabel}
                        </label>
                        <input
                          id="perf-s-comm"
                          type="number"
                          min={0}
                          className="inp"
                          value={perfSingleComments}
                          onChange={(e) => setPerfSingleComments(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="perf-s-shares">{CREATOR_COPY.goalsIngestSharesLabel}</label>
                        <input
                          id="perf-s-shares"
                          type="number"
                          min={0}
                          className="inp"
                          value={perfSingleShares}
                          onChange={(e) => setPerfSingleShares(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="perf-s-deliv">{CREATOR_COPY.goalsIngestDelivLabel}</label>
                        <input
                          id="perf-s-deliv"
                          type="number"
                          min={0}
                          className="inp"
                          value={perfSingleDeliv}
                          onChange={(e) => setPerfSingleDeliv(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="perf-s-er">{CREATOR_COPY.goalsIngestErLabel}</label>
                        <input
                          id="perf-s-er"
                          type="number"
                          step="0.01"
                          min={0}
                          className="inp"
                          value={perfSingleEr}
                          onChange={(e) => setPerfSingleEr(e.target.value)}
                        />
                      </div>
                    </div>
                    <div>
                      <button type="submit" className="btn primary sm" disabled={perfIngesting}>
                        <CanopyIcon name="up" size={14} />
                        <span>{'Add my results'}</span>
                      </button>
                    </div>
                  </form>
                )}

                {perfSyncedGoals.length > 0 && (
                  <div className="note info stack sm" role="status">
                    <strong className="small">{CREATOR_COPY.goalsIngestSyncedHeading}</strong>
                    {perfSyncedGoals.map((sg) => (
                      <div className="between tiny wrap" key={sg.goal_id}>
                        <span>{sg.title}</span>
                        <b className="num">
                          {`${sg.previous_value} -> ${sg.current_value} (${sg.delta >= 0 ? '+' : ''}${sg.delta})`}
                        </b>
                      </div>
                    ))}
                  </div>
                )}

                {/* Live Summary KPIs */}
                <div className="grid4">
                  <KpiCard
                    tone="blue"
                    label={CREATOR_COPY.goalsPerfTotalViews}
                    value={summary.total_views.toLocaleString()}
                  />
                  <KpiCard
                    tone="blue"
                    label={CREATOR_COPY.goalsPerfAvgHook}
                    value={`${summary.avg_hook_rate_pct}%`}
                  />
                  <KpiCard
                    tone="blue"
                    label={CREATOR_COPY.goalsPerfAvgEr}
                    value={`${summary.avg_engagement_rate_pct}%`}
                  />
                  <KpiCard
                    tone="blue"
                    label={CREATOR_COPY.goalsPerfDelivLogged}
                    value={summary.total_deliverables}
                  />
                </div>

                {/* High-Contrast Performance Charts */}
                {perfRows.length > 0 && (
                  <div className="grid2">
                    <div className="well">
                      <BarChart
                        title={CREATOR_COPY.goalsPerfViewsChart}
                        items={perfRows.slice(0, 6).map((r, idx) => ({
                          label: r.campaign_or_post || humanizeToken(r.platform),
                          value: r.views,
                          display: r.views.toLocaleString(),
                          colour: chartColorAt(idx),
                        }))}
                      />
                    </div>
                    <div className="well">
                      <LineChart
                        title={CREATOR_COPY.goalsPerfHookChart}
                        colour={CHART_PALETTE[0]}
                        unit="%"
                        points={[...perfRows]
                          .slice(0, 10)
                          .reverse()
                          .map((r, idx) => {
                            const hr =
                              typeof r.hook_rate_pct === 'number'
                                ? r.hook_rate_pct
                                : r.views > 0
                                  ? Number(((r.three_sec_views / r.views) * 100).toFixed(1))
                                  : 0;
                            return {
                              label: `${formatFriendlyDate(r.recorded_date, 'card')} #${idx + 1}`,
                              value: hr,
                            };
                          })}
                      />
                    </div>
                  </div>
                )}

                {perfRows.length > 0 && (
                  <div className="stack sm">
                    <h3 className="h4">{CREATOR_COPY.goalsPerfRecentTitle}</h3>
                    <div className="tbl-wrap flat">
                      <table className="tbl">
                        <thead>
                          <tr>
                            <th>{CREATOR_COPY.goalsPerfColDate}</th>
                            <th>{CREATOR_COPY.goalsPerfColPlatform}</th>
                            <th>{CREATOR_COPY.goalsPerfColPost}</th>
                            <th>{CREATOR_COPY.goalsPerfColViews}</th>
                            <th>{CREATOR_COPY.goalsPerfColHook}</th>
                            <th>{CREATOR_COPY.goalsPerfColEr}</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {perfRows.slice(0, 8).map((r) => {
                            const hr =
                              typeof r.hook_rate_pct === 'number'
                                ? r.hook_rate_pct
                                : r.views > 0
                                  ? Number(((r.three_sec_views / r.views) * 100).toFixed(1))
                                  : 0;
                            return (
                              <tr key={r.id}>
                                <td className="num">{r.recorded_date}</td>
                                <td>
                                  <span className="tag sky">{humanizeToken(r.platform)}</span>
                                </td>
                                <td>{r.campaign_or_post || '-'}</td>
                                <td className="num">{r.views.toLocaleString()}</td>
                                <td className="num">{`${hr}%`}</td>
                                <td className="num">{`${r.engagement_rate_pct}%`}</td>
                                <td className="r">
                                  <button
                                    type="button"
                                    className="btn ghost sm"
                                    aria-label={`Delete performance record ${r.campaign_or_post || r.id}`}
                                    onClick={() =>
                                      runAction(async () => {
                                        const res = await fetch(
                                          `/api/v1/creator/performance/${encodeURIComponent(r.id)}`,
                                          { method: 'DELETE', credentials: 'include' }
                                        );
                                        if (!res.ok) throw new Error('Could not delete record.');
                                        setPerfRows((prev) => prev.filter((x) => x.id !== r.id));
                                        onBanner('Performance record deleted.');
                                        await onRefresh();
                                      })
                                    }
                                  >
                                    {'Delete'}
                                  </button>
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
            </div>
          );
        })()}
      </section>
    );
  }

  // ============================================================================
  // 12. COMMUNITY (`#/c/community` & `#/c/community/guidelines` - Polls, Groups, Links, Spacing)
  // ============================================================================
  if (cleanRoute === '/c/community/guidelines') {
    return (
      <section className="stack">
        <a className="crumb" href="#/c/community" onClick={(e) => onAnchor(e, '#/c/community')}>
          {`← ${t('nav.community')}`}
        </a>
        <article className="legal-clean stack" style={{ maxWidth: 760 }}>
          <h1>{t('creator.comm.guidelines_title')}</h1>
          <p className="ink2">{CREATOR_COPY.commGuidelinesIntro}</p>
          <ol className="plain stack sm">
            {CREATOR_COPY.commGuidelinesRules.map((r) => (
              <li key={r.title} className="small ink2">
                <b>{r.title}</b> {r.body}
              </li>
            ))}
          </ol>
        </article>
      </section>
    );
  }

  if (cleanRoute === '/c/community' || cleanRoute.startsWith('/c/community/post/')) {
    const q = commSearch.trim().toLowerCase();
    const filteredPosts = workspace.community_posts.filter((p) => {
      const catOk = commCatFilter === 'all' || p.category === commCatFilter;
      const nicheOk =
        commNicheFilter === 'all' ||
        (p.niche_topic || 'General').toLowerCase() === commNicheFilter.toLowerCase();
      const tagsStr = (p.hashtags ?? []).map((h) => `#${h} ${h}`).join(' ');
      const repliesStr = p.replies.map((r) => `${r.author_name} ${r.body}`).join(' ');
      const qOk =
        !q ||
        `${p.title} ${p.body} ${p.author_name} ${p.niche_topic ?? ''} ${p.category} ${tagsStr} ${repliesStr}`
          .toLowerCase()
          .includes(q);
      return catOk && nicheOk && qOk;
    });
    const postDraftHasLink = /https?:\/\/|www\./i.test(`${postTitle} ${postBody}`);
    const allGroupsList = workspace.community_groups ?? [];
    const filteredGroups = allGroupsList.filter((g) => {
      const nicheOk =
        commNicheFilter === 'all' ||
        (g.niche_topic || '').toLowerCase() === commNicheFilter.toLowerCase();
      const catOk =
        commCatFilter === 'all' ||
        !g.category ||
        g.category.toLowerCase() === commCatFilter.toLowerCase();
      const qOk =
        !q ||
        `${g.name} ${g.description} ${g.niche_topic} ${g.category ?? ''} ${g.owner_name}`
          .toLowerCase()
          .includes(q);
      return nicheOk && catOk && qOk;
    });

    const copyGroupInviteLink = (inviteCode: string) => {
      const inviteUrl = `${window.location.origin}/app/?invite=${encodeURIComponent(inviteCode)}#/c/community?invite=${encodeURIComponent(inviteCode)}`;
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard
          .writeText(inviteUrl)
          .then(() => onBanner(CREATOR_COPY.commInviteCopied))
          .catch(() => onBanner(`${CREATOR_COPY.commInviteCopyFallback} ${inviteUrl}`));
      } else {
        onBanner(`${CREATOR_COPY.commInviteCopyFallback} ${inviteUrl}`);
      }
    };

    const renderInlineReportBox = (kind: 'post' | 'comment', id: string) => {
      if (!reportingTarget || reportingTarget.kind !== kind || reportingTarget.id !== id) {
        return null;
      }
      return (
        <div className="well stack sm" style={{ marginTop: 6 }}>
          <div className="between">
            <strong className="tiny">
              {kind === 'comment' ? t('v4.comm.report_comment') : t('v4.comm.report_post')}
            </strong>
            <button
              type="button"
              className="btn ghost sm"
              onClick={() => {
                setReportingTarget(null);
                setReportDetails('');
              }}
            >
              <CanopyIcon name="x" size={12} />
            </button>
          </div>
          <div className="chips">
            {CREATOR_COPY.commReportReasons.map((reason) => (
              <button
                key={reason}
                type="button"
                className={`chip ${reportReason === reason ? 'on' : ''}`}
                onClick={() => setReportReason(reason)}
              >
                {reason}
              </button>
            ))}
          </div>
          <div className="row wrap" style={{ gap: 8 }}>
            <input
              className="inp"
              style={{ flex: 1, minWidth: 160 }}
              placeholder={CREATOR_COPY.commReportDetailsPlaceholder}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
            />
            <button
              type="button"
              className="btn bad sm"
              onClick={() =>
                runAction(async () => {
                  await reportCommunityItem({
                    target_kind: kind,
                    target_id: id,
                    reason: reportReason,
                    details: reportDetails.trim() || undefined,
                  });
                  setReportingTarget(null);
                  setReportDetails('');
                  onBanner(t('v4.comm.reported_ok'));
                })
              }
            >
              <CanopyIcon name="flag" size={13} />
              <span>{CREATOR_COPY.commReportSubmitBtn}</span>
            </button>
          </div>
        </div>
      );
    };

    return (
      <section className="stack">
        <div className="page-head">
          <div>
            <h1>{t('creator.community.title')}</h1>
            <p>{CREATOR_COPY.commSub}</p>
          </div>
          <a
            className="btn"
            href="#/c/community/guidelines"
            onClick={(e) => onAnchor(e, '#/c/community/guidelines')}
          >
            <CanopyIcon name="shield" size={14} />
            <span>{t('creator.comm.guidelines_title')}</span>
          </a>
        </div>

        {/* Unified Top Search Bar + Primary Broad Niches + Collapsible Sub-Categories */}
        <section className="card raised stack sm">
          <div className="row wrap" style={{ gap: 10 }}>
            <input
              className="inp"
              style={{ flex: 1, minWidth: 240 }}
              placeholder={t('v4.comm.search_placeholder')}
              aria-label={t('v4.comm.search_placeholder')}
              value={commSearch}
              onChange={(e) => setCommSearch(e.target.value)}
            />
            {(commSearch || commNicheFilter !== 'all' || commCatFilter !== 'all') && (
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => {
                  setCommSearch('');
                  setCommNicheFilter('all');
                  setCommCatFilter('all');
                }}
              >
                {CREATOR_COPY.oppsClearFilters}
              </button>
            )}
          </div>

          {/* Primary Top-Level Broad Niches */}
          <div className="stack sm" style={{ gap: 6 }}>
            <span className="tiny strong muted">{t('v4.comm.niches_primary')}</span>
            <div className="chips" role="group" aria-label={t('v4.comm.niches_primary')}>
              <button
                type="button"
                className={`chip ${commNicheFilter === 'all' ? 'on' : ''}`}
                aria-pressed={commNicheFilter === 'all'}
                onClick={() => setCommNicheFilter('all')}
              >
                {CREATOR_COPY.commAllNiches}
              </button>
              {CREATOR_COPY.commBroadNiches.map((niche) => (
                <button
                  type="button"
                  key={niche}
                  className={`chip ${commNicheFilter === niche ? 'on' : ''}`}
                  aria-pressed={commNicheFilter === niche}
                  onClick={() => setCommNicheFilter(niche)}
                >
                  {niche}
                </button>
              ))}
            </div>
          </div>

          {/* Collapsible Secondary Sub-Categories */}
          <details>
            <summary className="tiny strong muted" style={{ cursor: 'pointer' }}>
              {`${t('v4.comm.sub_categories')}${commCatFilter !== 'all' ? ` · ${humanizeToken(commCatFilter)}` : ''}`}
            </summary>
            <div className="chips" style={{ marginTop: 8 }} role="group" aria-label={t('v4.comm.sub_categories')}>
              {CREATOR_COPY.commCategories.map(([catKey, catLabel]) => (
                <button
                  type="button"
                  key={catKey}
                  className={`chip ${commCatFilter === catKey ? 'on' : ''}`}
                  aria-pressed={commCatFilter === catKey}
                  onClick={() => setCommCatFilter(catKey)}
                >
                  {catLabel}
                </button>
              ))}
            </div>
          </details>
        </section>

        <div className="community-layout">
          <aside className="stack sm">
            {/* Public & Private Creator Groups with Unified Create Flow, Owner Privacy Toggle, Invite Links & Screening Question */}
            <section className="card stack sm">
              <div className="between">
                <h2 className="h4">{t('creator.comm.groups')}</h2>
                <button
                  type="button"
                  className={`btn sm ${showCreateGroup ? 'ghost' : 'primary'}`}
                  onClick={() => setShowCreateGroup((v) => !v)}
                >
                  {showCreateGroup
                    ? CREATOR_COPY.commCancelCreateBtn
                    : t('v5.comm.create_group_btn')}
                </button>
              </div>

              {showCreateGroup && (
                <form
                  className="well stack sm"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!groupName.trim()) return;
                    runAction(async () => {
                      await createCommunityGroup({
                        name: groupName.trim(),
                        description: groupDesc.trim(),
                        niche_topic: groupNiche,
                        category: groupCategory || undefined,
                        is_public: groupIsPublic,
                        screening_question: groupScreeningQ.trim() || undefined,
                      });
                      const wasPublic = groupIsPublic;
                      setGroupName('');
                      setGroupDesc('');
                      setGroupCategory('');
                      setGroupScreeningQ('');
                      setGroupIsPublic(true);
                      setShowCreateGroup(false);
                      onBanner(
                        wasPublic
                          ? CREATOR_COPY.commGroupCreatedPublic
                          : CREATOR_COPY.commGroupCreatedPrivate
                      );
                      await onRefresh();
                    });
                  }}
                >
                  <input
                    className="inp"
                    required
                    placeholder={CREATOR_COPY.commGroupNameLabel}
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                  />
                  <input
                    className="inp"
                    placeholder={CREATOR_COPY.commGroupDescLabel}
                    value={groupDesc}
                    onChange={(e) => setGroupDesc(e.target.value)}
                  />
                  <div className="field">
                    <label htmlFor="grp-vis" className="tiny muted">
                      {CREATOR_COPY.commVisibilityLabel}
                    </label>
                    <select
                      id="grp-vis"
                      className="inp"
                      value={groupIsPublic ? 'public' : 'private'}
                      onChange={(e) => setGroupIsPublic(e.target.value === 'public')}
                    >
                      <option value="public">{t('v4.comm.public_group')}</option>
                      <option value="private">{t('v4.comm.private_group')}</option>
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="grp-niche" className="tiny muted">
                      {t('v4.comm.niches_primary')}
                    </label>
                    <select
                      id="grp-niche"
                      className="inp"
                      value={groupNiche}
                      onChange={(e) => setGroupNiche(e.target.value)}
                    >
                      {CREATOR_COPY.commBroadNiches.map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="grp-cat" className="tiny muted">
                      {CREATOR_COPY.commGroupCategoryLabel}
                    </label>
                    <select
                      id="grp-cat"
                      className="inp"
                      value={groupCategory}
                      onChange={(e) => setGroupCategory(e.target.value)}
                    >
                      <option value="">{CREATOR_COPY.commGroupCategoryNone}</option>
                      {CREATOR_COPY.commCategories
                        .filter(([k]) => k !== 'all')
                        .map(([k, lbl]) => (
                          <option key={k} value={k}>
                            {lbl}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="grp-screen-q" className="tiny muted">
                      {t('v4.comm.screening_q')}
                    </label>
                    <input
                      id="grp-screen-q"
                      className="inp"
                      placeholder={CREATOR_COPY.commScreeningPlaceholder}
                      value={groupScreeningQ}
                      onChange={(e) => setGroupScreeningQ(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn primary sm">
                    {t('v5.comm.create_group_btn')}
                  </button>
                </form>
              )}

              {/* Quick Join via Private Invite Code */}
              <form
                className="well stack sm"
                style={{ padding: 10 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!inviteCodeDraft.trim()) return;
                  runAction(async () => {
                    const out = await joinCommunityGroupByInvite(inviteCodeDraft.trim());
                    setInviteCodeDraft('');
                    onBanner(`${CREATOR_COPY.commInviteJoinedNotice} ${out.name}`);
                    await onRefresh();
                  });
                }}
              >
                <span className="tiny strong">{CREATOR_COPY.commJoinByCodeTitle}</span>
                <div className="row" style={{ gap: 6 }}>
                  <input
                    className="inp"
                    placeholder={CREATOR_COPY.commJoinByCodePlaceholder}
                    value={inviteCodeDraft}
                    onChange={(e) => setInviteCodeDraft(e.target.value)}
                  />
                  <button type="submit" className="btn sm primary">
                    {CREATOR_COPY.commJoinByCodeBtn}
                  </button>
                </div>
              </form>

              {filteredGroups.length === 0 ? (
                <p className="tiny muted">
                  {allGroupsList.length === 0
                    ? CREATOR_COPY.commGroupsEmpty
                    : CREATOR_COPY.commGroupNoMatch}
                </p>
              ) : (
                filteredGroups.map((g) => {
                  const canJoin =
                    !g.is_owner &&
                    g.my_membership_status !== 'accepted' &&
                    g.my_membership_status !== 'pending';
                  const isPrivate = !g.is_public;
                  return (
                    <div className="well stack sm" key={g.group_id} style={{ padding: 12 }}>
                      <div className="between small" style={{ gap: 6 }}>
                        <strong>{g.name}</strong>
                        <span className={`tag ${isPrivate ? 'peach' : 'sky'}`}>
                          {isPrivate ? CREATOR_COPY.commPrivateBadge : CREATOR_COPY.commPublicBadge}
                        </span>
                      </div>
                      <div className="row wrap" style={{ gap: 4 }}>
                        <span className="tag">{g.niche_topic || 'Tech'}</span>
                        {g.category && <span className="tag">{humanizeToken(g.category)}</span>}
                      </div>
                      {g.description && <span className="tiny muted">{g.description}</span>}
                      <div className="between tiny">
                        <span className="muted">{`${g.member_count} · ${g.owner_name}`}</span>
                        {g.is_owner ? (
                          <span className="tag">{CREATOR_COPY.commGroupOwnerBadge}</span>
                        ) : g.my_membership_status === 'accepted' ? (
                          <span className="tag sky">{CREATOR_COPY.commGroupMemberBadge}</span>
                        ) : g.my_membership_status === 'pending' ? (
                          <StatusPill
                            status="pending"
                            labelOverride={CREATOR_COPY.commGroupPendingBadge}
                          />
                        ) : !isPrivate ? (
                          <button
                            type="button"
                            className="btn sm primary"
                            onClick={() =>
                              runAction(async () => {
                                const res = await joinCommunityGroup(g.group_id);
                                onBanner(
                                  res.joined_immediately
                                    ? CREATOR_COPY.commGroupJoinedImmediate
                                    : CREATOR_COPY.commGroupJoinedNotice
                                );
                                await onRefresh();
                              })
                            }
                          >
                            {CREATOR_COPY.commGroupJoinBtn}
                          </button>
                        ) : null}
                      </div>

                      {/* Owner One-Click Privacy Toggle & Copy Invite Link button */}
                      <div className="row wrap" style={{ gap: 6 }}>
                        {g.invite_code &&
                          (g.is_owner || g.my_membership_status === 'accepted' || g.is_public) && (
                            <button
                              type="button"
                              className="btn ghost sm"
                              onClick={() => copyGroupInviteLink(g.invite_code!)}
                            >
                              <CanopyIcon name="copy" size={12} />
                              <span>{t('v4.comm.copy_invite')}</span>
                            </button>
                          )}
                        {g.is_owner && (
                          <button
                            type="button"
                            className="btn sm"
                            onClick={() =>
                              runAction(async () => {
                                await updateCommunityGroup(g.group_id, {
                                  is_public: !g.is_public,
                                });
                                onBanner(CREATOR_COPY.commVisibilityUpdated);
                                await onRefresh();
                              })
                            }
                          >
                            <CanopyIcon name={g.is_public ? 'lock' : 'globe'} size={12} />
                            <span>
                              {g.is_public
                                ? CREATOR_COPY.commSwitchToPrivate
                                : CREATOR_COPY.commSwitchToPublic}
                            </span>
                          </button>
                        )}
                      </div>

                      {/* Private group join flow with organizer screening question OR invite code */}
                      {canJoin && isPrivate && (
                        <div className="stack sm" style={{ marginTop: 4 }}>
                          {g.screening_question && (
                            <span className="tiny strong ink2">{g.screening_question}</span>
                          )}
                          <input
                            className="inp"
                            placeholder={CREATOR_COPY.commScreeningAnswerPlaceholder}
                            aria-label={CREATOR_COPY.commScreeningAnswerLabel}
                            value={screeningAnswerByGroup[g.group_id] ?? ''}
                            onChange={(e) =>
                              setScreeningAnswerByGroup((prev) => ({
                                ...prev,
                                [g.group_id]: e.target.value,
                              }))
                            }
                          />
                          <input
                            className="inp"
                            placeholder={CREATOR_COPY.commJoinByCodePlaceholder}
                            value={inviteInputByGroup[g.group_id] ?? ''}
                            onChange={(e) =>
                              setInviteInputByGroup((prev) => ({
                                ...prev,
                                [g.group_id]: e.target.value,
                              }))
                            }
                          />
                          <button
                            type="button"
                            className="btn sm primary"
                            onClick={() =>
                              runAction(async () => {
                                const res = await joinCommunityGroup(g.group_id, {
                                  screening_answer:
                                    (screeningAnswerByGroup[g.group_id] ?? '').trim() || undefined,
                                  invite_code:
                                    (inviteInputByGroup[g.group_id] ?? '').trim() || undefined,
                                });
                                setScreeningAnswerByGroup((prev) => ({
                                  ...prev,
                                  [g.group_id]: '',
                                }));
                                setInviteInputByGroup((prev) => ({ ...prev, [g.group_id]: '' }));
                                onBanner(
                                  res.joined_immediately
                                    ? CREATOR_COPY.commGroupJoinedImmediate
                                    : CREATOR_COPY.commGroupJoinedNotice
                                );
                                await onRefresh();
                              })
                            }
                          >
                            {CREATOR_COPY.commRequestJoinBtn}
                          </button>
                        </div>
                      )}

                      {/* Owner pending join requests WITH applicant screening answers */}
                      {g.is_owner && g.pending_requests.length > 0 && (
                        <div className="stack sm" style={{ marginTop: 4 }}>
                          <span className="tiny strong">{CREATOR_COPY.commGroupPendingHeading}</span>
                          {g.pending_requests.map((req) => (
                            <div className="card stack sm" style={{ padding: 8 }} key={req.creator_id}>
                              <div className="between tiny">
                                <strong>{req.short_name}</strong>
                                <div className="row" style={{ gap: 4 }}>
                                  <button
                                    type="button"
                                    className="btn sm primary"
                                    onClick={() =>
                                      runAction(async () => {
                                        await decideCommunityGroupMember(
                                          g.group_id,
                                          req.creator_id,
                                          'accepted'
                                        );
                                        onBanner(CREATOR_COPY.commGroupDecisionNotice);
                                        await onRefresh();
                                      })
                                    }
                                  >
                                    {CREATOR_COPY.commGroupAcceptBtn}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn ghost sm"
                                    onClick={() =>
                                      runAction(async () => {
                                        await decideCommunityGroupMember(
                                          g.group_id,
                                          req.creator_id,
                                          'declined'
                                        );
                                        onBanner(CREATOR_COPY.commGroupDecisionNotice);
                                        await onRefresh();
                                      })
                                    }
                                  >
                                    {CREATOR_COPY.commGroupDeclineBtn}
                                  </button>
                                </div>
                              </div>
                              {req.screening_answer && (
                                <p className="tiny ink2">
                                  {`${CREATOR_COPY.commApplicantAnswerPrefix} ${req.screening_answer}`}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </section>

            <section className="card stack sm">
              <h2 className="h4">{t('creator.comm.your_name')}</h2>
              <form
                className="row"
                onSubmit={(e) => {
                  e.preventDefault();
                  onBanner(CREATOR_COPY.commNameSaved);
                }}
              >
                <input
                  className="inp"
                  maxLength={30}
                  value={commDisplayName}
                  onChange={(e) => setCommDisplayName(e.target.value)}
                />
                <button type="submit" className="btn sm">
                  {t('common.save')}
                </button>
              </form>
              <span className="tiny muted">{CREATOR_COPY.commYourNameHint}</span>
            </section>
          </aside>

          <div className="community-feed">
            <form
              className="card raised stack sm"
              onSubmit={(e) => {
                e.preventDefault();
                setCommPostError(null);
                runAction(async () => {
                  const parsedTags = postHashtags
                    .split(/[,\s]+/)
                    .map((s) => s.replace(/^#/, '').trim())
                    .filter(Boolean);
                  const cleanPollOpts =
                    postKind === 'poll'
                      ? pollOptionsDraft.map((o) => o.trim()).filter(Boolean)
                      : undefined;
                  try {
                    const created = await createCommunityPost({
                      category: postCategory,
                      title: postTitle,
                      body: postBody,
                      post_kind: postKind,
                      niche_topic: postNiche,
                      hashtags: parsedTags,
                      poll_options: cleanPollOpts,
                    });
                    setPostTitle('');
                    setPostBody('');
                    setPostHashtags('');
                    setPollOptionsDraft(['', '']);
                    if (created.pending_link_review || created.contains_link) {
                      onBanner(t('v3.creator.comm_link_pending'));
                    }
                    await onRefresh();
                  } catch (err) {
                    const msg =
                      err instanceof Error && err.message
                        ? err.message
                        : 'Please remove any external email addresses or contact details before posting.';
                    setCommPostError(msg);
                    throw err;
                  }
                });
              }}
            >
              <h2 className="h4">{CREATOR_COPY.commStartDiscussion}</h2>
              <div className="chips" role="group" aria-label={CREATOR_COPY.commStartDiscussion}>
                {CREATOR_COPY.commPostKinds.map(([pk, plbl]) => (
                  <button
                    type="button"
                    key={pk}
                    className={`chip ${postKind === pk ? 'on' : ''}`}
                    onClick={() => setPostKind(pk)}
                  >
                    {plbl}
                  </button>
                ))}
              </div>
              <input
                className="inp"
                required
                placeholder={t('creator.forum.title_label')}
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
              />
              <VoiceTextArea
                rows={3}
                placeholder={t('creator.forum.body_label')}
                value={postBody}
                onChange={setPostBody}
              />

              {postKind === 'poll' && (
                <div className="well stack sm">
                  <span className="lbl">{CREATOR_COPY.commPollOptionsLabel}</span>
                  {pollOptionsDraft.map((opt, idx) => (
                    <div className="row" key={`poll-opt-${idx}`}>
                      <input
                        className="inp"
                        required
                        placeholder={`${CREATOR_COPY.commPollOptionPlaceholder} ${idx + 1}`}
                        value={opt}
                        onChange={(e) =>
                          setPollOptionsDraft((prev) =>
                            prev.map((v, i) => (i === idx ? e.target.value : v))
                          )
                        }
                      />
                      {pollOptionsDraft.length > 2 && (
                        <button
                          type="button"
                          className="btn ghost sm"
                          onClick={() =>
                            setPollOptionsDraft((prev) => prev.filter((_, i) => i !== idx))
                          }
                        >
                          <CanopyIcon name="x" size={13} />
                        </button>
                      )}
                    </div>
                  ))}
                  {pollOptionsDraft.length < 5 && (
                    <button
                      type="button"
                      className="btn ghost sm"
                      style={{ alignSelf: 'flex-start' }}
                      onClick={() => setPollOptionsDraft((prev) => [...prev, ''])}
                    >
                      {CREATOR_COPY.commPollAddOption}
                    </button>
                  )}
                </div>
              )}

              <div className="grid3">
                <select
                  className="inp"
                  value={postNiche}
                  onChange={(e) => setPostNiche(e.target.value)}
                >
                  {CREATOR_COPY.commBroadNiches.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
                <select
                  className="inp"
                  value={postCategory}
                  onChange={(e) => setPostCategory(e.target.value)}
                >
                  {CREATOR_COPY.commCategories
                    .filter(([k]) => k !== 'all')
                    .map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                </select>
                <input
                  className="inp"
                  placeholder={CREATOR_COPY.commHashtagsPlaceholder}
                  aria-label={CREATOR_COPY.commHashtagsLabel}
                  value={postHashtags}
                  onChange={(e) => setPostHashtags(e.target.value)}
                />
              </div>

              {postDraftHasLink && (
                <div className="note info tiny">{t('v3.creator.comm_link_pending')}</div>
              )}
              {commPostError && (
                <div className="note warn tiny" role="alert">
                  <span>{commPostError}</span>
                </div>
              )}

              <div className="between">
                <span className="tiny muted">{CREATOR_COPY.commMaskNote}</span>
                <button type="submit" className="btn primary sm">
                  {t('creator.forum.publish_post')}
                </button>
              </div>
            </form>

            {filteredPosts.length === 0 ? (
              <EmptyState
                title={t('creator.community.title')}
                body={CREATOR_COPY.commNoPosts}
              />
            ) : (
              filteredPosts.map((p) => {
                const pRaw = p as Record<string, unknown>;
                const authorShort = formatAuthorFirstLastInitial(p.author_name);
                const myShort = formatAuthorFirstLastInitial(
                  commDisplayName || workspace.profile.short_name || displayName
                );
                const isOwnPost =
                  Boolean(pRaw.is_mine) ||
                  authorShort.toLowerCase() === myShort.toLowerCase() ||
                  p.author_name.trim().toLowerCase() ===
                    (workspace.profile.short_name || displayName).trim().toLowerCase();
                const isHelpful = helpfulPostIds.includes(p.post_id);
                const replyOpen = openReplyPostId === p.post_id || p.replies.length > 0;
                const pollOpts = p.poll_options ?? [];
                const tallies = p.poll_tallies ?? [];
                const totalVotes =
                  p.total_votes ??
                  tallies.reduce((sum, v) => {
                    return sum + (v || 0);
                  }, 0);
                const linkPending =
                  Boolean(p.contains_link) &&
                  (p.link_moderation_status === 'pending' ||
                    (Boolean(p.link_moderation_status) && p.link_moderation_status !== 'approved'));
                return (
                  <article className="card post" key={p.post_id}>
                    <div className="between">
                      <div className="row small" style={{ gap: 8 }}>
                        <UserAvatar name={authorShort} size="sm" tone="creator" />
                        <strong>{authorShort}</strong>
                        <span className="tiny muted">
                          {`${formatRelativeTime(p.created_at)} · ${humanizeToken(p.category)}`}
                        </span>
                      </div>
                      <div className="row wrap" style={{ gap: 6 }}>
                        {p.post_kind && p.post_kind !== 'discussion' && (
                          <span className="tag sky">{humanizeToken(p.post_kind)}</span>
                        )}
                        {p.niche_topic && <span className="tag">{p.niche_topic}</span>}
                        <span className="tag peach">{humanizeToken(p.category)}</span>
                        {linkPending && (
                          <StatusPill
                            status="pending_dynamisia_review"
                            labelOverride={CREATOR_COPY.commLinkPendingBadge}
                          />
                        )}
                      </div>
                    </div>
                    {editingPostId === p.post_id ? (
                      <form
                        className="well stack sm"
                        onSubmit={(e) => {
                          e.preventDefault();
                          runAction(async () => {
                            const res = await fetch(
                              `/api/v1/community/posts/${encodeURIComponent(p.post_id)}`,
                              {
                                method: 'PATCH',
                                credentials: 'include',
                                headers: { 'content-type': 'application/json' },
                                body: JSON.stringify({
                                  title: editPostTitle.trim(),
                                  body: editPostBody.trim(),
                                }),
                              }
                            );
                            const data = await res.json().catch(() => ({}));
                            if (!res.ok) {
                              throw new Error(
                                typeof data?.detail === 'string'
                                  ? data.detail
                                  : typeof data?.error === 'string'
                                    ? data.error
                                    : 'Could not update post.'
                              );
                            }
                            setEditingPostId(null);
                            onBanner('Post updated.');
                            await onRefresh();
                          });
                        }}
                      >
                        <input
                          className="inp"
                          required
                          value={editPostTitle}
                          onChange={(e) => setEditPostTitle(e.target.value)}
                        />
                        <textarea
                          className="inp"
                          rows={3}
                          required
                          value={editPostBody}
                          onChange={(e) => setEditPostBody(e.target.value)}
                        />
                        <div className="row" style={{ gap: 8 }}>
                          <button type="submit" className="btn primary sm">
                            {'Save post'}
                          </button>
                          <button
                            type="button"
                            className="btn ghost sm"
                            onClick={() => setEditingPostId(null)}
                          >
                            {'Cancel'}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <h3 className="h4">{p.title}</h3>
                        <p className="small ink2" style={{ lineHeight: 1.65 }}>{p.body}</p>
                      </>
                    )}

                    {(p.hashtags?.length ?? 0) > 0 && (
                      <div className="row wrap" style={{ gap: 6 }}>
                        {(p.hashtags ?? []).map((ht) => (
                          <span className="tag" key={ht}>{`#${ht}`}</span>
                        ))}
                      </div>
                    )}

                    {/* Interactive Poll Voting */}
                    {pollOpts.length > 0 && (
                      <div className="stack sm" style={{ marginTop: 4 }}>
                        {pollOpts.map((opt, idx) => {
                          const count = tallies[idx] ?? 0;
                          let pct = 0;
                          if (totalVotes !== 0) {
                            pct = Math.round((count / totalVotes) * 100);
                          }
                          const voted = p.my_vote === idx;
                          return (
                            <button
                              type="button"
                              key={`${p.post_id}-poll-${idx}`}
                              className={`poll-opt ${voted ? 'voted' : ''}`}
                              disabled={isOwnPost}
                              title={isOwnPost ? 'You cannot vote on your own post' : undefined}
                              onClick={() => {
                                if (isOwnPost) return;
                                runAction(async () => {
                                  await voteCommunityPoll(p.post_id, idx);
                                  onBanner(CREATOR_COPY.commPollVotedNotice);
                                  await onRefresh();
                                });
                              }}
                            >
                              <span>{opt}</span>
                              <span className="tiny num muted">
                                {`${count} (${pct}%)`}
                              </span>
                            </button>
                          );
                        })}
                        <span className="tiny muted">
                          {`${totalVotes} ${totalVotes === 1 ? CREATOR_COPY.commPollVoteUnit : CREATOR_COPY.commPollVotesUnit}`}
                        </span>
                      </div>
                    )}

                    <div className="row wrap" style={{ gap: 6 }}>
                      <button
                        type="button"
                        className="btn ghost sm"
                        aria-pressed={isHelpful}
                        disabled={isOwnPost}
                        title={isOwnPost ? 'You cannot vote on your own post' : undefined}
                        onClick={() => {
                          if (isOwnPost) return;
                          setHelpfulPostIds((prev) => toggleArr(prev, p.post_id));
                        }}
                      >
                        <CanopyIcon name="check" size={13} />
                        <span>
                          {`${t('creator.comm.helpful')}${isHelpful ? ' · 1' : ''}`}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() =>
                          setOpenReplyPostId(
                            openReplyPostId === p.post_id ? null : p.post_id
                          )
                        }
                      >
                        <CanopyIcon name="msg" size={13} />
                        <span>
                          {`${p.replies.length} ${p.replies.length === 1 ? CREATOR_COPY.commReplyCount : CREATOR_COPY.commRepliesCount}`}
                        </span>
                      </button>
                      {!isOwnPost && (
                        <button
                          type="button"
                          className="btn ghost sm"
                          onClick={() => {
                            setReportingTarget((cur) =>
                              cur?.kind === 'post' && cur.id === p.post_id
                                ? null
                                : { kind: 'post', id: p.post_id }
                            );
                            setReportReason(CREATOR_COPY.commReportReasons[0]);
                            setReportDetails('');
                          }}
                        >
                          <CanopyIcon name="flag" size={13} />
                          <span>{t('v4.comm.report_post')}</span>
                        </button>
                      )}
                      {isOwnPost && (
                        <>
                          <button
                            type="button"
                            className="btn ghost sm"
                            onClick={() => {
                              setEditingPostId(p.post_id);
                              setEditPostTitle(p.title);
                              setEditPostBody(p.body);
                            }}
                          >
                            {'Edit'}
                          </button>
                          <button
                            type="button"
                            className="btn ghost sm"
                            onClick={() =>
                              runAction(async () => {
                                const res = await fetch(
                                  `/api/v1/community/posts/${encodeURIComponent(p.post_id)}`,
                                  { method: 'DELETE', credentials: 'include' }
                                );
                                if (!res.ok) throw new Error('Could not delete post.');
                                onBanner('Post deleted.');
                                await onRefresh();
                              })
                            }
                          >
                            {'Delete'}
                          </button>
                        </>
                      )}
                    </div>

                    {renderInlineReportBox('post', p.post_id)}

                    {replyOpen && (
                      <div className="stack sm" style={{ marginTop: 6 }}>
                        {p.replies.map((r) => (
                          <div className="well small reply stack sm" key={r.id}>
                            <div className="between">
                              <strong>{formatAuthorFirstLastInitial(r.author_name)}</strong>
                              <div className="row" style={{ gap: 6 }}>
                                <span className="tiny muted">{formatRelativeTime(r.created_at)}</span>
                                <button
                                  type="button"
                                  className="btn ghost sm"
                                  style={{ padding: '2px 6px', fontSize: 11 }}
                                  onClick={() => {
                                    setReportingTarget((cur) =>
                                      cur?.kind === 'comment' && cur.id === r.id
                                        ? null
                                        : { kind: 'comment', id: r.id }
                                    );
                                    setReportReason(CREATOR_COPY.commReportReasons[0]);
                                    setReportDetails('');
                                  }}
                                >
                                  <CanopyIcon name="flag" size={11} />
                                  <span>{t('v4.comm.report_comment')}</span>
                                </button>
                              </div>
                            </div>
                            <p style={{ marginTop: 2 }}>{r.body}</p>
                            {renderInlineReportBox('comment', r.id)}
                          </div>
                        ))}
                        <div className="row">
                          <input
                            className="inp"
                            placeholder={t('creator.forum.reply_placeholder')}
                            value={replyByPost[p.post_id] ?? ''}
                            onChange={(e) =>
                              setReplyByPost((prev) => ({ ...prev, [p.post_id]: e.target.value }))
                            }
                          />
                          <button
                            type="button"
                            className="btn sm primary"
                            onClick={() =>
                              runAction(async () => {
                                await createCommunityReply(
                                  p.post_id,
                                  replyByPost[p.post_id] ?? ''
                                );
                                setReplyByPost((prev) => ({ ...prev, [p.post_id]: '' }));
                                await onRefresh();
                              })
                            }
                          >
                            {t('creator.forum.reply_btn')}
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </div>
      </section>
    );
  }

  // ============================================================================
  // 13. CREATOR SHOP & PURCHASES (`#/c/shop` & `#/c/shop/purchases` - Coming Soon Full Gate)
  // ============================================================================
  if (cleanRoute === '/c/shop' || cleanRoute === '/c/shop/purchases') {
    const isPurchases = cleanRoute === '/c/shop/purchases';
    return (
      <ComingSoonPage
        title={
          isPurchases
            ? t('v3.coming_soon.purchases_title')
            : t('v3.coming_soon.shop_title')
        }
        description={
          isPurchases
            ? t('v3.coming_soon.purchases_desc')
            : t('v3.coming_soon.shop_desc')
        }
        homeLabel={t('v3.coming_soon.back_home')}
        onBackHome={() => onNavigateHash('#/c/dash')}
      />
    );
  }

  // ============================================================================
  // 14. ASK DYNA PAGE (`#/c/guide` - Coming Soon Dyna AI + Live 24h SLA Team Support)
  // ============================================================================
  if (cleanRoute === '/c/guide') {
    return (
      <section className="stack">
        <div className="page-head">
          <div>
            <h1>{'Ask Dyna'}</h1>
            <p>{'Reach the Dynamisia support team (24-hour response SLA). Dyna AI is coming soon.'}</p>
          </div>
        </div>

        <nav className="tabs" aria-label="Ask Dyna">
          <button
            type="button"
            className={guideTab === 'team' ? 'on' : ''}
            onClick={() => setGuideTab('team')}
          >
            {t('creator.dyna.tab_team')}
          </button>
          <button
            type="button"
            className={guideTab === 'ai' ? 'on' : ''}
            onClick={() => setGuideTab('ai')}
          >
            <span>{'Dyna AI'}</span>{' '}
            <ComingSoonPill label={t('common.coming_soon')} />
          </button>
        </nav>

        {guideTab === 'ai' ? (
          <div className="card raised stack coming-soon-hero">
            <ComingSoonPill label={t('common.coming_soon')} />
            <h2>{'Dyna AI - Coming soon'}</h2>
            <p className="muted">
              {'Live AI auto-generation is disabled while we finalize Dyna AI. In the meantime, send your question to our team for a guaranteed 24-hour response.'}
            </p>
            <div className="row wrap">
              <button
                type="button"
                className="btn primary"
                onClick={() => setGuideTab('team')}
              >
                {t('creator.dyna.tab_team')}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => onNavigateHash('#/c/dash')}
              >
                {t('v3.coming_soon.back_home')}
              </button>
            </div>
          </div>
        ) : (
          <form
            className="card raised stack"
            style={{ maxWidth: 720 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!teamAskText.trim()) return;
              const body = teamAskText.trim();
              runAction(async () => {
                await createSharedSupportTicket({
                  subject: `Ask Dyna Inquiry - ${displayName}`,
                  body,
                  page_location: 'Ask Dyna',
                });
                fetch('/api/v1/creator/dyna/ask', {
                  method: 'POST',
                  credentials: 'include',
                  headers: { 'content-type': 'application/json' },
                  body: JSON.stringify({ prompt: body, route_to_support: true }),
                }).catch(() => {});
                setTeamAskText('');
                setGuideSubmittedSla(true);
                onBanner('Inquiry logged in Support Requests. Expect a response within 24 hours.');
                await onRefresh();
              });
            }}
          >
            <div className="between">
              <h2 className="h3">{t('creator.dyna.tab_team')}</h2>
              <span className="tag sky">{'24-hour response SLA'}</span>
            </div>
            <p className="small ink2">
              {`e.g. "Hi, my name is ${displayName}, and I need help with payments." Inquiries go straight to Support Requests with a 24-hour response window.`}
            </p>
            <VoiceTextArea
              rows={4}
              placeholder={`Hi, my name is ${displayName}, and I need help with...`}
              value={teamAskText}
              onChange={(val) => {
                setTeamAskText(val);
                if (guideSubmittedSla) setGuideSubmittedSla(false);
              }}
            />
            {guideSubmittedSla && (
              <div className="note info" role="status">
                <strong>{'24-Hour Response SLA: '}</strong>
                <span>
                  {'Your inquiry has been saved to Support Requests. A member of the Dynamisia team will reply within 24 hours.'}
                </span>
              </div>
            )}
            <div className="between">
              <a className="btn sm" href="#/support" onClick={(e) => onAnchor(e, '#/support')}>
                {t('shell.open_full_support')}
              </a>
              <button type="submit" className="btn primary">
                {'Send question'}
              </button>
            </div>
          </form>
        )}
      </section>
    );
  }

  // ============================================================================
  // 15. PORTFOLIO (`#/c/portfolio` - Creator-only, clean, NO brand preview, NO duration, single + icon)
  // ============================================================================
  if (cleanRoute === '/c/portfolio') {
    const sortedSamples = [...workspace.portfolio].sort((a, b) => {
      const af = featuredSampleIds.includes(a.id) ? 1 : 0;
      const bf = featuredSampleIds.includes(b.id) ? 1 : 0;
      return bf - af;
    });

    return (
      <section className="stack">
        <div className="page-head">
          <div>
            <h1>{CREATOR_COPY.portfolioTitle}</h1>
            <p>{CREATOR_COPY.portfolioCleanSub}</p>
          </div>
        </div>

        <section className="stack sm">
          <h2 className="h3">
            {CREATOR_COPY.portfolioYourSamples}{' '}
            <span className="muted">{sortedSamples.length}</span>
          </h2>
          {sortedSamples.length === 0 ? (
            <EmptyState
              title={CREATOR_COPY.portfolioTitle}
              body={t('creator.portfolio.empty')}
            />
          ) : (
            <div className="port">
              {sortedSamples.map((item) => {
                const isFeatured = featuredSampleIds.includes(item.id);
                const meta = portMetaById[item.id];
                const rawItem = item as Record<string, unknown>;
                const mediaUrl =
                  (typeof rawItem.media_url === 'string' && rawItem.media_url) ||
                  (typeof rawItem.file_url === 'string' && rawItem.file_url) ||
                  meta?.mediaUrl ||
                  null;
                const mediaKind =
                  (typeof rawItem.media_kind === 'string' && rawItem.media_kind) ||
                  meta?.mediaKind ||
                  null;
                const posterUrl =
                  (typeof rawItem.poster_url === 'string' && rawItem.poster_url) ||
                  (typeof rawItem.thumbnail_url === 'string' && rawItem.thumbnail_url) ||
                  null;
                const itemWidth =
                  typeof rawItem.width === 'number' ? rawItem.width : meta?.width;
                const itemHeight =
                  typeof rawItem.height === 'number' ? rawItem.height : meta?.height;
                const aspectLabel =
                  (typeof rawItem.aspect_ratio === 'string' && rawItem.aspect_ratio) ||
                  meta?.aspectRatio ||
                  (itemWidth && itemHeight ? computeAspectRatioLabel(itemWidth, itemHeight) : null);
                return (
                  <article className="ccard stack sm" key={item.id} style={{ padding: 12 }}>
                    <PortfolioThumb
                      title={item.title}
                      durationSeconds={null}
                      seed={item.id}
                      featured={isFeatured}
                      mediaUrl={mediaUrl}
                      mediaKind={mediaKind}
                      posterUrl={posterUrl}
                      aspectRatio={aspectLabel}
                    />
                    <strong className="small clamp1">{item.title}</strong>
                    {meta?.desc && <p className="tiny muted">{meta.desc}</p>}
                    <div className="chips">
                      <span className="tag">{humanizeToken(item.format)}</span>
                      <span className="tag sky">{humanizeToken(item.niche)}</span>
                      {aspectLabel && <span className="tag">{aspectLabel}</span>}
                      {itemWidth && itemHeight ? (
                        <span className="tag num">{`${itemWidth}x${itemHeight}`}</span>
                      ) : null}
                      {meta?.lang && <span className="tag">{humanizeToken(meta.lang)}</span>}
                    </div>
                    {(meta?.caps?.length ?? 0) > 0 && (
                      <div className="chips">
                        {(meta?.caps ?? []).map((cap) => (
                          <span className="tag" key={cap}>
                            {cap}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="row wrap" style={{ marginTop: 'auto' }}>
                      <button
                        type="button"
                        className="btn sm"
                        aria-pressed={isFeatured}
                        onClick={() => toggleFeaturedSample(item.id)}
                      >
                        {isFeatured
                          ? `★ ${CREATOR_COPY.portfolioFeatured}`
                          : `☆ ${CREATOR_COPY.portfolioFeatureBtn}`}
                      </button>
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() =>
                          runAction(async () => {
                            await deleteCreatorPortfolioItem(item.id);
                            await onRefresh();
                          })
                        }
                      >
                        {t('creator.portfolio.delete_btn')}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <form
          className="card raised stack"
          onSubmit={(e) => {
            e.preventDefault();
            runAction(async () => {
              if (!portSelectedFile) {
                throw new Error('Please choose a video or image file to upload.');
              }
              setPortUploadProgress(1);
              let uploaded: { url: string; id: string; content_type: string; size_bytes: number };
              try {
                uploaded = await uploadDurableMedia(portSelectedFile, 'portfolio', setPortUploadProgress);
              } finally {
                setPortUploadProgress(null);
              }
              const payload: Record<string, unknown> = {
                title: portTitle,
                niche: portNiche,
                format: portFormat,
                duration_seconds: 30,
                media_url: uploaded.url,
              };
              if (portFileName) payload.file_name = portFileName;
              if (portMediaProbe) {
                payload.media_kind = portMediaProbe.mediaKind;
                if (portMediaProbe.width > 0) payload.width = portMediaProbe.width;
                if (portMediaProbe.height > 0) payload.height = portMediaProbe.height;
                if (portMediaProbe.aspectRatio) payload.aspect_ratio = portMediaProbe.aspectRatio;
              }
              const res = await fetch('/api/v1/creator/portfolio', {
                method: 'POST',
                credentials: 'include',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(payload),
              });
              const created = await res.json().catch(() => ({}));
              if (!res.ok) {
                throw new Error(
                  typeof created?.detail === 'string'
                    ? created.detail
                    : typeof created?.error?.message === 'string'
                      ? created.error.message
                      : typeof created?.error === 'string'
                        ? created.error
                        : 'Could not add portfolio sample.'
                );
              }
              if (created?.id) {
                const cidStr = String(created.id);
                savePortfolioSampleMeta(cidStr, {
                  desc: portDesc.trim() || undefined,
                  lang: portLang,
                  caps: portCaps,
                  mediaUrl: uploaded.url,
                  mediaKind: portMediaProbe?.mediaKind,
                  width: portMediaProbe?.width,
                  height: portMediaProbe?.height,
                  aspectRatio: portMediaProbe?.aspectRatio,
                });
                if (portFeatureOnAdd) {
                  toggleFeaturedSample(cidStr);
                }
              }
              setPortTitle('');
              setPortDesc('');
              setPortCaps([]);
              setPortFileName(null);
              setPortSelectedFile(null);
              setPortMediaProbe(null);
              setPortPermChecked(false);
              setPortFeatureOnAdd(false);
              await onRefresh();
            });
          }}
        >
          <div className="between wrap" style={{ gap: 8 }}>
            <h2 className="h3">{CREATOR_COPY.portfolioAddSingleLabel}</h2>
            {workspace.storage_quota && (
              <span className="tag num" title="Combined account cloud storage quota">
                {`Storage: ${(workspace.storage_quota.used_bytes / (1024 * 1024)).toFixed(1)} / ${(workspace.storage_quota.limit_bytes / (1024 * 1024)).toFixed(0)} MB`}
              </span>
            )}
          </div>
          {portUploadProgress !== null && (
            <div className="stack sm" role="status" aria-live="polite">
              <div className="between tiny">
                <span>{'Uploading media to secure cloud storage...'}</span>
                <span className="num">{`${portUploadProgress}%`}</span>
              </div>
              <div className="scorebar">
                <i style={{ width: `${portUploadProgress}%`, background: 'var(--gradient-bridge)' }} />
              </div>
            </div>
          )}
          <CanopyFileUploader
            id="pf-clip-file"
            label={CREATOR_COPY.portfolioDropSingleTitle}
            buttonLabel={CREATOR_COPY.portfolioUploadBtn}
            hint={CREATOR_COPY.portfolioUploadDropHint}
            accept="video/mp4,video/quicktime,video/webm,image/png,image/jpeg,image/webp"
            selectedFileName={portFileName}
            onFilesSelected={(files) => {
              const f = files[0];
              if (f) {
                setPortFileName(f.name);
                setPortSelectedFile(f);
                if (!portTitle) {
                  setPortTitle(f.name.replace(/\.[^.]+$/, ''));
                }
                void probeSelectedMediaFile(f).then((meta) => {
                  setPortMediaProbe(meta);
                });
              }
            }}
            onClear={() => {
              setPortFileName(null);
              setPortSelectedFile(null);
              setPortMediaProbe(null);
            }}
          />
          {portMediaProbe && (
            <div className="well stack sm">
              <div className="row wrap" style={{ gap: 8 }}>
                <span className="tag sky">{portMediaProbe.aspectRatio}</span>
                {portMediaProbe.width > 0 && portMediaProbe.height > 0 && (
                  <span className="tag num">{`${portMediaProbe.width}x${portMediaProbe.height}`}</span>
                )}
              </div>
              {portMediaProbe.mediaKind === 'video' && portMediaProbe.isSubHd && (
                <div className="note warn tiny" role="status">
                  <span>
                    {'Quality tip: This clip is below HD. For best brand matching, export portfolio videos at 1080x1920 (vertical 9:16) with 3-8 Mbps bitrate.'}
                  </span>
                </div>
              )}
            </div>
          )}
          <div className="grid2">
            <div className="field">
              <label htmlFor="pf-title">{t('creator.portfolio.sample_title')}</label>
              <input
                id="pf-title"
                className="inp"
                required
                value={portTitle}
                onChange={(e) => setPortTitle(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="pf-lang">{CREATOR_COPY.portfolioLanguage}</label>
              <select
                id="pf-lang"
                className="inp"
                value={portLang}
                onChange={(e) => setPortLang(e.target.value)}
              >
                {CREATOR_COPY.accountLocales.map(([code, lbl]) => (
                  <option key={code} value={code}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="pf-niche">{t('campaigns.niche_label')}</label>
              <input
                id="pf-niche"
                className="inp"
                value={portNiche}
                onChange={(e) => setPortNiche(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="pf-format">{t('creator.portfolio.format')}</label>
              <select
                id="pf-format"
                className="inp"
                value={portFormat}
                onChange={(e) => setPortFormat(e.target.value)}
              >
                {CREATOR_FORMATS.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {fmt}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="pf-desc">{CREATOR_COPY.portfolioShortDesc}</label>
            <textarea
              id="pf-desc"
              className="inp"
              rows={2}
              placeholder={CREATOR_COPY.portfolioShortDescPlaceholder}
              value={portDesc}
              onChange={(e) => setPortDesc(e.target.value)}
            />
          </div>
          <div className="field">
            <label>{CREATOR_COPY.portfolioCapabilities}</label>
            <div className="chips">
              {CREATOR_CAPABILITIES.map((cap) => {
                const on = portCaps.includes(cap);
                return (
                  <label key={cap} className={`chip ${on ? 'on' : ''}`}>
                    <input
                      type="checkbox"
                      style={{ display: 'none' }}
                      checked={on}
                      onChange={() => setPortCaps((prev) => toggleArr(prev, cap))}
                    />
                    <span>{cap}</span>
                  </label>
                );
              })}
            </div>
          </div>
          <label className="row small">
            <input
              type="checkbox"
              required
              checked={portPermChecked}
              onChange={(e) => setPortPermChecked(e.target.checked)}
            />
            <span>{t('v3.creator.portfolio_perm')}</span>
          </label>
          <label className="row small">
            <input
              type="checkbox"
              checked={portFeatureOnAdd}
              onChange={(e) => setPortFeatureOnAdd(e.target.checked)}
            />
            <span>{CREATOR_COPY.portfolioFeatureCheck}</span>
          </label>
          <div>
            <button type="submit" className="btn primary">
              <span>{`+ ${CREATOR_COPY.portfolioAddSingleLabel}`}</span>
            </button>
          </div>
        </form>
      </section>
    );
  }

  // ============================================================================
  // 15B. CREATOR DIARY ("The Creator Brain" - `#/c/diary`, Card + Virtual Notebook, Themes, Rich Blocks & Canva MCP)
  // ============================================================================
  if (cleanRoute === '/c/diary') {
    const sortedDiary = [...diaryItems].sort((a, b) => {
      if (a.position_order !== b.position_order) return a.position_order - b.position_order;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    const dq = diarySearch.trim().toLowerCase();
    const visibleDiary = sortedDiary.filter((item) => {
      const filterOk =
        diaryFilter === 'all'
          ? true
          : diaryFilter === 'alerts'
            ? Boolean(item.calendar_alert_at)
            : diaryFilter === 'notes_ideas'
              ? item.item_kind === 'note' || item.item_kind === 'idea'
              : diaryFilter === 'screenshot'
                ? item.item_kind === 'screenshot'
                : diaryFilter === 'media'
                  ? ['image', 'pdf', 'video', 'audio', 'media'].includes(item.item_kind) ||
                    Boolean(item.file_name)
                  : item.item_kind === diaryFilter;
      const qOk =
        !dq ||
        `${item.title} ${item.body} ${item.file_name} ${item.media_url} ${item.calendar_category}`
          .toLowerCase()
          .includes(dq);
      return filterOk && qOk;
    });

    const reloadDiary = async () => {
      const fresh = await listCreatorDiary().catch(() => null);
      if (fresh) {
        setDiaryItems(fresh.items ?? []);
        if (fresh.diary_theme) setDiaryTheme(fresh.diary_theme);
        if (fresh.max_media_bytes > 0) setDiaryMaxBytes(fresh.max_media_bytes);
      }
      await onRefresh();
    };

    const saveDiaryTheme = async (next: CreatorDiaryTheme) => {
      setDiaryTheme(next);
      const out = await updateCreatorDiaryTheme(next);
      if (out?.diary_theme) setDiaryTheme(out.diary_theme);
      onBanner(CREATOR_COPY.diaryThemeSavedNotice);
    };

    const moveDiaryCard = async (index: number, delta: -1 | 1) => {
      const targetIdx = index + delta;
      if (targetIdx < 0 || targetIdx >= sortedDiary.length) return;
      const current = sortedDiary[index];
      const neighbor = sortedDiary[targetIdx];
      const reordered = sortedDiary.map((it, idx) => {
        if (idx === index) return { item: it, order: targetIdx };
        if (idx === targetIdx) return { item: it, order: index };
        return { item: it, order: idx };
      });
      await Promise.all([
        updateCreatorDiaryItem(current.id, { position_order: targetIdx }),
        updateCreatorDiaryItem(neighbor.id, { position_order: index }),
        ...reordered
          .filter(
            (r) =>
              r.item.id !== current.id &&
              r.item.id !== neighbor.id &&
              r.item.position_order !== r.order
          )
          .map((r) => updateCreatorDiaryItem(r.item.id, { position_order: r.order })),
      ]);
      await reloadDiary();
    };

    const openEditDiary = (item: CreatorDiaryItem) => {
      if (editingDiaryId === item.id) {
        setEditingDiaryId(null);
        return;
      }
      setEditingDiaryId(item.id);
      setEditDiaryTitle(item.title);
      setEditDiaryBody(item.body);
      setEditDiaryAlertAt(formatAlertForInput(item.calendar_alert_at));
      setEditDiaryAlertCat(item.calendar_category || 'custom');
    };

    const renderDiaryEntryCard = (item: CreatorDiaryItem, inNotebook = false) => {
      const globalIdx = sortedDiary.findIndex((x) => {
        return x.id === item.id;
      });
      const isEditing = editingDiaryId === item.id;
      const isPostIt = item.item_kind === 'post_it';
      const isScreenshot = item.item_kind === 'screenshot';
      const showImagePreview = isImageMediaUrl(item.media_url, item.mime_type, item.file_name);
      const isWebLink =
        Boolean(item.media_url) &&
        /^https?:\/\//i.test(item.media_url.trim()) &&
        !showImagePreview;
      const hasMediaFile =
        Boolean(item.file_name) ||
        ['image', 'video', 'audio', 'pdf', 'media'].includes(item.item_kind);

      const cardBg = isPostIt
        ? item.color_hex || '#FEF3C7'
        : inNotebook
          ? 'rgba(255, 255, 255, 0.92)'
          : item.color_hex || '#FEF3C7';

      return (
        <article
          key={item.id}
          className={`diary-card ${isPostIt ? 'is-postit' : ''}`}
          style={{
            backgroundColor: cardBg,
            color: 'var(--ink)',
            borderLeft: inNotebook
              ? `4px solid ${diaryTheme.accent || '#E9849A'}`
              : undefined,
            cursor: !isEditing && inNotebook ? 'pointer' : undefined,
          }}
          onClick={() => {
            if (inNotebook && !isEditing) {
              openEditDiary(item);
            }
          }}
        >
          <div
            className="between"
            style={{ gap: 6 }}
            onClick={(e) => {
              if (inNotebook) e.stopPropagation();
            }}
          >
            <div className="row wrap" style={{ gap: 4 }}>
              <span className={`tag ${isScreenshot ? 'sky' : isPostIt ? 'peach' : ''}`}>
                {isScreenshot ? t('v5.diary.screenshot_kind') : humanizeToken(item.item_kind)}
              </span>
              <span className="tag">
                <CanopyIcon name="lock" size={11} />
              </span>
            </div>
            <div className="row" style={{ gap: 4 }}>
              {!inNotebook && (
                <>
                  <button
                    type="button"
                    className="btn ghost sm"
                    disabled={globalIdx <= 0}
                    aria-label={CREATOR_COPY.diaryMoveLeft}
                    title={CREATOR_COPY.diaryMoveLeft}
                    onClick={() => runAction(() => moveDiaryCard(globalIdx, -1))}
                  >
                    {'←'}
                  </button>
                  <button
                    type="button"
                    className="btn ghost sm"
                    disabled={globalIdx < 0 || globalIdx >= sortedDiary.length - 1}
                    aria-label={CREATOR_COPY.diaryMoveRight}
                    title={CREATOR_COPY.diaryMoveRight}
                    onClick={() => runAction(() => moveDiaryCard(globalIdx, 1))}
                  >
                    {'→'}
                  </button>
                </>
              )}
              <button
                type="button"
                className="btn ghost sm"
                aria-label={CREATOR_COPY.diaryEditBtn}
                onClick={() => openEditDiary(item)}
              >
                {CREATOR_COPY.diaryEditBtn}
              </button>
              <button
                type="button"
                className="btn ghost sm"
                aria-label={CREATOR_COPY.diaryDeleteBtn}
                onClick={() =>
                  runAction(async () => {
                    await deleteCreatorDiaryItem(item.id);
                    onBanner(CREATOR_COPY.diaryDeletedNotice);
                    await reloadDiary();
                  })
                }
              >
                <CanopyIcon name="x" size={13} />
              </button>
            </div>
          </div>

          {isEditing ? (
            <form
              className="stack sm"
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => {
                e.preventDefault();
                runAction(async () => {
                  await updateCreatorDiaryItem(item.id, {
                    title: editDiaryTitle.trim() || item.title,
                    body: editDiaryBody,
                    calendar_alert_at: editDiaryAlertAt
                      ? normalizeDiaryAlertIso(editDiaryAlertAt)
                      : undefined,
                    clear_calendar_alert: !editDiaryAlertAt.trim(),
                    calendar_category: editDiaryAlertCat,
                  });
                  setEditingDiaryId(null);
                  onBanner(CREATOR_COPY.diaryUpdatedNotice);
                  await reloadDiary();
                });
              }}
            >
              <input
                className="inp"
                required
                value={editDiaryTitle}
                onChange={(e) => setEditDiaryTitle(e.target.value)}
              />
              <textarea
                className="inp"
                rows={3}
                value={editDiaryBody}
                onChange={(e) => setEditDiaryBody(e.target.value)}
              />
              <input
                type="datetime-local"
                className="inp"
                value={editDiaryAlertAt}
                onChange={(e) => setEditDiaryAlertAt(e.target.value)}
              />
              <select
                className="inp"
                value={editDiaryAlertCat}
                onChange={(e) => setEditDiaryAlertCat(e.target.value)}
              >
                {CREATOR_COPY.diaryAlertCategories.map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
              <div className="row wrap" style={{ gap: 6 }}>
                <button type="submit" className="btn primary sm">
                  {CREATOR_COPY.diarySaveEditBtn}
                </button>
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => setEditingDiaryId(null)}
                >
                  {t('common.cancel')}
                </button>
              </div>
            </form>
          ) : (
            <>
              <h3 className="h4">{item.title}</h3>
              {item.body && (
                <p className="small ink2" style={{ whiteSpace: 'pre-wrap' }}>
                  {item.body}
                </p>
              )}
            </>
          )}

          {/* Screenshot / Image Preview */}
          {showImagePreview && item.media_url && (
            <a
              href={item.media_url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={item.media_url}
                alt={item.title}
                className="diary-media-preview"
              />
            </a>
          )}

          {/* Compact Media Attachment Chip */}
          {hasMediaFile && !showImagePreview && (
            <div onClick={(e) => e.stopPropagation()}>
              <CompactAttachmentChip
                filename={item.file_name || item.title}
                url={item.media_url || undefined}
                mimeType={item.mime_type || undefined}
                sizeLabel={item.size_bytes > 0 ? formatFileSize(item.size_bytes) : undefined}
              />
            </div>
          )}

          {/* Clean Clickable Idea Link Preview Card */}
          {isWebLink && (
            <a
              className="well stack sm"
              style={{
                padding: 10,
                background: 'rgba(255,255,255,0.84)',
                textDecoration: 'none',
                color: 'var(--ink)',
              }}
              href={item.media_url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="between wrap" style={{ gap: 6 }}>
                <span className="tag sky">
                  <CanopyIcon name="link" size={11} />{' '}
                  <span>{extractHostnameLabel(item.media_url)}</span>
                </span>
                <span className="tiny strong">{CREATOR_COPY.diaryLinkPreviewOpen}</span>
              </div>
              <span className="tiny muted clamp1" style={{ wordBreak: 'break-all' }}>
                {item.media_url}
              </span>
            </a>
          )}

          {/* Calendar Alert Badge & One-Click Done Toggle */}
          {item.calendar_alert_at && (
            <div
              className="well stack sm"
              style={{ padding: 10, background: 'rgba(255,255,255,0.78)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="between wrap" style={{ gap: 6 }}>
                <span className="tiny strong">
                  <CanopyIcon name="cal" size={12} />{' '}
                  {formatFriendlyDate(item.calendar_alert_at, 'datetime')}
                </span>
                <StatusPill
                  status={item.alert_completed ? 'completed' : 'scheduled'}
                  labelOverride={
                    item.alert_completed
                      ? CREATOR_COPY.diaryAlertDone
                      : CREATOR_COPY.diaryAlertPending
                  }
                />
              </div>
              <div className="row wrap" style={{ gap: 6 }}>
                <span className="tag">{humanizeToken(item.calendar_category || 'custom')}</span>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() =>
                    runAction(async () => {
                      await updateCreatorDiaryItem(item.id, {
                        alert_completed: !item.alert_completed,
                      });
                      onBanner(CREATOR_COPY.diaryUpdatedNotice);
                      await reloadDiary();
                    })
                  }
                >
                  <CanopyIcon name="check" size={12} />
                  <span>
                    {item.alert_completed
                      ? CREATOR_COPY.diaryMarkPending
                      : CREATOR_COPY.diaryMarkDone}
                  </span>
                </button>
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() =>
                    runAction(async () => {
                      await updateCreatorDiaryItem(item.id, {
                        clear_calendar_alert: true,
                      });
                      onBanner(CREATOR_COPY.diaryUpdatedNotice);
                      await reloadDiary();
                    })
                  }
                >
                  {CREATOR_COPY.diaryClearAlert}
                </button>
              </div>
            </div>
          )}

          {/* Quick Color Swatch Bar */}
          <div
            className="between"
            style={{ marginTop: 'auto', paddingTop: 4 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="row" style={{ gap: 5 }}>
              {CREATOR_COPY.diarySwatches.map((sw) => (
                <button
                  key={`${item.id}-${sw.hex}`}
                  type="button"
                  className={`diary-color-dot ${item.color_hex === sw.hex ? 'on' : ''}`}
                  style={{ backgroundColor: sw.hex, width: 18, height: 18 }}
                  aria-label={sw.name}
                  title={sw.name}
                  onClick={() =>
                    runAction(async () => {
                      await updateCreatorDiaryItem(item.id, { color_hex: sw.hex });
                      await reloadDiary();
                    })
                  }
                />
              ))}
            </div>
            <span className="tiny muted">{formatFriendlyDate(item.updated_at, 'card')}</span>
          </div>
        </article>
      );
    };

    const entriesPerSpread = 4;
    const totalSpreads = Math.max(1, Math.ceil(visibleDiary.length / entriesPerSpread));
    const safeSpreadIdx = Math.min(notebookSpreadIdx, totalSpreads - 1);
    const spreadSlice = visibleDiary.slice(
      safeSpreadIdx * entriesPerSpread,
      safeSpreadIdx * entriesPerSpread + entriesPerSpread
    );
    const leftPageItems = spreadSlice.slice(0, 2);
    const rightPageItems = spreadSlice.slice(2, 4);
    const leftPageNum = safeSpreadIdx * 2 + 1;
    const rightPageNum = safeSpreadIdx * 2 + 2;
    const pageStyleCls =
      diaryTheme.page_style === 'dotted'
        ? 'style-dotted'
        : diaryTheme.page_style === 'grid'
          ? 'style-grid'
          : diaryTheme.page_style === 'blank'
            ? ''
            : 'style-ruled';
    const isDarkNotebook =
      diaryTheme.preset === 'midnight_studio' || isDarkHexColor(diaryTheme.cover);

    const mcpEndpointSnippet = JSON.stringify(
      {
        endpoint: `${typeof window !== 'undefined' ? window.location.origin : ''}/api/v1/mcp`,
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'dynamisia_import_canva_asset',
          arguments: {
            title: canvaTitle.trim() || 'Canva UGC Storyboard',
            canva_url: canvaUrl.trim() || 'https://www.canva.com/design/example',
            notes: canvaNotes.trim() || 'Private hook outline',
          },
        },
      },
      null,
      2
    );

    const postItEntries = sortedDiary.filter((d) => d.item_kind === 'post_it');
    const hubDocs =
      diaryHub?.third_party_documents && diaryHub.third_party_documents.length > 0
        ? diaryHub.third_party_documents
        : (workspace.shared_documents ?? []).map((doc) => ({
            id: doc.id,
            title: doc.title,
            item_kind: doc.item_kind,
            file_name: doc.file_name ?? undefined,
            content_or_url: doc.content_or_url ?? undefined,
            created_at: doc.created_at,
          }));
    const hubSocials =
      diaryHub?.social_platforms && diaryHub.social_platforms.length > 0
        ? diaryHub.social_platforms
        : socialAccounts.map((sa) => ({
            id: sa.id,
            platform: sa.platform,
            handle: sa.handle,
            profile_url: sa.profile_url ?? undefined,
            followers_count: sa.followers_count ?? null,
          }));

    return (
      <section className="stack" style={{ gap: 16 }}>
        <div className="page-head">
          <div>
            <div className="row wrap" style={{ gap: 8 }}>
              <h1>{'Creator Diary'}</h1>
              <span className="tag peach">
                <CanopyIcon name="lock" size={12} />
                <span>{CREATOR_COPY.diaryPrivateBadge}</span>
              </span>
            </div>
            <p>{t('v4.creator.diary.subtitle')}</p>
          </div>
          <div className="row wrap" style={{ gap: 8 }}>
            <div className="tabs" role="tablist" aria-label="Creator Diary view">
              <button
                type="button"
                role="tab"
                aria-selected={diaryViewMode === 'notebook'}
                className={diaryViewMode === 'notebook' ? 'on' : ''}
                onClick={() => setDiaryViewMode('notebook')}
              >
                <CanopyIcon name="book" size={14} />{' '}
                <span>{t('v5.diary.view_notebook')}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={diaryViewMode === 'cards'}
                className={diaryViewMode === 'cards' ? 'on' : ''}
                onClick={() => setDiaryViewMode('cards')}
              >
                <CanopyIcon name="grid" size={14} />{' '}
                <span>{t('v5.diary.view_cards')}</span>
              </button>
            </div>
            <a
              className="btn sm"
              href="#/c/calendar"
              onClick={(e) => onAnchor(e, '#/c/calendar')}
            >
              <CanopyIcon name="cal" size={14} />
              <span>{CREATOR_COPY.diaryOpenCalendar}</span>
            </a>
          </div>
        </div>

        {/* Simplified Diary Entry Bar + Collapsible Advanced Tools (Import from Canva, Save a link, v2 Coming soon) */}
        <details
          className="card stack sm"
          open={diaryAdvancedOpen}
          onToggle={(e) => setDiaryAdvancedOpen((e.currentTarget as HTMLDetailsElement).open)}
        >
          <summary className="small strong" style={{ cursor: 'pointer' }}>
            {'Advanced tools (Import from Canva, Save a link & v2 integrations)'}
          </summary>
          <div className="row wrap" style={{ gap: 8, marginTop: 10 }}>
            <button
              type="button"
              className="btn sm"
              onClick={() => setDiaryMcpModalOpen(true)}
            >
              <CanopyIcon name="spark" size={14} />
              <span>{'Import from Canva'}</span>
            </button>
            <button
              type="button"
              className={`btn sm ${diarySection === 'brainstorm_notion' ? 'primary' : ''}`}
              onClick={() =>
                setDiarySection((cur) =>
                  cur === 'brainstorm_notion' ? 'entries' : 'brainstorm_notion'
                )
              }
            >
              <CanopyIcon name="clip" size={14} />
              <span>{diarySection === 'brainstorm_notion' ? 'Back to Notes & Post-its' : 'Save a link & templates'}</span>
            </button>
            <span
              className="btn ghost sm"
              aria-disabled="true"
              style={{ opacity: 0.72, cursor: 'not-allowed' }}
              title="Moodboard is coming soon for v2"
            >
              <CanopyIcon name="grid" size={14} />
              <span>{'Moodboard'}</span>
              <ComingSoonPill label="Coming soon · v2" />
            </span>
            <span
              className="btn ghost sm"
              aria-disabled="true"
              style={{ opacity: 0.72, cursor: 'not-allowed' }}
              title="Notion connect is coming soon for v2"
            >
              <CanopyIcon name="book" size={14} />
              <span>{'Notion connect'}</span>
              <ComingSoonPill label="Coming soon · v2" />
            </span>
          </div>
        </details>

        {/* Compact Notion One-Way Import Drawer */}
        {notionDrawerOpen && (
          <section className="card raised stack sm" aria-label="Notion One-Way Import">
            <div className="between wrap" style={{ gap: 8 }}>
              <div>
                <h2 className="h4">{'Notion One-Way Import'}</h2>
                <p className="tiny muted">
                  {'Connect Notion or paste/upload a Notion Markdown (.md) export directly into Creator Diary.'}
                </p>
              </div>
              <div className="row wrap" style={{ gap: 8 }}>
                <span className={`tag ${notionConnected ? 'ok' : ''}`}>
                  {notionConnected ? 'Notion Connected' : 'Notion Not Connected'}
                </span>
                <button
                  type="button"
                  className="btn sm"
                  disabled={notionBusy}
                  onClick={() =>
                    runAction(async () => {
                      setNotionBusy(true);
                      try {
                        const res = await fetch('/api/v1/integrations/notion/connect', {
                          method: 'POST',
                          credentials: 'include',
                          headers: { 'content-type': 'application/json' },
                          body: JSON.stringify({}),
                        });
                        const data = await res.json().catch(() => ({}));
                        if (!res.ok) {
                          throw new Error(
                            typeof data?.error === 'string'
                              ? data.error
                              : 'Could not connect Notion.'
                          );
                        }
                        if (typeof data?.auth_url === 'string' && data.auth_url) {
                          window.open(data.auth_url, '_blank', 'noopener,noreferrer');
                        }
                        setNotionConnected(true);
                        onBanner('Notion connected for one-way Creator Diary import.');
                      } finally {
                        setNotionBusy(false);
                      }
                    })
                  }
                >
                  <CanopyIcon name="link" size={13} />
                  <span>{notionConnected ? 'Reconnect Notion' : 'Connect Notion'}</span>
                </button>
              </div>
            </div>
            <form
              className="well stack sm"
              onSubmit={(e) => {
                e.preventDefault();
                if (!notionMarkdown.trim() || notionBusy) return;
                runAction(async () => {
                  setNotionBusy(true);
                  try {
                    const res = await fetch('/api/v1/creator/diary/notion-import', {
                      method: 'POST',
                      credentials: 'include',
                      headers: { 'content-type': 'application/json' },
                      body: JSON.stringify({
                        title: notionTitle.trim() || 'Imported Notion Note',
                        markdown: notionMarkdown.trim(),
                      }),
                    });
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok) {
                      throw new Error(
                        typeof data?.error === 'string'
                          ? data.error
                          : 'Could not import Notion Markdown.'
                      );
                    }
                    setNotionTitle('');
                    setNotionMarkdown('');
                    setNotionDrawerOpen(false);
                    onBanner('Notion export imported into Creator Diary.');
                    await reloadDiary();
                  } finally {
                    setNotionBusy(false);
                  }
                });
              }}
            >
              <div className="grid2">
                <div className="field">
                  <label htmlFor="notion-import-title">{'Page / Note Title'}</label>
                  <input
                    id="notion-import-title"
                    className="inp"
                    placeholder="e.g. Q2 UGC Hook Bank"
                    value={notionTitle}
                    onChange={(e) => setNotionTitle(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="notion-import-file">{'Upload Notion Markdown (.md)'}</label>
                  <input
                    id="notion-import-file"
                    type="file"
                    accept=".md,.markdown,.txt,text/markdown,text/plain"
                    className="inp"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (!notionTitle.trim()) {
                        setNotionTitle(file.name.replace(/\.[^.]+$/, ''));
                      }
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') {
                          setNotionMarkdown(reader.result);
                        }
                      };
                      reader.readAsText(file);
                    }}
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="notion-import-md">{'Notion Markdown Content'}</label>
                <textarea
                  id="notion-import-md"
                  className="inp"
                  rows={4}
                  required
                  placeholder="# Campaign Ideas\n- Hook 1...\n- Shot list..."
                  value={notionMarkdown}
                  onChange={(e) => setNotionMarkdown(e.target.value)}
                />
              </div>
              <div className="row wrap" style={{ gap: 8 }}>
                <button type="submit" className="btn primary sm" disabled={notionBusy}>
                  <CanopyIcon name="spark" size={13} />
                  <span>{notionBusy ? 'Importing...' : 'Import into Creator Diary'}</span>
                </button>
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => setNotionDrawerOpen(false)}
                >
                  {t('common.cancel')}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Moodboard & Inspiration Visual Grid Section */}
        {diarySection === 'moodboard' && (
          <section className="stack" style={{ gap: 14 }} aria-label="Creator Moodboard and Inspiration">
            <form
              className="card raised stack sm"
              onSubmit={(e) => {
                e.preventDefault();
                if (!moodTitle.trim() || moodBusy) return;
                runAction(async () => {
                  setMoodBusy(true);
                  try {
                    const payload = {
                      kind: moodKind,
                      title: moodTitle.trim(),
                      body: moodBody.trim(),
                      url: moodKind === 'link' ? moodUrl.trim() : undefined,
                      image_url:
                        moodKind === 'image'
                          ? moodUrl.trim() || moodImagePreview || undefined
                          : undefined,
                      platform: moodKind === 'link' ? moodPlatform : undefined,
                      color_hex: moodKind === 'post_it' ? moodColor : undefined,
                    };
                    const res = await fetch('/api/v1/creator/diary/moodboard', {
                      method: 'POST',
                      credentials: 'include',
                      headers: { 'content-type': 'application/json' },
                      body: JSON.stringify(payload),
                    });
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok) {
                      throw new Error(
                        typeof data?.error === 'string'
                          ? data.error
                          : 'Could not add moodboard card.'
                      );
                    }
                    const created =
                      data && typeof data === 'object' && typeof data.id === 'string'
                        ? data
                        : {
                            id: `mood-${Date.now()}`,
                            ...payload,
                            created_at: new Date().toISOString(),
                          };
                    setMoodboardItems((prev) => [created, ...prev]);
                    setMoodTitle('');
                    setMoodUrl('');
                    setMoodBody('');
                    setMoodImagePreview(null);
                    onBanner('Added to Moodboard & Inspiration.');
                  } finally {
                    setMoodBusy(false);
                  }
                });
              }}
            >
              <div className="between wrap" style={{ gap: 8 }}>
                <div>
                  <h2 className="h4">{'Moodboard & Inspiration'}</h2>
                  <p className="tiny muted">
                    {'Save images, inspiration links from Meta, Canva, Pinterest, TikTok, or LinkedIn, and colored Post-it notes.'}
                  </p>
                </div>
                <div className="chips" role="group" aria-label="Moodboard card type">
                  {(
                    [
                      ['link', 'Inspiration Link'],
                      ['image', 'Image'],
                      ['post_it', 'Post-it Note'],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      className={`chip ${moodKind === k ? 'on' : ''}`}
                      onClick={() => setMoodKind(k)}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid3">
                <div className="field">
                  <label htmlFor="mood-title">{'Title'}</label>
                  <input
                    id="mood-title"
                    className="inp"
                    required
                    placeholder={
                      moodKind === 'link'
                        ? 'e.g. Fast-cut skincare hook reference'
                        : moodKind === 'image'
                          ? 'e.g. Warm golden-hour lighting board'
                          : 'e.g. Audio pacing reminder'
                    }
                    value={moodTitle}
                    onChange={(e) => setMoodTitle(e.target.value)}
                  />
                </div>

                {moodKind === 'link' && (
                  <>
                    <div className="field">
                      <label htmlFor="mood-platform">{'Source Platform'}</label>
                      <select
                        id="mood-platform"
                        className="inp"
                        value={moodPlatform}
                        onChange={(e) =>
                          setMoodPlatform(
                            e.target.value as 'meta' | 'canva' | 'pinterest' | 'tiktok' | 'linkedin'
                          )
                        }
                      >
                        <option value="meta">{'Meta'}</option>
                        <option value="canva">{'Canva'}</option>
                        <option value="pinterest">{'Pinterest'}</option>
                        <option value="tiktok">{'TikTok'}</option>
                        <option value="linkedin">{'LinkedIn'}</option>
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="mood-url">{'Inspiration URL'}</label>
                      <input
                        id="mood-url"
                        type="url"
                        className="inp"
                        required
                        placeholder="https://www.canva.com/... or https://pinterest.com/..."
                        value={moodUrl}
                        onChange={(e) => setMoodUrl(e.target.value)}
                      />
                    </div>
                  </>
                )}

                {moodKind === 'image' && (
                  <>
                    <div className="field">
                      <label htmlFor="mood-img-url">{'Image URL'}</label>
                      <input
                        id="mood-img-url"
                        type="url"
                        className="inp"
                        placeholder="https://images.example.com/frame.jpg"
                        value={moodUrl}
                        onChange={(e) => setMoodUrl(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="mood-img-file">{'Or Upload Image'}</label>
                      <input
                        id="mood-img-file"
                        type="file"
                        accept="image/*"
                        className="inp"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          if (!moodTitle.trim()) {
                            setMoodTitle(f.name.replace(/\.[^.]+$/, ''));
                          }
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === 'string') {
                              setMoodImagePreview(reader.result);
                            }
                          };
                          reader.readAsDataURL(f);
                        }}
                      />
                    </div>
                  </>
                )}

                {moodKind === 'post_it' && (
                  <div className="field">
                    <label>{'Post-it Color'}</label>
                    <div className="row wrap" style={{ gap: 6, paddingTop: 4 }}>
                      {CREATOR_COPY.diarySwatches.map((sw) => (
                        <button
                          key={sw.hex}
                          type="button"
                          className={`diary-color-dot ${moodColor === sw.hex ? 'on' : ''}`}
                          style={{ backgroundColor: sw.hex }}
                          aria-label={sw.name}
                          title={sw.name}
                          onClick={() => setMoodColor(sw.hex)}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="field">
                <label htmlFor="mood-body">{'Notes / Takeaway'}</label>
                <textarea
                  id="mood-body"
                  className="inp"
                  rows={2}
                  placeholder="Why this works, lighting notes, pacing cue, or hook structure..."
                  value={moodBody}
                  onChange={(e) => setMoodBody(e.target.value)}
                />
              </div>

              <div className="row" style={{ gap: 8 }}>
                <button type="submit" className="btn primary sm" disabled={moodBusy}>
                  <CanopyIcon name="spark" size={14} />
                  <span>{moodBusy ? 'Saving...' : 'Add to Moodboard'}</span>
                </button>
              </div>
            </form>

            {moodboardItems.length === 0 ? (
              <EmptyState
                title="Your Moodboard is ready"
                body="Save inspiration links from Meta, Canva, Pinterest, TikTok, or LinkedIn, upload visual frames, or pin colored Post-it notes."
              />
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
                  gap: 12,
                }}
              >
                {moodboardItems.map((item) => {
                  const isPostIt = item.kind === 'post_it';
                  const imgSrc = item.image_url || (item.kind === 'image' ? item.url : undefined);
                  return (
                    <article
                      key={item.id}
                      className="card stack sm"
                      style={{
                        backgroundColor: isPostIt ? item.color_hex || '#FEF3C7' : undefined,
                        borderTop:
                          item.kind === 'link'
                            ? '3px solid var(--accent, #2563EB)'
                            : undefined,
                      }}
                    >
                      <div className="between" style={{ gap: 6 }}>
                        <span className="tag">
                          {item.kind === 'link'
                            ? humanizeToken(item.platform || 'link')
                            : item.kind === 'post_it'
                              ? 'Post-it'
                              : 'Image'}
                        </span>
                        <button
                          type="button"
                          className="btn ghost sm"
                          aria-label={`Remove ${item.title}`}
                          onClick={() =>
                            runAction(async () => {
                              await fetch(
                                `/api/v1/creator/diary/moodboard/${encodeURIComponent(item.id)}`,
                                { method: 'DELETE', credentials: 'include' }
                              );
                              setMoodboardItems((prev) => prev.filter((x) => x.id !== item.id));
                              onBanner('Moodboard item removed.');
                            })
                          }
                        >
                          <CanopyIcon name="x" size={13} />
                        </button>
                      </div>
                      {imgSrc && (
                        <img
                          src={imgSrc}
                          alt={item.title}
                          style={{
                            width: '100%',
                            maxHeight: 160,
                            objectFit: 'cover',
                            borderRadius: 8,
                          }}
                        />
                      )}
                      <strong className="small">{item.title}</strong>
                      {item.body && <p className="tiny ink2">{item.body}</p>}
                      {item.url && item.kind === 'link' && (
                        <a
                          className="tiny strong"
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <CanopyIcon name="link" size={12} />{' '}
                          <span>{extractHostnameLabel(item.url)}</span>
                        </a>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Editing Brainstorm Templates (CapCut / Insta Edits), AI Prompt Handoffs & Manual Fallback */}
        {diarySection === 'brainstorm_notion' && (
          <section className="stack" style={{ gap: 14 }}>
            <div className="grid2" style={{ alignItems: 'start' }}>
              <article className="card raised stack sm">
                <div>
                  <h2 className="h4">{'Editing Brainstorm Templates'}</h2>
                  <p className="tiny muted">
                    {'One-click structured templates for CapCut & Insta Edits — pre-fills Hooks, Shot List, and Cut/Audio Notes straight into a Diary or Moodboard entry.'}
                  </p>
                </div>
                <div className="row wrap" style={{ gap: 8 }}>
                  <button
                    type="button"
                    className="btn primary sm"
                    onClick={() => {
                      setDiaryKind('note');
                      setDiaryTitle('CapCut Edit Brainstorm');
                      setDiaryBody(
                        [
                          '## CapCut Editing Blueprint',
                          '',
                          '### 1. Hooks (0:00 - 0:03)',
                          '- Visual pattern interrupt: ',
                          '- On-screen caption hook: ',
                          '',
                          '### 2. Shot List',
                          '- Shot 1 (A-roll intro): ',
                          '- Shot 2 (Product close-up / demo): ',
                          '- Shot 3 (Proof / before-after): ',
                          '- Shot 4 (CTA): ',
                          '',
                          '### 3. Cut & Audio Notes (CapCut)',
                          '- Beat-sync cuts every 1.5-2.0s',
                          '- Trending sound / voiceover balance (-18dB music bed)',
                          '- Auto-captions preset + keyframe zoom',
                        ].join('\n')
                      );
                      setDiarySection('entries');
                      setDiaryAddOpen(true);
                      onBanner('CapCut editing template loaded into Add to Diary.');
                    }}
                  >
                    <CanopyIcon name="film" size={14} />
                    <span>{'CapCut Template'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => {
                      setDiaryKind('note');
                      setDiaryTitle('Insta Edits Brainstorm');
                      setDiaryBody(
                        [
                          '## Insta Edits Blueprint (Reels)',
                          '',
                          '### 1. Hooks (First 2 Seconds)',
                          '- Opening frame & text sticker: ',
                          '- Spoken hook: ',
                          '',
                          '### 2. Shot List',
                          '- Clip 1 (Problem / relatable moment): ',
                          '- Clip 2 (Unboxing / texture B-roll): ',
                          '- Clip 3 (Result + social proof): ',
                          '- Clip 4 (End-card CTA): ',
                          '',
                          '### 3. Cut & Audio Notes (Insta Edits)',
                          '- Native Reels audio track + crisp voiceover',
                          '- Smooth speed-ramp transition on product reveal',
                          '- Safe-zone check for Reels UI overlays',
                        ].join('\n')
                      );
                      setDiarySection('entries');
                      setDiaryAddOpen(true);
                      onBanner('Insta Edits template loaded into Add to Diary.');
                    }}
                  >
                    <CanopyIcon name="film" size={14} />
                    <span>{'Insta Edits Template'}</span>
                  </button>
                </div>

                <div className="well stack sm">
                  <strong className="small">{'AI Prompt Handoff (Claude / ChatGPT / Muse)'}</strong>
                  <p className="tiny muted">
                    {'Copy a structured brainstorm prompt using your Creator Diary & Moodboard context.'}
                  </p>
                  <div className="row wrap" style={{ gap: 8 }}>
                    {(['Claude', 'ChatGPT', 'Muse'] as const).map((tool) => (
                      <button
                        key={tool}
                        type="button"
                        className="btn ghost sm"
                        onClick={() => {
                          const recentTitles = diaryItems
                            .slice(0, 5)
                            .map((d) => `- ${d.title}`)
                            .join('\n');
                          const recentMood = moodboardItems
                            .slice(0, 5)
                            .map((m) => `- [${m.platform || m.kind}] ${m.title}${m.url ? ` (${m.url})` : ''}`)
                            .join('\n');
                          const prompt = [
                            `[${tool} Handoff — Dynamisia Creator Diary]`,
                            `Creator: ${displayName}`,
                            'Task: Turn my recent notes and moodboard inspiration into 3 high-retention UGC hooks, a 4-shot list, and CapCut/Insta Edits pacing notes.',
                            '',
                            'Recent Diary Notes:',
                            recentTitles || '- (Add your latest campaign notes here)',
                            '',
                            'Moodboard Inspiration:',
                            recentMood || '- (Add your saved Meta/Canva/Pinterest/TikTok/LinkedIn links here)',
                          ].join('\n');
                          if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                            navigator.clipboard
                              .writeText(prompt)
                              .then(() => onBanner(`${tool} handoff prompt copied to clipboard.`))
                              .catch(() => onBanner(`${tool} handoff prompt ready.`));
                          } else {
                            onBanner(`${tool} handoff prompt ready.`);
                          }
                        }}
                      >
                        <CanopyIcon name="copy" size={13} />
                        <span>{`Copy ${tool} Prompt`}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </article>

              {/* Public Link Enrichment — Manual Paste / File Import Fallback */}
              <form
                className="card raised stack sm"
                onSubmit={(e) => {
                  e.preventDefault();
                  if ((!fallbackNotes.trim() && !fallbackFileMeta) || fallbackBusy) return;
                  runAction(async () => {
                    setFallbackBusy(true);
                    try {
                      const res = await fetch('/api/v1/enrichments/manual-fallback', {
                        method: 'POST',
                        credentials: 'include',
                        headers: { 'content-type': 'application/json' },
                        body: JSON.stringify({
                          target: 'creator_diary',
                          source_url: fallbackUrl.trim() || undefined,
                          pasted_text: fallbackNotes.trim() || undefined,
                          file_name: fallbackFileMeta?.name || undefined,
                          mime_type: fallbackFileMeta?.type || undefined,
                          file_data_url: fallbackFileMeta?.dataUrl || undefined,
                        }),
                      });
                      const data = await res.json().catch(() => ({}));
                      if (!res.ok) {
                        throw new Error(
                          typeof data?.error === 'string'
                            ? data.error
                            : 'Could not process manual fallback.'
                        );
                      }
                      setFallbackResult({
                        title:
                          typeof data?.title === 'string'
                            ? data.title
                            : fallbackUrl.trim()
                              ? `Summary: ${extractHostnameLabel(fallbackUrl)}`
                              : 'Manual Enrichment Summary',
                        summary:
                          typeof data?.summary === 'string'
                            ? data.summary
                            : fallbackNotes.trim().slice(0, 400),
                        source: fallbackUrl.trim() || fallbackFileMeta?.name || 'Manual paste',
                      });
                      onBanner('Manual fallback processed cleanly.');
                    } finally {
                      setFallbackBusy(false);
                    }
                  });
                }}
              >
                <div>
                  <h2 className="h4">{'Save a link'}</h2>
                  <p className="tiny muted">
                    {'If a website or social link (LinkedIn, Instagram, TikTok, Meta, BlueSky) blocks automated scraping or sits behind a login wall, paste notes or attach a screenshot/file below.'}
                  </p>
                </div>

                <div className="field">
                  <label htmlFor="diary-fallback-url">{'Source URL (optional)'}</label>
                  <input
                    id="diary-fallback-url"
                    type="url"
                    className="inp"
                    placeholder="https://www.instagram.com/... or https://linkedin.com/..."
                    value={fallbackUrl}
                    onChange={(e) => setFallbackUrl(e.target.value)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="diary-fallback-notes">{'Paste Public Text / Notes'}</label>
                  <textarea
                    id="diary-fallback-notes"
                    className="inp"
                    rows={3}
                    placeholder="Paste bio, caption, product specs, or article highlights..."
                    value={fallbackNotes}
                    onChange={(e) => setFallbackNotes(e.target.value)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="diary-fallback-file">{'Attach Screenshot or File (optional)'}</label>
                  <input
                    id="diary-fallback-file"
                    type="file"
                    accept="image/*,.pdf,.txt,.md"
                    className="inp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) {
                        setFallbackFileMeta(null);
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = () => {
                        setFallbackFileMeta({
                          name: f.name,
                          type: f.type || 'application/octet-stream',
                          dataUrl: typeof reader.result === 'string' ? reader.result : null,
                        });
                      };
                      reader.readAsDataURL(f);
                    }}
                  />
                  {fallbackFileMeta && (
                    <span className="tiny muted">{`Attached: ${fallbackFileMeta.name}`}</span>
                  )}
                </div>

                <div className="row wrap" style={{ gap: 8 }}>
                  <button type="submit" className="btn primary sm" disabled={fallbackBusy}>
                    <CanopyIcon name="spark" size={14} />
                    <span>{fallbackBusy ? 'Summarizing...' : 'Summarize & Save Fallback'}</span>
                  </button>
                </div>

                {fallbackResult && (
                  <div className="well stack sm">
                    <div className="between">
                      <strong className="small">{fallbackResult.title}</strong>
                      <span className="tag ok">{'Summary Ready'}</span>
                    </div>
                    <p className="tiny ink2">{fallbackResult.summary}</p>
                    <div>
                      <button
                        type="button"
                        className="btn sm"
                        onClick={() => {
                          setDiaryKind('note');
                          setDiaryTitle(fallbackResult.title || 'Enriched Link Summary');
                          setDiaryBody(fallbackResult.summary || '');
                          setDiaryMediaUrl(fallbackUrl.trim());
                          setDiarySection('entries');
                          setDiaryAddOpen(true);
                        }}
                      >
                        {'Open in Diary Composer'}
                      </button>
                    </div>
                  </div>
                )}
              </form>
            </div>
          </section>
        )}

        {/* Compact "Add to Diary" Trigger Bar (replaces oversized default editor block) */}
        {diarySection === 'entries' && (
          <>
        <div className="diary-add-bar">
          <div className="row wrap" style={{ gap: 8 }}>
            <button
              type="button"
              className="btn primary sm"
              onClick={() => {
                setDiaryKind('note');
                setDiaryAddOpen((open) => !open);
              }}
            >
              <CanopyIcon name="spark" size={14} />
              <span>{diaryAddOpen ? 'Close Add to Diary' : 'Add to Diary'}</span>
            </button>
            <button
              type="button"
              className="btn sm"
              onClick={() => {
                setQuickPostItOpen((o) => !o);
                setDiaryAddOpen(false);
              }}
            >
              <span>{quickPostItOpen ? 'Close Post-it' : '+ Quick Post-it'}</span>
            </button>
            <button
              type="button"
              className="btn ghost sm"
              onClick={() => setDiaryThemeOpen((o) => !o)}
            >
              <CanopyIcon name="book" size={13} />
              <span>{t('v5.diary.theme_title')}</span>
            </button>
          </div>
          <input
            className="inp"
            style={{ maxWidth: 240, padding: '6px 12px', fontSize: 13 }}
            placeholder={CREATOR_COPY.diarySearchPlaceholder}
            value={diarySearch}
            onChange={(e) => {
              setDiarySearch(e.target.value);
              setNotebookSpreadIdx(0);
            }}
          />
        </div>

        {/* Compact Single-Box Quick Post-it Composer */}
        {quickPostItOpen && (
          <form
            className="card raised stack sm"
            style={{ backgroundColor: quickPostItColor, maxWidth: 460 }}
            onSubmit={(e) => {
              e.preventDefault();
              const txt = quickPostItText.trim();
              if (!txt) return;
              runAction(async () => {
                await createCreatorDiaryItem({
                  item_kind: 'post_it',
                  title: txt.slice(0, 48),
                  body: txt,
                  color_hex: quickPostItColor,
                });
                setQuickPostItText('');
                setQuickPostItOpen(false);
                onBanner(CREATOR_COPY.diaryCreatedNotice);
                await reloadDiary();
              });
            }}
          >
            <textarea
              className="inp"
              rows={2}
              required
              placeholder="Jot down a quick hook, shot idea, or reminder..."
              value={quickPostItText}
              onChange={(e) => setQuickPostItText(e.target.value)}
            />
            <div className="between wrap" style={{ gap: 8 }}>
              <div className="row" style={{ gap: 6 }}>
                {CREATOR_COPY.diarySwatches.map((sw) => (
                  <button
                    key={`qp-${sw.hex}`}
                    type="button"
                    className={`diary-color-dot ${quickPostItColor === sw.hex ? 'on' : ''}`}
                    style={{ backgroundColor: sw.hex, width: 18, height: 18 }}
                    aria-label={sw.name}
                    onClick={() => setQuickPostItColor(sw.hex)}
                  />
                ))}
              </div>
              <button type="submit" className="btn primary sm">
                {'Save Post-it'}
              </button>
            </div>
          </form>
        )}

        {/* Expandable Notebook Aesthetic Customizer */}
        {diaryThemeOpen && (
          <section className="card raised stack sm">
            <div className="between wrap" style={{ gap: 8 }}>
              <div className="row" style={{ gap: 8 }}>
                <CanopyIcon name="book" size={16} />
                <h2 className="h4">{t('v5.diary.theme_title')}</h2>
              </div>
              <div className="chips" role="group" aria-label={t('v5.diary.theme_title')}>
                {CREATOR_COPY.diaryThemePresets.map((p) => (
                  <button
                    key={p.preset}
                    type="button"
                    className={`chip ${diaryTheme.preset === p.preset ? 'on' : ''}`}
                    aria-pressed={diaryTheme.preset === p.preset}
                    onClick={() =>
                      runAction(() =>
                        saveDiaryTheme({
                          preset: p.preset,
                          cover: p.cover,
                          page_style: p.page_style,
                          accent: p.accent,
                        })
                      )
                    }
                  >
                    <span
                      style={{
                        display: 'inline-block',
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        background: p.cover,
                        border: `2px solid ${p.accent}`,
                        marginRight: 6,
                      }}
                      aria-hidden="true"
                    />
                    <span>{p.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="row wrap" style={{ gap: 14, alignItems: 'flex-end' }}>
              <div className="field" style={{ minWidth: 110 }}>
                <label htmlFor="diary-theme-cover" className="tiny muted">
                  {CREATOR_COPY.diaryCoverLabel}
                </label>
                <input
                  id="diary-theme-cover"
                  type="color"
                  className="inp"
                  style={{ height: 34, padding: 4, width: 68 }}
                  value={diaryTheme.cover || '#FDE6D6'}
                  onChange={(e) =>
                    setDiaryTheme((prev) => ({
                      ...prev,
                      preset: 'custom',
                      cover: e.target.value.toUpperCase(),
                    }))
                  }
                />
              </div>
              <div className="field" style={{ minWidth: 150 }}>
                <label htmlFor="diary-theme-style" className="tiny muted">
                  {CREATOR_COPY.diaryPageStyleLabel}
                </label>
                <select
                  id="diary-theme-style"
                  className="inp"
                  value={diaryTheme.page_style || 'ruled'}
                  onChange={(e) =>
                    setDiaryTheme((prev) => ({
                      ...prev,
                      page_style: e.target.value,
                    }))
                  }
                >
                  {CREATOR_COPY.diaryPageStyles.map(([val, lbl]) => (
                    <option key={val} value={val}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field" style={{ minWidth: 110 }}>
                <label htmlFor="diary-theme-accent" className="tiny muted">
                  {CREATOR_COPY.diaryAccentLabel}
                </label>
                <input
                  id="diary-theme-accent"
                  type="color"
                  className="inp"
                  style={{ height: 34, padding: 4, width: 68 }}
                  value={diaryTheme.accent || '#E9849A'}
                  onChange={(e) =>
                    setDiaryTheme((prev) => ({
                      ...prev,
                      preset: 'custom',
                      accent: e.target.value.toUpperCase(),
                    }))
                  }
                />
              </div>
              <button
                type="button"
                className="btn sm primary"
                onClick={() => runAction(() => saveDiaryTheme(diaryTheme))}
              >
                <CanopyIcon name="check" size={13} />
                <span>{CREATOR_COPY.diaryApplyThemeBtn}</span>
              </button>
            </div>
          </section>
        )}

        {/* Expandable Quick Entry Composer */}
        {diaryAddOpen && (
          <form
            className="card raised stack sm"
            onSubmit={(e) => {
              e.preventDefault();
              if (!diaryTitle.trim()) return;
              runAction(async () => {
                const resolvedMediaUrl =
                  diaryMediaUrl.trim() || diaryFileMeta?.previewDataUrl || undefined;
                await createCreatorDiaryItem({
                  item_kind: diaryKind,
                  title: diaryTitle.trim(),
                  body: diaryBody.trim(),
                  color_hex: diaryColor,
                  position_order: sortedDiary.length,
                  media_url: resolvedMediaUrl,
                  file_name: diaryFileMeta?.name || undefined,
                  mime_type: diaryFileMeta?.type || undefined,
                  size_bytes: diaryFileMeta?.size ?? 0,
                  calendar_alert_at: normalizeDiaryAlertIso(diaryAlertAt),
                  calendar_category: diaryAlertCat,
                });
                setDiaryTitle('');
                setDiaryBody('');
                setDiaryMediaUrl('');
                setDiaryFileMeta(null);
                setDiaryAlertAt('');
                setDiaryAlertCat('custom');
                setDiaryAddOpen(false);
                onBanner(CREATOR_COPY.diaryCreatedNotice);
                await reloadDiary();
              });
            }}
          >
            <div className="between wrap">
              <h2 className="h4">{'Add to Diary'}</h2>
              <div className="row wrap" style={{ gap: 6 }}>
                <span className="tiny muted">{CREATOR_COPY.diaryColorLabel}</span>
                {CREATOR_COPY.diarySwatches.map((sw) => (
                  <button
                    key={sw.hex}
                    type="button"
                    className={`diary-color-dot ${diaryColor === sw.hex ? 'on' : ''}`}
                    style={{ backgroundColor: sw.hex }}
                    aria-label={sw.name}
                    title={sw.name}
                    onClick={() => setDiaryColor(sw.hex)}
                  />
                ))}
              </div>
            </div>

            <div className="grid3">
              <div className="field">
                <label htmlFor="diary-kind">{CREATOR_COPY.diaryKindLabel}</label>
                <select
                  id="diary-kind"
                  className="inp"
                  value={diaryKind}
                  onChange={(e) => setDiaryKind(e.target.value)}
                >
                  {CREATOR_COPY.diaryKinds.map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {k === 'screenshot' ? t('v5.diary.screenshot_kind') : lbl}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="diary-title">{CREATOR_COPY.diaryTitleLabel}</label>
                <input
                  id="diary-title"
                  className="inp"
                  required
                  placeholder={CREATOR_COPY.diaryTitlePlaceholder}
                  value={diaryTitle}
                  onChange={(e) => setDiaryTitle(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="diary-url">{CREATOR_COPY.diaryLinkLabel}</label>
                <input
                  id="diary-url"
                  className="inp"
                  type="url"
                  placeholder={CREATOR_COPY.diaryLinkPlaceholder}
                  value={diaryMediaUrl}
                  onChange={(e) => setDiaryMediaUrl(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="diary-body">{CREATOR_COPY.diaryBodyLabel}</label>
              <VoiceTextArea
                id="diary-body"
                rows={2}
                placeholder={CREATOR_COPY.diaryBodyPlaceholder}
                value={diaryBody}
                onChange={setDiaryBody}
              />
            </div>

            <CanopyFileUploader
              id="diary-media-upload"
              compact
              label={CREATOR_COPY.diaryMediaLabel}
              buttonLabel={CREATOR_COPY.diaryMediaBtn}
              hint={CREATOR_COPY.diaryMediaHint}
              accept="image/png,image/jpeg,image/webp,application/pdf,video/mp4,video/*,audio/*,.pdf,.doc,.docx"
              selectedFileName={
                diaryFileMeta
                  ? `${diaryFileMeta.name} (${formatFileSize(diaryFileMeta.size)})`
                  : null
              }
              onFilesSelected={(files) => {
                const f = files[0];
                if (!f) return;
                if (f.size > diaryMaxBytes) {
                  onError(CREATOR_COPY.diaryMediaMaxError);
                  return;
                }
                const mime = f.type || 'application/octet-stream';
                const baseMeta = { name: f.name, type: mime, size: f.size, previewDataUrl: null as string | null };
                setDiaryFileMeta(baseMeta);
                setDiaryKind((cur) => inferDiaryItemKind(f, cur));
                if (!diaryTitle.trim()) {
                  setDiaryTitle(f.name.replace(/\.[^.]+$/, ''));
                }
                if (mime.startsWith('image/') && f.size <= 1_200_000 && typeof FileReader !== 'undefined') {
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
                      setDiaryFileMeta((prev) =>
                        prev && prev.name === f.name
                          ? { ...prev, previewDataUrl: reader.result as string }
                          : prev
                      );
                    }
                  };
                  reader.readAsDataURL(f);
                }
              }}
              onClear={() => setDiaryFileMeta(null)}
            />

            <details>
              <summary className="tiny strong muted" style={{ cursor: 'pointer' }}>
                {t('v4.creator.diary.alert_sync')}
              </summary>
              <div className="grid2" style={{ marginTop: 8 }}>
                <div className="field">
                  <label htmlFor="diary-alert-dt">{CREATOR_COPY.diaryAlertDateLabel}</label>
                  <input
                    id="diary-alert-dt"
                    type="datetime-local"
                    className="inp"
                    value={diaryAlertAt}
                    onChange={(e) => setDiaryAlertAt(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="diary-alert-cat">{CREATOR_COPY.diaryAlertCategoryLabel}</label>
                  <select
                    id="diary-alert-cat"
                    className="inp"
                    value={diaryAlertCat}
                    onChange={(e) => setDiaryAlertCat(e.target.value)}
                  >
                    {CREATOR_COPY.diaryAlertCategories.map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </details>

            <div className="row" style={{ gap: 8 }}>
              <button type="submit" className="btn primary sm">
                <CanopyIcon name="spark" size={14} />
                <span>{'Save Entry'}</span>
              </button>
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => setDiaryAddOpen(false)}
              >
                {t('common.cancel')}
              </button>
            </div>
          </form>
        )}

        {/* Structured 2-Column Creator Diary Hub: Primary Notebook Canvas + Side Panels */}
        <div className="diary-hub-layout">
          <div className="stack" style={{ gap: 12, minWidth: 0 }}>
            <div className="chips" role="group" aria-label={CREATOR_COPY.diaryBoardHeading}>
              {(
                [
                  ['all', CREATOR_COPY.diaryFilterAll],
                  ['post_it', CREATOR_COPY.diaryFilterPostIts],
                  ['notes_ideas', CREATOR_COPY.diaryFilterNotesIdeas],
                  ['link', CREATOR_COPY.diaryFilterLinks],
                  ['screenshot', CREATOR_COPY.diaryFilterScreenshots],
                  ['media', CREATOR_COPY.diaryFilterMedia],
                  ['alerts', CREATOR_COPY.diaryFilterAlerts],
                ] as const
              ).map(([fk, flbl]) => (
                <button
                  key={fk}
                  type="button"
                  className={`chip ${diaryFilter === fk ? 'on' : ''}`}
                  aria-pressed={diaryFilter === fk}
                  onClick={() => {
                    setDiaryFilter(fk);
                    setNotebookSpreadIdx(0);
                  }}
                >
                  {flbl}
                </button>
              ))}
            </div>

            {visibleDiary.length === 0 ? (
              <EmptyState
                title={CREATOR_COPY.diaryEmptyTitle}
                body={CREATOR_COPY.diaryEmptyBody}
              />
            ) : diaryViewMode === 'cards' ? (
              <div className="diary-board">
                {visibleDiary.map((item) => renderDiaryEntryCard(item, false))}
              </div>
            ) : (
              <section
                className="notebook-shell"
                style={{
                  backgroundColor: diaryTheme.cover || '#FDE6D6',
                  borderColor: diaryTheme.accent || '#E9849A',
                }}
              >
                <div className="between wrap" style={{ gap: 10 }}>
                  <span
                    className="tag"
                    style={{
                      background: 'rgba(255,255,255,0.9)',
                      color: 'var(--ink)',
                      borderColor: diaryTheme.accent || '#E9849A',
                    }}
                  >
                    <CanopyIcon name="book" size={12} />{' '}
                    <span>{`${CREATOR_COPY.diarySpreadPrefix} ${safeSpreadIdx + 1} / ${totalSpreads}`}</span>
                  </span>
                  <div className="row" style={{ gap: 8 }}>
                    <button
                      type="button"
                      className="btn sm"
                      disabled={safeSpreadIdx <= 0}
                      onClick={() => setNotebookSpreadIdx((i) => Math.max(0, i - 1))}
                    >
                      {`← ${t('v5.diary.page_prev')}`}
                    </button>
                    <button
                      type="button"
                      className="btn sm"
                      disabled={safeSpreadIdx >= totalSpreads - 1}
                      onClick={() => setNotebookSpreadIdx((i) => Math.min(totalSpreads - 1, i + 1))}
                    >
                      {`${t('v5.diary.page_next')} →`}
                    </button>
                  </div>
                </div>

                <div className="notebook-spread">
                  <div className={`notebook-page ${pageStyleCls} ${isDarkNotebook ? 'dark-ink' : ''}`}>
                    <div className="between tiny muted">
                      <span>{'Creator Diary'}</span>
                      <span className="num">{`${CREATOR_COPY.diaryPagePrefix} ${leftPageNum}`}</span>
                    </div>
                    {leftPageItems.length === 0 ? (
                      <p className="small muted">{CREATOR_COPY.diaryEmptyPageHint}</p>
                    ) : (
                      <div className="stack sm">
                        {leftPageItems.map((item) => renderDiaryEntryCard(item, true))}
                      </div>
                    )}
                  </div>
                  <div className="notebook-spine" aria-hidden="true" />
                  <div className={`notebook-page ${pageStyleCls} ${isDarkNotebook ? 'dark-ink' : ''}`}>
                    <div className="between tiny muted">
                      <span>{humanizeToken(diaryTheme.page_style || 'ruled')}</span>
                      <span className="num">{`${CREATOR_COPY.diaryPagePrefix} ${rightPageNum}`}</span>
                    </div>
                    {rightPageItems.length === 0 ? (
                      <p className="small muted">{CREATOR_COPY.diaryEmptyPageHint}</p>
                    ) : (
                      <div className="stack sm">
                        {rightPageItems.map((item) => renderDiaryEntryCard(item, true))}
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}
          </div>

          {/* Structured Side Panels: Post-its, Already Uploaded Documents, Synced Profile, Connected Social Platforms */}
          <aside className="diary-side-col">
            <section className="diary-side-panel">
              <div className="between">
                <h2 className="h4" style={{ fontSize: 14 }}>{'Post-its'}</h2>
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => {
                    setDiaryKind('post_it');
                    setDiaryAddOpen(true);
                  }}
                >
                  {'+ Add'}
                </button>
              </div>
              {postItEntries.length === 0 ? (
                <p className="tiny muted">{'No post-its pinned yet.'}</p>
              ) : (
                <div className="stack sm" style={{ gap: 6 }}>
                  {postItEntries.slice(0, 4).map((pi) => (
                    <div
                      key={`side-pi-${pi.id}`}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 10,
                        background: pi.color_hex || '#FEF3C7',
                        border: '1px solid rgba(32,50,81,0.1)',
                      }}
                    >
                      <strong className="tiny block clamp1">{pi.title}</strong>
                      {pi.body && <span className="tiny muted clamp2">{pi.body}</span>}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="diary-side-panel">
              <div className="between">
                <h2 className="h4" style={{ fontSize: 14 }}>{'Third-Party Documents ("Already Uploaded")'}</h2>
                <a
                  href="#/c/profile"
                  className="tiny strong"
                  onClick={(e) => {
                    setProfileTab('shared_docs');
                    onAnchor(e, '#/c/profile');
                  }}
                >
                  {'Manage'}
                </a>
              </div>
              {hubDocs.length === 0 ? (
                <p className="tiny muted">{'No third-party documents uploaded yet.'}</p>
              ) : (
                <div className="stack sm" style={{ gap: 6 }}>
                  {hubDocs.slice(0, 5).map((doc) => (
                    <div className="well between tiny" style={{ padding: '7px 10px' }} key={doc.id}>
                      <span className="clamp1 strong">{doc.title}</span>
                      <span className="muted">{doc.file_name || humanizeToken(doc.item_kind || 'doc')}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="diary-side-panel">
              <div className="between">
                <h2 className="h4" style={{ fontSize: 14 }}>{'Synced Profile'}</h2>
                <a href="#/c/profile" className="tiny strong" onClick={(e) => onAnchor(e, '#/c/profile')}>
                  {'Edit'}
                </a>
              </div>
              <div className="stack sm" style={{ gap: 4 }}>
                <div className="between tiny">
                  <span className="muted">{'Creator'}</span>
                  <strong>{workspace.profile.short_name}</strong>
                </div>
                <div className="between tiny">
                  <span className="muted">{'Availability'}</span>
                  <span>{humanizeToken(workspace.profile.availability)}</span>
                </div>
                <div className="between tiny">
                  <span className="muted">{'Niches'}</span>
                  <span className="clamp1" style={{ maxWidth: 160 }}>
                    {workspace.profile.niches.join(', ') || '—'}
                  </span>
                </div>
                <div className="between tiny">
                  <span className="muted">{'Languages'}</span>
                  <span className="clamp1" style={{ maxWidth: 160 }}>
                    {workspace.profile.languages.join(', ') || '—'}
                  </span>
                </div>
              </div>
            </section>

            <section className="diary-side-panel">
              <div className="between">
                <h2 className="h4" style={{ fontSize: 14 }}>{'Connected Social Platforms'}</h2>
                <a href="#/c/profile" className="tiny strong" onClick={(e) => onAnchor(e, '#/c/profile')}>
                  {'Sync'}
                </a>
              </div>
              {hubSocials.length === 0 ? (
                <p className="tiny muted">{'Connect social handles in your Profile to sync snapshots here.'}</p>
              ) : (
                <div className="stack sm" style={{ gap: 6 }}>
                  {hubSocials.slice(0, 6).map((soc, idx) => (
                    <div
                      className="well between tiny"
                      style={{ padding: '7px 10px' }}
                      key={soc.id ?? `${soc.platform}-${idx}`}
                    >
                      <span className="strong">{humanizeToken(soc.platform)}</span>
                      <span className="muted clamp1">{soc.handle}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </aside>
        </div>
          </>
        )}

        {/* MCP Connection Modal (triggered from MCP Connection chip next to view toggle) */}
        {diaryMcpModalOpen &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              className="scrim"
              role="dialog"
              aria-modal="true"
              aria-label="MCP Connection"
              onClick={(e) => {
                if (e.target === e.currentTarget) setDiaryMcpModalOpen(false);
              }}
            >
            <div className="modal stack">
              <div className="between">
                <div className="row" style={{ gap: 8 }}>
                  <CanopyIcon name="spark" size={18} />
                  <h3>{'Import from Canva'}</h3>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={t('common.close')}
                  onClick={() => setDiaryMcpModalOpen(false)}
                >
                  <CanopyIcon name="x" size={15} />
                </button>
              </div>
              <p className="small ink2">{CREATOR_COPY.diaryCanvaSubtitle}</p>
              <form
                className="well stack sm"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!canvaTitle.trim() || !canvaUrl.trim() || canvaImporting) return;
                  runAction(async () => {
                    setCanvaImporting(true);
                    try {
                      await callMcpTool('dynamisia_import_canva_asset', {
                        title: canvaTitle.trim(),
                        canva_url: canvaUrl.trim(),
                        notes: canvaNotes.trim() || undefined,
                      });
                      setCanvaTitle('');
                      setCanvaUrl('');
                      setCanvaNotes('');
                      setDiaryMcpModalOpen(false);
                      onBanner(CREATOR_COPY.diaryCanvaImportedNotice);
                      await reloadDiary();
                    } finally {
                      setCanvaImporting(false);
                    }
                  });
                }}
              >
                <div className="grid2">
                  <div className="field">
                    <label htmlFor="canva-title">{CREATOR_COPY.diaryCanvaDesignTitleLabel}</label>
                    <input
                      id="canva-title"
                      className="inp"
                      required
                      placeholder={CREATOR_COPY.diaryCanvaDesignTitlePlaceholder}
                      value={canvaTitle}
                      onChange={(e) => setCanvaTitle(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="canva-url">{CREATOR_COPY.diaryCanvaUrlLabel}</label>
                    <input
                      id="canva-url"
                      className="inp"
                      type="url"
                      required
                      placeholder={CREATOR_COPY.diaryCanvaUrlPlaceholder}
                      value={canvaUrl}
                      onChange={(e) => setCanvaUrl(e.target.value)}
                    />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="canva-notes">{CREATOR_COPY.diaryCanvaNotesLabel}</label>
                  <input
                    id="canva-notes"
                    className="inp"
                    placeholder={CREATOR_COPY.diaryCanvaNotesPlaceholder}
                    value={canvaNotes}
                    onChange={(e) => setCanvaNotes(e.target.value)}
                  />
                </div>
                <div className="row wrap" style={{ gap: 8 }}>
                  <button type="submit" className="btn primary sm" disabled={canvaImporting}>
                    <CanopyIcon name="spark" size={14} />
                    <span>{CREATOR_COPY.diaryCanvaSubmitBtn}</span>
                  </button>
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => {
                      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                        navigator.clipboard
                          .writeText(mcpEndpointSnippet)
                          .then(() => onBanner(CREATOR_COPY.diaryCanvaSnippetCopied))
                          .catch(() => onBanner(CREATOR_COPY.diaryCanvaSnippetHeading));
                      } else {
                        onBanner(CREATOR_COPY.diaryCanvaSnippetHeading);
                      }
                    }}
                  >
                    <CanopyIcon name="copy" size={13} />
                    <span>{CREATOR_COPY.diaryCanvaCopySnippetBtn}</span>
                  </button>
                </div>
              </form>
              <div className="well stack sm">
                <strong className="small">{'Downloadable Review Packets'}</strong>
                <p className="tiny muted">
                  {'Export your Creator Diary, campaign briefs, and workspace metrics as a structured packet for Claude or offline review.'}
                </p>
                <div className="row wrap" style={{ gap: 8 }}>
                  <a
                    className="btn sm"
                    href="/api/v1/mcp/review-packet?format=md"
                    download="dynamisia-review-packet.md"
                  >
                    <CanopyIcon name="book" size={13} />
                    <span>{'Download Review Packet (MD)'}</span>
                  </a>
                  <a
                    className="btn sm"
                    href="/api/v1/mcp/review-packet?format=csv"
                    download="dynamisia-review-packet.csv"
                  >
                    <CanopyIcon name="grid" size={13} />
                    <span>{'Download Review Packet (CSV)'}</span>
                  </a>
                </div>
              </div>
              <details>
                <summary className="tiny strong muted" style={{ cursor: 'pointer' }}>
                  {CREATOR_COPY.diaryCanvaSnippetHeading}
                </summary>
                <pre
                  className="well tiny"
                  style={{
                    marginTop: 8,
                    overflowX: 'auto',
                    whiteSpace: 'pre-wrap',
                    fontFamily: 'monospace',
                  }}
                >
                  {mcpEndpointSnippet}
                </pre>
              </details>
              <p className="tiny muted">{CREATOR_COPY.diaryMcpPrivateNote}</p>
            </div>
          </div>,
            document.body
          )}
      </section>
    );
  }

  // ============================================================================
  // 16. 48-HOUR ONBOARDING PRACTICE ASSESSMENT (`#/c/onboarding`)
  // ============================================================================
  if (cleanRoute === '/c/onboarding') {
    const sub = workspace.onboarding_submission;
    return (
      <section className="stack">
        <a className="crumb" href="#/c/profile" onClick={(e) => onAnchor(e, '#/c/profile')}>
          {`← ${CREATOR_COPY.profileTitle}`}
        </a>
        <div className="card raised stack">
          <div className="between wrap" style={{ gap: 8 }}>
            <div>
              <h1>{t('creator.onboarding.title')}</h1>
              <p className="muted small">{t('creator.onboarding.subtitle')}</p>
            </div>
            <div className="row wrap">
              {sub ? <StatusPill status={sub.status} /> : <span className="tag sky">{'Optional practice clip'}</span>}
              <DynaStarCoin stars={50} prefix="+" />
            </div>
          </div>

          {sub && (
            <div className="well stack sm">
              <div className="between small">
                <strong>{sub.topic || 'Practice clip'}</strong>
                <StatusPill status={sub.status} />
              </div>
              {sub.media_url && (
                <div style={{ maxWidth: 320 }}>
                  <PortfolioThumb
                    title={sub.topic || 'Practice clip'}
                    seed={sub.media_url}
                    mediaUrl={sub.media_url}
                    mediaKind="video"
                  />
                </div>
              )}
            </div>
          )}

          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                let mediaUrl = sub?.media_url || '';
                let filename = practiceFileName || sub?.video_filename || '';
                if (practiceSelectedFile) {
                  setPracticeUploadProgress(1);
                  try {
                    const uploaded = await uploadDurableMedia(
                      practiceSelectedFile,
                      'practice_clip',
                      setPracticeUploadProgress
                    );
                    mediaUrl = uploaded.url;
                    filename = practiceSelectedFile.name;
                  } finally {
                    setPracticeUploadProgress(null);
                  }
                }
                if (!mediaUrl && !filename) {
                  throw new Error('Please upload a short practice video clip or click "Skip for now".');
                }
                const res = await fetch('/api/v1/creator/onboarding', {
                  method: 'POST',
                  credentials: 'include',
                  headers: { 'content-type': 'application/json' },
                  body: JSON.stringify({
                    topic: practiceTopic.trim() || 'Creator practice clip',
                    video_filename: filename,
                    media_url: mediaUrl,
                    notes: practiceNotes.trim(),
                    skip: false,
                  }),
                });
                const body = await res.json().catch(() => ({}));
                if (!res.ok) {
                  throw new Error(
                    typeof body?.error?.message === 'string'
                      ? body.error.message
                      : 'Could not submit practice clip. Please retry.'
                  );
                }
                setPracticeFileName(null);
                setPracticeSelectedFile(null);
                onBanner('Practice clip saved! Your profile completion has been updated.');
                await onRefresh();
              });
            }}
          >
            {practiceUploadProgress !== null && (
              <div className="stack sm" role="status" aria-live="polite">
                <div className="between tiny">
                  <span>{'Uploading practice clip...'}</span>
                  <span className="num">{`${practiceUploadProgress}%`}</span>
                </div>
                <div className="scorebar">
                  <i style={{ width: `${practiceUploadProgress}%`, background: 'var(--gradient-bridge)' }} />
                </div>
              </div>
            )}
            <CanopyFileUploader
              id="practice-clip-file"
              label="Upload a 15-30s vertical 9:16 practice clip"
              buttonLabel="Choose video file"
              hint="MP4, MOV, or WebM (counts toward your 400 MB account storage quota)"
              accept="video/mp4,video/quicktime,video/webm"
              selectedFileName={practiceFileName}
              onFilesSelected={(files) => {
                const f = files[0];
                if (f) {
                  setPracticeFileName(f.name);
                  setPracticeSelectedFile(f);
                }
              }}
              onClear={() => {
                setPracticeFileName(null);
                setPracticeSelectedFile(null);
              }}
            />
            <div className="grid2">
              <div className="field">
                <label htmlFor="practice-topic">{'Clip topic'}</label>
                <input
                  id="practice-topic"
                  className="inp"
                  value={practiceTopic}
                  onChange={(e) => setPracticeTopic(e.target.value)}
                  placeholder="e.g. 30s vertical product intro"
                />
              </div>
              <div className="field">
                <label htmlFor="practice-notes">{'Notes (optional)'}</label>
                <input
                  id="practice-notes"
                  className="inp"
                  value={practiceNotes}
                  onChange={(e) => setPracticeNotes(e.target.value)}
                  placeholder="Lighting, hook approach, or gear used"
                />
              </div>
            </div>

            <div className="row wrap" style={{ gap: 10 }}>
              <button
                type="submit"
                className="btn primary"
                disabled={practiceUploadProgress !== null}
              >
                {practiceUploadProgress !== null ? 'Uploading...' : 'Submit practice clip'}
              </button>
              <button
                type="button"
                className="btn"
                disabled={practiceUploadProgress !== null}
                onClick={() =>
                  runAction(async () => {
                    const res = await fetch('/api/v1/creator/onboarding', {
                      method: 'POST',
                      credentials: 'include',
                      headers: { 'content-type': 'application/json' },
                      body: JSON.stringify({ skip: true }),
                    });
                    if (!res.ok) {
                      throw new Error('Could not skip practice clip right now. Please retry.');
                    }
                    onBanner('Practice clip skipped — your profile completion has been updated.');
                    await onRefresh();
                    onNavigateHash('#/c/profile');
                  })
                }
              >
                {'Skip for now'}
              </button>
              <a
                className="btn ghost"
                href="#/c/profile"
                onClick={(e) => onAnchor(e, '#/c/profile')}
              >
                {CREATOR_COPY.profileTitle}
              </a>
            </div>
          </form>

          <div className="well stack sm">
            <h2 className="h4">{CREATOR_COPY.onboardingCriteriaTitle}</h2>
            <ul className="ticks small">
              {CREATOR_COPY.onboardingCriteriaItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    );
  }

  // ============================================================================
  // 17. NOTIFICATIONS (`#/c/notifications` - 3-Column Visual Layout + Daily Suggestions + Push)
  // ============================================================================
  if (cleanRoute === '/c/notifications') {
    const allNotifs = workspace.notifications ?? [];
    const unreadNotifs = allNotifs.filter((n) => !n.read);
    const displayed = notifTab === 'unread' ? unreadNotifs : allNotifs;
    const tipIndex = Math.floor(Date.now() / 86_400_000) % CREATOR_COPY.dailyTips.length;

    const classifyNotifCol = (code: string, title: string): 'messages' | 'payments' | 'brand' => {
      const s = `${code} ${title}`.toLowerCase();
      if (/msg|message|thread|chat|relay/.test(s)) return 'messages';
      if (/pay|payout|fund|wallet|milestone|invoice|release/.test(s)) return 'payments';
      return 'brand';
    };

    const msgNotifs = displayed.filter((n) => classifyNotifCol(n.code, n.title) === 'messages');
    const brandNotifs = displayed.filter((n) => classifyNotifCol(n.code, n.title) === 'brand');
    const payNotifs = displayed.filter((n) => classifyNotifCol(n.code, n.title) === 'payments');

    const renderNotifColumn = (
      colTitle: string,
      colCls: string,
      colIcon: CanopyIconName,
      items: typeof displayed
    ) => (
      <section className={`card stack sm ${colCls}`}>
        <div className="notif-col-head">
          <div className="row" style={{ gap: 8 }}>
            <CanopyIcon name={colIcon} size={16} />
            <h2 className="h4">{colTitle}</h2>
          </div>
          <span className="tag">{items.length}</span>
        </div>
        {items.length === 0 ? (
          <p className="small muted">{CREATOR_COPY.notifColEmpty}</p>
        ) : (
          <div className="stack sm">
            {items.map((n) => {
              const expanded = expandedNotifId === n.id;
              return (
                <div className="notif-wrap stack sm" key={n.id} style={{ paddingBottom: 6 }}>
                  <button
                    type="button"
                    className={`notif ${!n.read ? 'unread' : ''}`}
                    onClick={() => setExpandedNotifId(expanded ? null : n.id)}
                  >
                    <CanopyIcon name={notifIconFor(n.code)} size={15} />
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span className="block small clamp1">{n.title}</span>
                      <span className="block tiny muted">{formatRelativeTime(n.created_at)}</span>
                    </span>
                    {!n.read ? <span className="unread-dot" /> : null}
                  </button>
                  {expanded && (
                    <div className="well stack sm" style={{ padding: 10 }}>
                      <p className="small ink2">{n.body}</p>
                      {n.deep_link && (
                        <button
                          type="button"
                          className="btn sm primary"
                          style={{ alignSelf: 'flex-start' }}
                          onClick={() => onNavigateHash(n.deep_link || '#/c/dash')}
                        >
                          {CREATOR_COPY.notifOpenItem}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    );

    return (
      <section className="stack">
        <div className="page-head">
          <div>
            <h1>{t('shell.notifications')}</h1>
            <p>{`${unreadNotifs.length} ${CREATOR_COPY.notifUnreadSuffix}`}</p>
          </div>
          {unreadNotifs.length > 0 && (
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
          )}
        </div>

        {/* Dyna Daily Suggestion belongs inside Notifications (removed from Home) */}
        <GuideSuggestionCard
          title={CREATOR_COPY.notifDailyTipTitle}
          body={CREATOR_COPY.dailyTips[tipIndex]}
          why={CREATOR_COPY.dailyTipWhy}
          actionLabel={CREATOR_COPY.dailyTipMoreHelp}
          onAction={() => onNavigateHash('#/c/guide')}
        />

        <nav className="tabs" aria-label={t('shell.notifications')}>
          <button
            type="button"
            className={notifTab === 'all' ? 'on' : ''}
            onClick={() => setNotifTab('all')}
          >
            {`${t('creator.notif.all')} (${allNotifs.length})`}
          </button>
          <button
            type="button"
            className={notifTab === 'unread' ? 'on' : ''}
            onClick={() => setNotifTab('unread')}
          >
            {`${t('creator.notif.unread')} (${unreadNotifs.length})`}
          </button>
        </nav>

        {/* Rich 3-Column Notifications Center: Messages (blue), Brand updates (peach), Payments (gold) */}
        <div className="notif-columns">
          {renderNotifColumn(
            CREATOR_COPY.notifColMessages,
            'notif-col-blue',
            'msg',
            msgNotifs
          )}
          {renderNotifColumn(
            CREATOR_COPY.notifColBrandUpdates,
            'notif-col-peach',
            'spark',
            brandNotifs
          )}
          {renderNotifColumn(
            CREATOR_COPY.notifColPayments,
            'notif-col-gold',
            'wallet',
            payNotifs
          )}
        </div>

        <form
          className="card raised stack"
          onSubmit={(e) => {
            e.preventDefault();
            onBanner(CREATOR_COPY.notifPrefsSaved);
          }}
        >
          <div className="between">
            <div>
              <h2 className="h3">{t('creator.notif.prefs_title')}</h2>
              <p className="small muted">{CREATOR_COPY.notifPrefsDesc}</p>
            </div>
            <div className="row">
              <span className="small strong">{t('creator.notif.push_label')}</span>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={pushOn}
                  aria-label={t('creator.notif.push_label')}
                  onChange={(e) => {
                    const next = e.target.checked;
                    runAction(async () => {
                      if (next && typeof window !== 'undefined' && 'Notification' in window) {
                        const perm = await Notification.requestPermission().catch(
                          () => 'default' as NotificationPermission
                        );
                        if (perm === 'denied') {
                          onError(CREATOR_COPY.acctPushBlocked);
                          return;
                        }
                      }
                      await togglePushNotifications(next);
                      setPushOn(next);
                      onBanner(next ? t('v3.acct.push_enabled') : t('v3.acct.push_disabled'));
                    });
                  }}
                />
                <span />
              </label>
            </div>
          </div>

          <p className="tiny muted">{CREATOR_COPY.notifPushNote}</p>

          <div className="tbl-wrap flat">
            <table className="tbl" style={{ minWidth: 440 }}>
              <thead>
                <tr>
                  <th>{CREATOR_COPY.notifColUpdate}</th>
                  <th>{CREATOR_COPY.notifColInApp}</th>
                  <th>{CREATOR_COPY.notifColEmail}</th>
                  <th>{CREATOR_COPY.notifColPush}</th>
                </tr>
              </thead>
              <tbody>
                {CREATOR_COPY.notifPrefRows.map((row) => {
                  const pref = notifPrefs[row.key] ?? { app: true, email: true, push: false };
                  return (
                    <tr key={row.key}>
                      <td>
                        <span>{row.label}</span>{' '}
                        {row.req && <span className="tag">{CREATOR_COPY.notifRequiredTag}</span>}
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          checked={row.req || pref.app}
                          disabled={row.req}
                          onChange={(e) =>
                            setNotifPrefs((prev) => ({
                              ...prev,
                              [row.key]: { ...pref, app: e.target.checked },
                            }))
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          checked={row.req || pref.email}
                          disabled={row.req}
                          onChange={(e) =>
                            setNotifPrefs((prev) => ({
                              ...prev,
                              [row.key]: { ...pref, email: e.target.checked },
                            }))
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          checked={pushOn && pref.push}
                          disabled={!pushOn}
                          onChange={(e) =>
                            setNotifPrefs((prev) => ({
                              ...prev,
                              [row.key]: { ...pref, push: e.target.checked },
                            }))
                          }
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div>
            <button type="submit" className="btn primary sm">
              {CREATOR_COPY.notifSavePrefs}
            </button>
          </div>
        </form>
      </section>
    );
  }

  // ============================================================================
  // 18. PROFILE (`#/c/profile` - Sub-tabs: Profile, Usage rights, Shared documents, Brand reviews + IBAN)
  // ============================================================================
  const comp = workspace.profile_completion ?? { completed: 0, total: 17, percent: 0, items: [] };
  const sharedDocs = workspace.shared_documents ?? [];
  const brandReviews = workspace.brand_reviews ?? [];
  const showStripeHoursRemaining =
    !stripeLocked &&
    !workspace.wallet.payouts_active &&
    typeof workspace.profile.stripe_onboarding_hours_remaining === 'number';

  const buildProfilePayload = (clearPrivateSocial = false) => ({
    short_name: profName,
    legal_first_name: profLegalFirst,
    legal_surname: profLegalSur,
    handle: profHandle,
    city: profCity,
    region: profRegion,
    country: profCountry,
    bio: profBio,
    availability: profAvail,
    niches: profNiches
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    languages: profLangs
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    formats: profFormats,
    capabilities: profCaps,
    equipment: profEquip,
    starting_fee_minor: Math.max(0, Math.round(profStartFeeEur * 100)),
    turnaround_days: Math.max(1, profTurnaround),
    usage_rights_mode: profRightsMode,
    rates: rateDrafts,
    social_links: clearPrivateSocial
      ? []
      : profSocialUrl.trim()
        ? [{ platform: profSocialPlatform, handle: profHandle || profName, url: profSocialUrl.trim() }]
        : undefined,
    clear_private_social: clearPrivateSocial || !profSocialUrl.trim(),
    shipping_address: profStreet.trim()
      ? {
          recipient_name: `${profLegalFirst} ${profLegalSur}`.trim() || profName,
          street_line1: profStreet,
          city: profCity || 'Lisbon',
          postal_code: profPostal || '1100-000',
          country: profCountry || 'PT',
          phone: profPhone || '+351000000000',
        }
      : undefined,
  });

  const submitProfileSave = async () => {
    await updateCreatorProfile(buildProfilePayload(false));
    onBanner(t('creator.profile.saved_notice'));
    await onRefresh();
  };

  const handleRemoveLegacyPrivateSocial = async () => {
    setProfSocialUrl('');
    await updateCreatorProfile(buildProfilePayload(true));
    onBanner(CREATOR_COPY.socialLegacyRemovedNotice);
    await onRefresh();
  };

  return (
    <section className="stack">
      <div className="page-head">
        <div>
          <h1>{CREATOR_COPY.profileTitle}</h1>
          <p>{CREATOR_COPY.profileSub}</p>
        </div>
        <SkillStarScale level={workspace.profile.skill_level} />
      </div>

      {/* 4 Sub-tabs: Profile, Usage rights (isolated), Shared documents, Brand reviews */}
      <nav className="tabs" aria-label={CREATOR_COPY.profileTitle}>
        <button
          type="button"
          className={profileTab === 'profile' ? 'on' : ''}
          onClick={() => setProfileTab('profile')}
        >
          {CREATOR_COPY.profileTabProfile}
        </button>
        <button
          type="button"
          className={profileTab === 'usage_rights' ? 'on' : ''}
          onClick={() => setProfileTab('usage_rights')}
        >
          {t('v3.creator.usage_rights_tab')}
        </button>
        <button
          type="button"
          className={profileTab === 'shared_docs' ? 'on' : ''}
          onClick={() => setProfileTab('shared_docs')}
        >
          {`${CREATOR_COPY.profileTabSharedDocs} (${sharedDocs.length})`}
        </button>
        <button
          type="button"
          className={profileTab === 'brand_reviews' ? 'on' : ''}
          onClick={() => setProfileTab('brand_reviews')}
        >
          {`${t('v3.creator.brand_reviews')} (${brandReviews.length})`}
        </button>
      </nav>

      {/* TAB 1: PROFILE + IBAN & 72h STRIPE CONNECT */}
      {profileTab === 'profile' && (
        <div className="stack">
          <div className="grid2" style={{ alignItems: 'start' }}>
            <section className="card raised stack sm">
              <div className="between">
                <div>
                  <h2 className="h3">{t('creator.home.profile_completion')}</h2>
                  <span className="tiny muted">
                    {t('creator.home.completion_title', {
                      done: String(comp.completed),
                      total: String(comp.total),
                    })}
                  </span>
                </div>
                <ProgressRing percent={comp.percent} size={64} tone="brand" />
              </div>
              <div className="scorebar">
                <i style={{ width: `${comp.percent}%`, background: 'var(--gradient-bridge)' }} />
              </div>
              <ul className="checklist">
                {comp.items.map((it) => {
                  const label = CREATOR_PROFILE_CHECKLIST_LABELS[it.key] ?? humanizeToken(it.key);
                  const itemHref =
                    it.key === 'portfolio'
                      ? '#/c/portfolio'
                      : it.key === 'age_18_and_practice'
                        ? '#/c/onboarding'
                        : it.key === 'payouts'
                          ? '#/c/wallet'
                          : null;
                  return (
                    <li className={it.done ? 'ok' : ''} key={it.key}>
                      <span aria-hidden="true">{it.done ? '✓' : '○'}</span>
                      {!it.done && itemHref ? (
                        <a href={itemHref} onClick={(e) => onAnchor(e, itemHref)}>
                          {label}
                        </a>
                      ) : (
                        <span>{label}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>

            <div className="stack">
              {/* Consolidated Stripe Connect Onboarding & Payout Schedule Box (covers IBAN & payout methods) */}
              <section className="card raised stack sm" aria-label="Stripe Connect Payouts">
                <div className="between wrap" style={{ gap: 8 }}>
                  <div>
                    <h2 className="h4">{'Stripe Connect & Payouts'}</h2>
                    <span className="tiny muted">
                      {'Set up Stripe Connect once to manage your IBAN, bank account, and automated payouts.'}
                    </span>
                  </div>
                  <StatusPill
                    status={
                      stripeConnectStatus?.payouts_enabled || workspace.wallet.payouts_active
                        ? 'active'
                        : 'needs_verification'
                    }
                    labelOverride={
                      stripeConnectStatus?.payouts_enabled || workspace.wallet.payouts_active
                        ? 'Payouts ready'
                        : stripeConnectStatus?.connected
                          ? 'Verification pending'
                          : 'Payments not set up yet'
                    }
                  />
                </div>

                {stripeLocked && (
                  <div className="note tiny">{t('v3.creator.stripe_72h_warn')}</div>
                )}
                {showStripeHoursRemaining && (
                  <p className="tiny muted">
                    {`${workspace.profile.stripe_onboarding_hours_remaining} ${CREATOR_COPY.profileStripeHoursLeft}`}
                  </p>
                )}

                <div className="well stack sm" style={{ gap: 8 }}>
                  <div className="between small">
                    <span className="muted">{'Stripe Connect status'}</span>
                    <b className="num">
                      {stripeConnectStatus?.charges_enabled || workspace.wallet.payouts_active
                        ? 'Payments active'
                        : 'Payments not set up yet'}
                    </b>
                  </div>
                  {workspace.profile.iban_masked && (
                    <div className="between small">
                      <span className="muted">{CREATOR_COPY.profileIbanOnFile}</span>
                      <b className="num">{workspace.profile.iban_masked}</b>
                    </div>
                  )}
                  <div className="between wrap" style={{ gap: 8 }}>
                    <label htmlFor="prof-payout-schedule" className="small muted">
                      {'Payout schedule'}
                    </label>
                    <select
                      id="prof-payout-schedule"
                      className="inp"
                      style={{ width: 'auto', minWidth: 160 }}
                      disabled={payoutScheduleBusy}
                      value={payoutSchedule}
                      onChange={(e) => {
                        const nextSched = e.target.value as 'immediate' | 'weekly' | 'per_project';
                        setPayoutSchedule(nextSched);
                        runAction(async () => {
                          setPayoutScheduleBusy(true);
                          try {
                            const res = await fetch('/api/v1/creator/wallet/payout-schedule', {
                              method: 'PATCH',
                              credentials: 'include',
                              headers: { 'content-type': 'application/json' },
                              body: JSON.stringify({ payout_schedule: nextSched }),
                            });
                            if (!res.ok) throw new Error('Could not update payout schedule.');
                            onBanner('Payout schedule updated.');
                          } finally {
                            setPayoutScheduleBusy(false);
                          }
                        });
                      }}
                    >
                      <option value="immediate">{'Immediately'}</option>
                      <option value="weekly">{'Weekly'}</option>
                      <option value="per_project">{'Per project'}</option>
                    </select>
                  </div>
                </div>

                <div className="row wrap" style={{ gap: 8 }}>
                  <button
                    type="button"
                    className="btn primary sm"
                    disabled={stripeConnectLoading}
                    onClick={() =>
                      runAction(async () => {
                        setStripeConnectLoading(true);
                        try {
                          const res = await fetch('/api/v1/creator/stripe-connect/onboard', {
                            method: 'POST',
                            credentials: 'include',
                            headers: { 'content-type': 'application/json' },
                            body: JSON.stringify({}),
                          });
                          const data = await res.json().catch(() => ({}));
                          if (!res.ok) {
                            throw new Error(
                              typeof data?.error === 'string'
                                ? data.error
                                : 'Could not start Stripe Connect onboarding.'
                            );
                          }
                          setStripeConnectStatus({
                            connected: Boolean(data?.connected ?? data?.stripe_account_id ?? true),
                            stripe_account_id:
                              typeof data?.stripe_account_id === 'string'
                                ? data.stripe_account_id
                                : stripeConnectStatus?.stripe_account_id ?? null,
                            charges_enabled: Boolean(data?.charges_enabled),
                            payouts_enabled: Boolean(data?.payouts_enabled),
                            onboarding_url:
                              typeof data?.onboarding_url === 'string'
                                ? data.onboarding_url
                                : typeof data?.url === 'string'
                                  ? data.url
                                  : null,
                          });
                          const redirectUrl =
                            (typeof data?.onboarding_url === 'string' && data.onboarding_url) ||
                            (typeof data?.url === 'string' && data.url) ||
                            null;
                          if (redirectUrl) {
                            window.open(redirectUrl, '_blank', 'noopener,noreferrer');
                          }
                          onBanner('Stripe Connect payout account updated.');
                          await onRefresh();
                        } finally {
                          setStripeConnectLoading(false);
                        }
                      })
                    }
                  >
                    <CanopyIcon name="pay" size={14} />
                    <span>
                      {stripeConnectLoading
                        ? 'Connecting...'
                        : stripeConnectStatus?.stripe_account_id
                          ? 'Manage Stripe Connect & IBAN'
                          : 'Connect with Stripe'}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="btn ghost sm"
                    disabled={stripeConnectLoading}
                    onClick={() =>
                      runAction(async () => {
                        setStripeConnectLoading(true);
                        try {
                          const res = await fetch('/api/v1/creator/stripe-connect/status', {
                            credentials: 'include',
                          });
                          if (!res.ok) throw new Error('Could not refresh Stripe Connect status.');
                          const data = await res.json().catch(() => null);
                          if (data && typeof data === 'object') {
                            setStripeConnectStatus({
                              connected: Boolean(data.connected ?? data.stripe_account_id),
                              stripe_account_id:
                                typeof data.stripe_account_id === 'string'
                                  ? data.stripe_account_id
                                  : null,
                              charges_enabled: Boolean(data.charges_enabled),
                              payouts_enabled: Boolean(data.payouts_enabled),
                              onboarding_url:
                                typeof data.onboarding_url === 'string'
                                  ? data.onboarding_url
                                  : null,
                            });
                            onBanner('Stripe Connect status refreshed.');
                          }
                        } finally {
                          setStripeConnectLoading(false);
                        }
                      })
                    }
                  >
                    {'Refresh status'}
                  </button>
                </div>
              </section>

              <section className="card stack sm">
                <div className="between">
                  <h2 className="h3">{CREATOR_COPY.profilePortfolioTitle}</h2>
                  <a
                    className="btn sm"
                    href="#/c/portfolio"
                    onClick={(e) => onAnchor(e, '#/c/portfolio')}
                  >
                    {CREATOR_COPY.profilePortfolioManage}
                  </a>
                </div>
                <div className="dpf-grid">
                  {workspace.portfolio.slice(0, 3).map((sample) => {
                    const sRaw = sample as Record<string, unknown>;
                    const sMeta = portMetaById[sample.id];
                    return (
                    <a
                      key={sample.id}
                      className="dpf-item"
                      href="#/c/portfolio"
                      onClick={(e) => onAnchor(e, '#/c/portfolio')}
                    >
                      <PortfolioThumb
                        title={sample.title}
                        durationSeconds={null}
                        mini
                        seed={sample.id}
                        featured={featuredSampleIds.includes(sample.id)}
                        mediaUrl={
                          (typeof sRaw.media_url === 'string' && sRaw.media_url) ||
                          (typeof sRaw.file_url === 'string' && sRaw.file_url) ||
                          sMeta?.mediaUrl ||
                          null
                        }
                        mediaKind={
                          (typeof sRaw.media_kind === 'string' && sRaw.media_kind) ||
                          sMeta?.mediaKind ||
                          null
                        }
                        posterUrl={
                          (typeof sRaw.poster_url === 'string' && sRaw.poster_url) ||
                          (typeof sRaw.thumbnail_url === 'string' && sRaw.thumbnail_url) ||
                          null
                        }
                        aspectRatio={
                          (typeof sRaw.aspect_ratio === 'string' && sRaw.aspect_ratio) ||
                          sMeta?.aspectRatio ||
                          null
                        }
                      />
                    </a>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>

          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              runAction(submitProfileSave);
            }}
          >
            <section className="card raised stack">
              <h2 className="h3">{CREATOR_COPY.profilePersonalTitle}</h2>
              <div className="grid3">
                <div className="field">
                  <label htmlFor="prof-short">{t('creator.profile.short_name')}</label>
                  <input
                    id="prof-short"
                    className="inp"
                    required
                    value={profName}
                    onChange={(e) => setProfName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="prof-handle">{t('onb.creator.handle')}</label>
                  <input
                    id="prof-handle"
                    className="inp"
                    value={profHandle}
                    onChange={(e) => setProfHandle(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="prof-city">{t('onb.creator.city')}</label>
                  <input
                    id="prof-city"
                    className="inp"
                    value={profCity}
                    onChange={(e) => setProfCity(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="prof-lfirst">{t('onb.creator.legal_first')}</label>
                  <input
                    id="prof-lfirst"
                    className="inp"
                    value={profLegalFirst}
                    onChange={(e) => setProfLegalFirst(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="prof-lsur">{t('onb.creator.legal_surname')}</label>
                  <input
                    id="prof-lsur"
                    className="inp"
                    value={profLegalSur}
                    onChange={(e) => setProfLegalSur(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="prof-ctry">{t('onb.brand.country')}</label>
                  <input
                    id="prof-ctry"
                    className="inp"
                    maxLength={2}
                    value={profCountry}
                    onChange={(e) => setProfCountry(e.target.value.toUpperCase())}
                  />
                </div>
                <div className="field">
                  <label htmlFor="prof-region">{CREATOR_COPY.profileRegion}</label>
                  <input
                    id="prof-region"
                    className="inp"
                    value={profRegion}
                    onChange={(e) => setProfRegion(e.target.value)}
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="prof-bio">{t('creator.profile.bio')}</label>
                <VoiceTextArea id="prof-bio" rows={3} value={profBio} onChange={setProfBio} />
              </div>
            </section>

            <section className="card stack">
              <h2 className="h3">{CREATOR_COPY.profileLanguagesTitle}</h2>
              <div className="grid2">
                <div className="field">
                  <label htmlFor="prof-langs">{t('creator.profile.languages')}</label>
                  <input
                    id="prof-langs"
                    className="inp"
                    value={profLangs}
                    onChange={(e) => setProfLangs(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="prof-dialects">{CREATOR_COPY.profileDialects}</label>
                  <input
                    id="prof-dialects"
                    className="inp"
                    value={profDialects}
                    onChange={(e) => setProfDialects(e.target.value)}
                  />
                </div>
              </div>
            </section>

            <section className="card stack">
              <h2 className="h3">{CREATOR_COPY.profileCreateTitle}</h2>
              <div className="field">
                <label htmlFor="prof-niches">{t('creator.profile.niches')}</label>
                <input
                  id="prof-niches"
                  className="inp"
                  value={profNiches}
                  onChange={(e) => setProfNiches(e.target.value)}
                />
              </div>
              <div className="field">
                <label>{t('onb.creator.formats')}</label>
                <div className="chips">
                  {CREATOR_FORMATS.map((fmt) => {
                    const on = profFormats.includes(fmt);
                    return (
                      <label key={fmt} className={`chip ${on ? 'on' : ''}`}>
                        <input
                          type="checkbox"
                          style={{ display: 'none' }}
                          checked={on}
                          onChange={() => setProfFormats((prev) => toggleArr(prev, fmt))}
                        />
                        <span>{fmt}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              <div className="field">
                <label>{t('onb.creator.capabilities')}</label>
                <div className="chips">
                  {CREATOR_CAPABILITIES.map((cap) => {
                    const on = profCaps.includes(cap);
                    return (
                      <label key={cap} className={`chip ${on ? 'on' : ''}`}>
                        <input
                          type="checkbox"
                          style={{ display: 'none' }}
                          checked={on}
                          onChange={() => setProfCaps((prev) => toggleArr(prev, cap))}
                        />
                        <span>{cap}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              <div className="field">
                <label>{CREATOR_COPY.profileEquipmentLabel}</label>
                <div className="chips">
                  {CREATOR_COPY.profileEquipmentOptions.map((eq) => {
                    const on = profEquip.includes(eq);
                    return (
                      <label key={eq} className={`chip ${on ? 'on' : ''}`}>
                        <input
                          type="checkbox"
                          style={{ display: 'none' }}
                          checked={on}
                          onChange={() => setProfEquip((prev) => toggleArr(prev, eq))}
                        />
                        <span>{eq}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </section>

            <section className="card stack">
              <div className="between">
                <h2 className="h3">{CREATOR_COPY.profileRatesTitle}</h2>
                {refRateMajorProfile && (
                  <span className="tag sky">{`Live Reference Rate: ${refRateCurrencyProfile} ${refRateMajorProfile}`}</span>
                )}
              </div>
              <div className="grid3">
                <div className="field">
                  <label htmlFor="prof-start-fee">{CREATOR_COPY.profileStartingRate}</label>
                  <input
                    id="prof-start-fee"
                    className="inp"
                    type="number"
                    min={0}
                    value={profStartFeeEur}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value));
                      setProfStartFeeEur(val);
                      setRefRateMajorProfile(String(val));
                    }}
                  />
                </div>
                <div className="field">
                  <label htmlFor="prof-turn">{CREATOR_COPY.profileTurnaround}</label>
                  <input
                    id="prof-turn"
                    className="inp"
                    type="number"
                    min={1}
                    value={profTurnaround}
                    onChange={(e) => setProfTurnaround(Math.max(1, Number(e.target.value)))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="prof-avail">{t('creator.profile.availability')}</label>
                  <select
                    id="prof-avail"
                    className="inp"
                    value={profAvail}
                    onChange={(e) =>
                      setProfAvail(e.target.value as 'available' | 'busy' | 'paused')
                    }
                  >
                    <option value="available">{'Available'}</option>
                    <option value="busy">{'Busy'}</option>
                    <option value="paused">{'Paused'}</option>
                  </select>
                </div>
              </div>
              <div>
                <button
                  type="button"
                  className="btn sm"
                  disabled={refRateSavingProfile}
                  onClick={() =>
                    runAction(async () => {
                      setRefRateSavingProfile(true);
                      try {
                        const res = await fetch('/api/v1/creator/reference-rate', {
                          method: 'PUT',
                          credentials: 'include',
                          headers: { 'content-type': 'application/json' },
                          body: JSON.stringify({
                            reference_rate_minor: Math.max(0, Math.round(profStartFeeEur * 100)),
                            currency: refRateCurrencyProfile || 'EUR',
                          }),
                        });
                        if (!res.ok) throw new Error('Could not sync reference rate');
                        onBanner('Reference rate synced.');
                      } finally {
                        setRefRateSavingProfile(false);
                      }
                    })
                  }
                >
                  {refRateSavingProfile ? 'Syncing…' : 'Sync Live Reference Rate'}
                </button>
              </div>
            </section>

            <section className="card stack">
              <h2 className="h3">{t('creator.profile.private_block_title')}</h2>
              <p className="tiny muted">{t('creator.profile.address_notice')}</p>
              <div className="grid3">
                <div className="field">
                  <label htmlFor="prof-soc-plat">{t('brand.detail.pub_platform')}</label>
                  <select
                    id="prof-soc-plat"
                    className="inp"
                    value={profSocialPlatform}
                    onChange={(e) => setProfSocialPlatform(e.target.value)}
                  >
                    <option value="tiktok">{'TikTok'}</option>
                    <option value="instagram">{'Instagram'}</option>
                    <option value="youtube">{'YouTube'}</option>
                    <option value="linkedin">{'LinkedIn'}</option>
                    <option value="x">{'X'}</option>
                    <option value="bluesky">{'BlueSky'}</option>
                    <option value="pinterest">{'Pinterest'}</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="prof-soc-url">{t('onb.creator.socials_private')}</label>
                  <div className="row" style={{ gap: 6 }}>
                    <input
                      id="prof-soc-url"
                      className="inp"
                      style={{ flex: 1 }}
                      type="url"
                      placeholder="https://"
                      value={profSocialUrl}
                      onChange={(e) => setProfSocialUrl(e.target.value)}
                    />
                    {(profSocialUrl.trim() ||
                      (workspace.profile.social_links?.length ?? 0) > 0) && (
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() => runAction(handleRemoveLegacyPrivateSocial)}
                      >
                        <CanopyIcon name="x" size={13} />
                        <span>{t('v5.social.remove_handle')}</span>
                      </button>
                    )}
                  </div>
                  {(() => {
                    const legacyHref = computeSocialProfileUrl(
                      profSocialPlatform,
                      profHandle || profName,
                      profSocialUrl
                    );
                    if (!profSocialUrl.trim() || !legacyHref) return null;
                    return (
                      <a
                        className="tiny strong"
                        href={legacyHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ marginTop: 4, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      >
                        <CanopyIcon name="link" size={12} />
                        <span>{CREATOR_COPY.socialOpenProfile}</span>
                      </a>
                    );
                  })()}
                </div>
                <div className="field">
                  <label htmlFor="prof-phone">{t('onb.creator.phone_private')}</label>
                  <input
                    id="prof-phone"
                    className="inp"
                    value={profPhone}
                    onChange={(e) => setProfPhone(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="prof-street">{t('onb.creator.address_private')}</label>
                  <input
                    id="prof-street"
                    className="inp"
                    value={profStreet}
                    onChange={(e) => setProfStreet(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="prof-postal">{t('onb.creator.postal_private')}</label>
                  <input
                    id="prof-postal"
                    className="inp"
                    value={profPostal}
                    onChange={(e) => setProfPostal(e.target.value)}
                  />
                </div>
              </div>
            </section>

            <div>
              <button type="submit" className="btn primary lg">
                <CanopyIcon name="check" size={15} />
                <span>{t('creator.profile.save_btn')}</span>
              </button>
            </div>
          </form>

          {/* Creator Multi-Platform Social Accounts Manager (TikTok, Instagram, YouTube, LinkedIn, X, BlueSky, Pinterest, Custom) */}
          <section className="card raised stack">
            <div className="stack sm">
              <div className="row" style={{ gap: 8 }}>
                <CanopyIcon name="globe" size={18} />
                <h2 className="h3">{t('v4.creator.socials.title')}</h2>
              </div>
              <p className="small muted">{t('v4.creator.socials.subtitle')}</p>
            </div>

            <form
              className="well stack sm"
              onSubmit={(e) => {
                e.preventDefault();
                const finalPlatform =
                  socPlatform === 'custom' ? socCustomPlatform.trim() : socPlatform;
                if (!finalPlatform || !socHandle.trim()) return;
                runAction(async () => {
                  const parsedFollowers = socFollowers.trim()
                    ? Math.max(0, Math.round(Number(socFollowers)))
                    : null;
                  await createCreatorSocialAccount({
                    platform: finalPlatform,
                    handle: socHandle.trim(),
                    profile_url: socProfileUrl.trim() || undefined,
                    channel_kind: socChannelKind,
                    followers_count: Number.isFinite(parsedFollowers) ? parsedFollowers : null,
                    notes: socNotes.trim() || undefined,
                  });
                  setSocCustomPlatform('');
                  setSocHandle('');
                  setSocProfileUrl('');
                  setSocFollowers('');
                  setSocNotes('');
                  onBanner(CREATOR_COPY.socialAddedNotice);
                  const fresh = await listCreatorSocialAccounts().catch(() => null);
                  if (fresh) setSocialAccounts(fresh.items ?? []);
                  await onRefresh();
                });
              }}
            >
              <div className="grid3">
                <div className="field">
                  <label htmlFor="soc-acct-plat">{CREATOR_COPY.socialPlatformLabel}</label>
                  <select
                    id="soc-acct-plat"
                    className="inp"
                    value={socPlatform}
                    onChange={(e) => setSocPlatform(e.target.value)}
                  >
                    {CREATOR_COPY.socialPlatforms.map(([val, lbl]) => (
                      <option key={val} value={val}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>
                {socPlatform === 'custom' && (
                  <div className="field">
                    <label htmlFor="soc-acct-custom">
                      {CREATOR_COPY.socialCustomPlatformLabel}
                    </label>
                    <input
                      id="soc-acct-custom"
                      className="inp"
                      required
                      placeholder={CREATOR_COPY.socialCustomPlatformPlaceholder}
                      value={socCustomPlatform}
                      onChange={(e) => setSocCustomPlatform(e.target.value)}
                    />
                  </div>
                )}
                <div className="field">
                  <label htmlFor="soc-acct-handle">{CREATOR_COPY.socialHandleLabel}</label>
                  <input
                    id="soc-acct-handle"
                    className="inp"
                    required
                    placeholder={CREATOR_COPY.socialHandlePlaceholder}
                    value={socHandle}
                    onChange={(e) => setSocHandle(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="soc-acct-kind">{CREATOR_COPY.socialChannelKindLabel}</label>
                  <select
                    id="soc-acct-kind"
                    className="inp"
                    value={socChannelKind}
                    onChange={(e) =>
                      setSocChannelKind(
                        e.target.value as 'owned' | 'sponsored' | 'brand_collab'
                      )
                    }
                  >
                    {CREATOR_COPY.socialChannelKinds.map(([val, lbl]) => (
                      <option key={val} value={val}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="soc-acct-url">{CREATOR_COPY.socialUrlLabel}</label>
                  <input
                    id="soc-acct-url"
                    className="inp"
                    type="url"
                    placeholder={CREATOR_COPY.socialUrlPlaceholder}
                    value={socProfileUrl}
                    onChange={(e) => setSocProfileUrl(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="soc-acct-followers">{CREATOR_COPY.socialFollowersLabel}</label>
                  <input
                    id="soc-acct-followers"
                    className="inp"
                    type="number"
                    min={0}
                    value={socFollowers}
                    onChange={(e) => setSocFollowers(e.target.value)}
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="soc-acct-notes">{CREATOR_COPY.socialNotesLabel}</label>
                <input
                  id="soc-acct-notes"
                  className="inp"
                  placeholder={CREATOR_COPY.socialNotesPlaceholder}
                  value={socNotes}
                  onChange={(e) => setSocNotes(e.target.value)}
                />
              </div>
              <div>
                <button type="submit" className="btn primary sm">
                  <CanopyIcon name="globe" size={14} />
                  <span>{CREATOR_COPY.socialAddBtn}</span>
                </button>
              </div>
            </form>

            {socialAccounts.length === 0 ? (
              <p className="small muted">{CREATOR_COPY.socialEmpty}</p>
            ) : (
              <div className="grid2">
                {socialAccounts.map((acct) => {
                  const kindLabel =
                    CREATOR_COPY.socialChannelKinds.find(([k]) => {
                      return k === acct.channel_kind;
                    })?.[1] ?? humanizeToken(acct.channel_kind);
                  const resolvedUrl = computeSocialProfileUrl(
                    acct.platform,
                    acct.handle,
                    acct.profile_url
                  );
                  const formattedHandle = formatSocialHandleDisplay(acct.handle);
                  const isEditingSocial = editingSocialId === acct.id;
                  const savedEnrich = acct.metrics_json?.public_enrichment as
                    | SocialEnrichView
                    | undefined;
                  const enrichData: SocialEnrichView | undefined =
                    enrichResultById[acct.id] ?? savedEnrich;
                  const isEnriching = enrichingSocialId === acct.id;

                  return (
                    <article className="well stack sm" key={acct.id}>
                      <div className="between wrap" style={{ gap: 6 }}>
                        <div className="row wrap" style={{ gap: 6 }}>
                          <span className="tag sky">{humanizeToken(acct.platform)}</span>
                          {resolvedUrl ? (
                            <a
                              href={resolvedUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="small strong"
                              style={{ textDecoration: 'underline' }}
                            >
                              {formattedHandle}
                            </a>
                          ) : (
                            <strong className="small">{formattedHandle}</strong>
                          )}
                        </div>
                        <div className="row" style={{ gap: 4 }}>
                          <button
                            type="button"
                            className="btn ghost sm"
                            onClick={() => {
                              if (isEditingSocial) {
                                setEditingSocialId(null);
                                return;
                              }
                              setEditingSocialId(acct.id);
                              setEditSocPlatform(acct.platform);
                              setEditSocHandle(acct.handle);
                              setEditSocProfileUrl(acct.profile_url || '');
                              setEditSocChannelKind(
                                (acct.channel_kind as 'owned' | 'sponsored' | 'brand_collab') ||
                                  'owned'
                              );
                              setEditSocFollowers(
                                typeof acct.followers_count === 'number'
                                  ? String(acct.followers_count)
                                  : ''
                              );
                              setEditSocNotes(acct.notes || '');
                            }}
                          >
                            {CREATOR_COPY.socialEditBtn}
                          </button>
                          <button
                            type="button"
                            className="btn ghost sm"
                            aria-label={CREATOR_COPY.socialRemoveBtn}
                            onClick={() =>
                              runAction(async () => {
                                setSocialAccounts((prev) =>
                                  prev.filter((item) => item.id !== acct.id)
                                );
                                if (editingSocialId === acct.id) setEditingSocialId(null);
                                setEnrichResultById((prev) => {
                                  const next = { ...prev };
                                  delete next[acct.id];
                                  return next;
                                });
                                await deleteCreatorSocialAccount(acct.id);
                                onBanner(CREATOR_COPY.socialDeletedNotice);
                                const fresh = await listCreatorSocialAccounts().catch(() => null);
                                if (fresh) setSocialAccounts(fresh.items ?? []);
                                await onRefresh();
                              })
                            }
                          >
                            <CanopyIcon name="x" size={13} />
                            <span>{CREATOR_COPY.socialRemoveBtn}</span>
                          </button>
                        </div>
                      </div>

                      {isEditingSocial ? (
                        <form
                          className="card stack sm"
                          style={{ padding: 12 }}
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (!editSocHandle.trim()) return;
                            runAction(async () => {
                              const parsedFollowers = editSocFollowers.trim()
                                ? Math.max(0, Math.round(Number(editSocFollowers)))
                                : null;
                              const updated = await updateCreatorSocialAccount(acct.id, {
                                platform: editSocPlatform.trim() || acct.platform,
                                handle: editSocHandle.trim(),
                                profile_url: editSocProfileUrl.trim(),
                                channel_kind: editSocChannelKind,
                                followers_count:
                                  parsedFollowers !== null && Number.isFinite(parsedFollowers)
                                    ? parsedFollowers
                                    : null,
                                notes: editSocNotes.trim(),
                              });
                              setSocialAccounts((prev) =>
                                prev.map((item) => (item.id === acct.id ? updated : item))
                              );
                              setEditingSocialId(null);
                              onBanner(CREATOR_COPY.socialUpdatedNotice);
                              await onRefresh();
                            });
                          }}
                        >
                          <div className="grid2">
                            <div className="field">
                              <label htmlFor={`edit-soc-plat-${acct.id}`} className="tiny muted">
                                {CREATOR_COPY.socialPlatformLabel}
                              </label>
                              <input
                                id={`edit-soc-plat-${acct.id}`}
                                className="inp"
                                value={editSocPlatform}
                                onChange={(e) => setEditSocPlatform(e.target.value)}
                              />
                            </div>
                            <div className="field">
                              <label htmlFor={`edit-soc-hdl-${acct.id}`} className="tiny muted">
                                {CREATOR_COPY.socialHandleLabel}
                              </label>
                              <input
                                id={`edit-soc-hdl-${acct.id}`}
                                className="inp"
                                required
                                value={editSocHandle}
                                onChange={(e) => setEditSocHandle(e.target.value)}
                              />
                            </div>
                            <div className="field">
                              <label htmlFor={`edit-soc-url-${acct.id}`} className="tiny muted">
                                {CREATOR_COPY.socialUrlLabel}
                              </label>
                              <input
                                id={`edit-soc-url-${acct.id}`}
                                className="inp"
                                type="url"
                                placeholder={CREATOR_COPY.socialUrlPlaceholder}
                                value={editSocProfileUrl}
                                onChange={(e) => setEditSocProfileUrl(e.target.value)}
                              />
                            </div>
                            <div className="field">
                              <label htmlFor={`edit-soc-kind-${acct.id}`} className="tiny muted">
                                {CREATOR_COPY.socialChannelKindLabel}
                              </label>
                              <select
                                id={`edit-soc-kind-${acct.id}`}
                                className="inp"
                                value={editSocChannelKind}
                                onChange={(e) =>
                                  setEditSocChannelKind(
                                    e.target.value as 'owned' | 'sponsored' | 'brand_collab'
                                  )
                                }
                              >
                                {CREATOR_COPY.socialChannelKinds.map(([val, lbl]) => (
                                  <option key={val} value={val}>
                                    {lbl}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="field">
                              <label htmlFor={`edit-soc-fol-${acct.id}`} className="tiny muted">
                                {CREATOR_COPY.socialFollowersLabel}
                              </label>
                              <input
                                id={`edit-soc-fol-${acct.id}`}
                                className="inp"
                                type="number"
                                min={0}
                                value={editSocFollowers}
                                onChange={(e) => setEditSocFollowers(e.target.value)}
                              />
                            </div>
                            <div className="field">
                              <label htmlFor={`edit-soc-notes-${acct.id}`} className="tiny muted">
                                {CREATOR_COPY.socialNotesLabel}
                              </label>
                              <input
                                id={`edit-soc-notes-${acct.id}`}
                                className="inp"
                                value={editSocNotes}
                                onChange={(e) => setEditSocNotes(e.target.value)}
                              />
                            </div>
                          </div>
                          <div className="row wrap" style={{ gap: 6 }}>
                            <button type="submit" className="btn primary sm">
                              {CREATOR_COPY.socialSaveBtn}
                            </button>
                            <button
                              type="button"
                              className="btn ghost sm"
                              onClick={() => setEditingSocialId(null)}
                            >
                              {t('common.cancel')}
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <div className="row wrap" style={{ gap: 6 }}>
                            <span className="tag peach">{kindLabel}</span>
                            {typeof acct.followers_count === 'number' && (
                              <span className="tag num">
                                {`${acct.followers_count.toLocaleString()} ${CREATOR_COPY.socialFollowersSuffix}`}
                              </span>
                            )}
                          </div>

                          <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
                            {resolvedUrl && (
                              <a
                                className="btn ghost sm"
                                href={resolvedUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <CanopyIcon name="link" size={12} />
                                <span>{CREATOR_COPY.socialOpenProfile}</span>
                              </a>
                            )}
                            <button
                              type="button"
                              className="btn sm"
                              disabled={isEnriching}
                              onClick={() =>
                                runAction(async () => {
                                  setEnrichingSocialId(acct.id);
                                  try {
                                    const res = await enrichCreatorSocialAccount(acct.id);
                                    setEnrichResultById((prev) => ({ ...prev, [acct.id]: res }));
                                    if (res.account) {
                                      setSocialAccounts((prev) =>
                                        prev.map((item) =>
                                          item.id === acct.id ? res.account : item
                                        )
                                      );
                                    }
                                    onBanner(
                                      res.lookup_status === 'public_enriched'
                                        ? CREATOR_COPY.socialEnrichSuccessNotice
                                        : CREATOR_COPY.socialEnrichLimitedNotice
                                    );
                                    await onRefresh();
                                  } finally {
                                    setEnrichingSocialId(null);
                                  }
                                })
                              }
                            >
                              <CanopyIcon name="spark" size={12} />
                              <span>
                                {isEnriching
                                  ? CREATOR_COPY.socialFetchingPublic
                                  : t('v5.social.fetch_public')}
                              </span>
                            </button>
                          </div>

                          {acct.notes && <p className="tiny ink2">{acct.notes}</p>}

                          {enrichData && (enrichData.public_summary || enrichData.note) && (
                            <div
                              className="card stack sm"
                              style={{ padding: 10, background: 'rgba(255,255,255,0.78)' }}
                            >
                              <div className="between wrap" style={{ gap: 6 }}>
                                <span
                                  className={`tag ${
                                    enrichData.lookup_status === 'public_enriched' ? 'mint' : 'peach'
                                  }`}
                                >
                                  {enrichData.lookup_status === 'public_enriched'
                                    ? CREATOR_COPY.socialEnrichPublicBadge
                                    : CREATOR_COPY.socialEnrichLimitedBadge}
                                </span>
                                <div className="row wrap" style={{ gap: 6 }}>
                                  {typeof enrichData.extracted_followers === 'number' && (
                                    <span className="tiny strong num">
                                      {`${enrichData.extracted_followers.toLocaleString()} ${CREATOR_COPY.socialFollowersSuffix}`}
                                    </span>
                                  )}
                                  {typeof enrichData.extracted_posts === 'number' && (
                                    <span className="tiny strong num">
                                      {`${enrichData.extracted_posts.toLocaleString()} ${CREATOR_COPY.socialEnrichPostsSuffix}`}
                                    </span>
                                  )}
                                </div>
                              </div>
                              {enrichData.public_summary && (
                                <p className="tiny ink2">{enrichData.public_summary}</p>
                              )}
                              {enrichData.note && (
                                <p className="tiny muted">{enrichData.note}</p>
                              )}
                              {Array.isArray(enrichData.ai_guidance) &&
                                enrichData.ai_guidance.length > 0 && (
                                  <details>
                                    <summary
                                      className="tiny strong muted"
                                      style={{ cursor: 'pointer' }}
                                    >
                                      {CREATOR_COPY.socialEnrichGuidanceTitle}
                                    </summary>
                                    <ul
                                      className="tiny ink2"
                                      style={{ margin: '6px 0 0', paddingLeft: 18 }}
                                    >
                                      {enrichData.ai_guidance.map((tip, tIdx) => (
                                        <li key={`${acct.id}-tip-${tIdx}`}>{tip}</li>
                                      ))}
                                    </ul>
                                  </details>
                                )}
                            </div>
                          )}
                        </>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: ISOLATED USAGE RIGHTS TAB */}
      {profileTab === 'usage_rights' && (
        <CalculatorErrorBoundary title="Usage rights pricing calculator">
        <form
          className="card raised stack"
          onSubmit={(e) => {
            e.preventDefault();
            runAction(submitProfileSave);
          }}
        >
          <div className="note info tiny">
            <span>
              {'Organic social rights default to €20 and can be adjusted to €0 or higher. Creators keep 100% of usage-rights fees (0% Dynamisia commission).'}
            </span>
          </div>
          <div className="between">
            <div>
              <h2 className="h3">{t('creator.profile.rights_table_title')}</h2>
              <p className="tiny muted">{t('creator.profile.rights_auto_hint')}</p>
            </div>
            <div className="field" style={{ minWidth: 200 }}>
              <label htmlFor="prof-rmode">{t('creator.profile.rights_mode')}</label>
              <select
                id="prof-rmode"
                className="inp"
                value={profRightsMode}
                onChange={(e) => setProfRightsMode(e.target.value as 'add_on' | 'included')}
              >
                <option value="add_on">{humanizeToken('add_on')}</option>
                <option value="included">{humanizeToken('included')}</option>
              </select>
            </div>
          </div>

          <div className="tbl-wrap flat">
            <table className="tbl">
              <thead>
                <tr>
                  <th>{t('creator.profile.col_right')}</th>
                  <th>{t('creator.profile.col_offered')}</th>
                  <th>{t('creator.profile.col_max_term')}</th>
                  <th>{t('creator.profile.col_rate_3m')}</th>
                  <th>{t('creator.profile.col_rate_6m')}</th>
                  <th>{t('creator.profile.col_rate_eur')}</th>
                  <th>{t('creator.profile.col_rate_perp')}</th>
                </tr>
              </thead>
              <tbody>
                {rateDrafts.map((rd, idx) => (
                  <tr key={rd.right_kind}>
                    <td>{t(`rights.${rd.right_kind}`)}</td>
                    <td>
                      <input
                        type="checkbox"
                        checked={rd.offered}
                        onChange={(e) =>
                          setRateDrafts((prev) =>
                            prev.map((it, i) =>
                              i === idx ? { ...it, offered: e.target.checked } : it
                            )
                          )
                        }
                      />
                    </td>
                    <td>
                      <select
                        className="inp"
                        value={rd.max_term}
                        onChange={(e) =>
                          setRateDrafts((prev) =>
                            prev.map((it, i) =>
                              i === idx ? { ...it, max_term: e.target.value } : it
                            )
                          )
                        }
                      >
                        <option value="3m">{humanizeToken('3m')}</option>
                        <option value="6m">{humanizeToken('6m')}</option>
                        <option value="12m">{humanizeToken('12m')}</option>
                        <option value="perpetual">{humanizeToken('perpetual')}</option>
                      </select>
                    </td>
                    <td>
                      <input
                        className="inp"
                        type="number"
                        min={0}
                        value={Math.round(rd.tiers['3m'] / 100)}
                        onChange={(e) =>
                          setRateDrafts((prev) =>
                            prev.map((it, i) =>
                              i === idx
                                ? {
                                    ...it,
                                    tiers: {
                                      ...it.tiers,
                                      '3m': Math.max(0, Number(e.target.value)) * 100,
                                    },
                                  }
                                : it
                            )
                          )
                        }
                      />
                    </td>
                    <td>
                      <input
                        className="inp"
                        type="number"
                        min={0}
                        value={Math.round(rd.tiers['6m'] / 100)}
                        onChange={(e) =>
                          setRateDrafts((prev) =>
                            prev.map((it, i) =>
                              i === idx
                                ? {
                                    ...it,
                                    tiers: {
                                      ...it.tiers,
                                      '6m': Math.max(0, Number(e.target.value)) * 100,
                                    },
                                  }
                                : it
                            )
                          )
                        }
                      />
                    </td>
                    <td>
                      <input
                        className="inp"
                        type="number"
                        min={0}
                        value={Math.round(rd.amount_minor / 100)}
                        onChange={(e) => {
                          const base = Math.max(0, Number(e.target.value)) * 100;
                          const calc = computeUsageRightsTierPrices(base);
                          setRateDrafts((prev) =>
                            prev.map((it, i) =>
                              i === idx
                                ? {
                                    ...it,
                                    amount_minor: base,
                                    tiers: {
                                      '3m': calc.months3Minor,
                                      '6m': calc.months6Minor,
                                      '12m': calc.months12Minor,
                                      perpetual: calc.perpetualMinor,
                                    },
                                  }
                                : it
                            )
                          );
                        }}
                      />
                    </td>
                    <td>
                      <input
                        className="inp"
                        type="number"
                        min={0}
                        value={Math.round(rd.tiers.perpetual / 100)}
                        onChange={(e) =>
                          setRateDrafts((prev) =>
                            prev.map((it, i) =>
                              i === idx
                                ? {
                                    ...it,
                                    tiers: {
                                      ...it.tiers,
                                      perpetual: Math.max(0, Number(e.target.value)) * 100,
                                    },
                                  }
                                : it
                            )
                          )
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <button type="submit" className="btn primary">
              <CanopyIcon name="check" size={15} />
              <span>{t('creator.profile.save_btn')}</span>
            </button>
          </div>
        </form>
        </CalculatorErrorBoundary>
      )}

      {/* TAB 3: SHARED DOCUMENTS & CONTEXT */}
      {profileTab === 'shared_docs' && (
        <div className="stack">
          <form
            className="card raised stack sm"
            onSubmit={(e) => {
              e.preventDefault();
              if (!docTitle.trim()) return;
              runAction(async () => {
                await createCreatorDocument({
                  item_kind: docKind,
                  title: docTitle.trim(),
                  content_or_url: docUrlOrNote.trim() || undefined,
                  file_name: docFileMeta?.name,
                  mime_type: docFileMeta?.type,
                  size_bytes: docFileMeta?.size,
                });
                setDocTitle('');
                setDocUrlOrNote('');
                setDocFileMeta(null);
                onBanner(CREATOR_COPY.profileDocsAddedNotice);
                await onRefresh();
              });
            }}
          >
            <h2 className="h3">{t('v3.creator.shared_docs')}</h2>
            <p className="small muted">{CREATOR_COPY.profileDocsDesc}</p>
            <div className="grid2">
              <div className="field">
                <label htmlFor="doc-title">{CREATOR_COPY.profileDocsTitleLabel}</label>
                <input
                  id="doc-title"
                  className="inp"
                  required
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="doc-kind">{CREATOR_COPY.profileDocsKindLabel}</label>
                <select
                  id="doc-kind"
                  className="inp"
                  value={docKind}
                  onChange={(e) =>
                    setDocKind(e.target.value as 'document' | 'link' | 'note' | 'guideline')
                  }
                >
                  <option value="document">{humanizeToken('document')}</option>
                  <option value="link">{humanizeToken('link')}</option>
                  <option value="note">{humanizeToken('note')}</option>
                  <option value="guideline">{humanizeToken('guideline')}</option>
                </select>
              </div>
            </div>
            <div className="grid2">
              <div className="field">
                <label htmlFor="doc-url">{CREATOR_COPY.profileDocsUrlLabel}</label>
                <input
                  id="doc-url"
                  className="inp"
                  value={docUrlOrNote}
                  onChange={(e) => setDocUrlOrNote(e.target.value)}
                />
              </div>
              <div className="field">
                <CanopyFileUploader
                  id="doc-file"
                  label={CREATOR_COPY.profileDocsFileLabel}
                  buttonLabel={CREATOR_COPY.docUploadBtn}
                  selectedFileName={
                    docFileMeta
                      ? `${docFileMeta.name} (${formatFileSize(docFileMeta.size)})`
                      : null
                  }
                  onFilesSelected={(files) => {
                    const f = files[0];
                    if (f) {
                      setDocFileMeta({ name: f.name, type: f.type, size: f.size });
                      if (!docTitle) setDocTitle(f.name);
                    }
                  }}
                  onClear={() => setDocFileMeta(null)}
                />
              </div>
            </div>
            <div>
              <button type="submit" className="btn primary sm">
                <CanopyIcon name="up" size={14} />
                <span>{CREATOR_COPY.profileDocsAddBtn}</span>
              </button>
            </div>
          </form>

          {sharedDocs.length === 0 ? (
            <EmptyState
              title={t('v3.creator.shared_docs')}
              body={CREATOR_COPY.profileDocsEmpty}
            />
          ) : (
            <div className="grid2">
              {sharedDocs.map((doc) => (
                <article className="card stack sm" key={doc.id}>
                  <div className="between">
                    <div className="row" style={{ gap: 8, minWidth: 0 }}>
                      <CanopyIcon name={doc.item_kind === 'link' ? 'link' : 'clip'} size={15} />
                      <strong className="small clamp1">{doc.title}</strong>
                    </div>
                    <button
                      type="button"
                      className="btn ghost sm"
                      aria-label={t('creator.portfolio.delete_btn')}
                      onClick={() =>
                        runAction(async () => {
                          await deleteCreatorDocument(doc.id);
                          onBanner(CREATOR_COPY.profileDocsDeletedNotice);
                          await onRefresh();
                        })
                      }
                    >
                      <CanopyIcon name="x" size={13} />
                    </button>
                  </div>
                  <div className="row wrap">
                    <span className="tag sky">{humanizeToken(doc.item_kind)}</span>
                    {doc.file_name && <span className="tag">{doc.file_name}</span>}
                    <span className="tiny muted">{formatFriendlyDate(doc.created_at, 'detail')}</span>
                  </div>
                  {doc.content_or_url && (
                    <p className="small ink2" style={{ wordBreak: 'break-word' }}>
                      {doc.content_or_url}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: BRAND REVIEWS */}
      {profileTab === 'brand_reviews' && (
        <div className="stack">
          <div className="card raised stack sm">
            <div className="between">
              <div>
                <h2 className="h3">{t('v3.creator.brand_reviews')}</h2>
                <p className="small muted">{CREATOR_COPY.profileReviewsDesc}</p>
              </div>
              {typeof workspace.profile.avg_rating === 'number' && (
                <SkillStarScale level={workspace.profile.avg_rating} />
              )}
            </div>
          </div>

          {brandReviews.length === 0 ? (
            <EmptyState
              title={t('v3.creator.brand_reviews')}
              body={CREATOR_COPY.profileReviewsEmpty}
            />
          ) : (
            <div className="grid2">
              {brandReviews.map((rev) => (
                <article className="card stack sm" key={rev.id}>
                  <div className="between">
                    <div>
                      <strong className="small block">{rev.workspace_name}</strong>
                      <span className="tiny muted">{rev.campaign_title}</span>
                    </div>
                    <SkillStarScale level={rev.rating} showLabel={false} />
                  </div>
                  {rev.comment && <p className="small ink2">{rev.comment}</p>}
                  <span className="tiny muted">{formatFriendlyDate(rev.created_at, 'detail')}</span>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
