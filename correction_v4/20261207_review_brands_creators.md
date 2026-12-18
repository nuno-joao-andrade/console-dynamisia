# Dynamisia — Master Developer Specification (Final Product Revision)

Everything else on the platform is considered working; only the items below require implementation, updates, or fixes.

---

## 1. Creator Side — Opportunities, Briefs, Payouts, Diary & Profile

* **Opportunity Brief Visibility & Layout Parity:**
  * Inside an opportunity view (where sections/tabs include **Brief**, **Overview**, **Payments**, and **Messages**), display the full campaign brief with clear visual distinction—matching the layout, structure, and completeness of the test version.
  * Audit campaign creation/assignment data bindings so the brief never disappears or renders blank (including resolving the missing-brief issue observed in test campaigns such as `"donut ice"`).
* **Payments Breakdown Simplification:**
  * In the opportunity **Payments** tab, **remove** the **Production Fee** line item and any confusing fee sub-breakdowns.
  * Display **Net Payout** as the primary metric, accompanied by a clean payout visualization so creators clearly see what they will earn.
* **Creator Home / Dashboard Cards & Navigation:**
  * Make dashboard metric cards clickable so clicking a card navigates directly to its corresponding operational view (e.g., clicking **Balance** opens **Wallet**).
  * Frame creator home metrics around work progress and operational status rather than pure money/sales framing—e.g., **Balance** (links to Wallet), **Campaigns Done**, **Expected** (payout/deliverable status), and **Active Campaigns** progress—so the platform feels like a workflow and problem-solving workspace rather than a storefront.
  * Retain **"Coming Soon"** placeholders/badges in their current style for upcoming modules.
* **Creator Goals & KPIs:**
  * Provide a clear entry point on the creator side to create and manage KPIs, matching the test version's capabilities.
  * Allow creators to define custom metrics/goals, log/pinpoint/adjust progress, and visualize performance over time.
* **Creator Diary ("The Creator Brain" — Account / Near Portfolio):**
  * Add a **Diary** section/tab under **Account** near **Portfolio**, acting as a creative workspace / "second brain" where creators can explore ideas, customize colors, design/arrange visual elements, write notes, add post-it style notes, and create **calendar alerts** connected to the platform calendar.
  * **Calendar Alert Sync:** Specify that alerts created from the Diary sync with the **Dynamisia Calendar** (compatible with left-sidebar event filters such as *Deadline*, *Onboarding and Profile*, or custom reminders), supporting due dates/times and completion/status updates.
  * **Supported Content & Maximum Media Allowance:** Support links, text notes, post-its, images (**PNG**, **JPEG**, **WebP**, screenshots), documents (**PDF**), videos (**MP4**, screen recordings), audio files, and other media formats—configured with **as high upload limits as technically feasible** across file types so creators have rich material to work with and measure.
  * **Strict Privacy, Handle Protection & UGC Guidelines:** The Creator Diary is **strictly private to the creator** by default and **cannot be directly attached or promoted into campaign submissions**. If a creator wants to share anything with a brand, they must share it in the **message thread** in a way that does **not** expose personal social handles/identities (preserving UGC creator workflow separation from influencer marketing, aligned with **Dynamisia** guidelines). Include a gentle reminder or check before sending in brand threads so creators do not accidentally leak personal handles/identities when sharing UGC-focused notes or links.
* **Creator Social Media Platforms:**
  * Allow creators to add handles/accounts for all major social platforms (**TikTok**, **Instagram**, **YouTube**, **LinkedIn**, **X**, **BlueSky**, **Pinterest**, and additional/custom platforms).
  * Store these in a structured model capable of tracking content output, cross-platform performance, and creator-owned/sponsored channels (and extensible for future product sales/attribution tracking).

---

## 2. Brand Side — Campaigns, Pricing, Brain, Socials & Billing/Errors

