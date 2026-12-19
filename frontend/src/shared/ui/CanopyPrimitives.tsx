import React, { useEffect, useId, useRef, useState } from 'react';
import { CanopyIcon, CanopyIconName } from './CanopyIcons';
import {
  canopyGradientFor,
  computeJobPricing,
  formatFriendlyDate,
  formatMoneyMinor,
  formatRelativeTime,
  getInitials,
  humanizeStatus,
  StatusTone,
} from '../lib/format';

/**
 * Official Dynamisia bridge mark SVG + role wordmark (`D-27`, `frontend_mock/index.html` line 2172).
 * - Creator mode: "UGC Dynamisia" (soft peach-pink "UGC")
 * - Brand / Agency / Public / Admin mode: "Dynamisia" (no subtitle next to the logo)
 */
export function CanopyBrandMark({
  mode = 'brand',
  subtitle,
}: {
  mode?: 'brand' | 'creator' | 'admin';
  subtitle?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const idCool = `mk-c-${uid}`;
  const idWarm = `mk-w-${uid}`;
  const idClip = `mk-l-${uid}`;
  return (
    <span className="brand-mark">
      <svg className="mark" viewBox="0 0 46 28" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={idCool} x1="0" x2="1">
            <stop offset="0" stopColor="#72C0F1" />
            <stop offset="1" stopColor="#C4DBFC" />
          </linearGradient>
          <linearGradient id={idWarm} x1="0" x2="1">
            <stop offset="0" stopColor="#FDD0AF" />
            <stop offset="1" stopColor="#FEB28E" />
          </linearGradient>
          <clipPath id={idClip}>
            <circle cx="15" cy="14" r="12.5" />
          </clipPath>
        </defs>
        <circle cx="15" cy="14" r="12.5" fill={`url(#${idCool})`} />
        <circle cx="31" cy="14" r="12.5" fill={`url(#${idWarm})`} />
        <circle cx="31" cy="14" r="12.5" fill="#fff" fillOpacity=".72" clipPath={`url(#${idClip})`} />
        <path d="M20.6 9.6v8.8l7.2-4.4z" fill="#203251" />
      </svg>
      <span className="wm">
        {mode === 'creator' ? (
          <>
            <span className="ugc">UGC</span> Dynamisia
          </>
        ) : (
          'Dynamisia'
        )}
        {subtitle && mode === 'admin' ? <span className="bo-sub-tag">{subtitle}</span> : null}
      </span>
    </span>
  );
}

export function KpiCard({
  label,
  value,
  detail,
  infoNote,
  tone = 'neutral',
  smallSample,
  smallSampleLabel = 'small sample',
  actionLabel,
  onAction,
  onClick,
}: {
  label: string;
  value: React.ReactNode;
  detail?: string;
  infoNote?: string;
  tone?: 'neutral' | 'blue' | 'peach' | 'warm';
  smallSample?: boolean;
  smallSampleLabel?: string;
  actionLabel?: string;
  onAction?: () => void;
  onClick?: () => void;
}) {
  const [showInfo, setShowInfo] = useState(false);
  const toneCls =
    tone === 'warm' ? 'warm' : tone === 'peach' ? 'kpi-peach' : tone === 'blue' ? 'kpi-blue' : '';
  return (
    <div
      className={`kpi ${toneCls} ${onClick ? 'clickable' : ''}`}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      <div className="between">
        <span className="k">{label}</span>
        {infoNote ? (
          <button
            type="button"
            className="info-btn"
            aria-label={`Explain ${label}`}
            title={infoNote}
            onClick={(e) => {
              e.stopPropagation();
              setShowInfo((s) => !s);
            }}
          >
            <CanopyIcon name="info" size={13} />
          </button>
        ) : null}
      </div>
      <span className="v">{value}</span>
      <div className="row wrap">
        {detail ? <span className="d">{detail}</span> : null}
        {smallSample ? <span className="tag peach">{smallSampleLabel}</span> : null}
        {actionLabel && onAction ? (
          <button
            type="button"
            className="linkish tiny"
            onClick={(e) => {
              e.stopPropagation();
              onAction();
            }}
          >
            {actionLabel}
          </button>
        ) : null}
      </div>
      {showInfo && infoNote ? <p className="tiny muted kpi-note">{infoNote}</p> : null}
    </div>
  );
}

export type MilestoneSegmentState = 'not_funded' | 'pending' | 'held' | 'ready' | 'done' | 'flag';

export function MilestoneRibbon({
  fundedThirds,
  states,
  thin = false,
}: {
  fundedThirds?: 0 | 1 | 2 | 3;
  states?: [MilestoneSegmentState, MilestoneSegmentState, MilestoneSegmentState];
  thin?: boolean;
}) {
  const resolved: [MilestoneSegmentState, MilestoneSegmentState, MilestoneSegmentState] = states ?? [
    (fundedThirds ?? 0) >= 1 ? 'held' : 'not_funded',
    (fundedThirds ?? 0) >= 2 ? 'held' : 'not_funded',
    (fundedThirds ?? 0) >= 3 ? 'done' : 'not_funded',
  ];
  const count = resolved.filter((s) => s === 'held' || s === 'ready' || s === 'done').length;
  return (
    <div
      className={`ribbon ${thin ? 'thin' : ''}`}
      role="img"
      aria-label={`Protected funding: ${count} of 3 thirds secured`}
    >
      {resolved.map((st, idx) => (
        <div key={idx} className={`seg ${st === 'not_funded' ? '' : st}`}>
          <i />
        </div>
      ))}
    </div>
  );
}

/** 1/3 · 2/3 · 3/3 stage pill track (`test.dynamisia.com` `stageTrack`). */
export function StageTrack({ fundedThirds }: { fundedThirds: number }) {
  return (
    <div className="stage-track" role="img" aria-label={`${fundedThirds} of 3 funded`}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={i <= fundedThirds ? 'on' : ''}>
          {i}/3
        </span>
      ))}
    </div>
  );
}

/**
 * D-66: Unified 3-part Funding Bar matching `test.dynamisia.com` (`ribbon` + `stageTrack` + amounts + optional Next line).
 * Replaces any raw `"1/3 -> 2/3 -> 3/3"` or `"M-1 / M-2 / Now"` text everywhere.
 */
