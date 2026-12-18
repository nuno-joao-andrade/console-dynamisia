# Final Product Revision & End-to-End Developer Specification

**Document Status:** Final Handoff / Ready for Engineering Implementation

**Scope:** Creator Workspace, Brand Workspace, Dyna Stars Wallet System, Billing/Milestone Logic, Public Link Enrichment ("Brand Brain"), Platform-Wide Telemetry, and Back Office / Admin Controls

## 1. Global UI, Navigation & Visual Polish

* **Header Menu Button Back-Glow Effect (Creator & Brand Spaces)**

  * **Requirement:** Unify the hover, active, and focus visual treatment across all top/header navigation buttons so they match the ambient back-glow effect used on the **Wallet** button and media/image cards (a soft radial/blur glow positioned behind the button layer, creating a subtle "pop" or lift without shifting button text or layout).

  * **Technical Spec:** Implement a pseudo-element (`::before` or `::after`) or dedicated glow layer behind each header button (`z-index` below the label/icon container, above the parent bar surface) using soft Gaussian blur (`filter: blur(...)`), subtle opacity/scale transitions on `:hover`, `:focus-visible`, and active route state, and GPU-composited properties (`transform`, `opacity`). Ensure identical visual behavior across both the **Creator** header menu and the **Brand** header menu.

* **Calm, Low-Cognitive-Load Visual Pace**

  * **Requirement:** Maintain a calm, airy, scannable interface across both Creator and Brand workspaces so users are never overwhelmed by dense blocks, competing accent colors, or visual clutter.

  * **Technical Spec:** Audit spacing, card density, and color saturation on high-density views (Creator Goals/KPIs, Creator Diary, Challenges, Brand Brain, and Brand KPIs). Reduce competing accent colors and constrain container heights/widths as specified below.

## 2. Creator Workspace Specifications

### 2.1 Goals, KPIs & Challenges

* **Creator Goals & KPIs Color & Density Reduction**

  * **Requirement:** Remove excess color variety and downsize oversized progress blocks and KPI cards so the page fits cleanly within the desktop viewport without overwhelming creators.

  * **Technical Spec:**

    * Refactor the color tokens on the Goals & KPIs view to a restrained, consistent semantic palette (neutral card surfaces + 1–2 primary status/accent tokens) instead of multi-colored widgets.

    * **Single Progress Overview:** Downsize the progress overview widget into a compact component with concise inline controls rather than a large screen-dominating card.

    * **Personal Goal Widget:** Make personal goals compact, lightweight, and directly adjustable inline (quick edit/slider/stepper) without taking excessive vertical or horizontal screen space.

    * **KPI Cards:** Tighten padding, typography scale, and grid layout so existing KPIs fit comfortably on screen with minimal scrolling.

* **Challenges Sizing**

  * **Requirement:** Preserve existing challenge accuracy and logic, while making challenge cards/sections slightly smaller to reduce visual weight.

  * **Technical Spec:** Keep challenge state, rules, and tracking intact; adjust card dimensions, padding, and metadata hierarchy to a more compact footprint.

### 2.2 Creator Diary & MCP Integration

* **Diary Layout Restructuring & De-Densification**

  * **Requirement:** Keep the Diary's aesthetic and notebook capabilities, but replace the oversized initial block with a structured, scannable layout where **Notebook view** is primary and quick entry feels small and effortless.

  * **Technical Spec:**

    * Set **Notebook view** as the default/primary view upon opening the Diary page.

    * Replace the large default editor block with a compact **"Add to Diary"** trigger/bar positioned cleanly at the top (allowing quick direct entry into the notebook or post-it notes without occupying a massive block by default).

    * Position the notebook aesthetic/view prominently in the main canvas/column and organize secondary elements (such as post-its, uploaded documents, and synced profile/social records) cleanly along side panels or structured sub-sections rather than one giant block.

* **MCP Connection Trigger**

  * **Requirement:** Add a clean, lightweight MCP connection control next to the view switcher (adjacent to Card / Notebook view controls) so creators can connect their MCP.

  * **Technical Spec:** Add a compact button/chip next to the view toggle (Card / Notebook view) that launches the MCP connection flow/modal or status drawer, allowing creators to connect and manage their MCP integration cleanly.