* **Campaign Creation — Multi-Objective & Brief Persistence:**
  * Allow brands to select **one or multiple campaign objectives** when creating a campaign (e.g., *Organic Social Growth* and *Product Awareness* together, or a single objective).
  * Store selected objectives as a multi-value/array field and display all selected objectives on campaign detail/summary screens.
  * Guarantee that the campaign brief is saved and displayed reliably after creation and when reopening the campaign.
* **Multi-Creator Pricing / Fee Logic (At Campaign Creation):**
  * Set creator-count pricing during campaign creation (not mid-campaign):
    * Default/base selection: **1 creator** = **€20** base fee.
    * Additional creators (`N > 1`): **+€15 per additional creator** (e.g., `€20 + €15 × (N - 1)`).
  * Display the calculated total clearly during campaign setup and enforce it on the backend.
  * **Tax / EIN Note:** Company operations are US-based (even with team/operations in Lisbon and pricing in €); keep tax/VAT calculation deferred/placeholder until the **EIN** is configured—do not hardcode EU/Portugal IVA rules prematurely.
* **Payments & Funding + Flexible Direct Payment / Default Method:**
  * Keep **Payments & Funding** accessible on the brand side while supporting **automatic/direct payment** using the brand's chosen default payment method—whether a **bank account** or **card**—rather than restricting direct debit to bank accounts alone.
  * Surface upcoming/required payment notifications in the **Notification Center** (and dashboard payment prompts when action is needed) while keeping routine direct payments smooth and low-friction.
* **Brand Brain (Navigation, Measurement, Ideation & Categorized Data):**
  * Build/refine a **Brand Brain** workspace enabling brands to navigate, review/accept items, measure performance, generate/organize ideas, and view **brand data organized into structured columns** (e.g., *Idea / Concept*, *Category / Niche*, *Status — Pending / Accepted / In Review*, *Metrics / Performance*, and *Notes / Next Steps*, with support for sorting/filtering and optional column customization).
  * Ensure accepting an item inside the Brand Brain triggers a real state transition (such as moving an item from *Review* to *Accepted* / *Ready for Campaign*) rather than only changing a visual badge.
* **Brand Goals & KPIs:**
  * Make brand **Goals & KPIs** visual and interactive, including a **checklist** to track goals, deliverables, and performance.
* **Brand Social Media Handles:**
  * Enable brands to add/upload handles across platforms (**Instagram**, **LinkedIn**, **X**, **BlueSky**, **Pinterest**, etc.) for performance measurement and reporting.
* **HTTP 403 Error Resolution & Cross-Role Session Guards:**
  * Investigate and fix **HTTP 403 Forbidden** errors across endpoints and views (including billing/payments, campaigns, and role transitions).
  * Ensure role guards and auth tokens refresh cleanly when switching roles (e.g., creator ↔ brand) or when **admin/staff** previews views, preventing stale permissions from causing HTTP 403 errors.

---

## 3. Communities — Groups, Search, Niches, Categories & Moderation

* **Public & Private Creator Groups + Admin/Staff Access:**
  * Support **public creator groups** and **private creator groups** (e.g., location-based like *Lisbon UGC* or topic/craft-based groups).
  * Allow creation of multiple groups and grant **Dynamisia admin and staff** full access across groups.
* **Private Group Join / Invite Flow & Screening Question:**
  * Support joining private groups via **invite link** or **request-to-join**.
  * If someone clicks an external invite link, route them to register/sign in on **Dynamisia** as a creator first.
  * Allow the **group creator/organizer** (or **staff** if the organizer is unavailable) to **approve or decline** join requests, including an optional **simple screening question/quiz** (e.g., *"Why do you want to join?"*) configured by the group creator.
* **Search, Broad Niches, Sub-Categories & Keywords/Hashtags:**
  * Provide a **search bar** and filters across groups and community posts.
  * Place **broad niche topics** at the top/primary level (e.g., *Tech*, *Beauty & Skincare*, *Travel*, *Fitness*, *Retail*, *Cosmetics*, *Fashion*, etc.).
  * Keep **categories** secondary/sub-level (or removable/collapsible) and allow filtering/searching across **both niches and categories**, plus **keywords** and **hashtags** inside public community posts.
