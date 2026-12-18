/**
 * Structured non-JSX data constants, defaults, and legal/timeline copy helpers for customer surfaces.
 * Zero em dashes (U+2014), zero banned copy terms (CPY-002..004, BR-02), and zero "80%+ Fit" (D-59).
 */

export const FALLBACK_WORKSPACE_ID = '019357c0-0000-7000-8000-000000000001';

export const SAMPLE_RESULTS_CSV =
  'external_id,as_of_date,views,likes,comments,shares,saves,three_second_views,complete_views\next_loopwise_9001,2026-11-23,54000,3100,240,410,620,21600,12400';

export const DEFAULT_WIZARD_TITLE = 'Q4 Product Demo Hooks';
export const DEFAULT_WIZARD_IDEA =
  'Show how Loopwise trims SaaS onboarding from 12 manual steps down to 40 seconds in natural studio light.';
export const DEFAULT_QUALIFIER_PROMPT =
  'Vertical 9:16 creator walkthrough demonstrating real daily product value with a crisp 3-second opening hook.';
export const DEFAULT_GOAL_METRIC = 'Approved assets';
export const DEFAULT_CREATOR_GOAL_METRIC = 'Clips delivered';
export const DEFAULT_STUDIO_TITLE = 'Product Hook Draft';
export const DEFAULT_STUDIO_HOOK =
  'Show the before-and-after workflow timer in the first two seconds.';
export const DEFAULT_STUDIO_PACING = '0-3s hook -> 3-18s walkthrough -> 18-28s CTA';
export const DEFAULT_ONBOARDING_TOPIC = '30-second natural-light desk tool walkthrough';
export const DEFAULT_ONBOARDING_FILE = 'practice-onboarding-v1.mp4';
export const DEFAULT_DELIVERABLE_FILE = 'hook-deliverable-v2.mp4';

export const WHO_FOR_PILLS = [
  'B2B & SaaS teams',
  'DTC skincare & wellness',
  'Consumer apps & fintech',
  'Multi-brand UGC agencies',
  'Independent UGC creators (18+)',
];

export const DYNAMISIA_VALUES: Array<{ title: string; body: string }> = [
  {
    title: 'Honest craft over hype',
    body: 'Brands pay for authentic creative deliverables and clear usage rights. We never promise viral views, clicks, or ad ROAS.',
  },
  {
    title: 'Fair pay for creators',
    body: 'Protected three equal payments, 0% commission on usage rights, and payouts released immediately on approval (or choose weekly or per project in Wallet).',
  },
  {
    title: 'Privacy by design',
    body: 'Creator home addresses, phone numbers, and personal socials stay private with Dynamisia. Off-platform contacts are masked automatically.',
  },
  {
    title: 'Human matching, clear terms',
    body: 'Every creator is reviewed by our team before appearing in discovery, and every campaign brief is checked before going live.',
  },
];

export const HERO_BRIEF_LINES: Array<{ label: string; value: string }> = [
  { label: 'Hook (0-3s)', value: 'Live screen timer showing 40-second guided setup before speaking.' },
  { label: 'Format', value: '9:16 vertical MP4 · 25-35s · clean window light + raw audio.' },
  { label: 'Usage rights', value: 'Organic + Paid social, 12 months · 0% platform commission on rights.' },
  { label: 'Funding', value: 'Three equal payments: at publish, at confirmation, and before approval.' },
];

export const PAY_FOR_TICKS = [
  'Vetted 18+ creators reviewed and matched by Dynamisia to your brief niche and language',
  'Protected 3-stage milestone funding with clear release on approval',
  'Explicit usage-rights agreements (3m, 6m, 12m, or perpetual) with 0% rights commission',
  'Watermarked review player, timestamped revision notes, and 72-hour review SLA',
  'Privacy-safe Dynamisia product shipping where brands see carrier and tracking only',
];

export const NO_PROMISE_CROSSES = [
  'Guaranteed viral views, impressions, click-through rates, or ROAS',
  'Pay-per-view or performance-contingent creator payouts',
  'Follower-count clout auctions or public creator leaderboards',
  'Off-platform contact sharing or unmasked home shipping addresses',
  'Post-approval clawbacks once a deliverable is approved and released',
];