* **Diary Title & Labelling**

  * **Requirement:** Label the page cleanly as **Creator Diary** and remove `(Creator Brain)` in parentheses from the diary page header/label.

  * **Technical Spec:** Update UI copy/labels on the Diary page to display `Creator Diary` without the parenthetical `(Creator Brain)` suffix.

* **Diary as Unified Creator Operational & Document Hub**

  * **Requirement:** Sync key creator profile details, connected social platform data, and shared/uploaded third-party documents into the **Creator Diary** so it functions as a structured operational database for both the creator and platform operations/admins.

  * **Technical Spec:**

    * Automatically index/surface relevant **Profile** attributes, **Connected Social Platform** snapshots/entries, and **Third-Party Documents** (e.g., an "Already Uploaded" / documents subsection inside the Diary) into the creator's Diary data model.

    * Enforce read/write access boundaries respecting creator privacy and admin governance rules.

### 2.3 Messages & Real-Time Translation

* **Fix Real-Time Message Translation**

  * **Requirement:** Fix message translation so incoming and outgoing messages—including short greetings/tokens such as `"Hi"` / `"hi"`—reliably translate into the target language (e.g., Portuguese).

  * **Technical Spec:**

    * Debug and fix the translation pipeline (language detection, short-string handling where detectors misclassify or skip short words like `"hi"`, target locale resolution, and UI state updates).

    * Ensure translation triggers reliably on send/receive and renders cleanly on the message bubble without silent failures.

### 2.4 Wallet & **Dyna Stars** Tab

* **Wallet Navigation Tabs (Add `Dyna Stars` Tab)**

  * **Requirement:** In the Creator **Wallet** section (alongside existing tabs such as Campaign, Shop, Sales), add a dedicated **`Dyna Stars`** tab (not Dino) displaying the creator's current **Dyna Stars** balance prominently at the top.

  * **Technical Spec:**

    * Add the `Dyna Stars` tab to the Wallet tab bar/router.

    * Display the active **Dyna Stars** balance clearly at the top of the tab view.

* **Newcomer Welcome Grant (`15` Dyna Stars + CTA)**

  * **Requirement:** Every new creator account starts with **15 Dyna Stars** credited automatically upon onboarding/account creation, paired with a clear call-to-action (CTA) encouraging them to complete challenges or activities to earn more.

  * **Technical Spec:**

    * Automatically credit `+15` Dyna Stars upon new creator account creation/onboarding completion.

    * Display a welcoming starter banner/card with a direct CTA (e.g., *"Start your first challenge or activity to earn more Dyna Stars"*) linking straight to active challenges/qualifying activities.

* **6-Month Validity & Automatic Expiration**

  * **Requirement:** Each Dyna Stars grant/award has a **6-month validity window** from the date it is earned or credited.

  * **Technical Spec:**

    * Store `earned_at` and `expires_at` (`earned_at + 6 months`) on every Dyna Stars ledger grant.

    * Display expiration dates/status clearly on entries in the breakdown ledger.

    * Run scheduled/on-read expiration processing so unused stars automatically transition to `expired` and deduct from the active balance once past `expires_at`.

* **No Duplicate Star Awards & Full Audit Data**

  * **Requirement:** Prevent duplicate Dyna Stars payouts for the same completed challenge, activity, or event, while storing full audit data for every transaction.

  * **Technical Spec:**

    * Enforce uniqueness/idempotency constraints per `(creator_id, source_type, source_id)` so a creator cannot be awarded Dyna Stars twice for the same action/milestone.

    * Persist complete ledger metadata for every record: `id`, `creator_id`, `source_type` (`welcome_bonus` | `challenge` | `activity` | `admin_adjustment` | `expiration`), `source_id`, `label`, `stars_delta`, `remaining_stars`, `earned_at`, `expires_at`, `status` (`active` | `expired`), and `created_at`.