* **Post & Comment Reporting:**
  * Add a lightweight **Report** action on public community **posts** and **comments** so users can flag issues even where staff has full moderation oversight.

---

## 4. Global UX, Messaging, Notifications, Files, Calendar, MCP & QA

* **Temporary Action Notifications:**
  * Make action notifications (such as declining or approving an invitation) **temporary / auto-dismissing** rather than sticky banners that stay visible while navigating to other pages.
* **Greetings & Tone:**
  * Replace time-specific greetings like *"Good morning"* with time-neutral greetings—e.g., **Hi** for creators and **Hello** (e.g., *"Hello, Martha"*) for brands.
* **Messaging Thread — Translation, Original Toggle, Voice Input & Attachments:**
  * **Remove** the broken *"writing in my language"* control/prompt.
  * **Multi-language on-demand translation:** Allow users to translate messages into **multiple languages** (not only Portuguese), with a one-click **"Show original"** toggle on translated messages.
  * **Microphone / Voice input:** Fix the microphone button and handle **browser/device microphone permissions** explicitly:
    * Trigger the browser permission prompt when clicked so the user explicitly allows microphone access while speaking and sees an active listening state.
    * If denied or not yet granted, display a clear prompt (e.g., *"You need to allow microphone access in your browser first"*).
    * If unsupported by the user's device/browser or declined, disable/handle gracefully with clear feedback.
  * **Standardize "Attach file" button:** Use consistent **"Attach file"** labeling and behavior across messaging and upload touchpoints.
* **Unified Design-System File Uploader:**
  * Replace raw/OS-default file open/download controls with a unified upload component styled with **Dynamisia's design system colors, typography, and states**.
* **Calendar — Left Sidebar Event Filters:**
  * Move event type filters out of the top bar into a **left-side panel** with selectable filters for all categories:
    * **Deadline**
    * **Delivery**
    * **Revision**
    * **Brand Review**
    * **Payout and Funding**
    * **Onboarding and Profile**
    * **Challenge**
    * **Community Events**
* **MCP (Model Context Protocol) Integration:**
  * Expose a **Dynamisia MCP server/integration** compatible with MCP clients (such as **Claude** and other MCP hosts) so authorized workflows/tools can read/create/manage supported platform items and connect external tools such as **Canva** into creative/content workflows.
  * Enforce **scoped per-user authentication, role/privacy boundaries** (protecting private Creator Diary items and role-restricted records), and **clear tool names + structured error responses** (avoiding raw stack traces or generic 403 leaks) so chained actions across **Dynamisia** and **Canva** execute reliably.
* **Pre-Launch Regression Testing:**
  * Because everything else on the platform is considered working, run a targeted regression/smoke test on core flows (authentication, campaign lifecycle, messaging delivery, and profile saving) after deploying these revisions to confirm zero regressions on final review.

---

### How to Set Up & Connect the MCP (Quick Developer Guide)

1. **Expose MCP Tools & Resources:** Implement an MCP server (via stdio or Streamable HTTP/SSE using the official MCP SDK) exposing scoped, authenticated tools/resources for **Dynamisia** (e.g., listing/creating/updating diary/brain items, reading campaign briefs/KPIs/community items, or triggering calendar reminders)—enforcing strict user auth, role scopes, and diary privacy rules.
2. **Connect External Tools (Like Canva):** Configure the MCP host (e.g., Claude Desktop / MCP client) with both the **Dynamisia MCP server** and a **Canva MCP connector/integration** so assets/designs created or pulled via Canva can be brought into the user's workflow seamlessly.
3. **Test End-to-End:** Verify authentication, error handling (no raw 403 leaks), rate limits, and write permissions before enabling production access.