export const HOME_FLOW_STEPS: Array<{ title: string; body: string }> = [
  {
    title: 'Shape a clear brief with Dyna',
    body: 'Turn a rough product angle into a 15-section creator brief with explicit usage rights, then fund the first of three equal payments for Dynamisia review.',
  },
  {
    title: 'Review Dynamisia-matched creators',
    body: 'Review privacy-safe approved creator portfolios, select your creator, and fund the second equal payment plus any shipping quote to unlock the job thread.',
  },
  {
    title: 'Film and review with watermark protection',
    body: 'Creators upload deliverables into a 72-hour review window with timestamped revision markers.',
  },
  {
    title: 'Complete the final payment, approve, and download',
    body: 'Settle the third equal payment and add-on rights, then approve to unlock clean downloads and release the creator payout immediately.',
  },
];

export const HOW_BRAND_TIMELINE: Array<{ step: string; detail: string }> = [
  { step: '1. Workspace & SMART goals', detail: 'Set brand tone, monthly budget, and measurable creative output targets.' },
  { step: '2. 7-step Campaign Wizard', detail: 'Choose objective, audience, deliverable specs, usage rights, and all 15 Dyna brief sections.' },
  { step: '3. Submit & fund first payment for review', detail: 'Fund the first of three equal payments plus the EUR 20 per-campaign brand fee; Dynamisia checks your brief within 24 hours.' },
  { step: '4. Creator selection', detail: 'Browse approved creators or review applications matched by Dynamisia without exposing private creator PII.' },
  { step: '5. Confirm & fund second payment + shipping', detail: 'Creator confirms within 72h; funding the second equal payment unlocks direct contact-masked messaging.' },
  { step: '6. Watermarked 72h review', detail: 'Leave timestamped frame notes or settle the third equal payment and approve in one click.' },
  { step: '7. Approve, download & log results', detail: 'Approval unlocks unwatermarked assets and releases the creator payout immediately.' },
];

export const HOW_CREATOR_TIMELINE: Array<{ step: string; detail: string }> = [
  { step: '1. Complete 18+ profile & rate card', detail: 'Set niches, languages, portfolio clips, and 12-month usage-rights fees (0% commission).' },
  { step: '2. Browse open briefs', detail: 'See the exact requirements you meet and your net payout upfront after the 15% production commission.' },
  { step: '3. Ask Dyna before applying', detail: 'Clarify brief details safely via Ask Dyna before job confirmation.' },
  { step: '4. Confirm job within 72h', detail: 'Lock your slot once the second equal payment and any product shipping are ready.' },
  { step: '5. Receive privacy-safe shipping', detail: 'Dynamisia ships products directly; brands never see your home address.' },
  { step: '6. Upload deliverable cut', detail: 'Submit MP4/MOV into the protected watermarked player and start the 72h review clock.' },
  { step: '7. Paid immediately on approval', detail: 'Brand approval releases production net plus 100% of usage rights immediately (or on your chosen weekly or per-project payout schedule).' },
];

export const LEGAL_SECTIONS: Record<
  'terms' | 'privacy' | 'cookies' | 'usage_rights',
  Array<{ heading: string; body: string }>