export function FundingBar({
  budgetMinor,
  currency = 'EUR',
  m1State,
  m2State,
  m3State,
  nextStepText,
  thin = false,
  hideStepFractions = false,
}: {
  budgetMinor: number;
  currency?: string;
  m1State: MilestoneSegmentState;
  m2State: MilestoneSegmentState;
  m3State: MilestoneSegmentState;
  nextStepText?: string;
  thin?: boolean;
  hideStepFractions?: boolean;
}) {
  const m1 = Math.floor(budgetMinor / 3);
  const m2 = Math.floor(budgetMinor / 3);
  const m3 = Math.max(0, budgetMinor - m1 - m2);
  const isSecured = (s: MilestoneSegmentState) => s === 'held' || s === 'ready' || s === 'done';
  const fundedThirds = (isSecured(m1State) ? 1 : 0) + (isSecured(m2State) ? 1 : 0) + (isSecured(m3State) ? 1 : 0);
  const fundedMinor = (isSecured(m1State) ? m1 : 0) + (isSecured(m2State) ? m2 : 0) + (isSecured(m3State) ? m3 : 0);
  const stageLabel =
    fundedThirds === 3
      ? 'Fully funded'
      : fundedThirds === 2
        ? 'In production'
        : fundedThirds === 1
          ? 'Commitment funded'
          : 'Not yet funded';

  return (
    <div className="stack sm" style={{ gap: 6 }}>
      {!hideStepFractions ? (
        <div className="between tiny">
          <span className="muted">
            <b className="ink2">{stageLabel}</b> · {formatMoneyMinor(fundedMinor, currency)} of{' '}
            {formatMoneyMinor(budgetMinor, currency)}
          </span>
          <StageTrack fundedThirds={fundedThirds} />
        </div>
      ) : null}
      <MilestoneRibbon states={[m1State, m2State, m3State]} thin={thin} />
      {nextStepText ? (
        <span className="tiny muted">
          <b className="ink2">Next:</b> {nextStepText}
        </span>
      ) : null}
    </div>
  );
}

/** Exact 3-box `fundingExplainer()` from `test.dynamisia.com` (`1/3 -> 2/3 -> 3/3` visual cards with progress bars & amounts). */
export function FundingExplainer({
  totalMinor = 30000,
  currency = 'EUR',
  compact = false,
}: {
  totalMinor?: number;
  currency?: string;
  compact?: boolean;
}) {
  const m1 = Math.floor(totalMinor / 3);
  const m2 = Math.floor(totalMinor / 3);
  const m3 = Math.max(0, totalMinor - m1 - m2);
  const steps = [
    {
      frac: '1/3',
      name: 'Campaign commitment',
      cum: m1,
      add: `${formatMoneyMinor(m1, currency)} funded`,
      trigger: 'The brand funds the first third when posting the campaign.',
      pct: 33.3,
    },
    {
      frac: '2/3',
      name: 'Creator confirmation',
      cum: m1 + m2,
      add: `+${formatMoneyMinor(m2, currency)} added`,
      trigger: 'The brand adds the second third once the selected creator confirms the job.',
      pct: 66.6,
    },
    {
      frac: '3/3',
      name: 'Delivery approval',
      cum: totalMinor,
      add: `+${formatMoneyMinor(m3, currency)} added`,
      trigger: 'The brand adds the final third when agreed deliverables and licensing are approved.',
      pct: 100,
    },
  ];
  return (
    <div className={`funding ${compact ? 'compact' : ''}`} role="group" aria-label="Protected milestone funding schedule">
      {steps.map((step, i) => (
        <React.Fragment key={step.frac}>
          {i > 0 ? (
            <span className="farrow" aria-hidden="true">
              &rarr;
            </span>
          ) : null}
          <div className="fstep">
            <div className="fbar">
              <i style={{ width: `${step.pct}%` }} />
            </div>
            <div className="between">
              <span className="frac">{step.frac}</span>
              <b className="num">{formatMoneyMinor(step.cum, currency)}</b>
            </div>
            <span className="small strong">{step.name}</span>
            {!compact ? <span className="tiny muted">{step.trigger}</span> : null}
            <span className="tiny muted">{step.add}</span>
          </div>
        </React.Fragment>
      ))}
    </div>
  );
}

/** Exact `paymentBlock()` from `test.dynamisia.com` combining `D-66` 3-part bar, 3 `.ms` cards, and `BR-15` 0% usage-rights math. */
export function PaymentMilestonesBlock({
  budgetMinor,
  usageRightsMinor = 0,
  usageRightsMode = 'included',
  currency = 'EUR',
  m1Funded,
  m2Funded,
  m3Funded,
  jobStatus,
  role = 'creator',
  commissionBps = 1500,
}: {
  budgetMinor: number;
  usageRightsMinor?: number;
  usageRightsMode?: 'included' | 'add_on';
  currency?: string;
  m1Funded: boolean;
  m2Funded: boolean;
  m3Funded: boolean;
  jobStatus: string;
  role?: 'creator' | 'brand';
  commissionBps?: number;
}) {
  const safeMode: 'included' | 'add_on' =
    usageRightsMode === 'included' && usageRightsMinor < budgetMinor ? 'included' : 'add_on';
  const pricing = computeJobPricing(budgetMinor, usageRightsMinor, safeMode, 2000, 0, commissionBps);
  const m1 = Math.floor(budgetMinor / 3);
  const m2 = Math.floor(budgetMinor / 3);
  const m3 = Math.max(0, budgetMinor - m1 - m2);

  const isReleased = jobStatus === 'paid_out' || jobStatus === 'completed';
  const isApproved = jobStatus === 'approved' || isReleased;
  const isDisputed = jobStatus === 'disputed' || jobStatus === 'dispute_open';
  const isReview = jobStatus === 'submitted_for_review' || jobStatus === 'revision_requested';

  const st1: MilestoneSegmentState = isDisputed
    ? 'flag'
    : isReleased
      ? 'done'
      : m1Funded
        ? 'held'
        : 'pending';
  const st2: MilestoneSegmentState = isDisputed
    ? 'flag'
    : isReleased
      ? 'done'
      : m2Funded
        ? 'held'
        : m1Funded
          ? 'pending'
          : 'not_funded';
  const st3: MilestoneSegmentState = isDisputed
    ? 'flag'
    : isReleased
      ? 'done'
      : m3Funded || isApproved
        ? 'ready'
        : isReview
          ? 'pending'
          : 'not_funded';

  const statusLabelFor = (s: MilestoneSegmentState) =>
    s === 'done'
      ? 'paid_out'
      : s === 'ready'
        ? 'approved'
        : s === 'held'
          ? 'funded'
          : s === 'flag'
            ? 'disputed'
            : s === 'pending'
              ? 'awaiting_payment'
              : 'draft';

  const cards = [
    {
      frac: '1/3',
      title: 'Campaign commitment',
      amt: m1,
      st: st1,
      desc: 'Funded when the brand publishes the campaign.',
    },
    {
      frac: '2/3',
      title: 'Creator confirmation',
      amt: m2,
      st: st2,
      desc: 'Added once the selected creator confirms the job.',
    },
    {
      frac: '3/3',
      title: 'Delivery approval',
      amt: m3,
      st: st3,
      desc: 'Added and released when deliverables and rights are approved.',
    },
  ];

  return (
    <div className="stack">
      <FundingBar
        budgetMinor={budgetMinor}
        currency={currency}
        m1State={st1}
        m2State={st2}
        m3State={st3}
      />
      <div className="ms-grid">
        {cards.map((c) => (
          <div key={c.frac} className="ms">
            <div className="between">
              <span className="frac">{c.frac}</span>
              <StatusPill status={statusLabelFor(c.st)} />
            </div>
            <span className="num amt">{formatMoneyMinor(c.amt, currency)}</span>
            <span className="small strong">{c.title}</span>
            <span className="tiny muted">{c.desc}</span>
          </div>
        ))}
      </div>
      {role === 'creator' ? (
        <div className="payout-visual">
          <div className="between wrap">
            <div className="stack sm" style={{ gap: 2 }}>
              <span className="tiny strong ink2">Net payout</span>
              <span className="num net-big">{formatMoneyMinor(pricing.creatorNetMinor, currency)}</span>
            </div>
            <span className="tag peach">
              {pricing.usageRightsMinor > 0
                ? 'Includes 100% of usage rights'
                : 'Paid automatically on approval'}
            </span>
          </div>
          <div className="payout-bar-track" role="img" aria-label={`Net payout ${formatMoneyMinor(pricing.creatorNetMinor, currency)} across 3 protected milestones`}>
            <span className="payout-bar-seg" style={{ width: m1Funded || isReleased ? '33.3%' : '10%', opacity: m1Funded || isReleased ? 1 : 0.35 }} />
            <span className="payout-bar-seg" style={{ width: m2Funded || isReleased ? '33.3%' : '10%', opacity: m2Funded || isReleased ? 1 : 0.35 }} />
            <span className="payout-bar-seg" style={{ width: m3Funded || isApproved || isReleased ? '33.4%' : '10%', opacity: m3Funded || isApproved || isReleased ? 1 : 0.35 }} />
          </div>
          <span className="tiny muted">
            Protected funding moves through three equal payments (commitment, confirmation, and delivery approval) directly into your net payout.
          </span>
        </div>
      ) : (
        <div className="well stack sm">
          <div className="between small">
            <span className="muted">Campaign budget</span>
            <b className="num">{formatMoneyMinor(pricing.productionMinor, currency)}</b>
          </div>
          {pricing.usageRightsMinor > 0 ? (
            <div className="between small">
              <span className="muted">Usage rights (0% Dynamisia commission)</span>
              <b className="num">{formatMoneyMinor(pricing.usageRightsMinor, currency)}</b>
            </div>
          ) : null}
          <div className="between small">
            <span className="muted">Brand campaign fee (added at 1/3)</span>
            <span className="num">{formatMoneyMinor(pricing.brandFeeMinor, currency)}</span>
          </div>
          <div className="divider" />
          <div className="between">
            <span className="strong">Total brand funding</span>
            <b className="num">{formatMoneyMinor(pricing.payerTotalMinor, currency)}</b>
          </div>
        </div>
      )}
    </div>
  );
}

