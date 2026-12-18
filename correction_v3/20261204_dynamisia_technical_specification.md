# Dynamisia — Final End-to-End Technical Specification

Here is the complete, full end-to-end technical specification for your developer in detailed bullet points—combining every requirement, clarification, edge case, shipping workflow, pricing/payout rule, role permission, and fallback from your review notes and follow-ups.

---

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

---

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

---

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

---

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

---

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

---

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

---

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

---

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

---

## 9. Net Payout Math, States, Gating, Responsive Behavior & Back-Office Ops
* **Net Payout Formula & Rounding**
  * Apply a **15% Dynamisia commission** on the gross payout:
    $$\text{Net Payout} = \text{Gross} \times (1 - 0.15) = \text{Gross} \times 0.85$$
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