> = {
  terms: [
    {
      heading: '1. Scope of service and honest UGC positioning',
      body: 'Dynamisia operates a managed UGC platform for rights-cleared user-generated content deliverables. Brands pay for commissioned creative production and agreed usage rights. Dynamisia never promises views, engagement, conversions, or ad performance, and creator payout never depends on post-publication metrics.',
    },
    {
      heading: '2. Protected three equal payments',
      body: 'Production budgets are funded in three equal payments: the first at campaign submission (plus the EUR 20 brand fee), the second upon creator confirmation (plus any shipping quote), and the third (plus any add-on usage rights) prior to deliverable approval. Approval is final and releases the creator payout immediately.',
    },
    {
      heading: '3. Commission, usage rights, and pre-approval disputes',
      body: 'Dynamisia deducts 15% commission from the production budget only and 0% commission from creator usage-rights fees. Disputes may only be opened before deliverable approval, placing funded milestones on hold for human Trust and Finance review.',
    },
    {
      heading: '4. Eligibility (18+) and on-platform safety',
      body: 'All creators must be 18 years of age or older. Off-platform contact details in messages and briefs are masked automatically to protect both parties.',
    },
  ],
  privacy: [
    {
      heading: '1. Data minimisation and creator address protection',
      body: 'Creator residential shipping addresses, phone numbers, personal socials, and payout accounts are encrypted at rest and never shared with brands or agencies. Dynamisia coordinates product shipping directly and surfaces carrier and tracking status only.',
    },
    {
      heading: '2. Audited staff reveals and creator transparency',
      body: 'Authorised staff can reveal encrypted shipping or payout fields only with a mandatory reason code. Every reveal is recorded in the immutable hash-chained audit log and surfaced to the creator in their Account privacy log.',
    },
    {
      heading: '3. GDPR rights and retention',
      body: 'Users in the EEA, UK, and worldwide may request data export, correction, restriction, or deletion from Account settings, subject to statutory financial ledger retention.',
    },
  ],
  cookies: [
    {
      heading: '1. Strictly necessary session cookies',
      body: 'Dynamisia uses an HttpOnly signed session cookie (dyna_sid) to authenticate your customer workspace and protect CSRF boundaries. No third-party ad pixels are loaded.',
    },
    {
      heading: '2. First-party product analytics',
      body: 'Optional first-party product events use SHA-256 pseudonymised identifiers to measure funnel health and page reliability without cross-site tracking.',
    },
  ],
  usage_rights: [
    {
      heading: '1. What usage rights cover',
      body: 'Every approved deliverable carries an explicit licence covering the selected channels (organic social, paid social ads, website, email, raw footage, or category exclusivity) and duration (3, 6, 12 months, or perpetual).',
    },
    {
      heading: '2. Zero platform commission on usage rights',
      body: 'Creators set their 12-month usage-rights fees with 3-month (0.6x), 6-month (0.8x), and perpetual (1.5x) tiers calculated automatically. Creators keep 100% of every usage-rights fee.',
    },
    {
      heading: '3. Extensions and portfolio rules',
      body: 'Brands can extend rights or add paid-social usage later from the Assets library. Creator portfolio display follows the agreed campaign portfolio policy.',
    },
  ],
};

export const RIGHT_KIND_OPTIONS = [
  { value: 'organic_social', labelKey: 'rights.organic_social' },
  { value: 'paid_social', labelKey: 'rights.paid_social' },
  { value: 'website', labelKey: 'rights.website' },
  { value: 'email', labelKey: 'rights.email' },
  { value: 'raw_footage', labelKey: 'rights.raw_footage' },
  { value: 'exclusivity', labelKey: 'rights.exclusivity' },
] as const;

export const CAMPAIGN_OBJECTIVES = [
  'Product awareness',
  'Conversions & sales',
  'App installs',
  'Free trial signups',
  'Organic social growth',
] as const;

export const CREATOR_FORMATS = [
  '9:16 vertical video',
  'Talking-head video',
  'Product demo',
  'Screen demo',
  'Unboxing',
  'Voiceover B-roll',
  '16:9 landscape video',
  'Product photography',
] as const;

export const CREATOR_CAPABILITIES = [
  'Screen recording',
  'Voiceover',
  'Natural lighting',
  'Outdoor filming',
  'Subtitles & captions',
  'Bilingual delivery',
  'Couple / family scenes',
  'Pet friendly',
] as const;