/** D-67: Golden Dyna Stars coin disc + count (`test.dynamisia.com` `.coin` & `.stars`). */
export function DynaStarCoin({
  stars,
  big = false,
  prefix = '',
}: {
  stars?: number | string;
  big?: boolean;
  prefix?: string;
}) {
  return (
    <span className="stars">
      <span className={`coin ${big ? 'big' : ''}`} aria-hidden="true">
        <svg
          width={big ? 19 : 11}
          height={big ? 19 : 11}
          viewBox="0 0 24 24"
          fill="currentColor"
          style={{ display: 'block' }}
        >
          <path d="M12 2.4l2.92 5.92 6.53.95-4.73 4.61 1.12 6.5L12 17.3l-5.84 3.08 1.12-6.5-4.73-4.61 6.53-.95L12 2.4z" />
        </svg>
      </span>
      {stars !== undefined ? (
        <span className="num">
          {prefix}
          {stars}
        </span>
      ) : null}
    </span>
  );
}

/** Brand rounded square monogram badge matching `test.dynamisia.com` `blogo()`. */
export function BrandLogoSquare({
  name,
  size = 40,
}: {
  name: string;
  size?: number;
}) {
  const letter = (name || 'D').trim().charAt(0).toUpperCase();
  return (
    <span
      className="logo-sq"
      style={{
        background: canopyGradientFor(name),
        width: size,
        height: size,
        fontSize: Math.max(13, Math.round(size * 0.4)),
      }}
      aria-hidden="true"
    >
      {letter}
    </span>
  );
}