* **Earned Breakdown & "Earn More Dyna Stars" Action Prompts**

  * **Requirement:** Provide a clean, scannable breakdown of earned Dyna Stars alongside reminder cards/CTAs prompting creators to complete challenges or activities to earn more.

  * **Technical Spec:**

    * Render a clean earned breakdown list showing source/activity name, stars earned, earned date, and expiration date.

    * Include actionable reminder prompts (e.g., *"Complete this challenge or activity to earn more Dyna Stars"*) linking directly to active challenges/tasks.

    * **Explicit Exclusions for v1:**

      * **No Conversion Rate:** Do **not** implement or display any monetary value or conversion rate (`conversion_rate = null` / hidden in UI); state briefly that Dyna Stars are engagement rewards with no cash value set yet.

      * **No Pending vs. Confirmed Split:** All qualifying awards credit immediately; do not split balances into pending vs. confirmed.

      * **No Breakdown Filters:** Keep the breakdown list clean without filter/search controls in v1.

* **Telemetry & Admin Visibility for Dyna Stars**

  * **Requirement:** Log **Dyna Stars** tab views, welcome-grant/activity awards, expirations, and CTA clicks in the platform telemetry store, and surface creator Dyna Stars balances/history in Back Office / Admin views.

### 2.5 "Ask Dina" Support Flow & Coming Soon AI State

* **"Ask Dina" 24-Hour Support SLA & Coming Soon AI Badge**

  * **Requirement:** Ensure "Ask Dina" clearly communicates a **24-hour response window** for support/payment inquiries (e.g., *"Hi, my name is \[Creator Name\], and I need help with payments"*) and marks **Dina AI** as **"Coming soon"** since live AI is not active yet.

  * **Technical Spec:**

    * Display a clear **24-hour response SLA notice** upon message submission in "Ask Dina" and persist the inquiry directly into the Support Requests queue.

    * Display a **"Coming soon"** badge/state on **Dina AI** and disable live AI auto-generation until ready.

### 2.6 Account Settings, Profile & Privacy Controls

* **Account Settings**

  * **Requirement:** Verify **Two-Factor Authentication (2FA)** enrollment, **Language** selection, **Browser Push Alerts**, and **Reference Rate** data integration.

  * **Technical Spec:**

    * Ensure 2FA setup/verification, language preference persistence, and browser push alert permissions/toggles work end-to-end.

    * Connect **Reference Rate** data to its backing service/data source so it loads and updates reliably whenever required and can be reviewed cleanly.

* **Remove Self-Service "Your Data and Account Closure" & Route to Support (GDPR)**

  * **Requirement:** Remove the self-service **"Your data and account closure"** delete/close option from Account Settings. Users requesting data deletion or account closure must submit a request via **Support**, where the team handles it manually in accordance with **GDPR**.

  * **Technical Spec:** Remove self-serve account deletion / data erasure controls from Account Settings and replace them with a clear notice + link directing users to open a **Support Request** (noting that data removal and closure requests are processed manually by Support in compliance with GDPR).

* **Creator Profile, Payment/Payout Methods & Sub-Sections**

  * **Requirement:** Support **IBAN (EIBAN)**, **Stripe**, and **MasterCard** (credit/debit card) across payment and payout methods so creators have both payment and payout capabilities configured long-term. Verify all remaining Creator Profile sections.

  * **Technical Spec:**

    * Enable and validate IBAN, Stripe, and card (MasterCard) methods across payment and payout settings.

    * Verify **Availability**, **Usage Rights**, **Third-Party Documents** (synced with Creator Diary), **Portfolio** video modal playback, **Your Purchases** (`"Coming soon"` state), **48 Assessment**, **Notifications**, **Support Requests**, and **Policies & Terms** (marked pending final legal review/verification).

## 3. Brand Workspace Specifications

### 3.1 Overview, Insights & Public Link Intelligence ("Brand Brain")

* **Public Link & Social Handle Enrichment into Brand Brain**

  * **Requirement:** When a brand (or creator) enters public URLs or handles—including **Website**, **Instagram**, **LinkedIn**, **TikTok**, **BlueSky**, **blogs**, or **newsletters**—retrieve available **public** information (mode-AI style public enrichment), generate a structured summary of what the entity is and does, and store it in the **Brand Brain**.

  * **Technical Spec:**

    * Build an enrichment service that fetches **only publicly accessible** metadata and content from submitted URLs/handles (strictly respecting `robots.txt`, authentication boundaries, and privacy settings—never attempting to access private accounts or gated data).

    * Generate a concise summary (*"what they are and what they are doing"*) and persist it into the **Brand Brain** record.

    * Provide one-click actions on the summary view to **open all submitted links/tabs directly** and **create a reporting note** straight from the summary.

