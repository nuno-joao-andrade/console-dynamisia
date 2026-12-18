export const PORTS = {
  API: 9000,
  ADMIN_API: 9001,
  WORKER: 9002,
  APP_UI: 9010,
  ADMIN_UI: 9011,
} as const;

const INTL_LOCALE_BY_UI: Record<string, string> = {
  en: 'en-IE',
  pt: 'pt-PT',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
  it: 'it-IT',
};

/** Fallback reference FX rates relative to 1 EUR when live fx_rates does not carry a pair. */
const EUR_FALLBACK_RATES: Record<string, number> = {
  EUR: 1,
  USD: 1.08,
  GBP: 0.85,
  BRL: 6.15,
  CAD: 1.51,
  AUD: 1.66,
};

export type DateFormatPreference =
  | 'auto'
  | 'DD/MM/YYYY'
  | 'MM/DD/YYYY'
  | 'YYYY-MM-DD'
  | 'DD.MM.YYYY'
  | 'DD MMM YYYY';

export const VALID_DATE_FORMATS: ReadonlyArray<DateFormatPreference> = [
  'auto',
  'DD/MM/YYYY',
  'MM/DD/YYYY',
  'YYYY-MM-DD',
  'DD.MM.YYYY',
  'DD MMM YYYY',
];

export function normalizeDateFormat(raw: string | null | undefined): DateFormatPreference {
  const trimmed = (raw || '').trim();
  if ((VALID_DATE_FORMATS as ReadonlyArray<string>).includes(trimmed)) {
    return trimmed as DateFormatPreference;
  }
  return 'auto';
}

export function getBrowserLocale(): string {
  if (typeof navigator !== 'undefined' && navigator.language) {
    return navigator.language;
  }
  return 'en-GB';
}