/** User / creator circular avatar matching `test.dynamisia.com` `av()`, with optional `.ringed` gradient ring. */
export function UserAvatar({
  name,
  size = 'md',
  tone = 'creator',
  ringed = false,
  photoUrl,
}: {
  name: string;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'creator' | 'brand';
  ringed?: boolean;
  photoUrl?: string | null;
}) {
  const szCls = size === 'sm' ? 'sm' : size === 'lg' ? 'lg' : '';
  const inner = photoUrl ? (
    <img
      src={photoUrl}
      alt=""
      className={`avatar ${szCls}`}
      style={{ objectFit: 'cover' }}
    />
  ) : (
    <span
      className={`avatar ${szCls} ${tone === 'creator' ? 'creator-av' : 'brand-av'}`}
      style={{ background: canopyGradientFor(name) }}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
  if (ringed) {
    return <span className="ringed">{inner}</span>;
  }
  return inner;
}

/** Circular SVG progress ring matching `test.dynamisia.com` `ringSvg()` (peach-pink for Creator, cool-blue for Brand). */
export function ProgressRing({
  percent,
  size = 64,
  tone = 'creator',
  label,
}: {
  percent: number;
  size?: number;
  tone?: 'creator' | 'brand';
  label?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const stroke = 6;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - clamped / 100);
  const c1 = tone === 'creator' ? '#FFB98A' : '#72C0F1';
  const c2 = tone === 'creator' ? '#F59BB0' : '#A3C2FC';
  return (
    <svg
      className="ring"
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={label || `${clamped}% complete`}
    >
      <defs>
        <linearGradient id={`rg-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={c1} />
          <stop offset="1" stopColor={c2} />
        </linearGradient>
      </defs>
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="rgba(32,50,81,0.1)"
        strokeWidth={stroke}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={`url(#rg-${uid})`}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={offset}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text
        x="50%"
        y="50%"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={Math.round(size * 0.22)}
        fontWeight="700"
        fill="currentColor"
      >
        {clamped}%
      </text>
    </svg>
  );
}

/** Next-action glass pill row matching `test.dynamisia.com` `next()`. */
export function NextActionBar({
  label = 'Next:',
  text,
  waiting = false,
  onClick,
}: {
  label?: string;
  text: string;
  waiting?: boolean;
  onClick?: () => void;
}) {
  if (onClick) {
    return (
      <button type="button" className="next" onClick={onClick} style={{ width: '100%', textAlign: 'left' }}>
        <CanopyIcon name={waiting ? 'inbox' : 'spark'} size={16} />
        <span>
          <span className="muted">{label} </span>
          <b>{text}</b>
        </span>
      </button>
    );
  }
  return (
    <div className="next">
      <CanopyIcon name={waiting ? 'inbox' : 'spark'} size={16} />
      <span>
        <span className="muted">{label} </span>
        <b>{text}</b>
      </span>
    </div>
  );
}

const EV_GLYPH: Record<string, string> = {
  deadline: '▲',
  delivery_deadline: '▲',
  delivery: '■',
  revision: '↺',
  review: '◐',
  brand_review_window_72h: '◐',
  approval: '✓',
  payout: '€',
  funding: '€',
  launch: '●',
  selection: '◆',
  challenge: '★',
  challenge_close: '★',
  community: '◇',
  onboarding: '○',
  invitation_expiry: '◆',
};

export function eventTypeClass(kind: string): string {
  if (kind.includes('deadline')) return 'ev-deadline';
  if (kind.includes('review')) return 'ev-review';
  if (kind.includes('revision')) return 'ev-revision';
  if (kind.includes('payout') || kind.includes('fund')) return 'ev-payout';
  if (kind.includes('approval')) return 'ev-approval';
  if (kind.includes('challenge')) return 'ev-challenge';
  if (kind.includes('community')) return 'ev-community';
  if (kind.includes('launch')) return 'ev-launch';
  if (kind.includes('invit') || kind.includes('select')) return 'ev-selection';
  return 'ev-delivery';
}

/** Upcoming / Calendar agenda row matching `test.dynamisia.com` `evRow()`. */
export function EventRow({
  dateIso,
  kind,
  title,
  subtitle,
  onClick,
}: {
  dateIso: string;
  kind: string;
  title: string;
  subtitle?: string;
  onClick?: () => void;
}) {
  const dt = new Date(dateIso);
  const valid = !Number.isNaN(dt.getTime());
  const month = valid ? dt.toLocaleDateString('en-GB', { month: 'short' }) : '';
  const day = valid ? String(dt.getDate()) : '·';
  const glyph = EV_GLYPH[kind] || '●';
  const cls = `ev-row ${eventTypeClass(kind)}`;
  return (
    <button type="button" className={cls} onClick={onClick}>
      <span className="when">
        <span>{month}</span>
        <b>{day}</b>
      </span>
      <span className="g" aria-hidden="true">
        {glyph}
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="block strong small clamp1">{title}</span>
        {subtitle ? <span className="block tiny muted clamp1">{subtitle}</span> : null}
      </span>
    </button>
  );
}

/** Notification row matching `test.dynamisia.com` `.notif` + `.unread-dot`. */
export function NotificationRow({
  icon = 'bell',
  title,
  body,
  createdAt,
  unread,
  onClick,
}: {
  icon?: CanopyIconName;
  title: string;
  body?: string;
  createdAt?: string;
  unread?: boolean;
  onClick?: () => void;
}) {
  return (
    <button type="button" className={`notif ${unread ? 'unread' : ''}`} onClick={onClick}>
      <CanopyIcon name={icon} size={16} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="block small">{title}</span>
        {body ? <span className="block tiny muted">{body}</span> : null}
        {createdAt ? <span className="block tiny muted">{formatRelativeTime(createdAt)}</span> : null}
      </span>
      {unread ? <span className="unread-dot" aria-label="Unread" /> : null}
    </button>
  );
}

/** Daily tip / Dyna suggestion card matching `test.dynamisia.com` `guideCard()`. */
export function GuideSuggestionCard({
  tag = 'Dyna · suggestion',
  title,
  body,
  why,
  actionLabel,
  onAction,
  onDismiss,
}: {
  tag?: string;
  title: string;
  body: string;
  why?: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
}) {
  return (
    <aside className="guide-card" aria-label={title}>
      <div className="between">
        <span className="guide-tag">
          <CanopyIcon name="compass" size={14} />
          {tag}
        </span>
        {onDismiss ? (
          <button type="button" className="btn ghost sm" onClick={onDismiss} aria-label="Dismiss">
            <CanopyIcon name="x" size={14} />
          </button>
        ) : null}
      </div>
      <h4>{title}</h4>
      <p className="small ink2">{body}</p>
      {actionLabel && onAction ? (
        <div className="row wrap">
          <button type="button" className="btn sm" onClick={onAction}>
            {actionLabel}
          </button>
        </div>
      ) : null}
      {why ? (
        <details className="why">
          <summary>Why am I seeing this?</summary>
          <p className="tiny ink2">{why}</p>
        </details>
      ) : null}
    </aside>
  );
}

/** For-you AI recommendation card matching `test.dynamisia.com` `forYou()` `.card.rec-card`. */
export function DynaRecCard({
  title,
  noticed,
  tryText,
  whyHelps,
  ctaLabel,
  onCta,
  onDismiss,
}: {
  title: string;
  noticed: string;
  tryText: string;
  whyHelps: string;
  ctaLabel?: string;
  onCta?: () => void;
  onDismiss?: () => void;
}) {
  return (
    <article className="card rec-card stack sm">
      <div className="between">
        <span className="ai-badge">DYNA AI</span>
        {onDismiss ? (
          <button type="button" className="btn ghost sm" onClick={onDismiss} aria-label="Dismiss suggestion">
            <CanopyIcon name="x" size={14} />
          </button>
        ) : null}
      </div>
      <h4 className="h4">{title}</h4>
      <p className="small ink2">
        <b>What Dyna noticed:</b> {noticed}
      </p>
      <p className="small ink2">
        <b>Try:</b> {tryText}
      </p>
      <p className="tiny muted">
        <b>Why it might help:</b> {whyHelps}
      </p>
      <div className="between" style={{ marginTop: 'auto' }}>
        {ctaLabel && onCta ? (
          <button type="button" className="btn sm" onClick={onCta}>
            {ctaLabel}
          </button>
        ) : (
          <span />
        )}
        <span className="tiny muted">Suggestions only</span>
      </div>
    </article>
  );
}

/** Portfolio thumbnail / real media player card (`PortfolioThumb`). */
export function PortfolioThumb({
  title,
  durationSeconds,
  mini = false,
  seed,
  featured = false,
  mediaUrl,
  mediaKind,
  posterUrl,
  aspectRatio,
}: {
  title: string;
  durationSeconds?: number | null;
  mini?: boolean;
  seed?: string;
  featured?: boolean;
  mediaUrl?: string | null;
  mediaKind?: 'video' | 'image' | string | null;
  posterUrl?: string | null;
  aspectRatio?: string | null;
}) {
  const [loadError, setLoadError] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);

  const dur =
    durationSeconds && durationSeconds > 0
      ? `${Math.floor(durationSeconds / 60)}:${String(durationSeconds % 60).padStart(2, '0')}`
      : null;
  const trimmedUrl = typeof mediaUrl === 'string' && mediaUrl.trim() ? mediaUrl.trim() : null;
  const kindLower = String(mediaKind || '').toLowerCase();
  const isImage =
    Boolean(trimmedUrl) &&
    (kindLower === 'image' ||
      kindLower.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif)(\?|$)/i.test(trimmedUrl!) ||
      trimmedUrl!.startsWith('data:image/'));
  const isVideo =
    Boolean(trimmedUrl) &&
    !isImage &&
    (kindLower === 'video' ||
      kindLower.startsWith('video/') ||
      /\.(mp4|mov|webm|m4v)(\?|$)/i.test(trimmedUrl!) ||
      trimmedUrl!.startsWith('data:video/') ||
      trimmedUrl!.startsWith('/api/v1/media/'));

  const effectiveUrl =
    trimmedUrl && retryNonce > 0
      ? `${trimmedUrl}${trimmedUrl.includes('?') ? '&' : '?'}r=${retryNonce}`
      : trimmedUrl;

  return (
    <div
      className={`thumb ${mini ? 'mini' : ''}`}
      style={{
        background: trimmedUrl ? '#0F172A' : canopyGradientFor(seed || title),
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {isVideo && effectiveUrl && !loadError ? (
        <video
          key={`${effectiveUrl}-${retryNonce}`}
          src={effectiveUrl}
          poster={posterUrl || undefined}
          controls={!mini}
          playsInline
          muted={mini}
          preload="metadata"
          aria-label={title}
          onLoadedData={() => setLoadError(false)}
          onError={() => setLoadError(true)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            borderRadius: 'inherit',
          }}
        />
      ) : isImage && effectiveUrl && !loadError ? (
        <img
          key={`${effectiveUrl}-${retryNonce}`}
          src={effectiveUrl}
          alt={title}
          onLoad={() => setLoadError(false)}
          onError={() => setLoadError(true)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            borderRadius: 'inherit',
          }}
        />
      ) : null}
      {loadError && trimmedUrl ? (
        <div
          role="alert"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 3,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            padding: 12,
            background: 'rgba(15, 23, 42, 0.9)',
            color: '#F8FAFC',
            textAlign: 'center',
          }}
        >
          <span className="tiny" style={{ color: '#FDE68A', fontWeight: 600 }}>
            {'Video could not be loaded'}
          </span>
          {!mini && (
            <button
              type="button"
              className="btn sm"
              onClick={(e) => {
                e.stopPropagation();
                setLoadError(false);
                setRetryNonce((n) => n + 1);
              }}
            >
              {'Retry playback'}
            </button>
          )}
        </div>
      ) : null}
      {featured ? (
        <span className="tag gold" style={{ position: 'absolute', top: 8, left: 8, fontSize: 11, zIndex: 2 }}>
          &#9733; Featured
        </span>
      ) : null}
      {aspectRatio ? (
        <span
          className="tag"
          style={{
            position: 'absolute',
            top: 8,
            right: 8,
            fontSize: 11,
            zIndex: 2,
            background: 'rgba(15, 23, 42, 0.78)',
            color: '#fff',
          }}
        >
          {aspectRatio}
        </span>
      ) : null}
      {dur ? <span className="dur" style={{ zIndex: 2 }}>{dur}</span> : null}
      {!trimmedUrl ? (
        <span style={{ position: 'relative', zIndex: 1 }}>{title}</span>
      ) : null}
    </div>
  );
}