* **Streamlined Social Media Update Flow (Including BlueSky)**

  * **Requirement:** Make updating social handles (including **BlueSky** alongside Website, Instagram, LinkedIn, TikTok, etc.) fast and frictionless: click to update/save -> proceed/next -> generate an overview that automatically feeds into **Brand Brain**.

  * **Technical Spec:** Streamline the social links update UX so saving/clicking `Next` triggers background public enrichment and refreshes the overview inside **Brand Brain**.

* **Brand Positioning Auto-Drafting**

  * **Requirement:** Auto-populate **Positioning** from gathered Brand Brain and enrichment data, while keeping the field editable so brands can refine or append their own notes.

  * **Technical Spec:** Generate an initial positioning draft automatically when brand/social context is available, bound to an editable input/rich-text field that preserves user edits.

* **Brand Brain Layout, MCP Integration & Top-Level Tab**

  * **Requirement:** Keep Brand Brain capabilities comprehensive while reducing visual overload, support **MCP** read/write integration, and place a dedicated **`Brand Brain`** tab in the Brand navigation bar right next to **Messages** (as the final tab in that group).

  * **Technical Spec:**

    * Organize Brand Brain sections into clean, collapsible or tabbed cards to prevent visual overwhelm.

    * Expose Brand Brain context read/write actions via **MCP**.

    * Add the top-level **`Brand Brain`** navigation tab immediately after **`Messages`** in the Brand header menu (with the unified header button back-glow effect).

### 3.2 Calendar, Insights & Video Asset Performance Metrics

* **Calendar & Insights**

  * **Requirement:** Keep Calendar and Insights clean, accurate, and uncluttered.

  * **Technical Spec:** Verify event scheduling/rendering in Calendar and data visualization rendering in Insights across desktop viewports.

* **Video Performance Metrics Across Brand Assets (`Views`, `1st Hook`, `2nd Hook`)**

  * **Requirement:** Standardize and measure **Views**, **1st Hook**, and **2nd Hook** consistently across all brand video assets.

  * **Technical Spec:**

    * Define and compute uniform video metrics across all asset cards and analytics views:

      * **Views:** Total qualifying video plays/views.

      * **1st Hook:** Initial opening hook retention rate (e.g., percentage of viewers retained past the initial 3-second hook window).

      * **2nd Hook:** Secondary/mid-video retention checkpoint (e.g., percentage of viewers retained past the secondary hook mark at 15s or \~25–30% duration milestone).

    * Aggregate and display `Views`, `1st Hook`, and `2nd Hook` side by side across all brand video assets.

### 3.3 Campaigns, Brief Qualifier & Milestone/Fee Calculation Fix

* **Campaign Publishing Payment/Payout Gate & Brief Qualifier**

  * **Requirement:** Require brands to have an active **payment/payout method** configured when publishing a campaign live to creators (`Publish Live to Creators`). Preserve the **Brief Qualifier** flow (e.g., Organic Social Growth, Problem/Solution Demo, Instagram Reels, target audience, turnaround `7+ days`, **Attach Brain Context**, and **Suggest**).

  * **Technical Spec:**

    * Gate `Publish Live to Creators` behind a valid payment/payout method check (prompting inline setup if missing).

    * Ensure **Attach Brain Context** pulls relevant Brand Brain summaries/positioning into the Brief Qualifier suggestion generator and persists into the created campaign.

* **Fix Campaign Pricing, Milestone Splits & Platform Fee Math**

  * **Requirement:** Fix the campaign checkout/review math so milestone charges, platform fees, and deductions reconcile accurately without unexplained totals (such as an unitemized `€320` or `€420` figure).

  * **Technical Spec:**

    * Audit and fix the pricing engine and review screen formulas so every line item is explicitly itemized and mathematically consistent:

      * **Creator Budget:** Base creator budget $\times$ number of creators (e.g., `1 creator` = `€300` split across milestones).

      * **Platform Fee:** Explicitly display base/total platform fee (e.g., `€20` base fee) and specify exactly when it is charged (e.g., Milestone 1 = `€100` creator milestone + `€20` platform fee = `€120` due at launch).

      * **Subsequent Milestones & Fee Deductions:** Clearly itemize Milestone 2 (`€100`) and Milestone 3 (`€100`), and explicitly label any percentage fee/deduction (e.g., `15%` platform/service deduction applied to creator payout or milestone disbursement) separately from the brand's payable total so the brand clearly sees:

        1. **Due Now (Milestone 1 + Initial Platform Fee)**

        2. **Scheduled Future Milestones (Milestone 2, Milestone 3)**

        3. **Total Brand Campaign Cost** (exact sum of brand charges) vs. **Creator Net Payout** (after any applicable `15%` fee deduction).

    * Add automated unit tests covering single-creator, multi-creator, and multi-milestone scenarios so displayed totals never drift or double-count milestones.