export const BRIEF_SECTIONS_15: Array<{
  key:
    | 'angle'
    | 'audience'
    | 'pain'
    | 'value'
    | 'format'
    | 'tone'
    | 'hooks'
    | 'concept'
    | 'script'
    | 'shots'
    | 'broll'
    | 'ost'
    | 'cta'
    | 'checklist'
    | 'dont';
  label: string;
  isList: boolean;
}> = [
  { key: 'angle', label: 'Creative angle', isList: false },
  { key: 'audience', label: 'Target audience', isList: false },
  { key: 'pain', label: 'Core pain point', isList: false },
  { key: 'value', label: 'Value proposition', isList: false },
  { key: 'format', label: 'Format & delivery spec', isList: false },
  { key: 'tone', label: 'Tone of voice', isList: false },
  { key: 'hooks', label: 'Opening hooks (0-3s)', isList: true },
  { key: 'concept', label: 'Concept walkthrough', isList: false },
  { key: 'script', label: 'Spoken script outline', isList: false },
  { key: 'shots', label: 'Shot list', isList: true },
  { key: 'broll', label: 'B-roll ideas', isList: true },
  { key: 'ost', label: 'On-screen text & captions', isList: true },
  { key: 'cta', label: 'Call-to-action options', isList: true },
  { key: 'checklist', label: 'Filming & export checklist', isList: true },
  { key: 'dont', label: 'Do not include / compliance', isList: true },
];

export const CREATOR_PROFILE_CHECKLIST_LABELS: Record<string, string> = {
  display_name: 'Display name',
  legal_name: 'Legal first name & surname',
  handle: 'Creator handle',
  bio: 'Bio (15+ characters)',
  location: 'Country & city',
  languages: 'Spoken languages',
  niches: 'Content niches',
  formats: 'Filming formats',
  capabilities: 'Capabilities',
  equipment: 'Camera & audio gear',
  starting_fee: 'Starting fee & turnaround',
  usage_rights: 'Usage-rights rate card',
  portfolio: 'Portfolio video clip',
  social_links: 'Private social profile',
  shipping_address: 'Private shipping address',
  payouts: 'Payout account connected',
  age_18_and_practice: '18+ verified & practice clip',
};

export const APPROVAL_WORKFLOW_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'single_approver', label: 'One team member can approve' },
  { value: 'two_step', label: 'Two team members must approve' },
  { value: 'dynamisia_precheck', label: 'Dynamisia pre-check before brand review' },
];

export const CALENDAR_DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const TIMESTAMP_CHIPS = ['0:03', '0:10', '0:18', '0:24'];

export const DYNA_GUIDES_WALKTHROUGHS: Array<{
  id: string;
  audience: string;
  title: string;
  steps: string[];
}> = [
  {
    id: 'launch-brief-3min',
    audience: 'Brands',
    title: 'Launch a UGC campaign in under 3 minutes',
    steps: [
      'Complete the interactive Brief Qualifier quiz and choose EUR, USD, or GBP.',
      'Toggle Requires Shipment if sending a physical product and paste only the product link in Stage 1.',
      'Let Dyna AI synthesize your DynaBrain profile and inputs into a ready-to-edit 15-section brief.',
      'Fund Milestone 1 (one third of budget plus the fixed platform fee) to submit for matching.',
    ],
  },
  {
    id: 'two-stage-managed-shipping',
    audience: 'Brands & Creators',
    title: 'How two-stage privacy-safe shipping protects creator privacy',
    steps: [
      'Brands paste a product store link during setup; no package weight or address is needed yet.',
      'Creators confirm their private address inside their account; brands never see creator addresses.',
      'After creator selection, the brand provides pickup details and package specs for a Dynamisia managed shipping quote.',
      'Dynamisia coordinates managed shipping dispatch, shares tracking, and reviews any issue before notifying the brand.',
    ],
  },
  {
    id: 'preview-paywall-unlock',
    audience: 'Brands & Creators',
    title: '2-3 second preview clips & Approve and Unlock',
    steps: [
      'Creators upload full edited cuts and raw files privately; a 2-3 second preview clip is generated.',
      'Brands inspect the preview clip, check the timestamped Campaign Usage Agreement, and click Approve and Unlock.',
      'Milestone 3 settles automatically, unlocking the master download and releasing creator payout immediately.',
    ],
  },
  {
    id: 'creator-net-payouts',
    audience: 'Creators',
    title: 'Creator net payouts, Stripe Connect & Dyna Stars',
    steps: [
      'Every opportunity, campaign card, wallet balance, and CSV export shows your exact rounded net payout.',
      'Connect Stripe Connect in Wallet and choose your payout schedule (Immediately on approval, Weekly, or Per project).',
      'Earn non-cash Dyna Stars for on-time deliveries, completed challenges, and approved community participation.',
    ],
  },
];

