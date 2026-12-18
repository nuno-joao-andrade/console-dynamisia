# Dynamisia — Complete Brand/ creator Side Technical & Functional Specification (Final Pre-Launch Build)

**Date:** December 4, 2026 (`20261204`)

## 1. Global Navigation, Header & Layout Architecture

* **Header & Brand Identity:**

  * Retain the Loopwise/Brand logo alongside the brand icon and personalized greeting header (e.g., *"Good morning, Marta"*).

* **Multi-Currency Support (`EUR €`, `USD $`, `GBP £`):**

  * Support **EUR (`€`)**, **USD (`$`)**, and **GBP (`£`)** across brand workspace settings, campaign budget creation, Stripe checkouts, escrow tracking, and invoices.

  * Store currency explicitly on each campaign record (`currency: 'EUR' | 'USD' | 'GBP'`) and execute Stripe payment intents, escrow holds, and refunds in the campaign's selected currency (settling the fixed platform fee cleanly via Stripe multi-currency pricing/FX rates).

* **Navigation Menu Cleanup:**

  * **Deduplicate Sidebar/Menu Items:** Remove the redundant second menu bar containing duplicate entries for *Brand Profile*, *Smart Goals*, *People & Agency*, *Workflow & Budget*, and *Billing & Invoices*. Each section must appear once.

* **Top Navigation Bar & Dynamic Activity Badges:**

  * Implement real-time notification badges in the top navigation bar across core tabs (*Campaigns*, *Creators*, *Content*, *Messages*).

  * Badges must dynamically trigger whenever new activity occurs (e.g., a creator joins a campaign, submits content/assets, updates filming status, or sends a message).

* **Messages Icon Badge:**

  * Add an unread indicator/badge directly on the *Messages* icon in the main menu bar routing users straight to their message threads/notifications.

* **Persistent Assistant & Help Elements (Bottom-Right Corner):**

  * **Dynamisia Guide Widget:** Update the bottom-right floating guide widget with the correct brand/assistant image asset.

  * **"Write in My Language" Feature:** Add clear UI/UX labeling or tooltip explanation for the *"Write in my language"* toggle/feature so users understand its translation/localization behavior.

  * **Ask Dynamisia / Help Center / Dyna Guides:** Retain the *Ask Dynamisia* assistant entry point and implement a dedicated *Dyna Guides* knowledge base/walkthrough module inside the Help Center.

## 2. Brand Home Dashboard (`/dashboard`)

* **Retain & Make Interactive (Clickable Cards & KPIs):**

  * **Header & Objectives Widget:** Keep the *"Behind"* and *"On Track"* objective status indicators.

  * **Active Campaigns Card:** Make the entire card and individual active campaign items clickable, routing directly to the respective campaign detail views.

  * **Assets Awaiting Approval Card:** Keep and make clickable (including the *"Review Now"* CTA), routing directly to the pending assets review queue.

  * **Monthly Budgets Allocated Card:** Keep and make clickable, routing directly to the Budget & Payments management view.

  * **Protected Funding Held Card (e.g., €840 / \$840 / £840):** Keep and make clickable, linking to escrow/budget & payments details.

  * **Funding Stage Widget:** Keep visible on the Home Dashboard as a primary status tracker.

  * **Approved Creators for Your Campaign:** Keep visible on the Home Dashboard.

* **Remove from Home Dashboard (Declutter & Relocate):**

  * **Remove *"From the Dynamisia Team"* Widget:** Completely deprecate/remove this module from the Brand side (also remove it from the *Insights* tab).

  * **Remove *"Recommended Actions"* Widget:** Remove from the Home Dashboard; route all recommended action prompts exclusively to the centralized Notification Center.

  * **Remove *"Upcoming Deadlines"* Widget:** Remove from the Home Dashboard; migrate all deadline alerts to the Notification Center.

  * **Remove *"This Week"* Widget:** Remove completely from the Home Dashboard.

  * **Remove *"Messages"* Preview Widget:** Remove from the Home Dashboard; rely solely on the top/side menu bar *Messages* tab with badge indicators.

  * **Remove *"Notifications"* Feed Widget:** Remove inline notification feeds from the Home Dashboard; centralize inside the Notification Center.

  * **Remove *"Matching"* Module:** Remove creator matching feeds from the Brand Home Dashboard (matching belongs on the Creator side and within campaign-specific application/matching workflows).

  * **Remove *"Your Campaigns"* List Widget:** Remove redundant campaign lists from the Home Dashboard (handled via the *Active Campaigns* KPI card and the dedicated *Campaigns* tab).

## 3. Campaign Creation, Brief Qualifier & DynaBrain Context (`/campaigns/new`)

* **Target Completion Time:** Streamline the end-to-end campaign creation UX so a brand can configure and launch a campaign in **2.5 to 3 minutes maximum**.

* **Clean-Slate Form Initialization:**

  * **Remove Pre-Filled Legacy Text:** Ensure all text fields (e.g., *Objective*) initialize completely blank (`""`) rather than pre-populating with text from previous/old campaigns.

  * **Placeholder Example Text:** Use standard placeholder attributes for example text that immediately disappears the moment the user focuses/types in the field.