/** SMART badge letters matching `test.dynamisia.com` Brand Goals (`S M A R T`). */
export function SmartChips({ flags }: { flags: [boolean, boolean, boolean, boolean, boolean] }) {
  const letters = ['S', 'M', 'A', 'R', 'T'];
  const labels = ['Specific', 'Measurable', 'Achievable', 'Relevant', 'Time-bound'];
  return (
    <span className="smart" aria-label="SMART criteria">
      {letters.map((l, idx) => (
        <span key={l} className={`smart-l ${flags[idx] ? 'ok' : ''}`} title={labels[idx]}>
          {l}
        </span>
      ))}
    </span>
  );
}

export function formatShortDue(iso: string | null | undefined): string {
  return formatFriendlyDate(iso, 'card');
}

/** Semantic status pill (`D-28`) — plain English sentence case, 6 distinct colour states. */
export function StatusPill({
  status,
  labelOverride,
  toneOverride,
}: {
  status: string;
  labelOverride?: string;
  toneOverride?: StatusTone;
}) {
  const mapped = humanizeStatus(status);
  const label = labelOverride || mapped.label;
  const tone = toneOverride || mapped.tone;
  return <span className={`status st-${tone}`}>{label}</span>;
}

const SKILL_LEVEL_LABELS: Record<number, string> = {
  1: 'Beginner',
  2: 'Rising',
  3: 'Intermediate',
  4: 'Advanced',
  5: 'Pro',
};

/** Full 1-to-5 star Skill Level scale (1=Beginner, 2=Rising, 3=Intermediate, 4=Advanced, 5=Pro). */
export function SkillStarScale({
  level,
  showLabel = true,
}: {
  level: string | number;
  showLabel?: boolean;
}) {
  const numeric =
    typeof level === 'number'
      ? Math.max(1, Math.min(5, Math.round(level)))
      : (() => {
          const l = String(level || '').toLowerCase().trim();
          if (l === '5' || l.includes('pro') || l.includes('master') || l.includes('expert')) return 5;
          if (l === '4' || l.includes('advanced')) return 4;
          if (l === '3' || l.includes('intermediate')) return 3;
          if (l === '2' || l.includes('rising')) return 2;
          return 1;
        })();
  const label = SKILL_LEVEL_LABELS[numeric] || 'Beginner';
  return (
    <span className="row" style={{ gap: 6 }} aria-label={`Skill level ${numeric} of 5 (${label})`}>
      <span className="skill-stars" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={`skill-star ${n <= numeric ? 'on' : 'off'}`}>
            &#9733;
          </span>
        ))}
      </span>
      {showLabel ? <span className="tiny strong ink2">{label}</span> : null}
    </span>
  );
}

/** Styled full-page Coming Soon gate (`corrections_v3` Section 9: direct route handling with Back to Home). */
export function ComingSoonPage({
  title,
  description,
  homeLabel = 'Back to Home',
  onBackHome,
}: {
  title: string;
  description: string;
  homeLabel?: string;
  onBackHome: () => void;
}) {
  return (
    <section className="page">
      <div className="card raised stack coming-soon-hero">
        <ComingSoonPill />
        <h2>{title}</h2>
        <p className="muted">{description}</p>
        <button type="button" className="btn primary" onClick={onBackHome}>
          {homeLabel}
        </button>
      </div>
    </section>
  );
}

/** Consistent "Coming soon" pill for parked / feature-flagged areas (`D-45`, `FD-27`). */
export function ComingSoonPill({ label = 'Coming soon' }: { label?: string }) {
  return <span className="coming-soon">{label}</span>;
}

/** Password input with accessible Show/Hide eye toggle that resets to hidden on submit (`D-44`). */
export function PasswordInput({
  id,
  name,
  value,
  onChange,
  placeholder,
  required,
  minLength,
  autoComplete,
  resetSignal = 0,
}: {
  id?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  minLength?: number;
  autoComplete?: string;
  resetSignal?: number;
}) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    setVisible(false);
  }, [resetSignal]);
  return (
    <div className="pw-wrap">
      <input
        id={id}
        name={name}
        type={visible ? 'text' : 'password'}
        className="inp pw-inp"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        minLength={minLength}
        autoComplete={autoComplete}
      />
      <button
        type="button"
        className="pw-toggle"
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        onClick={() => setVisible((v) => !v)}
      >
        <CanopyIcon name={visible ? 'eyeOff' : 'eye'} size={16} />
      </button>
    </div>
  );
}