export function getBrowserDateFormatPreview(): string {
  try {
    return new Intl.DateTimeFormat(getBrowserLocale(), {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(2026, 11, 25));
  } catch {
    return '25/12/2026';
  }
}

let activeUiLocale = 'en';
let activeDisplayCurrency: string | null = null;
let activeDateFormat: DateFormatPreference = 'auto';
let activeFxRates: Record<string, number> = {};

export function setActiveDisplayPreferences(opts: {
  locale?: string | null;
  displayCurrency?: string | null;
  dateFormat?: string | null;
  fxRates?: Array<{
    base_currency: string;
    quote_currency: string;
    rate?: number;
    rate_numeric?: number;
  }>;
}) {
  if (opts.locale) {
    const norm = opts.locale.trim().toLowerCase();
    if (norm) activeUiLocale = norm;
  }
  if (opts.displayCurrency) {
    const cur = opts.displayCurrency.trim().toUpperCase();
    if (cur.length === 3) activeDisplayCurrency = cur;
  }
  if (opts.dateFormat !== undefined && opts.dateFormat !== null) {
    activeDateFormat = normalizeDateFormat(opts.dateFormat);
  }
  if (opts.fxRates && opts.fxRates.length > 0) {
    const next: Record<string, number> = {};
    for (const row of opts.fxRates) {
      const rateVal = row.rate_numeric ?? row.rate;
      if (row.base_currency && row.quote_currency && typeof rateVal === 'number' && Number.isFinite(rateVal) && rateVal > 0) {
        next[`${row.base_currency.toUpperCase()}_${row.quote_currency.toUpperCase()}`] = rateVal;
      }
    }
    activeFxRates = next;
  }
}

export function getActiveDisplayPreferences() {
  return {
    locale: activeUiLocale,
    displayCurrency: activeDisplayCurrency,
    dateFormat: activeDateFormat,
  };
}

function resolveFxMultiplier(fromCurrency: string, toCurrency: string): number {
  const from = (fromCurrency || 'EUR').trim().toUpperCase();
  const to = (toCurrency || 'EUR').trim().toUpperCase();
  if (from === to) return 1;
  const direct = activeFxRates[`${from}_${to}`];
  if (direct && direct > 0) return direct;
  const inverse = activeFxRates[`${to}_${from}`];
  if (inverse && inverse > 0) return 1 / inverse;
  const fromEur = EUR_FALLBACK_RATES[from] ?? 1;
  const toEur = EUR_FALLBACK_RATES[to] ?? 1;
  return toEur / fromEur;
}

function resolveIntlLocale(): string {
  return INTL_LOCALE_BY_UI[activeUiLocale] ?? 'en-IE';
}

export function formatMoneyMinor(
  amountMinor: number,
  currency: string,
  opts?: { skipDisplayConversion?: boolean },
): string {
  const srcCurrency = (currency || 'EUR').trim().toUpperCase();
  const targetCurrency =
    !opts?.skipDisplayConversion && activeDisplayCurrency ? activeDisplayCurrency : srcCurrency;
  const convertedMajor = (amountMinor / 100) * resolveFxMultiplier(srcCurrency, targetCurrency);
  try {
    return new Intl.NumberFormat(resolveIntlLocale(), {
      style: 'currency',
      currency: targetCurrency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(convertedMajor);
  } catch {
    return `${targetCurrency} ${convertedMajor.toFixed(2)}`;
  }
}

/** Whole-number rounded Net Payout display (`corrections_v3` Section 9: Gross * 0.85 rounded to nearest whole unit). */
export function computeRoundedNetMajor(grossMinor: number): number {
  return Math.round((Math.max(0, grossMinor) * 0.85) / 100);
}

export function formatWholeMoneyMajor(
  wholeMajor: number,
  currency = 'EUR',
  opts?: { skipDisplayConversion?: boolean },
): string {
  const srcCurrency = (currency || 'EUR').trim().toUpperCase();
  const targetCurrency =
    !opts?.skipDisplayConversion && activeDisplayCurrency ? activeDisplayCurrency : srcCurrency;
  const rounded = Math.round(wholeMajor * resolveFxMultiplier(srcCurrency, targetCurrency));
  try {
    return new Intl.NumberFormat(resolveIntlLocale(), {
      style: 'currency',
      currency: targetCurrency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(rounded);
  } catch {
    const sym =
      targetCurrency === 'USD' || targetCurrency === 'CAD' || targetCurrency === 'AUD'
        ? '$'
        : targetCurrency === 'GBP'
          ? '£'
          : targetCurrency === 'BRL'
            ? 'R$'
            : '€';
    return `${sym}${rounded}`;
  }
}

export function formatWholeMoneyMinor(amountMinor: number, currency = 'EUR'): string {
  return formatWholeMoneyMajor(Math.round(amountMinor / 100), currency);
}

export function isSmallSample(sampleSize: number): boolean {
  return sampleSize < 5;
}

function parseDateInput(iso: string | Date): Date {
  if (iso instanceof Date) return iso;
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso.trim())) {
    const [y, m, d] = iso.trim().split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date(iso);
}

/** Format a date strictly according to the user's Account Settings date_format preference (default: browser format). */
export function formatUserDate(iso: string | Date | null | undefined): string {
  if (!iso) return 'Not set';
  const date = parseDateInput(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = String(date.getFullYear());
  const dateLocale = activeUiLocale === 'en' ? 'en-GB' : resolveIntlLocale();

  switch (activeDateFormat) {
    case 'DD/MM/YYYY':
      return `${dd}/${mm}/${yyyy}`;
    case 'MM/DD/YYYY':
      return `${mm}/${dd}/${yyyy}`;
    case 'YYYY-MM-DD':
      return `${yyyy}-${mm}-${dd}`;
    case 'DD.MM.YYYY':
      return `${dd}.${mm}.${yyyy}`;
    case 'DD MMM YYYY':
      try {
        return new Intl.DateTimeFormat(dateLocale, {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }).format(date);
      } catch {
        return `${dd}/${mm}/${yyyy}`;
      }
    case 'auto':
    default:
      try {
        return new Intl.DateTimeFormat(getBrowserLocale(), {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        }).format(date);
      } catch {
        return `${dd}/${mm}/${yyyy}`;
      }
  }
}

/** Friendly human dates (`D-28`, `Q-01`) respecting the user's configured date_format preference (default: browser format). */
export function formatFriendlyDate(
  iso: string | Date | null | undefined,
  mode: 'card' | 'detail' | 'datetime' = 'card',
): string {
  if (!iso) return 'Not set';
  const date = parseDateInput(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  const dateLocale = activeDateFormat === 'auto' ? getBrowserLocale() : (activeUiLocale === 'en' ? 'en-GB' : resolveIntlLocale());
  try {
    if (mode === 'datetime') {
      const hm = new Intl.DateTimeFormat(dateLocale, {
        hour: '2-digit',
        minute: '2-digit',
      }).format(date);
      return `${formatUserDate(date)}, ${hm}`;
    }
    if (mode === 'detail') {
      return formatUserDate(date);
    }
    if (activeDateFormat !== 'auto') {
      return formatUserDate(date);
    }
    return new Intl.DateTimeFormat(dateLocale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
      .format(date)
      .replace(',', '');
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export type StatusTone = 'blue' | 'gold' | 'peach' | 'green' | 'red' | 'grey';

/** Humanize raw database/API statuses into plain English sentence case + 6 semantic tones (`D-28`). */
export function humanizeStatus(raw: string | null | undefined): { label: string; tone: StatusTone } {
  const key = (raw || '').trim().toLowerCase();
  const map: Record<string, { label: string; tone: StatusTone }> = {
    // Active / live / open -> blue
    live: { label: 'Live', tone: 'blue' },
    active: { label: 'Active', tone: 'blue' },
    open: { label: 'Open', tone: 'blue' },
    matching: { label: 'Matching', tone: 'blue' },
    in_production: { label: 'In production', tone: 'blue' },
    in_progress: { label: 'In progress', tone: 'blue' },
    in_review: { label: 'In review', tone: 'gold' },
    ready_for_campaign: { label: 'Ready for campaign', tone: 'green' },
    accepted: { label: 'Accepted', tone: 'blue' },
    accepted_pending_confirmation: { label: 'Accepted · Dynamisia is confirming', tone: 'gold' },
    matched_by_dynamisia: { label: 'Matched by Dynamisia', tone: 'blue' },
    invited: { label: 'Invited', tone: 'blue' },
    applied: { label: 'Applied', tone: 'blue' },
    shortlisted: { label: 'Shortlisted', tone: 'blue' },
    shipped: { label: 'Shipped', tone: 'blue' },
    in_transit: { label: 'In transit', tone: 'blue' },
    // Waiting / pending -> gold
    pending: { label: 'Pending', tone: 'gold' },
    pending_review: { label: 'Pending review', tone: 'gold' },
    pending_dynamisia_review: { label: 'Pending Dynamisia review', tone: 'gold' },
    awaiting_payment: { label: 'Awaiting payment', tone: 'gold' },
    awaiting_m2: { label: 'Awaiting second third', tone: 'gold' },
    awaiting_confirmation: { label: 'Dynamisia is confirming', tone: 'gold' },
    awaiting_shipping: { label: 'Awaiting shipping', tone: 'gold' },
    ready_to_ship: { label: 'Preparing shipment', tone: 'gold' },
    submitted: { label: 'Submitted', tone: 'gold' },
    submitted_for_review: { label: 'Submitted for review', tone: 'gold' },
    held: { label: 'Scheduled for payout', tone: 'gold' },
    scheduled: { label: 'Scheduled', tone: 'gold' },
    queued: { label: 'Queued', tone: 'gold' },
    processing: { label: 'Processing', tone: 'gold' },
    // Needs action / changes -> peach
    needs_action: { label: 'Needs your action', tone: 'peach' },
    revision_requested: { label: 'Changes requested', tone: 'peach' },
    changes_requested: { label: 'Changes requested', tone: 'peach' },
    returned_for_edits: { label: 'Returned for edits', tone: 'peach' },
    awaiting_brief_update: { label: 'Brief update needed', tone: 'peach' },
    needs_verification: { label: 'Verification needed', tone: 'peach' },
    // Approved / complete / paid -> green
    approved: { label: 'Approved', tone: 'green' },
    completed: { label: 'Completed', tone: 'green' },
    delivered: { label: 'Delivered', tone: 'green' },
    paid: { label: 'Paid', tone: 'green' },
    paid_out: { label: 'Paid out', tone: 'green' },
    released: { label: 'Released', tone: 'green' },
    verified: { label: 'Verified', tone: 'green' },
    resolved: { label: 'Resolved', tone: 'green' },
    funded: { label: 'Funded', tone: 'green' },
    // Problem / overdue / disputed -> red
    overdue: { label: 'Overdue', tone: 'red' },
    disputed: { label: 'In dispute', tone: 'red' },
    dispute_open: { label: 'In dispute', tone: 'red' },
    rejected: { label: 'Rejected', tone: 'red' },
    failed: { label: 'Failed', tone: 'red' },
    suspended: { label: 'Suspended', tone: 'red' },
    frozen: { label: 'Frozen', tone: 'red' },
    refunded: { label: 'Refunded', tone: 'red' },
    // Draft / archived / closed -> grey
    draft: { label: 'Draft', tone: 'grey' },
    unpublished: { label: 'Unpublished', tone: 'grey' },
    paused: { label: 'Paused', tone: 'grey' },
    archived: { label: 'Archived', tone: 'grey' },
    closed: { label: 'Closed', tone: 'grey' },
    cancelled: { label: 'Cancelled', tone: 'grey' },
    canceled: { label: 'Cancelled', tone: 'grey' },
    withdrawn: { label: 'Withdrawn', tone: 'grey' },
    expired: { label: 'Expired', tone: 'grey' },
    declined: { label: 'Declined', tone: 'grey' },
    included: { label: 'Included in budget', tone: 'green' },
    add_on: { label: 'Paid separately', tone: 'blue' },
  };
  if (map[key]) return map[key];
  if (!key) return { label: 'Pending', tone: 'grey' };
  const words = key.replace(/[_-]+/g, ' ');
  return {
    label: words.charAt(0).toUpperCase() + words.slice(1),
    tone: 'grey',
  };
}

const TOKEN_LABELS: Record<string, string> = {
  en: 'English',
  pt: 'Portuguese',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  it: 'Italian',
  nl: 'Dutch',
  ar: 'Arabic',
  PT: 'Portugal',
  ES: 'Spain',
  FR: 'France',
  DE: 'Germany',
  IT: 'Italy',
  NL: 'Netherlands',
  GB: 'United Kingdom',
  UK: 'United Kingdom',
  US: 'United States',
  BR: 'Brazil',
  conversions: 'Conversions',
  awareness: 'Awareness',
  retention: 'Retention',
  launch: 'Product launch',
  ugc_ad_creative: 'UGC Ad Creative',
  organic_social: 'Organic social',
  paid_social: 'Paid social ads',
  website: 'Website & landing pages',
  email: 'Email marketing',
  raw_footage: 'Raw footage rights',
  exclusivity: 'Exclusivity',
  both: 'Both raw and edited',
  edited: 'Edited video',
  raw: 'Raw footage',
  included: 'Included in budget',
  add_on: 'Paid separately',
  '3m': '3 months',
  '6m': '6 months',
  '12m': '12 months',
  perpetual: 'Perpetual',
  ready_to_ship: 'Preparing shipment',
  hooks_and_scripts: 'Hooks & scripts',
  lighting_and_audio: 'Lighting & audio',
  editing_tips: 'Editing & pacing',
  briefs_and_pricing: 'Briefs & rights',
  wins: 'Creator wins',
  general: 'General discussion',
  script_templates: 'Script templates',
  presets_and_luts: 'Presets & LUTs',
  toolkits: 'Creator toolkits',
};

/** Translate ISO codes and internal snake_case tokens into plain English labels (D-28, D-66). */
export function humanizeToken(raw: string | null | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (TOKEN_LABELS[trimmed]) return TOKEN_LABELS[trimmed];
  const lower = trimmed.toLowerCase();
  if (TOKEN_LABELS[lower]) return TOKEN_LABELS[lower];
  const upper = trimmed.toUpperCase();
  if (TOKEN_LABELS[upper]) return TOKEN_LABELS[upper];
  const words = trimmed.replace(/[_-]+/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Friendly relative deadline text matching test.dynamisia.com ("4 days left", "Due today", "2 days overdue"). */
export function formatRelativeDeadline(iso: string | Date | null | undefined): string {
  if (!iso) return '';
  const target = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(target.getTime())) return '';
  const days = Math.ceil((target.getTime() - Date.now()) / 86_400_000);
  if (days > 1) return `${days} days left`;
  if (days === 1) return '1 day left';
  if (days === 0) return 'Due today';
  if (days === -1) return '1 day overdue';
  return `${Math.abs(days)} days overdue`;
}

/** Friendly relative past/future timestamp ("2h ago", "in 3 days", "just now"). */
export function formatRelativeTime(iso: string | Date | null | undefined): string {
  if (!iso) return '';
  const target = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(target.getTime())) return '';
  const diffDays = (target.getTime() - Date.now()) / 86_400_000;
  const abs = Math.abs(diffDays);
  if (abs < 1 / 24) return 'just now';
  if (abs < 1) {
    const h = Math.max(1, Math.round(abs * 24));
    return diffDays > 0 ? `in ${h}h` : `${h}h ago`;
  }
  const d = Math.round(abs);
  return diffDays > 0 ? `in ${d} day${d > 1 ? 's' : ''}` : `${d} day${d > 1 ? 's' : ''} ago`;
}

export const CANOPY_PALETTES: ReadonlyArray<readonly [string, string]> = [
  ['#C6EBFE', '#FDE6D6'],
  ['#A3C2FC', '#AAE1FF'],
  ['#FEB28E', '#FDD0AF'],
  ['#FEEFA1', '#F8D87E'],
  ['#FDD2D8', '#FAA2AF'],
  ['#B0EEFB', '#C4DBFC'],
  ['#E5BDAD', '#FDC4A7'],
  ['#9FD2EF', '#EAF3F5'],
];

export function canopyGradientFor(seed: string | number): string {
  let idx = 0;
  if (typeof seed === 'number') {
    idx = Math.abs(Math.floor(seed));
  } else {
    for (let i = 0; i < seed.length; i += 1) {
      idx = (idx * 31 + seed.charCodeAt(i)) % 997;
    }
  }
  const pair = CANOPY_PALETTES[idx % CANOPY_PALETTES.length];
  return `linear-gradient(135deg, ${pair[0]}, ${pair[1]})`;
}

export function getInitials(name: string | null | undefined): string {
  const parts = (name || 'U').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

/** Auto-compute usage-rights tiers from the creator's 12-month price (`D-09`): 3m=0.6x, 6m=0.8x, 12m=1.0x, perpetual=1.5x. */
export function computeUsageRightsTierPrices(price12mMinor: number): {
  months3Minor: number;
  months6Minor: number;
  months12Minor: number;
  perpetualMinor: number;
} {
  const base = Math.max(0, Math.round(price12mMinor));
  return {
    months3Minor: Math.round(base * 0.6),
    months6Minor: Math.round(base * 0.8),
    months12Minor: base,
    perpetualMinor: Math.round(base * 1.5),
  };
}

export interface JobPricing {
  budgetMinor: number;
  productionMinor: number;
  usageRightsMinor: number;
  usageRightsMode: 'included' | 'add_on';
  brandFeeMinor: number;
  shippingQuoteMinor: number;
  m1PlusBrandFeeMinor: number;
  m2PlusShippingMinor: number;
  m3SettlementMinor: number;
  commissionMinor: number;
  creatorNetMinor: number;
  payerTotalMinor: number;
}

/** Multi-creator campaign fee formula (correction_v4): 1 creator = EUR 20, +EUR 15 per additional creator. */
export function computeBrandCampaignFeeMinor(creatorSlots: number): number {
  const slots = Math.max(1, Math.floor(Number.isFinite(creatorSlots) ? creatorSlots : 1));
  return 2000 + (slots - 1) * 1500;
}

/** Exact integer milestone & usage-rights fee math matching backend `domain::calculate_job_pricing` (BR-06, BR-15, FD-10). */
export function computeJobPricing(
  budgetMinor: number,
  usageRightsMinor: number,
  mode: 'included' | 'add_on',
  brandFeeMinor = 2000,
  shippingQuoteMinor = 0,
  commissionBps = 1500
): JobPricing {
  if (mode === 'included' && usageRightsMinor >= budgetMinor) {
    throw new Error('usage_rights_exceeds_budget');
  }
  const productionMinor = mode === 'included' ? budgetMinor - usageRightsMinor : budgetMinor;
  const m1 = Math.floor(budgetMinor / 3);
  const m2 = Math.floor(budgetMinor / 3);
  const m3 = budgetMinor - m1 - m2;
  const commissionMinor = Math.floor((productionMinor * commissionBps + 5000) / 10000);
  const creatorNetMinor = productionMinor - commissionMinor + usageRightsMinor;
  const m1PlusBrandFeeMinor = m1 + brandFeeMinor;
  const m2PlusShippingMinor = m2 + shippingQuoteMinor;
  const m3SettlementMinor = m3 + (mode === 'add_on' ? usageRightsMinor : 0);
  const payerTotalMinor = m1PlusBrandFeeMinor + m2PlusShippingMinor + m3SettlementMinor;
  return {
    budgetMinor,
    productionMinor,
    usageRightsMinor,
    usageRightsMode: mode,
    brandFeeMinor,
    shippingQuoteMinor,
    m1PlusBrandFeeMinor,
    m2PlusShippingMinor,
    m3SettlementMinor,
    commissionMinor,
    creatorNetMinor,
    payerTotalMinor,
  };
}