* **Interactive Quiz-Based Brief Qualifier & Two-Stage Shipment Workflow:**

  * Replace static/complex text-heavy forms with a guided, multi-step **interactive quiz** featuring pre-defined clickable options alongside optional free-text input fields.

  * **Stage 1 — During Brief Qualifier (`Requires Shipment` Toggle + Product URL):**

    * Include an explicit `Requires Shipment: Yes / No` toggle during the Brief Qualifier quiz.

    * When `Requires Shipment = Yes`, **do not** force the brand to enter package weight, dimensions, or pickup addresses yet. Instead, display a **Product Store/Reference Link (`URL`)** field where the brand pastes a link to the product so Dynamisia Admins can inspect the product and estimate its size/weight.

    * Immediately route `Requires Shipment = Yes` campaigns to the **Dynamisia Admin Dashboard** (`Pending Admin Acceptance / Shipping Review`).

  * **Stage 2 — Post-Creator Selection (Pickup Details & Manual DHL Pilot Quote):**

    * **Only after the brand selects/books a creator**, prompt the brand to provide the **pickup address, exact package weight, and dimensions**.

    * Using the Brand's pickup location and the selected Creator's shipping address (e.g., US brand to China creator), the Dynamisia Admin manually runs the shipping simulation on **DHL** during this pilot phase and inputs the exact delivery fee into the campaign record.

  * **Context & Asset Attachments (DynaBrain Integration):** Allow brands to easily attach reference documents, external links, notes, and raw ideas during setup, synced with **DynaBrain** (the brand's centralized context/knowledge repository).

  * **AI Brief Generation (Dyna):** Once the brand completes the quiz and inputs basic text/links/docs, trigger Dyna AI to automatically synthesize the inputs and DynaBrain profile data into a structured, ready-to-use **Campaign Brief**.

  * **Draft Support:** Allow brands to save progress as a *Draft* and edit text/brief fields before publishing.

## 4. Payment Architecture, Equal 3-Milestone Stripe Billing & Recurring Campaigns

* **Equal 3-Milestone Budget Split (`33.33% / 33.33% / 33.33%`):**

  * Total campaign budgets divide **equally across three milestones** in the campaign's chosen currency (`EUR`, `USD`, or `GBP`) — e.g., a **€300** total campaign budget equals **€100 for Milestone 1**, **€100 for Milestone 2**, and **€100 for Milestone 3**.

  * Configure Stripe with `setup_future_usage: 'off_session'` during Milestone 1 checkout so the card is authenticated with 3D Secure (SCA-compliant) and stored for subsequent milestone charges.

* **Milestone 1 (At Campaign Launch — Mandatory Hard Gate & Dynamisia Dashboard Sync):**

  * The moment a brand launches a campaign (sending it to the Dynamisia Admin/Operations dashboard), they **must** immediately pay **Milestone 1 Budget (1/3 of total, e.g., €100) + €20 Fixed Dynamisia Fee** (or equivalent fixed fee in USD/GBP).

  * **Fee Routing:** The **€20 fixed fee** transfers immediately to Dynamisia's platform account (non-refundable).

  * **Escrow Hold:** The **Milestone 1 campaign budget** is blocked/held in Stripe escrow (*Protected Funding Held*).

* **Milestone 2 (At Creator Acceptance + Pickup Details & Admin DHL Quote):**

  * **Trigger:**

    * If `Requires Shipment = No`: Charges immediately when the brand accepts/books the matched creator.

    * If `Requires Shipment = Yes`: After the brand selects the creator, submits pickup address/package specs, and the Dynamisia Admin enters the manual DHL-simulated delivery quote, the brand confirms and pays Milestone 2.

  * **Charge:** Bills the brand's Stripe payment method for **Milestone 2 Budget (1/3 of total, e.g., €100) + Admin-Quoted DHL Delivery Fee** (no additional €20 platform fee is charged here). The campaign budget portion is blocked in Stripe escrow.

* **Milestone 3 (At Deliverable Approval & Unlock):**

  * **Trigger:** Triggered directly when the brand clicks **"Approve & Unlock"** on the submitted deliverable in the *Content* tab.

  * **Charge:** Bills/captures **Milestone 3 Budget (1/3 of total, e.g., €100)** into escrow, immediately unlocking full asset download access and releasing escrowed funds to the creator's payout balance.

* **Stripe Webhook & SCA Fallback:**

  * Rely on backend Stripe webhooks (`checkout.session.completed` / `payment_intent.succeeded`) for all state changes. If a European/UK bank requires a 3D Secure re-authentication challenge (`authentication_required`) on Milestone 2 or 3, gracefully surface an on-screen Stripe confirmation modal rather than failing silently.

* **Recurring Campaigns (Volume Threshold, Custom Pricing & Admin Moderation):**

  * **Definition & Threshold:** A campaign setup qualifies as **Recurring** when a brand runs **more than 6 to 10 campaigns per month** (billed on a monthly recurring cycle rather than per single campaign).

  * **Custom Recurring Fee Structure:** Recurring brands are exempt from the standard per-campaign €20 creation gate. Instead, Dynamisia configures a custom **monthly total budget + discounted fixed fee of €15 to €25 per campaign** directly inside the Brand Dashboard prior to activation.

  * **Admin Moderation Queue & Direct Consultation:**

    * Recurring campaigns **must not** go live/public immediately upon submission. Route them to an internal Dynamisia Admin moderation queue (`Pending Review`) so the Dynamisia team can contact the brand directly to finalize monthly volume and billing terms.

    * **Approval Notifications:** Once a Dynamisia admin approves the recurring campaign in the moderation queue, automatically trigger both an **email** and an in-app **Notification Center alert** to the brand confirming the campaign is now live.

## 5. Deliverable Paywall (2–3 Second Trimmed Preview), Escrow Release & Post-Shipment Abandonment Rules

* **2–3 Second Clipped Preview Paywall (Protecting Full Deliverables Before Milestone 3):**

  * Because static watermarks can be removed by AI tools, **never expose the full-length video file or full-resolution asset to the browser** prior to Milestone 3 payment.

  * **Backend Trimming Pipeline:** When a creator uploads a video deliverable, run an automated server-side media job (e.g., FFmpeg) to generate a separate, standalone **2-to-3-second preview clip** (or low-resolution cropped/blurred still for static images).

  * **Storage Isolation:** Store the full-resolution master file in a **private, non-public cloud bucket** with zero direct URLs exposed to the frontend until `milestone_3_status === 'PAID'`.

  * **Unlock Flow:** The brand watches the **2–3 second preview** in the *Content* tab. When they click **"Approve & Unlock"**, Stripe processes **Milestone 3**; upon payment confirmation, the backend generates a temporary signed download URL for the full master deliverable and releases the escrowed payout to the creator.

* **Escrow Release Conditions (Creator Payouts):**

  * **Immediate Release upon Approval:** Once Milestone 3 is paid and the brand approves the asset, protected funding held in Stripe escrow is released immediately to the creator's payout balance (actual bank arrival time depends on the creator's configured payout rail/bank).