export const ISO_COUNTRY_OPTIONS: ReadonlyArray<{ code: string; name: string }> = [
  { code: 'PT', name: 'Portugal (PT)' },
  { code: 'ES', name: 'Spain (ES)' },
  { code: 'IT', name: 'Italy (IT)' },
  { code: 'FR', name: 'France (FR)' },
  { code: 'DE', name: 'Germany (DE)' },
  { code: 'GB', name: 'United Kingdom (GB)' },
  { code: 'IE', name: 'Ireland (IE)' },
  { code: 'NL', name: 'Netherlands (NL)' },
  { code: 'BE', name: 'Belgium (BE)' },
  { code: 'AT', name: 'Austria (AT)' },
  { code: 'CH', name: 'Switzerland (CH)' },
  { code: 'SE', name: 'Sweden (SE)' },
  { code: 'DK', name: 'Denmark (DK)' },
  { code: 'NO', name: 'Norway (NO)' },
  { code: 'FI', name: 'Finland (FI)' },
  { code: 'PL', name: 'Poland (PL)' },
  { code: 'US', name: 'United States (US)' },
  { code: 'CA', name: 'Canada (CA)' },
  { code: 'BR', name: 'Brazil (BR)' },
  { code: 'AU', name: 'Australia (AU)' },
];

export const ONBOARDING_LANGUAGE_OPTIONS: ReadonlyArray<{ code: string; label: string }> = [
  { code: 'en', label: 'English (en)' },
  { code: 'pt', label: 'Portuguese (pt)' },
  { code: 'es', label: 'Spanish (es)' },
  { code: 'it', label: 'Italian (it)' },
  { code: 'fr', label: 'French (fr)' },
  { code: 'de', label: 'German (de)' },
  { code: 'nl', label: 'Dutch (nl)' },
];

export const ONBOARDING_NICHE_OPTIONS: ReadonlyArray<string> = [
  'SaaS & Tech',
  'Skincare & Beauty',
  'Wellness & Nutrition',
  'Home & Desk Setup',
  'Consumer Apps & Fintech',
  'Fashion & Lifestyle',
  'Food & Beverage',
  'Fitness & Outdoor',
  'Travel & Hospitality',
  'Pets & Family',
];

export const CREATOR_SHOWCASE_CARDS: ReadonlyArray<{
  name: string;
  location: string;
  languages: string;
  niche: string;
  deliverable: string;
  productionNetEur: number;
  usageRightsEur: number;
  totalNetEur: number;
  payoutNote: string;
}> = [
  {
    name: 'Sofia M.',
    location: 'Lisbon, PT',
    languages: 'English, Portuguese',
    niche: 'SaaS & Tech',
    deliverable: '1x 30s 9:16 walkthrough + 3 hook variations',
    productionNetEur: 255,
    usageRightsEur: 100,
    totalNetEur: 355,
    payoutNote: 'Paid immediately on approval · 0% fee on usage rights',
  },
  {
    name: 'Giulia R.',
    location: 'Milan, IT',
    languages: 'Italian, English',
    niche: 'Skincare & Wellness',
    deliverable: '1x 25s morning routine demo (natural light)',
    productionNetEur: 213,
    usageRightsEur: 80,
    totalNetEur: 293,
    payoutNote: 'Paid immediately on approval · private shipping included',
  },
  {
    name: 'Lukas K.',
    location: 'Berlin, DE',
    languages: 'German, English',
    niche: 'Home & Desk Setup',
    deliverable: '2x 20s product demos + raw footage add-on',
    productionNetEur: 340,
    usageRightsEur: 120,
    totalNetEur: 460,
    payoutNote: 'Paid immediately on approval · 100% of rights kept',
  },
];
