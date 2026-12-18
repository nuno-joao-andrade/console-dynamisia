# Dynamisia Creator Platform — Master Developer Review & Backend Specification (v1 Launch)

**Updated:** December 18, 2026\
**Sources:**

* QA Report (`Dynamisia creator platform test report (1).pdf`, Dec 16, 2026)
* Copy/Re-test Report (`Dynamisia creator platform test report copy.pdf`, Dec 16–17, 2026, `dev.dynamisia.com`)
* Pre-launch Readiness Memos (`Dynamisia CREATOR platform — pre-launch readiness.pdf`, Dec 17, 2026)
* Video Quality Check (`Dynamisia - uploaded video quality check.pdf`, Dec 17, 2026)
* Product Owner Decisions & Overrides (Dec 18, 2026)

**Verdict:** **Blocked for launch** until P0 auth, AI brief sanitizer (`CPY-002`), state-machine, deliverable gating, payment/mock-removal, validation, video/player fixes, and data-integrity fixes are verified.\
**Scope Rule:** Keep flows simple — fix what is broken; do not add extra features or complex sub-workflows.

---

## 1. Locked Product Decisions (Overrides)

* **Auth & accounts:** Remove/disable Google and LinkedIn login for v1. Use **email + password with mandatory email verification**. Block/invalidate unverified/fake accounts (e.g., `someone.elses.email.test@gmail.com`). Support **optional 2FA** in Account settings.
* **Payout schedule (#11):** Creator selects schedule during onboarding/profile setup and in Wallet settings (`immediate | weekly | per_project`). Default marketing/FAQ copy before login: **immediately**. Keep the flow simple with no extra hold tiers or complex sub-workflows.
* **Contracts (#13):** Auto-generate/re-generate the contract PDF when a campaign/application is sent to staff/admin review. Keep the canonical contract version in **English** (users can handle/translate PDFs on their own). Finalize/execute only after **both** brand and creator sign (with legal review in the later step).
* **Deliverable gating & watermark:** Brands cannot access the full deliverable before admin approval and payment of the **third deliverable milestone**. Before unlock, brands only see a watermarked preview/trailer (with a large Dynamisia watermark). Document exact role/state transitions for creator upload, staff review, and brand unlock.
* **Withdrawal confirmation:** Single confirmation modal (*"Are you sure? You cannot undo this"* + optional reason dropdown). No second friction step.
* **Community display & contact rule:** Show author names as **First name + Last initial** (e.g., `Mia R.`). On external emails/contact info in community posts, return **`422 Unprocessable Entity`** asking the user to remove them before posting.
* **Organic social rights pricing:** Default to **€20** (adjustable in setup/rights config, explicitly disclosed; never `< €0`).
* **Founding creator onboarding & 48-hour assessment stars:** Creators coming into onboarding *will* receive the stars for the 48-hour assessment because they are the first founding creators inside the platform. Remove the read-only lock blocking profile completion to 100%, and keep unearned *community* stars gated until post approval.
* **Feature flags & launch visibility:**
  * **Disable via config flags for v2 (label "Coming soon" for v2):** Moodboard, Google Calendar sync/connect, Notion connect.
  * **Remove completely:** "Prepare Gmail Follow-up".
  * **Keep visible:** "Coming soon" tabs (Academy, Studio, Creator Shop, Your purchases, Shop sales, Dyna AI).

---

## 2. Backend & Full-Stack Remediation Spec

### 2.1 Shared Config / Single Source of Truth (#7)

* Centralize status enums, payout schedule options, and pricing constants (`organic_social_default_cents = 2000`, `min_cents = 0`) in one shared schema/config used by both backend and frontend so labels, statuses, and prices cannot drift.

### 2.2 AI Brief Generator — `CPY-002` Fix (P0)

* **Root cause:** Dyna's 15-section brief generator fails with `"em dash (U+2014) is forbidden (CPY-002)"` even on clean plain-text input, blocking the flagship brand flow.
* **Backend fix:**
  * Add an explicit prompt rule instructing Dyna not to emit `—` (`U+2014`) or `–` (`U+2013`).
  * Run a deterministic post-generation sanitizer *before* the `CPY-002` policy validator (replace `\u2014` / `\u2013` with `-` or `, ` / sentence breaks), then re-validate.
  * Return structured retryable error codes (`422` / `502`) rather than silently generating nothing.

### 2.3 Auth, Verification & 2FA (P0)

* Remove/disable Google and LinkedIn OAuth buttons and routes for v1.
* Enforce email + password sign-up with **mandatory email verification** before granting platform access.
* Block/invalidate all fake/unverified accounts created during testing (`someone.elses.email.test@gmail.com`).
* Add **optional 2FA** (`user_mfa_factors` supporting TOTP/email/SMS + `mfa_pending` intermediate login gate + recovery codes).
* Remove "Prepare Gmail Follow-up" routes and UI triggers completely.

### 2.4 Briefs, Messaging, Applications & Deliverables (P0)

* **Decouple inquiries from applications:** Store brief questions in `brief_inquiries` / `threads(kind='inquiry')`. `POST /api/briefs/:id/messages` must **never** create an `applications` row or mark a brief `Accepted`.
* **Canonical state machine & read model:**
  * States: `draft` → `pending_review` → `accepted` | `rejected`; `withdrawn` allowed from `pending_review` or `accepted`.
  * Require `{ confirmed: true, reason_code?: string }` on `POST /api/briefs/:id/withdraw`.
  * Serve one DTO across Opportunities, Brief Detail, and My Campaigns so statuses never contradict each other.
* **Brief tab state & saved-brief filters:**
  * Opening a brief must **always land on the `Brief` tab**, never on `Messages` from remembered tab state.
  * Clear/reset stale filters on Saved Briefs so saved items are never hidden behind an old filter ("No saved briefs yet").
* **Deadlines & matching:**
  * Require `deadline_at` on published briefs (`NOT NULL` when published); block overdue applications with `409 Conflict`.
  * Filter/score matches deterministically using `country_code`, `languages`, and `niches`. Add Italian (`it`) to the language filter and fix `Translate brief` error handling.
* **Deliverable gating & watermark:**
  * Creators upload deliverables per workflow; **brands** only receive a watermarked preview/trailer URL until admin approval **and** payment of the **3rd deliverable milestone**, which unlocks the full unwatermarked asset.

### 2.5 Portfolio Video Player, Quality & Orientation Validation (P0/P1)

* **Fix dead play button & flat-colour thumbnail:** Ensure uploaded videos render a real playable `<video>` element with a generated thumbnail/poster frame (and render `<img>` for images). Remove dead play buttons on empty or image cards.
* **Orientation & metadata validation:** Extract actual video dimensions (`width`, `height`, `aspect_ratio`, `bitrate`) on upload so orientation labels (`9:16` vertical vs. `4:3` / `16:9` landscape) match the real file—never tag a `4:3` landscape video (`768x576`) as `9:16` vertical.
* **HD / bitrate guidance:** Warn creators or recommend exporting real portfolio samples at **`1080x1920` (vertical 9:16)** with higher bitrate (`3–8 Mbps`) instead of low-bitrate sub-HD clips (`~0.8–0.9 Mbps`, `576x1024`).
* **Upload requirement:** Require a verified file/storage object on sample creation and `>= 3` video samples for the portfolio checklist milestone.

### 2.6 Contracts, Payments & Pricing (P0/P1)

* **Contracts:** Auto-generate/re-generate English contract PDF snapshots when sent to staff/admin review. Track dual signatures (brand + creator) before marking executed/finalized.
* **Payout schedule:** Persist `payout_schedule` (`immediate | weekly | per_project`) on `creator_payout_settings` via `PATCH /api/wallet/payout-schedule`. Drive Wallet, Guide, and public FAQ copy from this single source (defaulting public pre-login copy to **immediately**).
* **Brand payment method:** Replace the mock non-Stripe card form (brand + last 4 + expiry only) with real tokenized Stripe payment-method setup before allowing milestone `1/3` funding.
* **Creator payouts:** Consolidate overlapping Profile payment boxes into a single **Stripe Connect** onboarding flow (handling IBAN and payment methods) with a direct CTA on the Wallet page.
* **Usage rights pricing:** Default `organic_social_cents = 2000` (€20), explicitly disclosed during onboarding/rights setup; reject `< 0` with `400`.

### 2.7 Validation, Goals, Challenges, Community & Stars (P0/P1)

* **Profile validation:** Enforce ISO-3166-1 alpha-2 `country_code` (dropdown on client, enum on server), E.164 phone (`libphonenumber-js`), bio `>= 40` chars, handle regex (`^[a-zA-Z0-9._-]+$`), and TikTok hostname check.
* **Desk Setup challenge copy contradiction:** Fix the conflicting requirements (`15 seconds` vs. `15-30`, `"silent"` vs. `"clear voice audio"`) so the challenge text states one consistent spec.
* **Goals, challenges & KPIs:**
  * Add `PATCH` / `DELETE` for goals and `DELETE` for performance records.
  * Clamp goal progress `0..100%` (25% must render as 25%, not 100%).
  * Reject impossible KPI ratios (`three_sec_views > total_views` → `422`).
  * Isolate `"Load sample CSV"` strictly to sandbox preview—never write fake numbers to real KPIs.
  * Block challenge entries and star awards on expired challenges or unsubmitted clips.
* **Stars & onboarding 48-hour assessment:**
  * Award the **50 onboarding stars for the 48-hour assessment** to founding creators coming through onboarding, and unlock the read-only preview so profiles can reach **100%**.
  * Award **community stars** idempotently *only* after a post is approved (never while pending review).
* **Community & privacy:**
  * Serialize public author names as **`First L.`** (never return full `last_name` in public payloads).
  * Reject external emails/contact info in community posts with **`422 Unprocessable Entity`** asking the user to remove them before posting.
  * Add author-scoped `PATCH`/`DELETE`; block self-votes/self-reports (`403`); deduplicate private group queries.

### 2.8 Messages, Help/Guide UI, First-Visit Simplification & Brand Polish (P1)

* **Messages list overlap:** Fix CSS/layout clipping so long message previews truncate properly and never overlap the open conversation pane.
* **Help panel & Guide defects:**
  * Scope Help panel articles to the active role (show creator articles to creators, not brand/agency articles).
  * Close Help panel on `Escape`, close on route change, and ensure it does not cover active page content.
  * Fix authenticated Guide header so it no longer shows `"Log in"` when the user is already logged in.
* **First-visit simplification:**
  * Home for new creators: show 3 clear steps (complete profile, add a sample, browse briefs); reveal the rest after the first campaign.
  * Diary: keep notes and post-its prominent; move MCP, Notion, and `"Link Fallback"` under `"Advanced"`. `"Quick Post-it"` opens a compact single box.
  * Sign-up profile: split into 3 short steps with pickers for country, languages, and niches; remove pre-filled `"SaaS, Wellness"` and `"en, pt"`.
  * Reduce Diary menu entry points from 5 down to 1–2; add preset goals (e.g., `"4 videos this month"`).
* **Creator-friendly microcopy & brand consistency:**
  * Replace jargon: `Accept brief` → `Apply`, `Pending staff review` → `We're reviewing your application`, `Ingest performance data` → `Add my results`, `MCP Connection` → `Import from Canva`, `Public Link Enrichment - Manual Fallback` → `Save a link`, `charges_enabled: No` → `Payments not set up yet`, `organic_social (12m term)` → `Organic social, 12 months`, `1 of 5 stars, "Intermediate"` → `Beginner` (or fix star count), unify `Ask Dyna` spelling, `Send via Ask Dyna` → `Send question`.
  * Brand rules: replace `"Marketplace"` with UGC platform copy; use lowercase `"ugc"` with bold `"dynamisia"` in the logo; replace brand funding text on creator login/sign-up with creator messaging; say `"three equal payments"` instead of `1/3+2/3+1/3`; add light borders to white input fields on white cards; show real creator photos/earnings examples on homepage/For Creators.
* **Notifications, Diary & i18n:**
  * Emit persisted `notifications` rows on domain events (applications, replies, messages) so the unread badge increments accurately.
  * Add React Error Boundaries around calculators and clamp negative inputs (`min="0"`).
  * Fix UTC/timezone calendar serialization (preventing the 10:00 → 11:00 offset) and include the **year** in displayed dates.
  * Complete `it`, `pt`, `es`, `fr`, `de` i18n bundles for page bodies (not just menus) and remove stray `"Cancelar"` / `"Envios"` from English.

---

## 3. Feature Flags & Test Data Cleanup (P0)

### Feature Flags

* Set `FEATURE_MOODBOARD=false`, `FEATURE_GCAL_SYNC=false`, `FEATURE_NOTION_SYNC=false` (label these **"Coming soon" for v2**).
* Remove `"Prepare Gmail Follow-up"` (`FEATURE_GMAIL_FOLLOWUP=false`).
* Keep **"Coming soon"** navigation tabs visible (Academy, Studio, Creator Shop, Your purchases, Shop sales, Dyna AI).

### Test Data Cleanup Checklist

* \[ \] Fake creator account: `"Not My Account (Test)"` (`someone.elses.email.test@gmail.com`)
* \[ \] `Mia Rossi (Test)` open applications: *SaaS Onboarding Hook Variations (Loopwise)* and *Morning Electrolytes Routine Hooks (Kova Daily)*
* \[ \] `Mia Rossi (Test)` withdrawn application: *Product Launch Walkthrough (Loopwise)*
* \[ \] Two test messages to Dynamisia team + `[TEST]` support request
* \[ \] Community: `[TEST POST]`, 1 reply, 1 Helpful vote, 1 poll vote, private group `"[TEST] Group"`
* \[ \] Challenge: 1 entry with no video
* \[ \] Portfolio: 2 test video clips/samples (`576x1024`, `768x576`), `[TEST] Media kit`, fake social channel `@mia.rossi.test.only`
* \[ \] Goals: 1 goal with sample data + `[TEST]` single record
* \[ \] Diary: 1 note, 2 post-its, 1 Canva card, 1 Notion note, waitlist sign-up `[TEST] Mia Rossi`, Notion connection state
* \[ \] Placeholder briefs/posts: `"patotoe"`, `"donut with ice"`, `"Teste"`, `"hgs"`, `"xgxfc"`

---

## 4. Required Manual End-to-End Verification (Before Inviting Creators)

Run one complete paid loop on a **real phone + real browser** (not headless automation):

1. Brand posts a campaign using the **AI brief generator** (verifying `CPY-002` fix) and saves a real payment method.
2. Brand funds Milestone 1/3; admin confirms application.
3. Creator uploads an HD vertical deliverable (`1080x1920`) and verifies thumbnail + playback work properly with accurate orientation metadata.
4. Brand sees **watermarked preview/trailer** only until admin approval + **3rd milestone payment**.
5. Dual signature on English contract completes; unwatermarked deliverable unlocks; creator payout triggers per selected schedule.
6. Verify transactional emails arrive (sign-up verification, notifications, contract/payout updates).