* **Revision Limits:**

  * **Creator-Defined Revision Policy:** The number of included revision rounds is defined by the **creator**.

  * **Brief & Thread Visibility:** Brands can specify requested review expectations during the brief setup (e.g., *"at least 2 reviews"*) and address revisions explicitly inside the campaign's message thread.

* **Creator Ghosting, Missed Turnaround & Post-Shipment Abandonment Protocol:**

  * **Pre-Shipment Missed Deadline (48-Hour Re-Matching SLA):** If a creator misses the turnaround deadline before physical shipment (or communicates abandonment in the message thread), trigger a **48-hour re-matching window** to present a replacement creator at **zero extra fee** to the brand, awaiting explicit brand approval. If the brand declines replacement, refund the **escrowed campaign budget** to the brand's Stripe method (while Dynamisia retains the non-refundable **€20 creation fee**).

  * **Post-Shipment Abandonment (Product Delivered to Creator's Home):**

    * If a creator abandons the campaign **after** the physical product has already been shipped and delivered to the creator's home, **Dynamisia assumes financial responsibility for refunding both the escrowed campaign budget AND the paid delivery fee** back to the brand (while retaining only the non-refundable **€20 fixed creation fee**).

    * **Risk Mitigation Gate (Admin Vetting & Track Record Verification):** To prevent post-shipment losses, enforce a manual/verified admin vetting check before approving creators for shipment-based campaigns—requiring admins to verify the creator's platform track record/activity history (*"movements"*) before permitting physical product dispatch.

## 6. Campaigns Management & Applications (`/campaigns`)

* **UI/UX Alignment (Test Version Parity):**

  * Adopt the visual layout, card design, and streamlined single-view structure of the **Test version** for the *Campaigns* tab (supporting *All Campaigns*, *Active*, *Drafts*, *Due*, and *Recurring* filters/statuses).

  * **Remove Step/Pagination Clutter:** Remove redundant `1-3`, `2-3`, `3-3` step indicators in review/campaign views.

  * **Inline Match Indicator:** On the *All Campaigns* list/cards, display a compact badge/tag next to each campaign showing the matched creator's name and match percentage (e.g., `Matched with [Creator Name] • 94% Fit`).

* **Creator Matching SLA & Applications Workflow:**

  * **24–48 Hour Matching SLA:** Upon campaign publication, enforce and display a **24 to 48-hour maximum** matching window after which matched creators populate in the campaign's *Applications* view (with an internal ops alert at hour 36 if matches are still pending).

  * **Single-Creator Selection Constraint:** Enforce database-level locking ensuring a brand can **only select/book one (1) creator per campaign** (and can only invite a specific creator once per campaign). Once booked, close remaining applications automatically.

  * **Applications Table/List Layout (Test Version Parity):** Use the simplified layout from the Test version displaying strictly:

    1. **Creator**

    2. **Campaign**

    3. **Fit %**

    4. **Proposal**

    5. **Status**

  * **Shortlist UX Clarity:** Add clear tooltips/helper text explaining what *"Shortlist"* does in the selection workflow.

## 7. Creators Directory & Search Filters (`/creators`)

* **Base View & Card Layout:**

  * Maintain the **Dev/Dynamisia version** layout for creator cards/profiles, enhanced with payment/rate visibility (in `EUR`, `USD`, or `GBP`), availability status (*Available Now*), and turnaround time.

  * **Saved Creators:** Ensure the *Saved Creators* bookmarking functionality and dedicated tab/filter work end-to-end.

* **Filter Sidebar Configuration (Exact Spec):**

  * **Include Filters:**

    * **Primary Language** (Keep)

    * **Niche / Category** (Keep)

    * **Equipment** (Keep — critical parameter)

    * **Creator Style** (Keep)

    * **Demo / Portfolio Sample Available** (Keep & verify filter logic)

    * **Available Now** (Boolean toggle — keep)

    * **Typical Turnaround Time:** Discrete buckets: `2 days`, `3 days`, `5 days`, `7 days`, and `7+ days`.

    * **Budget / Rate Range** (Keep — *"Budget from..."*)

    * **Track Record (Completed Campaigns):** Options for `0` (Any/New) and `1+` completed campaigns.

    * **Profile Completion Toggle:** `Profile 80%+ Complete` toggle.

    * **Age Range** (Keep)

    * **Sort By:** Default/include `Sort by Match Score`.

  * **Exclude / Remove Filters:**

    * **Remove Dialect** filter.

    * **Remove Additional Language** filter.

    * **Remove Onboarding Assignment** filter.

## 8. Content, Shipping & In-Campaign Usage Agreement (`/content`)

* **Content Tab (Test Version Parity):**

  * Mirror the simplified **Test version** layout for the *Content* tab.

  * **Assets & Usage Rights:** Keep asset previews/statuses (displaying the 2–3 second preview clip prior to Milestone 3 unlock) and *Usage Rights* clearly visible.

  * **Color-Coded Usage Terms:** Render *Usage Terms* with a distinct, dedicated badge/pill color to visually separate licensing terms from general metadata.

  * **Remove Visibility Field:** Remove the *"Who can see it"* field/column.

* **In-Campaign Usage Agreement (Simple Checkbox + Timestamped Audit Log):**

  * Generate a structured **Campaign Usage & Licensing Agreement** inside each campaign workspace populated from the campaign's brief and usage terms.

  * Use a **simple acceptance checkbox** that automatically records a **timestamped audit log** (date/time, user ID, and account/IP metadata) so both Brand and Creator have a verifiable, downloadable record of agreement without needing a complex drawing pad.

* **Shipping Tab & Two-Stage Admin DHL Workflow:**

  * Retain shipping statuses: `Awaiting Shipment`, `Shipping`, `Shipped`, and `Delivered`.

  * **Post-Selection Pickup Form & Admin DHL Quote Input:** Once a creator is selected for a `Requires Shipment = Yes` campaign, surface the pickup address/weight/dimensions form to the brand, and route those details + the product link to the Dynamisia Admin panel so the admin can enter the simulated DHL quote for Milestone 2 checkout.

## 9. Calendar, Messaging, Notifications & Insights

* **Calendar & Scheduling (`/calendar`):**

  * Refactor *"Upcoming Agenda"* into organized, categorized event blocks rather than a dense ungrouped list.

  * Enable both Brands and Creators to add custom calendar events and preparation notes.

  * Enforce validation preventing a brand from booking/inviting the same creator more than once per engagement.

* **Messaging (`/messages`):**

  * Keep the top conversation header bar with clickable links to the **Campaign**, **Creator**, and **"Ask Dynamisia for Help"**.

  * Fix and verify **inline message translation** in the top bar.

  * Fix the **microphone / audio recording** input in the message composer (including graceful browser permission handling).

* **Centralized Notification Center:**

  * Group all system alerts into categorized, priority-ordered sections (*Campaign Updates*, *Content & Draft Reviews*, *Filming Status*, *Deadlines*, *Recommended Actions*, *Billing/Funding*).

* **Insights & Analytics (`/insights`):**

  * Remove *"From Dynamisia Team"*. Keep *"Meta & Ads"* in `Pilot = true` state.

  * Associate performance metrics directly with individual video deliverables so brands can identify top-performing videos, using the social media handles configured in the Brand Profile.

## 10. Brand Settings, DynaBrain Profile, RBAC, Multi-Workspace & EU Compliance

* **Brand Profile & DynaBrain Knowledge Vault (Test Version Parity):**

  * Align structure with the **Test version**: *Identity*, *Social Links/Handles* (essential for AI matching & Insights), *Positioning*, and *Brand Files*.

  * **DynaBrain Context Repository:** Provide a dedicated space where brands upload documents, images, brand guidelines, websites, links, notes, and contacts—and view/download stored files. Index all uploaded context asynchronously so Dyna AI uses it for campaign brief generation and creator matching.

  * **Account Deletion Restriction:** Disable instant self-serve deletion requests inside active brand spaces.

* **Goals, KPIs & Budgets (Test Version Parity):**

  * Merge *Smart Goals*, *KPIs*, and *Budget Allocation* into one unified **Goals, KPIs & Budgets** view matching the **Test version** (tracking strategy, assigned people, KPIs, and budget per goal).

* **People, Agency & Role-Based Access Control (RBAC):**

  * Use the **Test version** layout and visual identity.

  * Enforce strict permission tiers:

    * **Owner:** Full access — can view all data, update brand files, manage Stripe payment methods, and **is the ONLY role permitted to approve payouts**.

    * **Admin:** Can view all data, update brand files, and **manage Stripe payment methods**, but **cannot approve payouts**.

    * **Campaign Manager:** Can view campaigns/assets and **update/upload brand files**, but **cannot delete files**, **cannot manage Stripe payment methods**, and **cannot approve payouts**.

* **Multi-Workspace Isolation (Umbrella Architecture):**

  * Allow users to create unlimited workspaces under their umbrella account.

  * Enforce **strict database tenant isolation** per workspace: Brand Profile assets, DynaBrain AI embeddings, campaigns, default currency (`EUR`/`USD`/`GBP`), and Stripe payment methods are completely isolated per workspace (acting like independent brands under one umbrella login).

* **Budgets, Payouts & EU Financial Validation:**

  * **Interactive Saved Payment Methods:** Make *Saved Payment Methods* clickable/editable so Owners and Admins can add, edit, or remove Stripe payment methods (Cards, Apple Pay, PayPal).

  * **EU VAT & VIES Validation (*Billing & Invoices*):** Use the **Test version** layout for *Billing*, *VAT Registration*, and *Split Invoices* (with *Milestones* removed). Implement VAT number format/VIES validation so split invoices accurately calculate local VAT vs. EU reverse-charge across `EUR`, `USD`, and `GBP` transactions.

  * **IBAN & Creator 72-Hour Stripe Connect Onboarding:**

    * Validate IBAN checksums on input for both Brands and Creators.

    * **Creator 72-Hour Onboarding Window:** Creators have **72 hours (3 days)** during onboarding to complete their Stripe Connect setup (IBAN, card/Mastercard, and payout details). If incomplete after 72 hours, **creators can still browse the platform, but are blocked from applying to campaigns or accepting/completing bookings** until Stripe Connect and payout/IBAN setup are finished.

* **Account Settings & Policies:**

  * **Account Settings (Test Version Parity):** Include *Current Password* update, *Two-Factor Authentication (2FA)*, *Active Sessions*, *My Support Requests*, *Categorized Notification Preferences*, and *Create Another Workspace*.

  * **Policies Page:** Expand legal/platform policies and **remove the white background card container** so text renders cleanly on the base layout.

## 11. Empty States, Responsiveness & Pre-Launch QA

* **First-Time Brand Onboarding Empty States:**

  * Replace blank boxes/zero-data errors across all dashboard widgets (*Active Campaigns*, *Approved Creators*, *Saved Creators*, *Insights*) with intentional onboarding empty states featuring clear primary CTAs: *"Set up your Brand Profile & DynaBrain"*, *"Add social handles"*, and *"Launch your campaign in 2 minutes"*.

* **Mobile & Tablet Responsiveness:**

  * Verify that all Test-version tables (*Applications*, *Content*, *Billing & Invoices*) and the interactive *Brief Qualifier Quiz* stack cleanly on mobile and tablet viewports without horizontal overflow.

* **Mandatory Pre-Launch End-to-End Staging Smoke Test:**

  * Require your developer to execute and record one complete end-to-end test in Stripe Test Mode (testing `EUR`, `USD`, and `GBP`) before launch:

    1. *Brand Sign-up & Workspace Creation*

    2. *Brand Profile & DynaBrain File Upload*

    3. *Brief Qualifier Quiz (`Requires Shipment = Yes` + Product Link) → Dyna AI Brief Generation*

    4. *Milestone 1 (1/3 Budget) + €20 Fee Stripe Payment → Pushed to Dynamisia Admin Dashboard*

    5. *Admin Accepts Shipment Campaign → Creator Selected → Brand Enters Pickup Address & Weight/Dimensions → Admin Enters Manual DHL Quote*

    6. *Milestone 2 Charge (1/3 Budget + Admin DHL Quote)*

    7. *Creator Uploads Deliverable → Backend Generates 2–3s Preview Clip*

    8. *Brand Views 2–3s Preview → Checks Usage Agreement + Clicks "Approve & Unlock" → Milestone 3 Charge (1/3 Budget) → Full Download Unlocked + Immediate Escrow Payout Release\
       *\
       Dynamisia — Final End-to-End Technical Specification

       Here is the complete, full end-to-end technical specification for your developer in detailed bullet points—combining every requirement, clarification, edge case, shipping workflow, pricing/payout rule, role permission, and fallback from your review notes and follow-ups.

       ## 1. Global Navigation, Routing & Design System Parity

       * **Test Version Parity**

         * Align UI design, layout structure, typography (font family, font sizes, hierarchy), colors, and interactive behaviors with the **test version** across core modules.

         * Ensure icon motion/animations are identical to the **test version**.

         * Increase the top navigation menu size to match the **test version**.

         * Replace the **Dynamisia guide** icon with the **help** icon from the **test version**.

       * **Routing & Navigation Behavior**

         * When inside **Home**, clicking the home trigger must route to **Home** (within the app), **not** kick the user out to the public landing page.

         * When inside **My Campaigns**, clicking the back/parent navigation trigger must route to **Home**.

       * **Visual Restraint & Palette**

         * Replace overly intense/clashing colors with Dynamisia brand palette colors or attenuated tones (e.g., soften/attenuate intense yellow states; replace peach card backgrounds with blue where specified; remove unnecessary white card backing on Policies/Terms).

         * Reduce copy density and visual clutter across cards and views so information is concise, scannable, and non-overwhelming.

       ## 2. Homepage & Home Modules

       * **Header, Badges & Cards**

         * Style **bubble cards** in blue like the **test version**.

         * Remove the **"Approved"** tag next to the user's name at the top.

         * Fix positioning of the **review/info icon** (currently overlapping the top of the bubble) and review/clean up bold review text (remove unnecessary review text/elements as marked).

         * Remove the **Dyna stars -> open wallet** action/card behavior completely (do **not** open the wallet from the Dyna stars card).

       * **"For You" & Challenges**

         * Reduce copy length in the **For You** section; remove **Dyna AI** cards inside the feed while keeping the **Dyna AI** element on the side.

         * Make **Challenges** cards simpler, shorter, and more objective.

         * Display **Current Challenges** more compactly so they fit cleanly without clutter, and align challenge check/interaction patterns with the **Grow** icon style.

         * Keep **Dyna Daily Suggestions** strictly inside **Notifications** (remove them from the Homepage).

       * **Profile Completion Indicator**

         * Match the **test version** colors for the profile completion progress bar, and support a progress bar or graph visualization for profile completion status.

       * **Notifications & "Upcoming" Card**

         * Keep notifications accessible at the top / **Notifications** page rather than embedded on the Homepage.

         * Keep the **Upcoming** card in a more discreet state, routing detailed event/reminder information into **Notifications**.

         * In the **Upcoming** tab/view, when a user clicks a card, highlight the state behind/around the box in **blue** (matching the **test version**) with accurate icons and an attenuated yellow tone where applicable.

       * **Relevant Opportunities Cards (Home/Feed)**

         * Display **net income / net payout** only (remove gross/brute figures and step/slash counters like `1/2/3` or `1/3`, `2/3`, `3/3`).

         * Remove non-essential fields on these cards: **Equipment**, **Social capabilities**, **Funding**, **Exclusivity**, and **"You receive"** labels.

         * Replace **"Requirements you meet"** with the exact **test version** phrasing (**"Why it matches you"**) accompanied by a **match percentage**.

         * For **Skill level** on cards, instead of showing only `3 stars / Pro`, display the full 1-to-5 star scale/representation (all 1–5 stars shown, with active level indicated).

       ## 3. Opportunities, Briefs, Applications & Invitations

       * **Opportunities & Brief View**

         * Match the **test version** design, font styles/sizes, colors, and layout structure on the **Opportunities** page and inside every **Brief**.

         * Display brief details cleanly without cramming excessive secondary blocks; ensure users can view the full brief cleanly (side-by-side/accessible full brief content below without hidden truncation).

         * Keep **Brief** and **Overview** together in the main brief view, along with **Usage rights**, **Delivery schedule**, **Requirements**, **Your fit**, and the action/inbox block (**Read the brief**, **Interested / Accept brief**).

         * Keep **Payment** and **Messages** on separate tabs alongside the brief/overview.

         * Preserve **Dyna's suggestions** ("Diana's suggestions" in notes) and top-level visibility such as **Saved brief** matching the **test version**.

       * **Applications & Invitations**

         * Match the **test version** layout, structure, and formatting for both **Applications** and **Invitations**.

         * Surface **Invitations** as **Notifications** as well.

       ## 4. My Campaigns & Campaign Workspace

       * **Campaign List & Statuses**

         * Replicate the **test version** visual design, structure, colors, and functionality for **My Campaigns** to keep the workflow straightforward.

         * Use a lighter yellow from the Dynamisia brand palette (attenuated, not harsh/intense) for the **"Submitted for review"** tag.

         * Remove step fractions (`1/3`, `2/3`, `3/3`), keeping the **progress bar** and remaining time indicator (e.g., `"6 days left"`).

         * Show **only the net amount** the creator receives (e.g., `306` instead of showing gross `360` + net `306`).

       * **Campaign Detail, Messaging & Dictation**

         * Keep per-campaign/per-brief **Messages** threads, and include **Open campaign** and **Submit for review** actions.

         * Label the section cleanly as **Messages** with message threads; remove the extra top bubble where noted.

         * **Contact Redaction & Back-Office Flagging:**

           * Keep the surrounding message visible and replace only detected contact details (including emoji-wrapped contact details) with `"Contact hidden"`.

           * Detect across variations including: standard & spaced phone numbers, `+` country-code numbers, numbers written in letters/words, handles (`@username` / social handles), WhatsApp links/URLs, emails, and concatenated/obfuscated run-on words connected to `gmail`, `hotmail`, `icloud`, or mixed domains/text.

           * Log/flag each redaction to the **server / back office** with: **Thread / Campaign Thread ID**, **Sender ID**, **Receiver ID**, **Campaign ID**, **Brand ID/reference**, **Timestamp**, **Full message text**, and **Flagged text**.

         * **Translation:** Fix the broken **Translate** action in messages so clicking translate on a message actually translates the text.

         * **Ask Dyna & Browser Dictation:** Keep **Open Ask Dyna** and make **browser microphone dictation** functional so users can dictate into the input.

         * **Live Sync & File Attachments:** Support **Live sync** and campaign/brand communication context (e.g., *"Talk to brands about your campaigns and live sync"*), placing campaign/open-campaign controls prominently at the top where indicated, and enable **file uploads/attachments**.

       ## 5. Grow, Goals, Studio & Community Tabs

       * **Grow Tab (Stars, Challenges, Academy)**

         * Preserve the **Grow** aesthetic and **Pro Stars** visual consistency.

         * Provide **back-office** functionality to **view stars**, **delegate stars**, and **create challenges**.

         * Remove extraneous text/elements such as **Short skills** / unnecessary challenge copy where marked.

         * Keep **Academy** marked as **Coming soon** (do not expose unfinished Academy functionality).

         * Keep **Challenges** aligned with the **test version** aesthetic, including filters/switches such as **Skill**, **Format**, **Creativity**, **Monthly**, and **Niche switch**.

       * **Goals Tab**

         * Remove the **"Automatically share your goals with Dynamisia"** toggle.

         * Match the **test version** visual structure with **graphs**, goal tracking, **KPIs**, and support for **checklists** inside goals.

       * **Studio Tab**

         * Keep **Studio** as **Coming soon** (MVP/demo scope only), exposing minimal details/information to avoid early competitor visibility.

       * **Community Tab**

         * Increase spacing between cards and text so cards do not feel cramped against surrounding copy.

         * Enable users to create **polls** (with voting), **questions**, **ideas**, **hashtags**, and **keywords** (helpful for discovery and SEO).

         * Add structured post context options (such as where to post, context/type like **hooks** and **scripts**, **general briefs**, and topic/niche groupings such as **General**, **Tech**, **Beauty & Skincare**, **Travel**), applying consistent categories across **Discussions** as well.

         * Allow creators to **create their own public groups** and manage member acceptance.

         * Enforce **back-office review/permission** when users attempt to share **links**, and display **Community Guidelines**.

         * Keep **Creator Shop / Purchases** as **Coming soon**.

       ## 6. Insights (Formerly "My Stats"), Calendar & Support

       * **Insights (Renamed from "My Stats")**

         * Rename the **"My Stats"** tab to **Insights**.

         * Add a **custom date/time range selector** so creators can view performance over a custom timeframe of their choice.

         * Change the **Product Launch Walkthrough** progress bar color from orange to a **Dynamisia brand palette** color.

       * **Calendar Tab**

         * Keep the working calendar structure, and allow creators to **create/write their own notes** inside calendar entries/views.

         * Use a **blue** background behind note/entry cards instead of **peach**, and support a **custom preparation time** block/setting.

         * Consolidate event/category markers—**Deadline**, **Delivery**, **Revision**, **Brand review**, **Payout and funding**, **Onboarding and profile**, **Challenge**, and **Community event**—with clear icons in a more concentrated, non-confusing layout.

       * **My Support & Policies**

         * In **My Support**, include **Subject** and **Page / Location where the problem occurs** fields (prioritizing subject and page context rather than complex priority controls).

         * Keep **Policies & Terms** matching the **test version** design without adding a white card background behind it.

       ## 7. Wallet, Notifications Center, Profile & Portfolio

       * **Wallet Tab**

         * Simplify the **Wallet** layout to match the **test version** cleanliness and avoid information overload.

         * Show **net figures** only (current **balance**, **earned so far / until now**, and **expected** amount aligned with **Home** and activity), without exposing gross figures.

         * Enable **CSV export** outputting **only the exact net figure** (alongside applicable fields like campaign/date/status), with **no gross amount column** ever included in exported files, including when/if goal targets are met.

         * Include a dedicated card showing how many **Dyna stars** ("dinosaurs" in voice-to-text transcription) the user has.

         * Keep **Shop sales** and **Ask Dinah** as **Coming soon** until verified/ready with the developer.

       * **Notifications Center**

         * Build a richer, visually organized notification center using **distinct colors**, **priority/visual hierarchy**, and **structured columns/sections**—for example, separate columns/views for **Messages**, **Brand updates**, and **Payments**.

         * Keep notification items concise (a **short headline** in the notification list so users click through to inspect details, rather than dumping full bodies inside the list).

       * **Profile, Portfolio, Reviews & Account Settings**

         * **Account Settings:** Expand **Language** (beyond English) and **Display currency** options; keep **Passwords** and **Two-Factor Authentication (2FA)**; make **Notifications / Browser push alerts** functional when enabled.

         * **Privacy & Data (GDPR):** Under Activity/Privacy, replace direct **"Download my data"** download behavior with a **data request** flow, and ensure **account deletion** handles user data in a **GDPR-compliant** manner.

         * **Shared Documents & Context:** Add a section on **Profile** where creators can view all **documents they have shared** and upload additional documents to provide context for better matching.

         * **Brand Reviews of Creators:** Support **brand feedback/reviews** on creator profiles after completed deliverables, keeping the layout clean and concise.

         * **Usage Rights:** Keep **Profile and usage rights** and **Active sessions**, and isolate **Usage rights** into its own tab or compact dedicated section so users aren't overwhelmed by dense text.

         * **My Portfolio:** Built for **creators** to manage how they showcase work to brands (remove **"View as brand"**). Keep it simple without two lines of extra text, format clutter, or **duration** fields; include **add sample** using a single icon (**Upload** or **Plus**, not both), **relevant capabilities**, a **"I have permission to share this sample"** confirmation, **short description**, **language**, **niche**, and **content format**.

         * **Onboarding Assessment (48h):** Keep the **48-hour practice/onboarding assessment** visible in the same visual/text structure as the **test version** as a **read-only view** (viewable, not interactive/completable yet).

         * **Your Purchases:** Keep as **Coming soon**.

       ## 8. Shipping Management & Brand Campaign Shipping Fees

       * **Brand Campaign Creation Fees (Campaign Fee + Shipping Fee)**

         * When a brand creates a campaign, they pay the **€20 campaign fee**, **plus** if a product is to be shipped, they must also pay the **shipment fee** upfront at campaign creation (shipping cost is paid by the brand and is **not** covered by Dynamisia's standard service fee).

       * **Shipping Ownership & Address Privacy**

         * **Dynamisia** handles/coordinates shipping (including working with **DHL partners** to ship products to creators).

         * **Creator addresses stay private from brands:** Only **Dynamisia** (authorized back-office/fulfillment) has visibility into the creator's shipping address—brands do **not** see the creator's shipping address.

       * **Creator Side**

         * When accepting a campaign/brief that involves shipping, the creator must **accept/toggle** shipping to their address and **enter/confirm their shipping address** before products are shipped.

         * Creators can view their shipping status, **tracking link/code** once shared by Dynamisia, and receive **messages/notifications** in shipping when Dynamisia needs to contact them.

       * **Brand Side**

         * Brands provide/confirm their product/dispatch origin address or details and pay the shipment fee when creating a campaign requiring shipping.

         * Brands can view shipping progress/status (**Pending**, **Shipped**, **Delivered**, **Issue**) without seeing creator address details.

         * When a shipment has an **Issue**, the **brand must NOT be notified automatically**—brand notification is **gated/held until Back Office / Dynamisia approves** notifying the brand.

       * **Back Office**

         * Back-office users manage shipments end-to-end: view creator shipping addresses and brand dispatch details, coordinate **DHL** partner shipping, enter/update and **share the tracking link/code**, update statuses (**Pending**, **Shipped**, **Delivered**, **Issue**), and contact **DHL / the shipping carrier** or **message/notify the creator** when an issue occurs.

         * When a shipment is flagged/marked as **Issue**, **automatically alert/flag the Back Office** immediately, allow messaging/notifying the **creator**, and require **Back Office / Dynamisia approval** before notifying the **brand**.

       ## 9. Net Payout Math, States, Gating, Responsive Behavior & Back-Office Ops

       * **Net Payout Formula & Rounding**

         * Apply a **15% Dynamisia commission** on the gross payout:

           $$
           \text{Net Payout} = \text{Gross} \times (1 - 0.15) = \text{Gross} \times 0.85
           $$

         * Keep exact whole-number results as-is (e.g., gross `100` minus 15% = `85` stays `85`), and round decimals to the **nearest whole number** where non-integer values occur (confirming the exact whole-number net figure across **Home** cards, **My Campaigns**, **Wallet**, and **Wallet CSV exports**, with no gross figures shown).

       * **Empty States ("Starting from Zero")**

         * When a user has **no campaigns**, prompt/guide them to complete their **profile information** and build their **portfolio** so their profile is set up.

         * When starting from zero with **no portfolio, no custom notes, no campaigns, or no prior items**, creators can still browse/apply to opportunities in **Opportunities** or get matched based on their **profile information**.

         * Provide clean empty states across all other modules (**Portfolio**, **Custom notes**, **Reviews**, **Notifications**, **Insights**, **Goals**, **Shared documents**, **Shipping**, and **Wallet**).

       * **Error Handling & Back-Office Alerting**

         * When a request fails, trigger a **back-office notification** and configure alert routing to **WhatsApp**, **SMS**, and **phone** (with configurable destination numbers/endpoints to be plugged in once finalized).

         * Show a clean UI error state without exposing raw technical errors.

       * **Browser Microphone Dictation Fallbacks**

         * In **Ask Dyna**, if browser speech recognition / microphone dictation is unavailable or unsupported on the current screen/display/browser/device, display a clear message stating that **the microphone is not able to process in this display/screen**.

       * **Mobile / Responsive & Modal Behavior**

         * Ensure **side-by-side brief views**, **multi-column notification sections**, **calendar note/prep-time inputs**, **shipping views**, and **modals** are responsive across mobile and every screen size without layout breakage or overflow.

       * **"Coming Soon" Gating & Direct Route Handling**

         * Keep **Academy**, **Studio**, **Creator Shop / Purchases**, and any unready **Ask Dinah** / **48-hour assessment** items non-clickable/non-submittable where gated.

         * If a user navigates directly to a "Coming soon" route (such as Studio, Academy, or Shop), render a **styled "Coming Soon" screen** with a **button back to Home**.

       * **Back-Office Roles & Permissions**

         * Support role definitions for **Super Admin**, **Founder**, **Ops**, **Moderation**, and a dedicated **Stars Admin** role (with **Super Admin** also having full access including stars).

         * For initial launch/handoff: configure **you**, **your co-founder/partner**, and **the developer** as **Super Admin** (with the remaining roles mapped to your team as needed), and enforce permission checks on **star delegation**, **challenge creation**, **community link approvals**, **shipping oversight & brand issue-notification approval**, and **permission/role delegation**.