type SpeechRecognitionCtor = new () => {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: ((ev?: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

/** Textarea with explicit browser microphone permission handling & live listening state (correction_v4). */
export function VoiceTextArea({
  id,
  value,
  onChange,
  placeholder,
  rows = 3,
  lang = 'en-GB',
  disabled = false,
  ariaLabel,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  lang?: string;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const [listening, setListening] = useState(false);
  const [requestingPerm, setRequestingPerm] = useState(false);
  const [micWarning, setMicWarning] = useState<string | null>(null);
  const recRef = useRef<InstanceType<SpeechRecognitionCtor> | null>(null);
  const SpeechCtor: SpeechRecognitionCtor | undefined =
    typeof window !== 'undefined'
      ? ((window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor })
          .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: SpeechRecognitionCtor }).webkitSpeechRecognition)
      : undefined;

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // ignore stop errors on unmount
      }
    };
  }, []);

  const toggleVoice = async () => {
    if (disabled || requestingPerm) return;
    if (listening) {
      try {
        recRef.current?.stop();
      } catch {
        // ignore stop error
      }
      setListening(false);
      return;
    }

    if (typeof window === 'undefined' || !SpeechCtor) {
      setMicWarning('Voice input is not supported in this browser or device. Type your message instead.');
      return;
    }

    setMicWarning(null);
    // Explicitly prompt the browser for microphone permission so the user grants access before dictation starts
    if (typeof navigator !== 'undefined' && navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function') {
      setRequestingPerm(true);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      } catch (err) {
        const name = (err as { name?: string })?.name || '';
        setRequestingPerm(false);
        setListening(false);
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
          setMicWarning('You need to allow microphone access in your browser first.');
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setMicWarning('No microphone was detected on this device.');
        } else {
          setMicWarning('You need to allow microphone access in your browser first.');
        }
        return;
      }
      setRequestingPerm(false);
    }

    try {
      const rec = new SpeechCtor();
      rec.lang = lang;
      rec.interimResults = false;
      rec.continuous = false;
      rec.onresult = (ev) => {
        const parts: string[] = [];
        for (let i = 0; i < ev.results.length; i += 1) {
          const t = ev.results[i]?.[0]?.transcript;
          if (t) parts.push(t.trim());
        }
        if (parts.length > 0) {
          const joined = parts.join(' ');
          onChange(value ? `${value.trimEnd()} ${joined}` : joined);
        }
      };
      rec.onerror = (ev) => {
        setListening(false);
        const code = ev?.error || '';
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setMicWarning('You need to allow microphone access in your browser first.');
        } else if (code === 'audio-capture') {
          setMicWarning('No microphone audio detected. Check your device microphone settings.');
        } else {
          setMicWarning('Voice capture stopped. Check microphone permission or type your message.');
        }
      };
      rec.onend = () => setListening(false);
      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setMicWarning('You need to allow microphone access in your browser first.');
    }
  };

  return (
    <div className="stack sm" style={{ gap: 5, width: '100%' }}>
      <div className="mic-wrap">
        <textarea
          id={id}
          className="inp"
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          aria-label={ariaLabel}
        />
        <button
          type="button"
          className={`mic-btn ${listening ? 'on' : ''}`}
          aria-label={listening ? 'Stop voice dictation' : 'Dictate with voice'}
          aria-pressed={listening}
          title={listening ? 'Listening... click to stop' : 'Speak into microphone'}
          onClick={() => void toggleVoice()}
          disabled={disabled || requestingPerm}
        >
          <CanopyIcon name="mic" size={15} />
        </button>
      </div>
      {listening ? (
        <span className="mic-status-pill" role="status" aria-live="polite">
          <span className="mic-status-dot" aria-hidden="true" />
          Listening... speak now, click microphone to stop
        </span>
      ) : null}
      {requestingPerm ? (
        <span className="tiny muted" role="status">
          Waiting for browser microphone permission...
        </span>
      ) : null}
      {micWarning ? (
        <span className="tiny muted" role="alert">
          {micWarning}
        </span>
      ) : null}
    </div>
  );
}