### 3.4 Creators, Content Review, Messages & Settings

* **Creators & Content Review**

  * **Requirement:** Ensure brands can open and inspect full **Creator Profiles** from campaign applications/rosters and review/approve/request revisions on **Deliverables** in the Content tab.

  * **Technical Spec:** Verify applicant-to-profile navigation and deliverable review status workflows.

* **Messages Translation & Header Button Back-Glow**

  * **Requirement:** Apply the real-time translation fix (including short messages like `"Hi"`) and the unified header button back-glow effect across the Brand workspace.

  * **Technical Spec:** Share the fixed translation module and header button glow styles across both Creator and Brand apps.

* **Brand Settings & Brand KPIs**

  * **Requirement:** Ensure **Notifications**, **Payment & Payout Methods**, and **Workflow** settings are complete and operational, and declutter **Brand KPIs** using the same streamlined visual treatment applied to Creator KPIs.

  * **Technical Spec:** Verify payment/payout method management and workflow rules in Brand Settings; simplify color density and card layout on the Brand KPIs view.

## 4. Platform-Wide Telemetry, Per-Entity "Brains" & Back Office / Admin Controls

* **Granular Behavioral & Dwell-Time Telemetry (Alongside Google Analytics)**

  * **Requirement:** Track user interactions across both Creator and Brand workspaces—including **click counts**, **time spent in Creator Diary / Brand Brain**, **time spent reviewing/measuring performance**, and dashboard navigation—in addition to Google Analytics so the Dynamisia team can analyze real usage patterns.

  * **Technical Spec:**

    * Implement an internal product analytics event pipeline capturing `user_id`, `role` (`creator` | `brand` | `admin`), `workspace_id`, `event_name`, `route`, `target_element`, `duration_ms`, and `timestamp`.

    * Track active dwell time accurately (pausing/capping idle time when the browser tab is hidden via `visibilitychange` and flushing via heartbeat/page-unload events) specifically for:

      * **Creator Diary** active usage duration

      * **Brand Brain** active usage duration

      * **Performance / Insights / KPI** measurement duration

      * Key button clicks, tab switches, and feature actions across the platform

    * Maintain Google Analytics integration for standard web traffic analytics while storing granular product telemetry in the platform database/analytics store.

* **Back Office / Admin Console Updates (`Brand Brain Admin` & `All Admin`)**

  * **Requirement:** Structure all operational knowledge, diary entries, social enrichments, Dyna Stars records, and usage telemetry into scoped **Brains** per brand and per creator (e.g., `Brand Brain: Loop Wise`, `Brand Brain: [Brand Name]`, `Creator Diary: Dynamisia`, `Creator Diary: [Creator Name]`, `Creator Diary: Joana`) and expose them in the Back Office (`Brand Brain Admin` / `All Admin`) for full administrative visibility and operational handling.

  * **Technical Spec:**

    * Partition all Brain/Diary records, Dyna Stars ledgers, and telemetry aggregates by `entity_type` (`brand` | `creator`) and `entity_id`.

    * Update the Back Office (`Brand Brain Admin` / `All Admin`) protected by strict RBAC (`role === 'admin'`) to provide:

      * Directory, search, and filtering across all individual **Brand Brains** and **Creator Diaries**.

      * Full inspection of each entity's profile data, synced social summaries, uploaded documents, **Dyna Stars** balance/6-month expiration/ledger history (and manual admin adjustments where authorized), and behavioral usage metrics (**click counts**, **time spent in Diary/Brain**, and **time spent measuring performance**).

      * Support/GDPR request handling workflows (including manual data removal/account closure requests routed from Account Settings) and audit logging for admin actions.