/** Unified Dynamisia design-system file uploader replacing raw OS file pickers (correction_v4). */
export function CanopyFileUploader({
  id,
  label = 'Attach file',
  buttonLabel = 'Attach file',
  hint,
  accept,
  multiple = false,
  compact = false,
  selectedFileName,
  disabled = false,
  onFilesSelected,
  onClear,
}: {
  id?: string;
  label?: string;
  buttonLabel?: string;
  hint?: string;
  accept?: string;
  multiple?: boolean;
  compact?: boolean;
  selectedFileName?: string | null;
  disabled?: boolean;
  onFilesSelected: (files: FileList) => void;
  onClear?: () => void;
}) {
  const autoId = useId();
  const inputId = id || `canopy-file-${autoId}`;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(e.dataTransfer.files);
    }
  };

  return (
    <div
      className={`canopy-uploader ${compact ? 'compact' : ''} ${dragging ? 'drag' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onFilesSelected(e.target.files);
          }
          e.target.value = '';
        }}
      />
      {compact ? (
        <>
          <div className="row" style={{ gap: 8, minWidth: 0 }}>
            <button
              type="button"
              className="btn sm"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
            >
              <CanopyIcon name="up" size={14} /> {buttonLabel}
            </button>
            {selectedFileName ? (
              <span className="tiny strong clamp1">{selectedFileName}</span>
            ) : hint ? (
              <span className="tiny muted clamp1">{hint}</span>
            ) : null}
          </div>
          {selectedFileName && onClear ? (
            <button type="button" className="btn ghost sm" onClick={onClear} aria-label="Remove file">
              <CanopyIcon name="x" size={13} />
            </button>
          ) : null}
        </>
      ) : (
        <>
          <div className="between wrap" style={{ gap: 8 }}>
            <div className="stack sm" style={{ gap: 2 }}>
              <span className="small strong">{label}</span>
              {hint ? <span className="tiny muted">{hint}</span> : null}
            </div>
            <button
              type="button"
              className="btn sm"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
            >
              <CanopyIcon name="up" size={14} /> {buttonLabel}
            </button>
          </div>
          {selectedFileName ? (
            <div className="file-row">
              <CanopyIcon name="clip" size={15} />
              <span className="small strong clamp1" style={{ flex: 1 }}>
                {selectedFileName}
              </span>
              {onClear ? (
                <button type="button" className="btn ghost sm" onClick={onClear} aria-label="Remove file">
                  <CanopyIcon name="x" size={13} />
                </button>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

/** Standardized empty state (`25.6`). */
export function EmptyState({
  title,
  body,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}: {
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  return (
    <div className="card empty-state">
      <h3>{title}</h3>
      <p className="muted small">{body}</p>
      {(actionLabel || secondaryLabel) ? (
        <div className="row wrap">
          {actionLabel && onAction ? (
            <button type="button" className="btn primary sm" onClick={onAction}>
              {actionLabel}
            </button>
          ) : null}
          {secondaryLabel && onSecondary ? (
            <button type="button" className="btn sm" onClick={onSecondary}>
              {secondaryLabel}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Unified role / unknown route access-denied screen (`D-50`, `FD-30`, Blocker `B6`). */
export function AccessDeniedView({
  title = "This page isn't available to your role",
  description = 'Your current account does not have permission to view this area, or the page does not exist.',
  homeLabel = 'Go home',
  askLabel = 'Ask for access',
  requestedNote = 'Request sent to the Dynamisia team.',
  onGoHome,
  onAskAccess,
}: {
  title?: string;
  description?: string;
  homeLabel?: string;
  askLabel?: string;
  requestedNote?: string;
  onGoHome: () => void;
  onAskAccess?: () => Promise<void> | void;
}) {
  const [requested, setRequested] = useState(false);
  const [sending, setSending] = useState(false);

  const handleAsk = async () => {
    if (!onAskAccess || sending || requested) return;
    setSending(true);
    try {
      await onAskAccess();
      setRequested(true);
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="page">
      <div className="card raised stack" style={{ maxWidth: 560, margin: '24px auto' }}>
        <div className="row">
          <CanopyIcon name="lock" size={22} />
          <h2>{title}</h2>
        </div>
        <p className="muted">{description}</p>
        {requested ? <div className="note info">{requestedNote}</div> : null}
        <div className="row wrap">
          <button type="button" className="btn primary" onClick={onGoHome}>
            {homeLabel}
          </button>
          {onAskAccess ? (
            <button type="button" className="btn" disabled={sending || requested} onClick={handleAsk}>
              {askLabel}
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/* ===== Reusable High-Contrast Chart Palette, Message Scroll/Attachments & SVG Visual Charts ===== */

export const CHART_PALETTE = [
  '#1E5FA8', // Deep Ocean Blue
  '#D96B43', // Warm Terracotta
  '#238A68', // Botanical Emerald
  '#7C4DFF', // Vivid Indigo
  '#C88A1E', // Ochre Gold
  '#C93B4B', // Crimson Rose
  '#0E8FA3', // Teal Cyan
] as const;

export function chartColorAt(index: number): string {
  return CHART_PALETTE[Math.abs(index) % CHART_PALETTE.length];
}

/** Auto-scrolling message thread viewport with composer clearance & non-intrusive "Jump to latest" pill (correction_v5). */
export function MessageThreadList({
  threadKey,
  itemCount,
  jumpLabel = 'Jump to latest',
  children,
}: {
  threadKey: string;
  itemCount: number;
  jumpLabel?: string;
  children: React.ReactNode;
}) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const nearBottomRef = useRef(true);
  const prevThreadRef = useRef(threadKey);
  const prevCountRef = useRef(itemCount);
  const [showJump, setShowJump] = useState(false);

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    nearBottomRef.current = true;
    setShowJump(false);
  };

  useEffect(() => {
    const threadChanged = prevThreadRef.current !== threadKey;
    const countIncreased = itemCount > prevCountRef.current;
    prevThreadRef.current = threadKey;
    prevCountRef.current = itemCount;

    if (threadChanged) {
      requestAnimationFrame(() => scrollToBottom('auto'));
      return;
    }
    if (countIncreased) {
      if (nearBottomRef.current) {
        requestAnimationFrame(() => scrollToBottom('smooth'));
      } else {
        setShowJump(true);
      }
    }
  }, [threadKey, itemCount]);

  useEffect(() => {
    requestAnimationFrame(() => scrollToBottom('auto'));
  }, []);

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    const isNear = distance < 84;
    nearBottomRef.current = isNear;
    if (isNear && showJump) setShowJump(false);
    if (!isNear && !showJump && el.scrollHeight > el.clientHeight + 160) {
      setShowJump(true);
    }
  };

  return (
    <div className="msg-list-wrap">
      <div className="msg-list" ref={listRef} onScroll={handleScroll}>
        {children}
      </div>
      {showJump ? (
        <button
          type="button"
          className="msg-jump-btn"
          onClick={() => scrollToBottom('smooth')}
        >
          <span>&darr;</span>
          <span>{jumpLabel}</span>
        </button>
      ) : null}
    </div>
  );
}

/** Compact attachment thumbnail/chip for message threads with click-to-view/download behavior (correction_v5). */
export function CompactAttachmentChip({
  filename,
  url,
  mimeType,
  sizeLabel,
}: {
  filename: string;
  url?: string | null;
  mimeType?: string | null;
  sizeLabel?: string | null;
}) {
  const lower = `${filename} ${mimeType || ''}`.toLowerCase();
  const isImage =
    /\.(png|jpe?g|webp|gif)(\?|$)/i.test(filename) || lower.includes('image/');
  const extMatch = filename.match(/\.([a-z0-9]{2,5})$/i);
  const badge = extMatch ? extMatch[1].toUpperCase() : 'FILE';
  const safeHref =
    url && /^(https?:\/\/|\/|blob:|data:image\/)/i.test(url.trim()) ? url.trim() : null;

  const inner = (
    <>
      {isImage && safeHref ? (
        <img src={safeHref} alt={filename} className="msg-attach-thumb" />
      ) : (
        <span className="msg-attach-thumb" aria-hidden="true">
          {badge}
        </span>
      )}
      <span className="msg-attach-meta">
        <span className="msg-attach-name" title={filename}>
          {filename}
        </span>
        <span className="tiny muted">{sizeLabel || (safeHref ? 'Open attachment' : badge)}</span>
      </span>
    </>
  );

  if (safeHref) {
    return (
      <a
        href={safeHref}
        target="_blank"
        rel="noopener noreferrer"
        download={filename}
        className="msg-attach-chip"
      >
        {inner}
      </a>
    );
  }
  return <span className="msg-attach-chip">{inner}</span>;
}

export function BarChart({
  title,
  items,
  colour,
  unit = '',
  maxValue,
}: {
  title?: string;
  items: Array<{ label: string; value: number; colour?: string; display?: string }>;
  colour?: string;
  unit?: string;
  maxValue?: number;
}) {
  const isPct = unit === '%';
  const max =
    typeof maxValue === 'number' && maxValue > 0
      ? maxValue
      : isPct
        ? 100
        : Math.max(1, ...items.map((i) => Math.max(0, i.value)));
  return (
    <div className="chart-box">
      {title ? <h4 className="chart-title">{title}</h4> : null}
      <div className="bar-list">
        {items.map((item, idx) => {
          const safeVal = isPct
            ? Math.max(0, Math.min(100, item.value))
            : Math.max(0, item.value);
          const pct = Math.max(0, Math.min(100, Math.round((safeVal / max) * 100)));
          const barColour = item.colour || colour || chartColorAt(idx);
          return (
            <div className="bar-row" key={`${item.label}-${idx}`}>
              <div className="between small" style={{ gap: 8 }}>
                <span className="clamp1" title={item.label}>
                  {item.label}
                </span>
                <b className="num" style={{ flexShrink: 0 }}>
                  {item.display ?? `${safeVal}${unit}`}
                </b>
              </div>
              <div className="bar-track" role="img" aria-label={`${item.label}: ${item.display ?? `${safeVal}${unit}`}`}>
                <span className="bar-fill" style={{ width: `${pct}%`, background: barColour }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function LineChart({
  title,
  points,
  colour = '#2B78C5',
  target,
  targetLabel,
  unit = '',
}: {
  title?: string;
  points: Array<{ label: string; value: number }>;
  colour?: string;
  target?: number | null;
  targetLabel?: string;
  unit?: string;
}) {
  const safe = points.length > 0 ? points : [{ label: 'Now', value: 0 }];
  const values = safe.map((p) => p.value);
  const maxVal = Math.max(1, ...values, target ?? 0) * 1.12;
  const w = 360;
  const h = 128;
  const padX = 24;
  const padY = 16;
  const plotW = w - padX * 2;
  const plotH = h - padY * 2;
  const coords = safe.map((p, idx) => {
    const x = padX + (safe.length === 1 ? plotW / 2 : (idx / (safe.length - 1)) * plotW);
    const y = padY + plotH - (Math.max(0, p.value) / maxVal) * plotH;
    return { ...p, x, y };
  });
  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const area = `${padX},${padY + plotH} ${polyline} ${coords[coords.length - 1].x.toFixed(1)},${padY + plotH}`;
  const targetY =
    typeof target === 'number' && Number.isFinite(target)
      ? padY + plotH - (Math.max(0, target) / maxVal) * plotH
      : null;

  return (
    <div className="chart-box">
      {title ? (
        <div className="between">
          <h4 className="chart-title">{title}</h4>
          {targetLabel ? <span className="tiny muted">Target: {targetLabel}</span> : null}
        </div>
      ) : null}
      <svg viewBox={`0 0 ${w} ${h}`} className="svg-chart" role="img" aria-label={title || 'Trend chart'}>
        <line x1={padX} y1={padY + plotH} x2={w - padX} y2={padY + plotH} stroke="rgba(23,42,52,0.14)" strokeWidth="1" />
        {targetY !== null ? (
          <line
            x1={padX}
            y1={targetY}
            x2={w - padX}
            y2={targetY}
            stroke="#C93B4B"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
        ) : null}
        <polygon points={area} fill={colour} fillOpacity="0.14" />
        <polyline fill="none" stroke={colour} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" points={polyline} />
        {coords.map((c) => (
          <g key={c.label}>
            <circle cx={c.x} cy={c.y} r="3.6" fill="#fff" stroke={colour} strokeWidth="2">
              <title>{`${c.label}: ${c.value}${unit}`}</title>
            </circle>
          </g>
        ))}
      </svg>
      <div className="between tiny muted" style={{ gap: 6, overflow: 'hidden' }}>
        {coords.map((c, idx) => {
          const step = coords.length > 6 ? Math.ceil(coords.length / 5) : 1;
          const visible = idx === 0 || idx === coords.length - 1 || idx % step === 0;
          return visible ? (
            <span key={`${c.label}-${idx}`} style={{ whiteSpace: 'nowrap' }}>
              {c.label}
            </span>
          ) : null;
        })}
      </div>
    </div>
  );
}

export function DonutChart({
  title,
  slices,
  centerLabel,
}: {
  title?: string;
  slices: Array<{ label: string; value: number; colour: string }>;
  centerLabel?: string;
}) {
  const total = Math.max(1, slices.reduce((sum, s) => sum + Math.max(0, s.value), 0));
  const r = 42;
  const circ = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="chart-box">
      {title ? <h4 className="chart-title">{title}</h4> : null}
      <div className="row wrap">
        <svg width="112" height="112" viewBox="0 0 112 112" role="img" aria-label={title || 'Breakdown chart'}>
          <circle cx="56" cy="56" r={r} fill="none" stroke="rgba(23,42,52,0.08)" strokeWidth="14" />
          {slices.map((s) => {
            const len = (Math.max(0, s.value) / total) * circ;
            const el = (
              <circle
                key={s.label}
                cx="56"
                cy="56"
                r={r}
                fill="none"
                stroke={s.colour}
                strokeWidth="14"
                strokeDasharray={`${len} ${circ - len}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 56 56)"
              >
                <title>{`${s.label}: ${s.value}`}</title>
              </circle>
            );
            offset += len;
            return el;
          })}
          <text x="56" y="56" textAnchor="middle" dominantBaseline="central" fontSize="14" fontWeight="700" fill="#172A34">
            {centerLabel ?? total}
          </text>
        </svg>
        <div className="stack sm">
          {slices.map((s) => (
            <div className="row small" key={s.label}>
              <span className="legend-dot" style={{ background: s.colour }} />
              <span>{s.label}</span>
              <b className="num">{s.value}</b>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function GaugeChart({
  title,
  value,
  max = 100,
  colour = '#2D8A68',
  display,
}: {
  title?: string;
  value: number;
  max?: number;
  colour?: string;
  display?: string;
}) {
  const pct = Math.max(0, Math.min(1, value / Math.max(1, max)));
  const r = 46;
  const semi = Math.PI * r;
  return (
    <div className="chart-box">
      {title ? <h4 className="chart-title">{title}</h4> : null}
      <svg width="136" height="82" viewBox="0 0 136 82" role="img" aria-label={`${title || 'Gauge'}: ${display ?? `${Math.round(pct * 100)}%`}`}>
        <path
          d="M 22 68 A 46 46 0 0 1 114 68"
          fill="none"
          stroke="rgba(23,42,52,0.1)"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d="M 22 68 A 46 46 0 0 1 114 68"
          fill="none"
          stroke={colour}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={`${pct * semi} ${semi}`}
        />
        <text x="68" y="54" textAnchor="middle" dominantBaseline="central" fontSize="16" fontWeight="700" fill="#172A34">
          {display ?? `${Math.round(pct * 100)}%`}
        </text>
      </svg>
    </div>
  );
}

export function FunnelChart({
  title,
  steps,
  colour = '#5E5CE6',
}: {
  title?: string;
  steps: Array<{ label: string; value: number }>;
  colour?: string;
}) {
  const top = Math.max(1, steps[0]?.value ?? 1);
  return (
    <div className="chart-box">
      {title ? <h4 className="chart-title">{title}</h4> : null}
      <div className="stack sm">
        {steps.map((step, i) => {
          const pct = Math.max(12, Math.round((step.value / top) * 100));
          const opacity = Math.max(0.45, 1 - i * 0.14);
          return (
            <div key={step.label} className="funnel-row">
              <div className="between small">
                <span>{step.label}</span>
                <b className="num">{step.value}</b>
              </div>
              <div className="funnel-bar" style={{ width: `${pct}%`, background: colour, opacity }} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** React Error Boundary for earnings and pricing calculators so invalid inputs never crash the view. */
export class CalculatorErrorBoundary extends React.Component<
  { title?: string; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { title?: string; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="card stack sm" role="alert">
          <strong className="small">{this.props.title || 'Calculator temporarily unavailable'}</strong>
          <p className="tiny muted">
            Something went wrong while calculating these numbers. Reset to try again.
          </p>
          <div>
            <button
              type="button"
              className="btn sm"
              onClick={() => this.setState({ hasError: false })}
            >
              Reset calculator
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
