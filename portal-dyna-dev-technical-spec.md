# Dynamisia (portal-dyna-dev): Technical Specification

**Version:** 1.7 (aligned with `correction_v5/20261207part2.md` & `correction_v4/20261207_review_brands_creators.md` dated 7 Dec 2026, `corrections_v3` dated 4 Dec 2026, `corrections_v2/dynamisia-product-spec_v2.1.md`, `corrections_v2/dynamisia_back_office_spec_v2.7.md`, 530-metric catalogue, `frontend_mock/index.html` v16, and `infra/`)
**Date:** 7 December 2026 (v1.6: 7 December 2026; v1.5: 4 December 2026; v1.4: 2 December 2026; v1.3: 2 December 2026; v1.2: 27 November 2026; v1.1: 26 November 2026; v1.0: 22 November 2026)
**Companion to:** `correction_v5/20261207part2.md`, `correction_v4/20261207_review_brands_creators.md`, `docs/mcp-setup.md`, `portal-dyna-dev-data-structures.md` v1.7, and `portal-dyna-dev-backoffice-technical-spec.md` v1.5.
**Precedence:** `correction_v5` (7 Dec 2026) > `correction_v4` (7 Dec 2026) > `corrections_v3` (4 Dec 2026) > founder decisions `D-01..D-67` & `FD-24..FD-36` > `dynamisia-product-spec_v2.1.md` & `dynamisia_back_office_spec_v2.7.md` > `frontend_mock/index.html`. Where this document extends them with stack-specific rules, the item is listed in section 17.
**Requirement language:** MUST / SHOULD / MAY as in the product spec (0.2). IDs use the prefix `TEC-`.

### Changes in v1.7 (7 December 2026: `correction_v5` Final Pre-Launch Polish, Messaging/WAF 403 Fix, Virtual Notebook, KPI Ingestion & Campaign-to-Opportunities Visibility + Migration `000015`)

| Area | Update in v1.7 | Sections |
|---|---|---|
| Messaging Thread Auto-Scroll, Compact Attachments & Translation `HTTP 403` Resolution (`CanopyPrimitives.tsx`, `canopy.css`, `v3_routes.rs`, `60-edge-lb-and-armor.sh`) | Built reusable `<MessageThreadList />` (used across Brand Messages, Creator Messages, and Job Messages) enforcing flex composer clearance, automatic scroll-to-bottom on load/send/incoming message, non-intrusive manual scroll-up detection, and a `"Jump to latest"` button. Built `<CompactAttachmentChip />` constraining message attachment previews to compact 32×32 thumbnail/badge chips (`max-width: 260px`) with click-to-view/download. Resolved the live `HTTP 403` on `POST /api/v1/messages/translate` traced to Cloud Armor `owasp-crs-v030301-id933161-php` firing on natural-language parentheses in pure-Rust API payloads (`php-v33-stable` tuned to sensitivity 1 with `id933161`/`id933160`/`id933151` opt-out while keeping PHP webshell detection active), unified translation endpoints with graceful inline error feedback, and added on-demand Brand Brief translation. | `3.2`, `4.2`, `7.4` |
| Creator Navigation (`plant` Icon, Ordered Sub-Tabs, Top-Nav Diary), KPI Ingestion, Virtual Notebook & Instagram CRUD/Enrichment (`CustomerApp.tsx`, `CreatorWorkspace.tsx`, `CanopyIcons.tsx`, `v4_routes.rs`) | Added `plant` SVG icon for Creator Growth Center and `book` icon for top-nav **Diary** button; standardized top-bar button alignment/focus/hover/active/selected parity matching Notifications; reordered Growth Center sub-nav strictly to `Overview` -> `Goals` -> `Diary` -> `Challenges` -> visually grouped `.subnav-group` (`Academy` + `Studio`). Replaced vague `"Update progress"` controls with explicit **Log metric reading** (unit, date, note, timestamped history, recent delta), editable KPI notes, educational KPI guide, and **Creator Performance Data Ingestion** (`GET /api/v1/creator/performance`, `POST /api/v1/creator/performance/ingest` parsing CSV/JSON & auto-syncing matching KPIs). Added **Virtual Notebook View** (two-page open-book spread with spine & page navigation) alongside Card View in Creator Diary, persisted 5-preset aesthetic themes (`PUT /api/v1/creator/diary/theme`), rich block filtering (`screenshot`, `post_it`, `link`, media, calendar alerts), and interactive Canva/MCP import (`callMcpTool`). Fixed Instagram handle removal (both `DELETE /api/v1/creator/social-accounts/:id` and `clear_private_social: true` on legacy profile socials), added inline edit (`PATCH`), auto-linked Instagram handles directly to `https://www.instagram.com/<handle>/`, added safe public profile enrichment (`POST /api/v1/creator/social-accounts/:id/enrich`), and consolidated Community group creation into a single `"Create a group"` flow with owner privacy toggle (`PATCH /api/v1/creator/community/groups/:group_id`). | `3.2`, `7.4`, `7.5` |
| Brand Brain Redesign, High-Contrast Charts, Dynamic Badge Counts & Campaign-to-Opportunities Pipeline (`BrandAgencyWorkspace.tsx`, `CustomerApp.tsx`, `api/src/lib.rs`, `brand_agency_routes.rs`, Migration `000015`) | Refactored Brand Brain into a low-density scannable dashboard (`.brain-shell` with Concept Pipeline funnel, Niche distribution bar chart, Connected Channels donut, and default concept Cards view + Table toggle) with a collapsible side input drawer (`.brain-drawer`) hosting item creation and live Canva/MCP v1 import. Introduced high-contrast `CHART_PALETTE` across all SVG charts and audited Brand Brief completeness. Fixed inflated Brand top-nav badge counts (deduplicating stale `'sent'` `campaign_invitations` in migration `000015` + idempotent invite guard in `brand_agency_routes.rs`, and binding `Creators` badge to live approved directory count, `Campaigns` to active campaigns, and `Content` to reviewable deliverables + active shipping). Fixed Brand campaign publishing -> Creator Opportunities visibility by updating `publish_campaign` to transition public/managed campaigns directly to `'open_for_applications'` (setting `feature_campaign_review = false` and promoting stuck `'pending_dynamisia_review'` campaigns live in migration `000015`, adding one-click `"Publish live to Creators"` on draft/pending Brand campaigns, and querying `status IN ('open_for_applications','active','live')` in Creator Opportunities & apply endpoints). | `3.2`, `7.4`, `7.5`, `9.1` |

### Changes in v1.6 (7 December 2026: `correction_v4` Final Product Revision, MCP Server & Migration `000014`)

| Area | Update in v1.6 | Sections |
|---|---|---|
| Brand Campaigns, Multi-Objective, Multi-Creator Pricing, Brief Persistence & Brand Brain (`BrandAgencyWorkspace.tsx`, `api/src/v4_routes.rs`, `lib.rs`) | Added multi-objective selection (`campaigns.objectives TEXT[]`) displayed across campaign cards and detail screens, enforced the multi-creator campaign fee formula (`€20` for 1 creator + `€15 × (N - 1)` for additional creators) on both frontend setup and backend `create_campaign`/`publish_campaign`, and eliminated blank briefs (`"donut ice"` etc.) by persisting `brief_versions` atomically on every campaign create + read-time synthesis fallback + SQL backfill in migration `000014`. Added US-based deferred tax/EIN preferences (`tax_mode = 'us_ein_pending'`, `ein_number`, `auto_pay_enabled`) and flexible default direct payment supporting both **Card** and **Bank account**. Upgraded **Brand Brain** (`#/b/brain` & `#/b/workspace`) into a sortable/filterable structured-column workspace (`Idea / Concept`, `Category / Niche`, `Status`, `Metrics / Performance`, `Notes / Next Steps`, column visibility toggles) with real PostgreSQL state transitions (`PATCH /api/v1/workspaces/:wid/dynabrain/:item_id`: `Accept` -> `accepted` -> `ready_for_campaign`). Added interactive Brand Goal checklists (`PATCH /api/v1/workspaces/:wid/goals/:gid/checklist`) and multi-platform Brand social handles (`PUT /api/v1/workspaces/:wid/social-handles`). | `3.2`, `7.4`, `7.5` |
| Creator Opportunity Parity, Simplified Net Payout, Strictly Private Creator Diary & Social Accounts (`CreatorWorkspace.tsx`, `api/src/v4_routes.rs`, `creator_routes.rs`) | Upgraded Opportunity detail (`Brief`, `Overview`, `Payments`, `Messages`) with full structured brief rendering and simplified Creator Payments (removed `Production Fee` line item; highlighted **Net Payout** with clean visual bar). Made all 4 Creator Home cards clickable work-progress modules (`Balance` -> Wallet, `Campaigns Done` -> My Campaigns, `Expected` -> Wallet, `Active Campaigns` -> My Campaigns) while retaining Coming Soon badges. Added **Creator Diary ("The Creator Brain")** at `#/c/diary` (Account subnav next to Portfolio): strictly private (`is_private = true`), colorable notes/post-its/ideas/links/media (PNG/JPEG/WebP/PDF/MP4/audio up to 500 MB), synced **Calendar Alerts** directly into Dynamisia Calendar, and server-side HTTP 400 `diary_item_private` enforcement blocking Diary attachment into campaign submissions. Added Creator KPI progress pinpointing & historical trend charts (`PATCH /api/v1/creator/goals/:gid/progress`) and multi-platform Creator social accounts (`creator_social_accounts` supporting TikTok, Instagram, YouTube, LinkedIn, X, BlueSky, Pinterest, and custom platforms). | `3.2`, `7.4`, `7.5` |
| Communities, Global UX, 403 Fixes, Left-Sidebar Calendar & Dynamisia MCP Server (`CustomerApp.tsx`, `CanopyPrimitives.tsx`, `api/src/mcp_routes.rs`, `mcp-server/dynamisia-mcp.mjs`) | Added Public & Private Creator Groups with invite links (`?invite=<code>` routing signed-out visitors to Creator signup/login first), optional screening questions, unified search across groups/posts/niches/categories/hashtags, primary broad niche chips with collapsible sub-categories, and Post & Comment reporting (`POST /api/v1/creator/community/report`) moderated in Back Office (`/admin/safety-ops`). Replaced sticky action banners with auto-dismissing temporary `.toast-stack` notifications cleared on navigation; switched greetings to time-neutral `"Hello, {name}"` (Brand) and `"Hi {name}"` (Creator); removed `"Write in my language"`, added 6-language on-demand translation (`en`/`pt`/`es`/`fr`/`de`/`it`) with `"Show original"` toggle, UGC handle-privacy reminder in brand threads, explicit `getUserMedia` browser microphone permission handling in `VoiceTextArea`, unified `<CanopyFileUploader />` everywhere, and 8-category left-sidebar Calendar filters (`.cal-layout`). Resolved HTTP 403 errors via graceful workspace fallback (`resolve_accessible_workspace`), aligned agency/owner RBAC, stale-session clearing on logout/login/role-switch, fixed Back Office `view_as` impersonation URLs, opted out Cloud Armor `owasp-crs-v030301-id931130-rfi` false positives on legitimate JSON URL fields in `dyna-armor-api` & `dyna-armor-admin` while keeping all other OWASP RFI/LFI/RCE/CVE rules enforced, and enabled `Permissions-Policy: microphone=(self)` on static responses so browser voice input prompts work natively. Shipped the **Dynamisia MCP Server** (`GET /api/v1/mcp/manifest`, `POST /api/v1/mcp` JSON-RPC 2.0 with 13 role-scoped tools incl. `dynamisia_import_canva_asset`, strict Diary privacy isolation, zero raw 403 leaks, Node stdio bridge `mcp-server/dynamisia-mcp.mjs`, and `docs/mcp-setup.md`). | `3.2`, `7.2`, `7.4`, `9.1`, `11.1` |

### Changes in v1.5 (4 December 2026: `corrections_v3` Brand, Creator & Back Office End-to-End Markup Fixes + Migration `000013`)

| Area | Update in v1.5 | Sections |
|---|---|---|
| Brand Home, Interactive Brief Qualifier, Multi-Currency & 2-Stage DHL Shipping (`BrandAgencyWorkspace.tsx`, `api/src/v3_routes.rs`) | Decluttered Brand Home (removed From the Dynamisia Team, Recommended Actions, Upcoming Deadlines, This Week, inline Messages/Notifications, Matching feed, and redundant campaign list) while making all 4 KPI cards clickable (`Active Campaigns`, `Assets Awaiting Approval`, `Monthly Budgets Allocated`, `Protected Funding Held`), keeping Objectives (`Behind`/`On Track`), Funding Stage tracker, Approved Creators, and first-time onboarding empty states. Upgraded Campaign Creation & Brief Qualifier to clean-slate blank inputs (`""`), interactive quiz chips, `EUR`/`USD`/`GBP` selector, DynaBrain context attachment picker, Stage-1 `product_reference_url` only (routing shipping & `6-10+`/mo recurring campaigns to Admin review), Stage-2 post-selection pickup/weight/dimensions form + Admin DHL quote, 5-tab Campaigns (`All`, `Active`, `Drafts`, `Due`, `Recurring`), 5-column Applications table with Shortlist tooltip & 1-creator selection lock, exact Creator Directory filter sidebar (removing Dialect/Additional Language/Onboarding filters), 2-3s preview paywall with Owner-only `"Approve & Unlock"` + timestamped Usage Agreement checkbox, Brand 1-5 star creator reviews, DynaBrain Knowledge Vault (`owner`/`admin` delete guard), unified `Goals, KPIs & Budgets`, interactive Saved Payment Methods, EU VAT/VIES & ISO 13616 IBAN validation, and 6-category Notification Center. | `3.2`, `7.4`, `7.5` |
| Creator Workspace, Net-Only Rounding, Community Polls/Groups & Coming Soon Gates (`CreatorWorkspace.tsx`, `CustomerApp.tsx`) | Styled Creator Home KPI bubbles in blue with whole-number rounded Net payouts (`Gross * 0.85`), removed `"Approved"` header pill, removed Dyna Stars -> Open Wallet action, removed inline Daily Suggestions/Notifications/Dyna AI cards, added 1-5 star `SkillStarScale`, `"Why it matches you"` + real `match_pct`, discreet Upcoming card with blue click-highlight, and Net-only Wallet + Net-only CSV export (zero gross column). Renamed `My Stats` -> `Insights` with custom date range & Dynamisia palette bars; added blue Calendar custom notes & prep time; added Creator 72-hour Stripe Connect gate & shipping address consent toggle; upgraded Community with Polls + live voting, Questions/Ideas/Hashtags/Niches, Public Groups creation & member approval, and Back-Office link moderation; isolated Profile `Usage rights`, `Shared documents`, and `Brand reviews` tabs; simplified Portfolio (removed `"View as brand"`, duration, and duplicate icons); made 48h assessment read-only; added styled `<ComingSoonPage />` with `"Back to Home"` for Academy/Studio/Shop/Purchases; deduplicated Brand Settings nav, added live top-nav activity badges, fixed Home & My Campaigns routing, upgraded Help FAB + Dyna Guides, removed white card backing on Policies/Terms, switched GDPR download to `"Request my data"`, and added `page_location` to Support. | `3.2`, `7.4` |
| Enhanced Contact Redaction, Working Translation & Back Office v3 Desk (`masking`, `ai`, `admin_api/src/v3_routes.rs`, `boV3Ops.tsx`) | Upgraded `masking::mask_contacts` to output `"Contact hidden"`, detect emoji-wrapped contacts & run-on provider handles (`gmail`/`hotmail`/`icloud`/`whatsapp`), and persist every redaction into `contact_redaction_flags`. Upgraded `ai::pre_masked_translate` + `POST /api/v1/messages/translate` for real phrase translation. Added migration `000013` (9 new tables + column extensions) and 8 Back Office `/admin/api/v3/*` endpoints powering 3 new Admin Console desks (`Shipping & DHL Desk` with creator private address, vetting, DHL quote, and strict Brand Issue-Notification approval gate; `Stars & Challenges` delegation & creation; `Safety, Links & Alerts` covering redaction flags, community link approvals, WhatsApp/SMS/Phone alert routing, and 9 staff roles including `founder`, `moderation`, and `stars_admin`). | `7.2`, `7.4`, `9.1`, `11.1` |

### Changes in v1.4 (2 December 2026: Full `test.dynamisia.com` Canopy Visual, Structural & Color Parity for Brands & Creators + `D-66` & `D-67`)

| Area | Update in v1.4 | Sections |
|---|---|---|
| Canopy `navv13` Shell, Design Tokens & Shared Primitives (`canopy.css`, `CanopyPrimitives.tsx`, `CustomerApp.tsx`) | Ported the remaining `test.dynamisia.com` visual tokens & classes (`--gradient-coin`, `--glow-coin`, `.coin`, `.stars`, `.kpi.warm`, `.warm-card`, `.rec-card`, `.logo-sq`, `.ringed`, `.avatar.lg`, `.ribbon` stateful segments, `.ms-grid`, `.funding .fbar`, `.tl li.done/now`, `.split`/`.sticky`, `.drop`/`.file-row`, `.reasons`/`.opp .reasons`, `.dpf-grid`, `.guide-grid`/`.guide-act`, `.cal-*`/`.ev-row`/`.ev-*`, `.notif`/`.unread-dot`, `.community-layout`/`.cat-nav`/`.switch`, `.pos-quote`, `.sheet-nav`, centered mobile `.dock`). Upgraded `CustomerApp.tsx` to `.shellA.navv13` with real `<a href="#/...">` nav/subnav/dock links, `.me` avatar/brand-logo account trigger, `"More"` mobile sheet modal, and full sub-route allowlisting (`/c/job/:id/*`, `/c/upload/:id`, `/c/grow/*`, `/c/community/guidelines`). Enforced `D-30` warm peach/pink creator accents vs cool blue brand accents across every surface. | `3.2`, `7.4` |
| Creator Workspace Parity (`CreatorWorkspace.tsx`, `D-66`, `D-67`) | Matched all 12 `test.dynamisia.com` Home sections (`Hi Inês`, 4 money/Stars KPI cards synced 1:1 with Wallet, `"From the Dynamisia team"`, `"For you"` `DynaRecCard`s, 3-col Next deadline / Profile ring / Daily tip, `My portfolio` `.dpf-grid`, Invitations `.warm-card`, clean `My campaigns` cards, Upcoming + Notifications, Relevant opportunities `.grid3`, Skill level + Challenges `+10 ★`), added dedicated `#/c/job/:id` 5-tab job detail & `#/c/upload/:id` 4-box uploader (10 GB limit, zero prototype copy), upgraded Wallet with full `.warm-card` Dyna Stars section (`star_log`) and zero fake Shop preview numbers (`D-61`), upgraded Grow sub-routes (`Overview`, `Academy` `ComingSoonPill`, `Challenges` `+10 ★`, `Goals` with `ProgressRing` & sharing `.switch`, `Studio` `ComingSoonPill`), Month/Week Calendar with 8-type glyph legend, 17-item Profile checklist, sidebar Community + Guidelines, 7-topic Ask Dyna, and Notifications preferences. | `3.2`, `7.4` |
| Brand & Agency Workspace Parity (`BrandAgencyWorkspace.tsx`, `D-66`, `D-59`) | Matched `test.dynamisia.com` Brand Overview (`pgBrandDash`: greeting, Brief Qualifier + Launch a campaign CTAs, profile completion ring, SMART objectives grid, 4 cool-blue KPIs, team insights, recommended next actions, upcoming deadlines, D-66 `FundingBar` funding-stage table, this week / recent messages / notifications, Suggested creators with zero numeric fit scores, Your campaigns), upgraded `campCard` with `BrandLogoSquare`, `FundingBar`, and `NextActionBar`, upgraded Campaign Detail & watermarked Review Player (`.split`/`.sticky`), Find Creators (`.find-split` + collapsible `.filters-d` sidebar & dawn-hero `#/creator/:id`), Month/Week Brand Calendar with 8-type glyph legend, Brand Payments (`FundingExplainer` + `PaymentMilestonesBlock`), Goals (`.pos-quote`, `ProgressRing`, `SmartChips`), and Agency Hub cards while preserving `B2` invoice isolation. | `3.2`, `7.4` |
| Backend Parity & Migration `000012` (`creator_routes.rs`, `lib.rs`, `content/src/lib.rs`) | Added `backend/migrations/20261202000012_ui_parity_seed_cleanup.sql` restoring accented `Inês` on demo records, removing stray test community post `"xgxfc"`, removing the fake seeded `€16.15` Shop sale (`D-61`/`D-67`), and aligning challenge rewards to `+10 ★`. Enriched `GET /api/v1/creator/bootstrap` with truthful `star_log`, per-job `funded_minor`/`production_minor`/`commission_minor`, consistent `secured_minor` matching Home & Wallet 1:1, and humanized `requirements_met`/`requirements_missing` on `GET /api/v1/opportunities` (`Language: English`, `Country: Portugal`). Synced 880+ EN copy keys across `i18n.ts` and `content/src/lib.rs`. | `7.4`, `7.5`, `9.1` |

### Changes in v1.3 (2 December 2026: Product Spec v2.1, Back Office v2.7, Review Blockers B1–B8 & 530-Metric 11-Group Visual Analytics)

| Area | Update in v1.3 | Sections |
|---|---|---|
| Blocker fixes `B1`–`B8` & `D-59` fit-score removal | Fixed all 8 launch blockers: `B1` new creator registration defaults to `verification_status = 'draft'` (`payouts_active = false`), Brand directory lists strictly `approved` creators with bio and hides private contact/social/address fields, and every `"80%+ Fit"` label is removed (`D-59`: brands see `"Matched by Dynamisia"` ONLY on staff-approved matches; creators see `"Requirements you meet"` ticks + missing list); `B2` strict `agency_id` invoice isolation (`AGD-007`) preventing agency leakage of brand-paid invoices; `B3`/`B7` login/signup cleared of pre-filled emails, pre-ticked legal/18+ boxes, and dev credentials; `B4`/`Y2` unverified signup -> email verification & role onboarding (`OnboardingPages.tsx`, `account_onboarding_routes.rs`), plus 0 fake workspaces for new agencies; `B5` fixed `.canopy` `z-index: 60` & `.pop-panel` `z-index: 95` with auto-close on navigation; `B6` dual `pathname`+`hash` routing returning unified `AccessDeniedView` (`D-50`, `POST /api/access-requests`) on `/admin`, forbidden, or unknown routes; `B8` upgraded `masking::mask_contacts` to detect spelled-out emails (`"ines at gmail dot com"`, `"[at]"`, `"(dot)"`) and spelled-out phone digits, plus fixed thread opening & 3-pane `.chat-3` chat with `"Write in my language"` (`D-16`/`D-17`). | `3.2`, `7.4`, `11.1` |
| Design System, Self-Hosted Plus Jakarta Sans & Accessibility (`D-25`–`D-31`, `D-43`–`D-45`) | Bundled self-hosted `@fontsource/plus-jakarta-sans@5.3.0` (`400..800` `.woff2` served from `/app/assets/` & `/admin/assets/` under `font-src 'self'`), ported the official Dynamisia bridge SVG mark (`CanopyBrandMark`: `"UGC Dynamisia"` in warm peach for creators, `"Dynamisia"` for brands/staff) and 41 custom SVG icons (`CanopyIcons.tsx`), added 6-colour sentence-case `StatusPill`, friendly dates (`"Fri 5 Dec"` on cards, `"19 Nov 2026"` on detail views, `Q-01`), `PasswordInput` show/hide toggle resetting on submit (`D-44`), Web Speech `VoiceTextArea` (`D-43`), `ComingSoonPill` (`D-45`), reusable WCAG SVG charts (`BarChart`, `LineChart`, `DonutChart`, `GaugeChart`, `FunnelChart`), creator white-glass Wallet chip + spark Ask Dyna icon (`D-29`), and responsive mobile `.dock` below `900px` (`D-31`). | `3.2`, `7.4` |
| Customer v2.1 Workflows (`A1`–`A11`, `C1`–`C16`, `R1`–`R10`, `Y1`–`Y5`) | Aligned public landing with `dynamisia.com` (`D-01`, Who we are, Mission, Values, Brand pilot & Creator waitlist beside app entry, `Q-07`), added customer Google/LinkedIn social sign-in blocking staff (`D-53`), password reset (`D-53`), invitation acceptance, full Account Security (`D-48`: password change, 2FA + recovery codes, session revocation, push toggle, GDPR export, account deletion), 15-section Dyna brief engine (`backend/crates/ai`) with per-section `"Try another approach"` (`D-35`), Campaign Review before going live (`feature_campaign_review` -> `pending_dynamisia_review`, `D-63`), 4-tier usage-rights pricing (`3m=0.6x, 6m=0.8x, 12m=1.0x, perpetual=1.5x`, `D-09`), Creator `"Pay out now"` (`D-19`/`Q-08`, fee absorbed by Dynamisia), `"From the Dynamisia team"` insight/report/nudge cards (`D-65`), Agency Client Settings `#/g/client/:id` (`Y3`), and 762 synced EN copy keys passing `BKO-270` and `CPY-002..004`. | `1.3`, `3.2`, `7.4`, `7.5` |
| Back Office v2.7 & Migration `000009` (`K1`–`K10`, `FD-24`–`FD-36`) | Added `backend/migrations/20261128000009_v21_v27_corrections.sql`, `backend/crates/admin_api/src/v27_routes.rs`, `frontend/src/admin/boMatchingAndUsage.tsx`, and `boAnalyticsGroups.tsx`: Campaign Review Queue (`B.3.7a`, Accept / Return / Reject+refund + top-bar SLA pill) & campaign/job management (`BKO-105`/`BKO-118`), 2-pane Matching Board (`B.3.2a` live `R1..R17` checks, locked `R1..R3` 409 block, brand-agreed `R4..R14` relaxation), Capability Map (`B.3.0`), Usage & Engagement (`B.3.24`), Team Insights & weekly-capped Nudges (`B.3.25`), Pay out now queue (`FD-28`), per-creator performance (`FD-29`), access-request review (`FD-30`), and 530 metrics (`M-001..M-530`) organized into 11 colour-coded visual dashboards (`B.6.5`). | `3.2`, `7.2`, `7.4`, `9.1` |

### Changes in v1.2 (27 November 2026: Full Mockup-Accurate Multi-Surface Parity across Public, Brand, Agency, Creator & Back Office)

| Area | Update in v1.2 | Sections |
|---|---|---|
| Public marketing, Legal, Dynamisia Guide & 3-Role Auth (`PUB-01..13`, `ONB-*`) | Implemented mockup-accurate `.pubA` marketing shell (`frontend/src/app/PublicPages.tsx` + `copyCatalog.ts`) covering `#/` Home (`heroDemo()`, interactive 1/3 -> 2/3 -> 3/3 `fundingExplainer()` calculator, `.lanes`, `.flow`), `#/brands`, `#/for-creators`, `#/how`, `#/terms`, `#/privacy`, `#/cookies` + persistent `.cookie-bar`, `#/help` & `#/help/:slug` Dynamisia Guide (`GET /api/v1/public/help` + `POST /api/v1/public/help/:slug/feedback`), 3-role signup (`Brand / Agency / Creator` with Terms acceptance, 18+ creator age gate, and `under_18_blocklist` HMAC-SHA256 verification), `#/reset`, and 1-click dev demo sign-in (`marta@loopwise.io`, `mila@northstar-ugc.agency`, `ines@example.com`). | `1.3`, `3.2`, `7.4` |
| Canopy `v13` Customer Shell, Brand (`BRD-01..31`) & Agency (`AGY-01..06`) Workspaces | Ported full Canopy CSS layout tokens (`frontend/src/shared/styles/canopy.css`) and hash-routed shell (`frontend/src/app/CustomerApp.tsx`, `frontend/src/app/BrandAgencyWorkspace.tsx`, `backend/crates/api/src/brand_agency_routes.rs`): `.ws-sw` multi-workspace & agency client switcher, grouped `#topnav` + `.cnt` badges, `.subnav` secondary pill bar, Settings & Account `<details class="nav-pop">` menus, floating `.helpw` Dynamisia Guide FAB, 30m read-only `"View as"` `.preview-banner` (`X-Impersonation-Id` rejecting mutations with `403 impersonation_read_only`), 5 Brand groups (`Home` incl. live SQL `#/b/insights` & `.cal-grid` `#/b/calendar`, `Campaigns` incl. 7-step `#/b/new` Wizard, `#/b/qualify` Brief Qualifier, `#/b/applications`, 7-tab `#/b/c/:id`, and watermarked `#/b/review/:jobId` Deliverable Review Player with timestamp chips, revision requests, pre-approval disputes & atomic `Approve and release`, `Creators` incl. `#/b/find`, `#/b/saved` & privacy-safe `#/creator/:id`, `Content` incl. `#/b/assets` + rights extensions & 5-stage `#/b/shipping`, `Messages` incl. `Ask Dynamisia` relay + `Translate`), 6 Brand Settings pages (`DYN-YYYY-######` invoices), and Agency surface (`#/g/portfolio`, `#/g/clients/new`, `#/g/team`, `#/g/billing`). | `3.2`, `7.4`, `7.5`, `7.6` |
| Creator Refinements (`CRT-01..33`), Shared Account/Support & Migration `000007` | Upgraded `CreatorWorkspace.tsx` and `creator_routes.rs` to hash routing (`#/c/*`), live SQL-computed 3-section `#/c/stats` (`work_record`, `earnings_split` with 0% usage-rights commission, `shared_results` + 21 metrics), `.cal-grid` `#/c/calendar`, `#/c/opps?saved=1` saved briefs, `#/c/shop/purchases` 14d refund requests, `#/c/onboarding` 48h practice assignment, and shared `#/account` + `#/support` ticket threads. Added `backend/migrations/20261127000007_complete_platform_domains.sql` (10 domain tables + `pol_staff_admin_publications`/`pol_staff_admin_results` RLS policies) and updated `55-deploy-app.sh` so Step `55` rebuilds both Vite bundles by default unless `SKIP_FRONTEND_BUILD=1`. | `1.3`, `3.4`, `7.4`, `9.1` |
| Back Office `.bo-shell` Console (`v2.6`, 7 Domains / 29 Views) | Implemented complete `.bo-shell` staff console (`BackOfficeApp.tsx`, `boShared.tsx`, `boOverviewAndMarket.tsx`, `boSupportAndFinance.tsx`, `boContentAndGov.tsx`) and `backend/crates/admin_api/src/ops_routes.rs` (`GET /admin/api/console/bootstrap`, 7-rule Omnibox, 6 clickable `.bo-sla-pill`s, `StaffActionModal` with `reason_code` + `X-Audit-Reason` + 5-family TOTP step-up, 5m `POST /admin/api/reveals` with live `mm:ss` countdown, and 30m `"View as"` `POST /admin/api/impersonations`). | `3.2`, `7.2`, `7.4`, `7.5` |

### Changes in v1.1 (26 November 2026: Pre-Deployment Hardening, Full Cloud Armor WAF & Step 55 Rollout)

| Area | Update in v1.1 | Sections |
|---|---|---|
| Cloud Build & app rollout (`55-deploy-app.sh`) | Added Step `55` between `50` and `60` building `dynamisia:latest` via regional Cloud Build (`europe-west1`, `dyna-sa-ci`, `rust:1-slim-bookworm` builder for Rust edition 2024 + `.dockerignore`/`.gcloudignore`), executing `migrate` (plus `seed` and `pilot-daily-snapshot` in non-prod), deploying all 10 operational Cloud Run Jobs and 3 services with Secret Manager bindings (including `dyna-sa-scan` access to `audit-sign-hmac-key`), and uploading isolated `/app` and `/admin` Vite bundles to `gs://<project>-static`. | `1.3`, `3.4`, `14.1`, `Appendix A` |
| Private GCS static hosting & CSP font hygiene | Removed external Google Fonts `<link>` tags from HTML entrypoints (`TEC-FE-8` + `font-src 'self'`), configured `--web-main-page-suffix=index.html` on `gs://<project>-static` so `GET /` serves HTML rather than bucket XML, added `/index.html` and `/robots.txt` uploads, permitted `style-src 'self' 'unsafe-inline'` in CSP (keeping `script-src 'self'` strictly locked down without `'unsafe-inline'`), redirected `/` -> `301 /admin` on `admin.<domain>`, fixed `dev.env` CORS to `9010`/`9011` (`TEC-PORT-1`), omitted regional-only `--load-balancing-scheme` on global backend buckets, and granted Private Bucket Access `roles/storage.objectViewer` to `https-lb` (and `cloud-cdn-fill` when materialized). | `3.2`, `3.4`, `4.1` |
| ALB URL map, self-managed Let's Encrypt TLS & Cloud Armor WAF | Attached self-managed X.509 certificates (`dyna-cert-dev-20270224` for `dev.dynamisia.com` and `dyna-cert-admin-dev-20270224` for `admin.dev.dynamisia.com` via `SELF_MANAGED_CERT_BUNDLES` on `dyna-https-proxy`, IP `34.149.118.34`). Added explicit `/healthz` (`dyna-bs-api`) and `/admin/healthz` (`dyna-bs-admin`) routes on `url-map-https.yaml.tpl` (keeping `900 s` stream/SSE timeouts on Cloud Run services since GCE forbids custom `timeoutSec` on Serverless NEGs). Consolidated all **13** preconfigured OWASP CRS v3.3 + Google Canary WAF sets (`cve-canary`, `rce`, `lfi`, `rfi`, `protocolattack`, `scannerdetection`, `sessionfixation`, `nodejs`, `java`, `php`, `sqli` s1/s2, `json-sqli-canary`, `xss` s1/s2), HTTP method allowlists, geo blocks, `advancedOptionsConfig.jsonParsing=STANDARD`, and L7 rate/ban schedules (`150`, `1010`, `1050`, `1100`, plus `SRC_IPS_V1` `1200`) into **19 total custom CEL rules** imported atomically via `gcloud compute security-policies import` within GCP's default `20.0` `SECURITY_POLICY_CEVAL_RULES` quota, verified by `70-verify-posture.sh`. | `4.1`, `4.2`, `4.2.0`, `4.2.1` |
| Cloud SQL Sandbox in `dev`, regional CMEK & 18 secrets | Configured `dev.env` Cloud SQL (`dyna-pg`, private IP `10.170.0.3`) on the Enterprise **Sandbox** preset (`db-f1-micro` shared-core, `ZONAL`, `10 GB` SSD default, PITR off, 7 backups; `stg`/`prod` use dedicated `2 vCPU / 8 GiB`, `REGIONAL` HA, PITR 7d, 30 backups) with regional KMS CMEK (`locations/${REGION}/keyRings/dyna-keyring/cryptoKeys/dyna-sql-cmek`) and 20-API batching in `00-enable-apis.sh`; added `20261126000005_cloudsql_role_grants.sql` and `20261126000006_creator_growth_and_community.sql`; expanded Secret Manager to 18 EU-replicated secrets (`audit-sign-hmac-key` + `database-url-{api,admin,worker,migrator}`); added `identityPlatform:initializeAuth` bootstrap and `ADMIN_MAX_INSTANCES=1` in `dev`. | `2.2`, `5.1`, `5.3`, `9.1`, `Appendix B` |
| Complete 6-section Creator SPA & `/api/v1/creator/*` API (`CRT-01..CRT-33`) | Implemented the full Creator role experience across `backend/crates/api/src/creator_routes.rs`, `backend/migrations/20261126000006_creator_growth_and_community.sql`, `content_strings` (`i18n`), and `frontend/src/app/CreatorWorkspace.tsx`: `Home` (`Dashboard`, `Stats` 21 live metrics, `Calendar`), `Opportunities` (`Open briefs` + `Ask Dynamisia` relay + `Applications and invitations`), `My campaigns` (`1/3, 2/3, 3/3` milestone jobs, shipping tracking, deliverable upload with 72h review window), `Messages` (contact-masked `job` & `staff_relay` threads), `Grow` (`Academy` + non-cash `Dyna Stars`, `Challenges`, `Goals`, `Creator Studio` with labelled Dyna feedback), `Community` (`Forum` & `Creator Shop` with 15% commission and 14d release hold), `Wallet` (`Campaigns` & `Shop sales`), `Ask Dyna`, and `Account` (`Profile & usage-rights rate card`, `Portfolio`, `sensitive_reveals` transparency log & 24h SLA `support_tickets`). | `1.3`, `7.4`, `7.5`, `7.9` |

---

## 1. Scope and goals

Build, run and secure the Dynamisia platform (public site, brand/agency app, creator app, and `/admin/*` Back Office staff console) on the mandated Google Cloud stack:

| Concern | Choice |
|---|---|
| Identity | Firebase Authentication (upgraded to **Identity Platform**, needed for TOTP two-step verification, password policy and request logging) |
| Real-time updates | Customer app (`/b/*`, `/c/*`, `/g/*`, `/account`, `/support`): **Cloud Firestore** (Native mode, EU region; server-written, client read-only; **SSE is disabled on `api`**). Back Office (`/admin/*`): **`admin-api` SSE** (`GET /admin/api/stream` fanned out from Cloud Pub/Sub + Valkey holding **zero** Cloud SQL connections) plus Firestore `/staff/{uid}/topbar` SLA pill mirror (`B.2.5`) |
| Browser push | Firebase Cloud Messaging (FCM) Web Push |
| Edge and security | Global external Application Load Balancer + Cloud Armor (`dyna-armor-edge`, `dyna-armor-api`, and dedicated `dyna-armor-admin` with WAF, optional IP allowlist, and HTTP rate limits) |
| Static content | Cloud Storage (+ Cloud CDN, behind the load balancer; isolated Vite bundles for `/app/index.html` and `/admin/index.html`, `BKO-004`) |
| Compute | Cloud Run (`api`, `admin-api`, `worker`, and Cloud Run Jobs) |
| Database | Cloud SQL for PostgreSQL 16 (Enterprise, regional HA, private IP, cross-region EU read replica) |
| Cache / quotas | Memorystore for Valkey (quotas, idempotency, 60 s auth/session cache, per-staff Back Office rate limits, runtime copy/config cache, locks) |
| Config & SSE events | Cloud Pub/Sub (`dyna-config-events` for `< 5 min` `config_releases` / `content_releases` cache invalidation and Back Office SSE fan-out) |
| Backend language | Rust |

Goals: performance (compact Rust services, low latency), security (server-side authorisation on every call, strict workspace isolation, dedicated Back Office runtime and cookies, least privilege, no long-lived keys), and operability by a lean team (managed services only, one deployable container image across run modes, infrastructure as code).

Non-goals for v1: native mobile apps, customer-facing Server-Sent Events (SSE on `api`), multi-region active-active, Kubernetes, a separate search engine, direct social/ad-account integrations, server-side video rendering in Creator Studio (product spec 1.5).

### 1.1 Principles

| ID | Principle |
|---|---|
| TEC-P1 | **Modular monolith**. One Rust workspace, one container image, explicit run modes (`serve`, `serve-admin`, `worker`, `migrate`, `seed`, `seed-metrics`, `bootstrap-admin`, `job`). Deployed as dedicated Cloud Run services (`api` under `dyna-sa-api`, `admin-api` under `dyna-sa-admin`, internal `worker` under `dyna-sa-worker`) and Cloud Run Jobs. Split a separate repository/binary out only with measured evidence. |
| TEC-P2 | **PostgreSQL is the source of truth.** Cloud Firestore (real-time invalidation signals), Valkey (caches, locks, stateful quotas, per-staff Back Office rate counters), and Cloud Pub/Sub (`dyna-config-events`) hold only ephemeral data that can be lost and rebuilt from PostgreSQL. |
| TEC-P3 | **The server decides, scoped per workspace (`3.10`, `DEC-15`).** The tenant is the brand workspace (`WSP-001`, `WSP-002`): every workspace-owned record carries a non-null `workspace_id` directly on the row. Brand members (`ACL-009`), agency members through active delegations within `role_ceiling` (`ACL-010`), creators via participant links (`ACL-011`), staff by 6-role RBAC and Account Manager assignment (`ACL-012`), and system processes (`ACL-013`) reach records only through server-enforced paths on every read, write and `/api/content/{uuid}` fetch. |
| TEC-P4 | **No secrets in code or images.** Keyless auth between GCP services (per-workload service account identity, Workload Identity Federation for CI). Third-party secrets and HMAC keys live in Secret Manager or Cloud KMS. |
| TEC-P5 | **Same-origin behind the load balancer.** Browser sees a unified ALB origin (plus dedicated `admin.<domain>` routed through the same ALB): the URL map routes `/api/*` (including streamed files at `GET /api/content/{uuid}`) to `api`, `/admin/api/*` to `admin-api`, `/a/*` with HTTP `301` redirects to `/admin/*` (`BKO-030`), and `static` / `public-media` buckets directly behind the LB. Zero third-party storage domains in `img-src`/`media-src` CSP, zero third-party form scripts (`DEC-14`), clean cookies and headers. |
| TEC-P6 | **Everything is code.** Versioned, idempotent `gcloud` CLI scripts and declarative YAML/JSON configs in `infra/` for infrastructure and Firestore rules, forward-only SQL migrations for schema and the 510-metric catalogue (`metric_definitions`), OpenAPI for API contracts. |
| TEC-P7 | **Security is a release gate, not a phase.** Dynamisia holds protected milestone funds, private creator addresses and bank details, minor-protection blocklists and unreleased brand content. Any unmet security requirement (section 11, `TEC-SEC-*`) blocks the release it applies to. When security conflicts with speed, convenience or cost, security wins unless the founders accept the written risk. |
| TEC-P8 | **Secure by default, fail closed.** New endpoints are denied until a policy is attached; unknown roles, states and inputs are rejected; HTTP rate limits are enforced at the edge in Cloud Armor (and per-staff in Valkey on `admin-api`); if a security dependency (token verification, session revocation store, TOTP step-up, malware scan) is unavailable, the action is refused, not skipped. |
| TEC-P9 | **Assume breach.** Limit blast radius (separate `dyna-sa-api` and `dyna-sa-admin` identities, separate `/app` and `/admin` frontend bundles, per-workspace RLS in PostgreSQL, workspace-prefixed storage keys and Firestore paths, private VPC networking), hash-chain and archive every audit day to a 10-year locked bucket (`BKO-006a`), and make recovery routine (revocation, key rotation, restore drills). |

### 1.2 Security priorities (summary)

The ten controls that matter most; details in section 11.

1. Server-side authorisation on every request implementing the Section `3.10` tenancy model (`ACL-009..015`), 6-role staff RBAC (`B.1.3`), and PostgreSQL Row-Level Security.
2. Mandatory TOTP two-step verification for all staff, workspace Owners and agency payers, with dedicated 8-hour / 45-minute idle `HttpOnly` staff cookie sessions (`__Host-dyna_admin_sid`), `X-CSRF-Token`, 10-minute per-family TOTP step-up (`BKO-002a`), and mandatory `X-Audit-Reason` (`BKO-005`).
3. Card and bank debit data never stored by us; approval atomically releases `3/3`-funded jobs (`BR-06`), double-entry 16-account ledger (`T-01..T-18`, `T-99`) enforces zero-sum per currency, and Stripe state is reconciled hourly and daily (`R-01..R-09`).
4. Every upload quarantined and scanned before access (SVG and HTML banned everywhere, `DEC-13`); private files streamed only through authenticated, workspace-checked, audited `GET /api/content/{uuid}` calls with sandboxed headers (`REV-002` watermarked proxies until approval).
5. Cloud Armor WAF, edge rate limits and reCAPTCHA Enterprise in front of `api`, plus dedicated `dyna-armor-admin` (with optional IP allowlist at priority `220`) in front of `admin-api`; Cloud Run services reachable only through the load balancer or internal VPC.
6. No long-lived credentials: no service account keys, no passwords in code, Workload Identity Federation for CI.
7. Column-level envelope encryption with Cloud KMS (`dyna-field-kek`) for all `sensitive` and `secret` columns (including `creator_private_addresses` that brands never see, `BR-16`) plus Cloud KMS `HMAC_SHA256` (`dyna-under18-hmac`) for the under-18 compliance blocklist (`BKO-128`).
8. Append-only, daily SHA-256 hash-chained `audit_events` exported nightly to a 10-year retention-locked GCS `audit-archive` bucket (`BKO-006a`), plus creator transparency over staff `sensitive_reveals` (`BKO-026`, `FD-21`).
9. Supply-chain controls: locked dependencies, zero-admin-JS bundle verification for customer builds (`BKO-004`), vulnerability scanning, signed and attested images.
10. Threat model, penetration test and incident response runbook completed **before** live payments.

### 1.3 Canonical monorepo layout

Single authoritative directory structure across specifications, backend, frontend, infrastructure, and CI:

```text
.
├── README.md                                       # Root index of specs, architecture, 9000+ ports, CI & GCP deploy
├── dynamisia-product-spec.md                       # Customer product specification (v2.0)
├── dynamisia-product-spec_changes_v1.4_to_v2.0.md  # Product spec changelog (v1.4 -> v2.0)
├── dynamisia_back_office_spec_v2.6.md              # Back Office product specification (v2.6)
├── portal-dyna-dev-technical-spec.md               # Platform technical specification (v1.2)
├── portal-dyna-dev-backoffice-technical-spec.md    # Back Office technical specification (v1.2)
├── portal-dyna-dev-data-structures.md              # Unified Postgres / Firestore / Valkey / GCS schemas (v1.2)
├── docs/
│   ├── dynamisia_metric_catalogue_510.xlsx         # Authoritative master 510-metric seed (FD-22, FD-23)
│   └── openapi/
│       ├── openapi-customer.json                   # Generated from api crate (utoipa, /api/v1/*)
│       └── openapi-admin.json                      # Generated from admin_api crate (utoipa, /admin/api/*)
├── backend/                                        # Rust modular monolith Cargo workspace (Section 7.2)
│   ├── Cargo.toml
│   ├── Cargo.lock
│   ├── rust-toolchain.toml
│   ├── Dockerfile                                  # Multi-stage rust:1-slim-bookworm -> distroless image for all RUN_MODE targets
│   ├── .dockerignore                               # Excludes target/ & build artifacts from Docker context
│   ├── .gcloudignore                               # Excludes target/ & logs from gcloud builds submit uploads
│   ├── .sqlx/                                      # Committed sqlx offline query metadata
│   ├── migrations/                                 # Forward-only SQL DDL, 530 v_kpi_* views, local dev creds, Cloud SQL role grants, Creator, Platform & v2.1/v2.7/v3 domains (000001..000013)
│   ├── bin/dynamisia/                              # Single binary entrypoint (serve | serve-admin | worker | migrate | seed | seed-metrics | bootstrap-admin | job <name>)
│   └── crates/                                     # 17 crates (api, admin_auth, admin_api, app, domain, db, auth, payments, shipping, content, notifications, storage, documents, ai, masking, jobs, common)
├── frontend/                                       # TypeScript + Vite dual-bundle workspace (Section 3.2, BKO-004)
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts                              # Two isolated build targets -> dist/app & dist/admin
│   ├── app/index.html                              # Customer SPA entry (/app/index.html, zero external font links)
│   ├── admin/index.html                            # Isolated Back Office SPA entry (/admin/index.html, zero external font links)
│   ├── public/
│   │   ├── firebase-messaging-sw.js                # Root-scoped FCM Web Push worker
│   │   ├── robots.txt                              # Public crawler directives uploaded to gs://<project>-static/robots.txt
│   │   └── fonts/                                  # Self-hosted Plus Jakarta Sans .woff2
│   ├── src/
│   │   ├── shared/                                 # Canopy CSS tokens, UI primitives, i18n loader (zero admin imports)
│   │   ├── app/                                    # Customer SPA (/b/*, /c/*, /g/*, /account, /support, /onboard/*) + generated/customer-api/
│   │   ├── admin/                                  # Isolated Back Office SPA (/admin/*, 7 domains, 31 views) + generated/admin-api/
│   │   └── public-pages/                           # Pre-rendered marketing & legal pages (PUB-01..05, PUB-13)
│   ├── tests/                                      # Vitest unit tests & Playwright E2E suites (E2E-01..24, BKO-E2E-01..34)
│   └── dist/                                       # Build output (dist/app & dist/admin)
├── frontend_mock/                                  # Canopy visual/behavioural prototype reference only (never deployed)
│   ├── index.html
│   └── robots.txt
├── infra/                                          # Idempotent GCP gcloud CLI IaC (Section 14.1: provision.sh, env/, lib/, configs/, scripts/00..70 incl. 55-deploy-app.sh)
├── scripts/
│   └── ci/                                         # Fast static CI gates (< 10 s) & live local-stack verifier
│       ├── check-admin-bundle-isolation.mjs        # Verifies frontend/dist/app/.vite/manifest.json has zero admin chunks/bypasses
│       ├── check-hardcoded-copy.mjs                # TypeScript AST check over frontend/src/app/**/*.{ts,tsx} (BKO-270)
│       ├── check-copy-hygiene.py                   # Em-dash & banned-copy gate across seeds, templates, help & specs (CPY-002..004)
│       └── verify-live-stack.py                    # End-to-end live verifier across Vite (9010/9011) -> Rust APIs (9000/9001) -> PostgreSQL
├── docker-compose.yml                              # Local dev stack (Postgres 16, Valkey, Pub/Sub & Firebase emulators, fake-gcs, ClamAV, Stripe CLI; all ports >= 9000)
└── .github/
    └── workflows/                                  # Keyless WIF CI/CD pipelines (lint, tests, RBAC matrix, build, migrate, deploy, 70-verify-posture.sh)
```

### 1.4 Canonical port registry (all technical ports >= 9000)

| ID | Rule |
|---|---|
| `TEC-PORT-1` | **9000+ technical port policy:** Every internal service listener, Cloud Run container `--port`, local dev/preview HTTP server, database, cache, emulator, stub, and observability port MUST use a port number **`>= 9000`** (`9000`–`9099`). Only the public internet edge on the Global External ALB listens on standard `443` (HTTPS) and `80` (`301` redirect to HTTPS). No technical service, container, test harness, or `docker-compose` binding may use ports below `9000` (`3000`, `5173`, `5174`, `5432`, `6379`, `8080`, etc.). |

| Port | Env Variable | Service / Component | Scope | Protocol & Notes |
|---|---|---|---|---|
| `9000` | `API_PORT` (`PORT`) | Customer API (`RUN_MODE=serve`, Cloud Run `api`) | Local + Cloud Run | HTTP/1.1 & HTTP/2 (`/api/v1/*`, `/api/content/{uuid}`, `/healthz`) |
| `9001` | `ADMIN_API_PORT` (`PORT`) | Back Office API (`RUN_MODE=serve-admin`, Cloud Run `admin-api`) | Local + Cloud Run | HTTP/1.1 & HTTP/2 (`/admin/api/*`, `/admin/api/stream` SSE, `/admin/healthz`) |
| `9002` | `WORKER_PORT` (`PORT`) | Internal Worker (`RUN_MODE=worker`, Cloud Run `worker`) | Local + Cloud Run | Internal Eventarc & Cloud Scheduler HTTP hooks (`/internal/events/*`, `/healthz`) |
| `9010` | `FRONTEND_APP_PORT` | Customer SPA Vite dev/preview (`frontend/app/index.html`) | Local dev | Proxies `/api/*` -> `http://127.0.0.1:9000` |
| `9011` | `FRONTEND_ADMIN_PORT` | Isolated Back Office SPA Vite dev/preview (`frontend/admin/index.html`) | Local dev | Proxies `/admin/api/*` -> `http://127.0.0.1:9001` |
| `9020` | `PG_PORT` | PostgreSQL 16+ primary (`dyna-pg`) | Local dev / test | Managed container default (`>= 9000`); `DATABASE_URL` may also point to a pre-existing host PostgreSQL instance (e.g., `localhost:5432`) without launching a second DB; Cloud SQL uses private VPC endpoint |
| `9021` | `PG_REPLICA_PORT` | PostgreSQL 16+ analytics read replica (`dyna-pg-replica`) | Local dev / test | Optional local read-replica test target (`readonly` role) |
| `9030` | `VALKEY_PORT` | Memorystore / Valkey cache, quotas, sessions & locks | Local dev / test | Replaces `6379` locally |
| `9040` | `GCS_EMULATOR_PORT` | `fake-gcs-server` (6 private GCS buckets) | Local dev / test | Replaces `4443` locally |
| `9041` | `CLAMAV_STUB_PORT` | ClamAV malware scanner stub (`scan-file`) | Local dev / test | Replaces `3310` locally |
| `9050` | `FIREBASE_AUTH_EMULATOR_PORT` | Firebase Auth / Identity Platform emulator | Local dev / test | Contiguous `905x` emulator block |
| `9051` | `FIRESTORE_EMULATOR_PORT` | Cloud Firestore Native emulator (`/users/*`, `/staff/*`) | Local dev / test | Replaces `8080` locally |
| `9052` | `PUBSUB_EMULATOR_PORT` | Cloud Pub/Sub emulator (`dyna-config-events`, `dyna-admin-topbar`) | Local dev / test | Replaces `8085` locally |
| `9053` | `FIREBASE_EMULATOR_UI_PORT` | Firebase Emulator Suite UI | Local dev | Replaces `4000` locally |
| `9060` | `STRIPE_MOCK_PORT` | Stripe CLI / local webhook mock | Local dev / test | Forwards webhooks to `http://127.0.0.1:9000/api/v1/webhooks/stripe` |
| `9070` | `MAILPIT_SMTP_PORT` | Local SMTP email capture | Local dev / test | Replaces `1025` locally |
| `9071` | `MAILPIT_UI_PORT` | Local email inbox HTTP UI | Local dev / test | Replaces `8025` locally |
| `9090` | `METRICS_SCRAPE_PORT` | Local OpenTelemetry / Prometheus diagnostics | Local dev / ops | Internal metrics & readiness scrape endpoint |

---

## 2. Architecture

```text
                       Browser (Customer SPA /app/* · Back Office SPA /admin/*)
                                │  HTTPS (TLS 1.2+, HTTP/2, HTTP/3)
                                ▼
          ┌──────────────────────────────────────────────────────────────────────┐
          │ Global external Application Load Balancer (EXTERNAL_MANAGED)         │
          │  managed cert (dynamisia.com, www, app, admin) · HTTP->301 HTTPS     │
          │  /a/* -> 301 /admin/* · Cloud Armor (edge, dyna-armor-api,           │
          │  dyna-armor-admin with priority-220 IP allowlist & rate limits)      │
          └──────────┬──────────────────────────┬───────────────────────┬────────┘
        /api/*       │            /admin/api/*  │                       │ /*, /admin/*, /media/*
   (incl. /api/      ▼            (admin.<dom>) ▼                       ▼ (private buckets + CDN)
   content/{uuid}) ┌──────────────────┐  ┌─────────────────────┐  ┌───────────────────────────┐
                   │ Cloud Run: api   │  │ Cloud Run: admin-api│  │ Cloud Storage (eur4)      │
                   │ (serve, no SSE)  │  │ (serve-admin + SSE) │  │  static (/app & /admin)   │
                   │ SA: dyna-sa-api  │  │ SA: dyna-sa-admin   │  │  public-media (/media/*)  │
                   └────────┬─────────┘  └──────────┬──────────┘  └───────────────────────────┘
                            └───────────┬───────────┘
                                        ├──► Valkey (Memorystore): quotas, idempotency, 60 s auth
                                        │    cache, admin sessions/step-up, staff rate limits, locks
                                        ├──► Cloud Pub/Sub (dyna-config-events): <5m config & copy
                                        │    cache invalidation + zero-DB-conn admin SSE fan-out
                                        ├──► Cloud SQL PostgreSQL 16 (private IP, HA, EU DR replica,
                                        │    RLS, 16-account ledger, 510-metric views)
                                        ├──► Cloud Firestore (EU, read-only client signals:
                                        │    /users/{uid}/workspaces/{wid}/... & /staff/{uid}/topbar)
                                        ├──► Firebase Auth / Identity Platform (ID tokens, TOTP MFA)
                                        ├──► Cloud KMS (CMEK, dyna-field-kek, dyna-under18-hmac MAC)
                                        │    & Secret Manager
                                        ├──► Cloud Storage private buckets:
                                        │    uploads-quarantine -> files · exports · audit-archive (10y)
                                        └──► External: Stripe (+ Connect/Tax/Invoicing), Anthropic
                                             (or Vertex AI), email provider (outbound + MX inbound),
                                             FCM HTTP v1, Transcoder API, HIBP API, live FX feed

   Cloud Run: worker (dyna-sa-worker, internal, --no-cpu-throttling)
      ◄── transactional outbox_messages + 1m/5m scheduled_jobs SLA timers + Eventarc quarantine enqueue
   Cloud Run Jobs + Cloud Scheduler:
      migrate · scan-file · reconcile-payments (hourly + daily R-01..R-09) · fx-rates-sync (hourly) ·
      audit-export (nightly -> audit-archive) · pilot-daily-snapshot (06:05 UTC / 06:30 Lisbon) ·
      metrics-refresh (every 15m) · retention-purge · shop-releases · digests · monthly-statements · seed
```

### 2.1 Environments

| Env | GCP project | Hostnames | Purpose |
|---|---|---|---|
| dev | `portal-dyna-dev` | `dev.dynamisia.com`, `admin.dev.dynamisia.com` | Developer integration, Stripe test mode, Firebase Auth + Firestore emulators used locally |
| stg | `portal-dyna-stg` | `stg.dynamisia.com`, `admin.stg.dynamisia.com` | Production-like, release candidates, e2e tests (`B.12` + Part 28), `"TEST MODE"` ribbon, Stripe test mode |
| prod | `portal-dyna-prod` | `dynamisia.com`, `www.dynamisia.com`, `app.dynamisia.com`, `admin.dynamisia.com` | Live |

Separate GCP projects per environment (separate IAM, quotas, Firebase projects, Firestore databases, Identity Platform configs, KMS keyrings, Stripe accounts). No shared databases or buckets between environments.

### 2.2 Region and data residency

| ID | Requirement |
|---|---|
| TEC-REG-1 | Default primary region: **`europe-west1`** (Belgium) for Cloud Run (`api`, `admin-api`, `worker`, Jobs), Cloud SQL primary, Memorystore for Valkey, Transcoder API and `uploads-quarantine`, and **`eur3`** (Europe multi-region) or **`europe-west1`** for Cloud Firestore Native mode, supporting the GDPR baseline (`PRV-001`). Cloud Pub/Sub topic `dyna-config-events` enforces `--message-storage-policy-allowed-regions=europe-west1,europe-west4`. Decision D-1 (section 18). |
| TEC-REG-2 | Cloud SQL cross-region read replica (serving analytics and 510-metric read views, `BKO-251`) and automated backup copy run in **`europe-west4`** (Netherlands) for disaster recovery (section 14.3). All five durable buckets (`static`, `public-media`, `files`, `exports`, `audit-archive`) use **EU dual-region (`eur4`: Finland + Netherlands)** and Cloud KMS keys (`dyna-storage-cmek`, `dyna-field-kek`, `dyna-under18-hmac`) live in **`eur4`** so encrypted storage and MAC verification survive a single-region outage, while Cloud SQL CMEK (`dyna-sql-cmek`) is provisioned per SQL instance region (`europe-west1`, plus `europe-west4` when DR replica is enabled) as required by Cloud SQL. |
| TEC-REG-3 | Firebase Auth / Identity Platform user records and FCM tokens are processed by Google globally. List Google as a sub-processor for identity and notifications in the privacy notice (`PRV-005`). |

---

## 3. Frontend

### 3.1 Current state

`frontend_mock/index.html` is a single-file prototype using vanilla JS, hash routes, simulated role switching, mock data and `localStorage` persistence. It is the visual and behavioural reference only, not production code (product spec Appendix D; `BKO-004` forbids shipping mock bypasses).

### 3.2 Target and isolated Back Office bundle

| ID | Requirement |
|---|---|
| TEC-FE-1 | TypeScript single-page applications in `frontend/` built with **Vite** (`frontend/vite.config.ts`) into **two strictly separated build targets** (`BKO-004`): (1) the customer bundle (`frontend/app/index.html` -> `frontend/dist/app/`, served at `/app/index.html` for `/b/*`, `/c/*`, `/g/*`, `/account`, `/support`, `/onboard/*`), and (2) the isolated Back Office bundle (`frontend/admin/index.html` -> `frontend/dist/admin/`, served at `/admin/index.html` for `/admin/*` across all 7 domains and 31 views in `B.2.2`). **Zero Back Office routes, components, API clients or staff permission schemas may appear in `/app/index.html` or its chunk graph**; `scripts/ci/check-admin-bundle-isolation.mjs` fails CI if `frontend/dist/app/.vite/manifest.json` references `frontend/src/admin/*`, `openapi-admin`, `/admin/api`, or bypass strings (`2FA=000000`, `skipMfa`, `DEMO_ADMIN`, `bypassStepUp`, `BKO-004`). |
| TEC-FE-2 | Framework: **a component framework with a compact runtime** (recommended: React or Preact with TanStack Router/Query; Svelte is an acceptable alternative). Decision D-2. Canopy design tokens (product spec 25.2) live as CSS variables in a shared stylesheet. Back Office views are desktop-first down to `1024 px` and render a read-only notice below `1024 px` (`B.2.1`); creator flows are mobile-first. |
| TEC-FE-3 | Public routes and first-party pre-launch lead forms (`DEC-14`): marketing and legal public pages (`PUB-01` to `PUB-05`, `PUB-13`) are **pre-rendered to static HTML at build time**. Per **`DEC-14`**, `PUB-02` and `PUB-03` **MUST NOT load any third-party form embeds or scripts (such as HubSpot)** so the CSP stays locked down; pre-launch interest forms submit directly to first-party **`POST /api/v1/public/leads`** (`public_leads` table: name, email, role, company or niche, marketing-consent checkbox), with optional server-side forwarding from `worker` after consent. Public help pages (`PUB-06` `/help`, `PUB-07` `/help/:article`) are rendered to `static` + sitemap by `worker` on publish/unpublish in `/admin/help-cms` (`HLP-004`) with immediate Cloud CDN invalidation. |
| TEC-FE-4 | App routes use the History API. On the Global External ALB (`EXTERNAL_MANAGED`), `url-map-https.yaml.tpl` configures route-level **`customErrorResponsePolicy`** returning `/admin/index.html` (`200` on `404`) for `/admin` and `/admin/*` (and as the default on `admin.<domain>`), `/app/index.html` (`200` on `404`) as the customer default, and HTTP `301` (`MOVED_PERMANENTLY_DEFAULT`) redirects from legacy `/a` and `/a/*` paths to `/admin` and `/admin/*` (`BKO-030`, `B.2.3`). |
| TEC-FE-5 | Separate TypeScript API clients **generated from the two backend OpenAPI 3.1 documents** (`docs/openapi/openapi-customer.json` -> `frontend/src/app/generated/customer-api/` for `/api/v1/*`, and `docs/openapi/openapi-admin.json` -> `frontend/src/admin/generated/admin-api/` for `/admin/api/*`). No hand-written request DTOs; brand-facing generated types structurally lack creator surname, contact, address, phone and social fields (`TEC-AZ-4`, `BKO-136`). |
| TEC-FE-6 | State: server state through TanStack Query keyed by `[workspace_id, ...]`; switching workspaces in the top bar (`WSP-001`) clears and re-scopes active queries and Firestore listeners to the selected `workspace_id` so content from two workspaces never mixes (`WSP-002`). Customer UI permissions come from `GET /api/v1/workspaces/{workspace_id}/me/capabilities` (and `/api/v1/me/capabilities`); staff capabilities come from `GET /admin/api/auth/me`, never from client-side claims alone. |
| TEC-FE-7 | Real-time client transport: the customer bundle imports modular Firebase JS SDK packages (`firebase/auth`, `firebase/messaging`, `firebase/firestore`) and uses **Firestore read-only `onSnapshot` listeners exclusively** (zero SSE in the customer app). The Back Office bundle connects `EventSource` to `GET /admin/api/stream` on `admin-api` (`withCredentials: true`) for live queue/job invalidations and subscribes to Firestore `/staff/{uid}/topbar` for 30-second SLA pill freshness (`B.2.5`). |
| TEC-FE-8 | Self-host Plus Jakarta Sans `.woff2` font files (no Google Fonts calls). Zero third-party font requests before cookie consent (`PRV-003`). |
| TEC-FE-9 | Accessibility WCAG 2.1 AA and responsive rules from product spec Part 25 apply across all screens. |
| TEC-FE-10 | Budgets: initial JS <= 200 KB gzip for public pages, <= 350 KB gzip for `/app/index.html`, <= 400 KB gzip for `/admin/index.html`; route-level code splitting; Largest Contentful Paint <= 2.5 s on a mid-range phone over 4G. |
| TEC-FE-11 | **Runtime locales, display currency and editable product text (`LNG-001`, `CUR-004`, `25.8` `CPY-020..026`):** zero hard-coded customer copy in components. Every customer-facing label, hint, status name, empty state and error resolves a `content_strings` key from the published locale bundle (`GET /api/v1/content-bundle/{locale}`, cached in Cloud CDN / Valkey and refreshed within `< 5 minutes` via `dyna-config-events`, `CPY-026`), falling back per key to English (`en`). Customer screens honour `users.locale` and `users.display_currency` (rendering campaign-currency minor units plus `"approximately"` converted amounts from hourly `fx_rates` when `< 24 h` old, and hiding the converted hint whenever no rate newer than 24 h exists, `CUR-004`). Back Office `/admin/*` stays in English (`LNG-001`). |

### 3.3 Content Security Policy and headers

Set at the load balancer (custom response headers) and in pre-rendered HTML. Because `static` and `public-media` sit behind the load balancer, private files stream from same-origin `/api/content/{uuid}`, and pre-launch lead forms are first-party (`DEC-14`), **`img-src`, `media-src` and `script-src` require no storage or marketing-form third-party origins**.

| Header | Value |
|---|---|
| `Content-Security-Policy` | `default-src 'self'; script-src 'self' https://js.stripe.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/; frame-src https://js.stripe.com https://hooks.stripe.com https://www.google.com/recaptcha/; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://fcmregistrations.googleapis.com https://firebaseinstallations.googleapis.com https://storage.googleapis.com https://api.stripe.com; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; font-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests` |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains; preload` |
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Cross-Origin-Resource-Policy` | `same-origin` (API, admin-api and static); `cross-origin` only for `/media/*` if embedded elsewhere |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=(self "https://js.stripe.com")` |
| `Cache-Control` | Hashed assets: `public, max-age=31536000, immutable`. `/app/index.html`, `/admin/index.html` and `firebase-messaging-sw.js`: `no-cache`. |

Inline styles in the prototype are extracted into stylesheets to preserve `style-src 'self'`. Add `require-trusted-types-for 'script'` once framework build verification passes, with violation reporting to `/api/v1/csp-report`.

### 3.4 Static content hosting

| ID | Requirement |
|---|---|
| TEC-STA-1 | Bucket `static` (uniform bucket-level access, public access prevention **enforced**, `--web-main-page-suffix=index.html` so root `GET /` serves `index.html` instead of XML bucket listing; served only through the `EXTERNAL_MANAGED` LB backend bucket `dyna-bb-static` with **Private Bucket Access** granting `roles/storage.objectViewer` to `service-PROJECT_NUMBER@https-lb.iam.gserviceaccount.com` and `service-PROJECT_NUMBER@cloud-cdn-fill.iam.gserviceaccount.com`, Cloud CDN enabled, protected by `dyna-armor-edge`). Never a public bucket and never `storage.googleapis.com/...` URLs. |
| TEC-STA-2 | Deploy both Vite builds via `infra/scripts/55-deploy-app.sh` (`frontend/dist/app/assets/` -> `gs://<project>-static/app/assets/` and `frontend/dist/admin/assets/` -> `gs://<project>-static/admin/assets/`) with immutable content-hashed chunks (`Cache-Control: public, max-age=31536000, immutable`), updating `/app/index.html`, root `/index.html`, `/admin/index.html`, and `/firebase-messaging-sw.js` last (`Cache-Control: no-cache`, plus `/robots.txt` with `public, max-age=3600`) and invalidating those HTML/SW paths in Cloud CDN. Archive the previous 5 release manifests under `gs://<project>-static/releases/<git-sha>/{app,admin}/manifest.json` for instant rollback. |
| TEC-STA-3 | Cache: CDN cache mode `CACHE_ALL_STATIC`; published locale copy bundles (`/content-bundles/{locale}.{release}.json` or API-backed CDN objects) invalidate automatically via `worker` on `content_releases` publish (`CPY-026`). |
| TEC-STA-4 | `public-media` bucket (second private `EXTERNAL_MANAGED` backend bucket `dyna-bb-public-media` under `/media/*`, same `https-lb` and `cloud-cdn-fill` service-agent IAM bindings + `dyna-armor-edge`) for assets that are public by design: creator profile photos and portfolio items on **Approved** profiles with visibility `public_profile` (`22.3`, `22.10`), and published public help-center images. Clean files are promoted from `files` to `public-media` by `worker` only when public-eligible, and deleted from `public-media` with immediate Cloud CDN cache invalidation when unlisted or when a creator is suspended or rejected. Everything else stays in private `files` (section 8). |

---

## 4. Edge: load balancer and Cloud Armor

### 4.1 Load balancer

| ID | Requirement |
|---|---|
| TEC-LB-1 | One **global external Application Load Balancer** (`EXTERNAL_MANAGED`), anycast IPv4 (`dyna-lb-ip`, `34.149.118.34` in `portal-dyna-dev`), SSL certificates attached on `dyna-https-proxy`: self-managed Let's Encrypt PEM bundles in `dev` (`SELF_MANAGED_CERT_BUNDLES` in `dev.env` extracting leaf + intermediate chain and traditional RSA/EC key from gitignored `certificates/*.pem` into expiry-versioned `dyna-cert-dev-YYYYMMDD` and `dyna-cert-admin-dev-YYYYMMDD` resources for zero-downtime rotation) and Google-managed `dyna-managed-cert` covering `dynamisia.com`, `www.dynamisia.com`, `app.dynamisia.com`, and **`admin.dynamisia.com`** in `stg`/`prod` (`BKO-003c`). Port 80 redirects (`301`) to HTTPS; HTTP/2 and QUIC (HTTP/3) enabled; TLS policy `RESTRICTED` in prod (`MODERN` in dev/stg, min TLS 1.2). |
| TEC-LB-2 | Declarative URL map (`infra/configs/url-map-https.yaml.tpl`, validated via `gcloud compute url-maps validate` before import): (1) `/admin/healthz`, `/admin/api`, and `/admin/api/*` (priority `10` on both primary and `admin.<domain>` hosts) route to backend service **`dyna-bs-admin`** (serverless NEG **`dyna-neg-admin`** -> Cloud Run **`admin-api`**); (2) `/admin` and `/admin/*` (priority `20`, and default routes on `admin.<domain>`) route to `dyna-bb-static` with `customErrorResponsePolicy` returning `/admin/index.html` (`200`); (3) legacy `/a` and `/a/*` paths (priorities `30..36`, including exact `B.2.3` remaps `/a/overview` -> `/admin`, `/a/campaign/*` -> `/admin/campaigns/*`, `/a/payments` -> `/admin/finance/payments`, `/a/trust` -> `/admin/safety`, `/a/help` -> `/admin/help-cms`, `/a/audit` -> `/admin/audit-log`) return **HTTP `301` redirects** (`BKO-030`); (4) `/healthz` and `/api/*` (priority `40` on primary hosts, including `/api/content/{uuid}`, plus `/api/content/*` on `admin.<domain>` for watermarked staff previews) route to backend service **`dyna-bs-api`** (serverless NEG **`dyna-neg-api`** -> Cloud Run **`api`**); (5) `/media/*` (priority `50`) routes to `dyna-bb-public-media`; (6) default routes to `dyna-bb-static` with `customErrorResponsePolicy` returning `/app/index.html` (`200`). |
| TEC-LB-3 | Cloud Run request timeouts: **`900 s` (15 min)** on Cloud Run `api` solely to permit multi-GB chunked/HTTP2 streaming downloads on `GET /api/content/{uuid}` (`8.2`) (**SSE is completely disabled on `api`**), and **`900 s`** on Cloud Run `admin-api` to support Back Office `GET /admin/api/stream` SSE connections (which hold **zero** Cloud SQL connections) and staff export downloads. (Compute Engine `dyna-bs-api` and `dyna-bs-admin` omit custom `timeoutSec` because Serverless NEGs inherit Cloud Run's `--timeout` directly.) All JSON handlers on `/api/v1/*` and `/admin/api/*` enforce a strict **15 s** handler timeout via `tower-http` (`TEC-APP-9`; 35 s on synchronous Dyna calls). |
| TEC-LB-4 | Both Cloud Run `api` and Cloud Run `admin-api` enforce `--ingress=internal-and-cloud-load-balancing` (`worker` enforces `--ingress=internal`). Default `*.run.app` URLs are unreachable from the internet. |
| TEC-LB-5 | Cloud CDN is enabled on `dyna-bb-static` and `dyna-bb-public-media` only. All `dyna-bs-api` and `dyna-bs-admin` responses carry `Cache-Control: private, no-store` (or `private, max-age=300` on immutable preview proxies) except explicitly versioned public copy bundles. |
| TEC-LB-6 | Access logs enabled on both `dyna-bs-api` and `dyna-bs-admin` (`logging-sample-rate = 1.0`) and exported to Cloud Logging. |
| TEC-LB-7 | Custom request headers added by the LB on `dyna-bs-api` and `dyna-bs-admin`: `X-Client-Geo-Country: {client_region}` and `X-Client-Geo-City: {client_city}` (used for sign-up country prefill, `GLB-005` enforcement in `ACC-007`, and `audit_request_meta.geo_country`; client-supplied headers of the same name are overwritten by the LB). |

### 4.2 Cloud Armor and edge rate limits

| ID | Requirement |
|---|---|
| TEC-ARM-1 | Attach three distinct Cloud Armor policies imported atomically via `gcloud compute security-policies import --file-format=json` (`infra/scripts/60-edge-lb-and-armor.sh`), with `advancedOptionsConfig.jsonParsing = STANDARD` (`jsonCustomContentTypes = ["application/problem+json", "application/vnd.api+json"]`) and Layer 7 Adaptive Protection (`adaptiveProtectionConfig.layer7DdosDefenseConfig.enable = true`, `ruleVisibility = STANDARD`) enabled on both backend policies: (1) customer backend policy **`dyna-armor-api`** (`CLOUD_ARMOR`) on `dyna-bs-api`; (2) dedicated Back Office backend policy **`dyna-armor-admin`** (`CLOUD_ARMOR`) on `dyna-bs-admin`; and (3) edge policy **`dyna-armor-edge`** (`CLOUD_ARMOR_EDGE`) on `dyna-bb-static` and `dyna-bb-public-media`. All 3 policies pack up to 5 CEL subexpressions per rule (avoiding unsupported `@in` operators and RE2 capture groups, and using `SRC_IPS_V1` `['*']` on `1200` catch-alls) to enforce all **13** preconfigured OWASP/Canary WAF sets + geo/method/traversal/rate rules inside **19 total custom CEL rules** (`<= 20.0` default global `SECURITY_POLICY_CEVAL_RULES` project quota). |
| TEC-ARM-2 | **Rule evaluation order (critical):** in Cloud Armor, a matching `throttle` or `rate_based_ban` rule whose traffic is below threshold executes `conform_action = allow` and **stops evaluation of lower-priority rules**. Priorities in both `dyna-armor-api` and `dyna-armor-admin` MUST be ordered strictly as: (1) `100-199` provider webhook throttle (`150` on `dyna-armor-api` only, matching strictly `POST ^/api/v1/webhooks/(?:stripe\|email/.*)$` so `conform_action = allow` exempts valid HMAC-signed webhook deliveries `< 600/60s` while non-POST or forged `/api/v1/webhooks/*` paths fall through into `210-375` WAF inspection); (2) `200-999` hard `deny(403)` rules (sanctioned geo + HTTP method allowlist + null-byte/CRLF/encoded-traversal guard at `210`, optional Back Office IP allowlist at `220`, and all 13 Critical CVE & OWASP CRS v3.3 + JSON-SQLi WAF sets consolidated across `300-375`, `4.2.0`); (3) `1000-1999` specific-to-general rate-limit rules (`1010`, `1050`, `1100`, `1200`); (4) `2147483647` default `allow`. All WAF rules (`300`, `320`, `350`, `365`, and `375` SQLi/XSS sensitivity 2) enforce `deny(403)` (`WAF_HIGH_SENSITIVITY_PREVIEW=false`, verified by `70-verify-posture.sh`). |
| TEC-ARM-3 | **Edge HTTP rate limits (`4.2.1`):** enforced in Cloud Armor keyed by client `IP` (`enforce_on_key = IP`) using valid Cloud Armor intervals (`60 s` or `300 s`) and returning HTTP `429` (`exceed_action = deny(429)`), with two-tier `rate_based_ban` thresholds for brute-force and spam surfaces. On `admin-api`, Cloud Armor IP rate limits (`1010` auth `10/300s`, `1100` mutations/reveals/exports `120/60s`, `1200` reads/SSE `600/60s`) sit in front of strict per-staff-user Valkey rate limits (`600` reads/min, `60` mutations/min, `10` reveals/min, `5` exports/hour, `B.7.1`). |
| TEC-ARM-4 | Geo rules: deny sanctioned region codes (`GLB-005`: `CU, IR, KP, SY, RU, BY`) at priorities `210`/`211` on `dyna-armor-edge` and priority `210` on `dyna-armor-api` (with valid `POST /api/v1/webhooks/(?:stripe\|email/.*)` deliveries exempted by priority `150` because Stripe and email provider webhooks originate globally) and `dyna-armor-admin`. |
| TEC-ARM-5 | **reCAPTCHA Enterprise** integrated for bot protection (`ACC-008`): action tokens verified on sign-up, login, password reset, first-party pre-launch lead submission (`POST /api/v1/public/leads`), and unauthenticated support contact; `/api/v1/webhooks/*` is excluded. |
| TEC-ARM-6 | **Layer 7 DDoS Adaptive Protection:** `adaptiveProtectionConfig.layer7DdosDefenseConfig.enable = true` (`ruleVisibility = STANDARD`) is enabled on both `dyna-armor-api` and `dyna-armor-admin` alongside always-on Google L3/L4 DDoS mitigation at the global ALB (`70-verify-posture.sh`). |
| TEC-ARM-7 | **Back Office network hardening (`BKO-003c`):** `dyna-armor-admin` supports an optional corporate-VPN / office CIDR allowlist at priority **`220`** (`ADMIN_ALLOWED_CIDRS` in `infra/env/*.env`, implemented as a negative `!inIpRange(origin.ip, ...)` `deny(403)` rule so allowlisted staff traffic still traverses WAF rules `300-375` and rate limits `1010-1200`), complemented by runtime config key `admin_ip_allowlist` (`B.3.18`) in `admin-api` middleware. Mandatory TOTP, `__Host-dyna_admin_sid` cookies and step-up verification stay enforced regardless. |
| TEC-ARM-8 | **Keying rule (no `Authorization` header keying):** never set `enforce_on_key = HTTP_HEADER` on `Authorization` (Cloud Armor truncates header keys at 128 bytes, collapsing RS256 Firebase JWTs into one bucket). Use `IP` at the edge, and enforce per-user/per-workspace/per-staff quotas in Valkey (`9.3`). |

#### 4.2.0 Consolidated Cloud Armor WAF & common-attack rule schedule (`dyna-armor-api` & `dyna-armor-admin`)

Both backend policies enable `advancedOptionsConfig.jsonParsing = "STANDARD"` (`jsonCustomContentTypes = ["application/problem+json", "application/vnd.api+json"]`) and Layer 7 Adaptive Protection, and pack up to 5 CEL subexpressions per rule (with valid `POST /api/v1/webhooks/(?:stripe|email/.*)` deliveries < `600/60s` handled at priority `150` while forged or non-POST `/api/v1/webhooks/*` requests fall through into `210-375` enforcement):

| Priority | Policy | Consolidated CEL Expression (`<= 5` subexpressions, non-capturing RE2) | Action | Attack Classes Mitigated |
|---|---|---|---|---|
| `210` / `211` | `dyna-armor-edge` | `origin.region_code == 'CU' \|\| 'IR' \|\| 'KP'` (`210`) and `'SY' \|\| 'RU' \|\| 'BY'` (`211`) | `deny(403)` | Sanctioned-jurisdiction blocking on `static` & `public-media` (`GLB-005`) |
| `210` | `api` & `admin` | `origin.region_code.matches('^(?:CU\|IR\|KP\|SY\|RU\|BY)$') \|\| !request.method.matches('^(?:GET\|HEAD\|POST\|PUT\|PATCH\|DELETE\|OPTIONS)$') \|\| request.path.matches('(?i).*(?:%00\|%0d\|%0a\|\\.\\./\|%2e%2e\|%252e).*')` | `deny(403)` | Sanctioned jurisdictions (`GLB-005`), HTTP verb tampering (`TRACE`, `TRACK`, `CONNECT`, WebDAV), null-byte/CRLF/double-encoded traversal |
| `220` | `admin` (opt.) | `!inIpRange(origin.ip, ...)` (when `ADMIN_ALLOWED_CIDRS != '*'`) | `deny(403)` | Corporate VPN / office CIDR boundary for `/admin/api/*` (`TEC-ARM-7`, `BKO-003c`) |
| `300` | `api` & `admin` | `cve-canary \|\| rce-v33-stable (s2, opt_out: id932200) \|\| lfi-v33-stable \|\| rfi-v33-stable (s1)` *(+ `protocolattack (s2)` on `admin`)* | `deny(403)` | Critical CVEs (Log4Shell/Spring4Shell), OWASP RCE (s2), LFI/path traversal, IP/query RFI & metadata SSRF |
| `320` | `api` & `admin` | `protocolattack (s2) \|\| scannerdetection (s2) \|\| sessionfixation \|\| php-v33-stable (s1, opt_out: id933160)` *(`scannerdetection (s2) \|\| sessionfixation \|\| nodejs \|\| java (s2) \|\| php (s1)` on `admin`)* | `deny(403)` | HTTP request smuggling/splitting, DAST scanners, session fixation, PHP webshells (avoiding PL3/4 prose FPs) |
| `350` | `api` & `admin` | `nodejs-v33-stable \|\| java-v33-stable (s2) \|\| sqli-v33-stable (s1) \|\| json-sqli-canary` *(`sqli (s1) \|\| json-sqli-canary \|\| xss (s1)` on `admin`)* | `deny(403)` | Node.js RCE/prototype injection, Java SSTI/deserialization (s2), SQLi (s1), nested JSON-SQLi |
| `365` | `api` | `evaluatePreconfiguredWaf('xss-v33-stable', {'sensitivity': 1})` | `deny(403)` | High-confidence reflected & stored Cross-Site Scripting (XSS s1; included in `350` on `admin`) |
| `375` | `api` & `admin` | `sqli-v33-stable (s2, opt_out: id942110/180/200/260/330/340/370/410/430/440) \|\| xss-v33-stable (s2)` | `deny(403)` | Enforced sensitivity-2 SQLi (JSON/NL false positives tuned) & full sensitivity-2 XSS (`WAF_HIGH_SENSITIVITY_PREVIEW=false`) |

#### 4.2.1 Cloud Armor rate-limit schedule (`dyna-armor-api` customer policy)

Thresholds are sized for SPA dashboards, HTML5 `<video>` `206` byte-range scrubbing on `/api/content/{uuid}`, 10-second campaign wizard autosaves (`WIZ-002`), batch upload initiation (`DLV-001`), and 5 to 15 agency or office users sharing one NAT IP, while keeping total project CEVAL rules `<= 19`:

| Priority | Scope / Endpoint group | Match expression | Action | Rate limit (`count` / `interval_sec`) | Ban threshold & `ban_duration_sec` | Rationale |
|---|---|---|---|---|---|---|
| `150` | Third-party webhooks | `POST` `^/api/v1/webhooks/(?:stripe\|email/.*)$` | `throttle` | `600` / `60 s` | None (`429` triggers provider retry) | Absorbs Stripe/inbound-email bursts without banning provider IPs |
| `1010` | Auth, register, login, social, password reset, verification, 2FA, support tickets, access requests & public leads (`DEC-14`) | `POST` `^/api(?:/v1)?/(?:auth/(?:signup\|register\|login\|social\|password-reset(?:/.*)?\|verify-email(?:/.*)?\|resend-verification\|2fa/recover)\|(?:creator/)?support/tickets\|public/leads\|access-requests)$` | `rate_based_ban` | `10` / `300 s` (5 min) | `25` / `300 s` -> ban `900 s` (15 min) | Stops account/register/login/reset floods, enumeration, ticket spam and `public_leads` floods |
| `1050` | Milestone funding, approval-release (`BR-06`), payouts, checkout, MCP, translation, enrichment, bulk exports & Dyna AI | `POST` `^/api(?:/v1)?/(?:(?:messages/)?translate\|mcp\|dyna/.*\|account/gdpr-export-request\|creator/(?:wallet/payout-now\|dyna/ask\|social-accounts/[^/]+/enrich\|shop/.*)\|.*/(?:publish\|qualifier\|fund(?:-m[23])?\|approve\|refund\|extend-rights\|exports/.*\|assets/zip\|ai/.*))$` | `throttle` | `30` / `60 s` | None | Protects money mutations (`BR-06`), MCP/AI/translation burst spend and exports |
| `1100` | General API state-changing writes | `POST\|PUT\|PATCH\|DELETE` `/api/*` | `throttle` | `120` / `60 s` | None | Covers 10 s wizard autosave (`WIZ-002`), upload initiation, messages, content results and review comments |
| `1200` | Global API catch-all (reads, `/api/content/{uuid}` streaming + fallback) | `SRC_IPS_V1` `['*']` (0 CEVAL quota) | `rate_based_ban` | `900` / `60 s` | `2400` / `60 s` -> ban `600 s` (10 min) | Accommodates HTML5 `<video>` `206` scrubbing (`BRD-11`) & shared corporate NATs while banning L7 floods |

---

## 5. Identity, 6 staff roles, sessions and onboarding

### 5.1 Identity Platform setup and provisioning

| ID | Requirement |
|---|---|
| TEC-AUTH-1 | Firebase project per environment, upgraded to **Identity Platform** (`infra/scripts/40-data-and-identity.sh` calls `POST .../identityPlatform:initializeAuth` idempotently before patching project config). Providers at launch: **email + password only** (`ACC-010`). **Direct client-side sign-up and deletion are disabled** in Identity Platform (`client.permissions.disabledUserSignup = true`, `disabledUserDeletion = true`) so nobody can call `accounts:signUp` with the public web API key to bypass `POST /api/v1/auth/signup`. For self-contained local development and automated verification when the Firebase Auth emulator is absent (`scripts/ci/verify-live-stack.py`), `20261123000004_local_auth_credentials.sql` provides an Argon2id-hashed `local_user_credentials` fallback strictly bypassed in production Identity Platform mode. `user_provider_links` is ready for future Google/LinkedIn linking (`ACC-006`). **One login = one account type (`DEC-08`, `BKO-001a`):** an email belongs to at most one `account_type` (`brand_user`, `creator`, or `staff`). |
| TEC-AUTH-2 | **Password policy:** minimum length **12 characters** for customer accounts (`ACC-001`) and **14 characters** for staff accounts (`BKO-001b`), enforced on provisioning, sign-up, reset and password change, paired with k-anonymity SHA-1 prefix lookup against the Have I Been Pwned range API (`api.pwnedpasswords.com`). |
| TEC-AUTH-3 | **Two-step verification and recovery codes (`ACC-013`, `BKO-002`, `BKO-004b`):** RFC 6238 TOTP via Identity Platform multi-factor (`adjacentIntervals = 1`), mandatory for **every staff role**, workspace Owners and agency payers, enforced by backend middleware on every request (`403 mfa_required` / `403 mfa_enrollment_required`). Enrolment generates 10 single-use CSPRNG recovery codes (`user_recovery_codes`, Argon2id/SHA-256 hashed). Consuming a recovery code (`POST /api/v1/auth/2fa/recover`) resets the lost TOTP factor via Admin SDK, sets `users.mfa_reenroll_required = true` (blocking all app and `/admin/*` actions until TOTP is re-enrolled), sends `N-ACC-05`, and for staff alerts all Super admins (`N-STF-22`, `BKO-004b`). |
| TEC-AUTH-4 | Email verification (`ACC-003`/`004`, 48 h), password reset (`ACC-014`, 1 h), email change (`ACC-015`, 24 h), workspace/agency invitations, and **staff provisioning links** (`BKO-001b`, `auth_action_tokens.purpose = 'admin_provisioning'`, 24 h) are minted by the backend (`auth_action_tokens`) and sent through the transactional email provider in localized branded templates (`NTF-005`/`006`, `LNG-001`). Firebase built-in email templates are never used. |
| TEC-AUTH-5 | **reCAPTCHA Enterprise** and **App Check** (`TEC-AUTH-7`) enforced in prod for Identity Platform, Cloud Firestore, FCM, and unauthenticated API routes (`/api/v1/auth/*`, `/api/v1/public/leads`, `/api/v1/support/tickets`). |
| TEC-AUTH-6 | Authorised domains restricted to environment hostnames (`dynamisia.com`, `app.dynamisia.com`, `admin.dynamisia.com`, plus `localhost` in dev only). Public Firebase web API key restricted by HTTP referrer and API surface. |
| TEC-AUTH-8 | **Email enumeration protection** enabled in Identity Platform and enforced via constant-work neutral responses across sign-up, login, reset and staff login endpoints (`ACC-002`, `ACC-010`, `ACC-014`). |
| TEC-AUTH-9 | `next` redirect parameters (`ACC-017`) accept validated relative in-app paths only; unified `/login` redirects authenticated `staff` accounts to `/admin` (`BKO-002`). |
| TEC-AUTH-10 | Identity Platform Admin SDK rights are held only by `dyna-sa-api` and `dyna-sa-admin`; no human holds standing Firebase Admin or staff role rights as a developer in prod (`BKO-022`). |
| TEC-AUTH-11 | **Staff provisioning and founding Super admin bootstrap (`20.12`, `BKO-001`..`001b`, `DEC-36`):** `staff` accounts can NEVER be created via `/register` or customer invitations; only an active `super_admin` can provision staff via `POST /admin/api/staff` (both founders hold `super_admin` in the pilot, `BKO-019`). `dynamisia bootstrap-admin` provisions `hello@dynamisia.com` with `must_change_password = true` and `mfa_reenroll_required = true`, blocking all `/admin/*` endpoints until a 14+ char password, TOTP factor, and recovery codes are completed at first login. |
| TEC-AUTH-12 | **Under-18 compliance blocklist (`BKO-128`, `BKO-129`, `DEC-36`):** sign-up (`POST /api/v1/auth/signup`), creator onboarding, and email/phone/social-handle updates compute deterministic `HMAC_SHA256` digests via Cloud KMS MAC key **`dyna-under18-hmac`** (`projects/.../cryptoKeys/dyna-under18-hmac`) and check `under_18_blocklist` (`email_hmac`, `phone_hmac`) and `under_18_blocklist_handles` (`handle_hmac`). Any match refuses registration/update with neutral copy and alerts Trust and safety (`N-STF-23`). Confirmed or suspected minor entries are retained until age 18 + 1 year, or 5 years when date of birth is unknown (`DEC-36`), then purged by `retention-purge`. |

### 5.2 Sign-up, optional personal workspace and creator onboarding

1. **Customer sign-up (`POST /api/v1/auth/signup`):** validates country (`GLB-005`), breached password (`ACC-001`), under-18 HMAC blocklist (`TEC-AUTH-12`), and single-account-type per email (`DEC-08`); creates the Firebase user, inserts `users` (with `locale` and `display_currency` defaults, `LNG-001`, `CUR-004`) and role rows in one transaction, sets minimal custom claims (`acct`, `staff`), and enqueues verification email.
2. **Brand & agency tenancy (`3.10`, `5.5`..`5.7`):** a brand user's initial personal workspace is optional and removable when unused (`WSP-004`/`005`); a brand user may hold **`0..N` workspace memberships** across different roles and campaign scopes (`WSP-001`, `ACL-009`), while agency users belong to an `agencies` (`agency_organisations`) tenant (`agency_members`) and access client workspaces solely through active `delegations` (`agency_delegations`) capped by `role_ceiling` (`ACL-010`).
3. **Creator onboarding (`5.4`, `FD-22`, `BR-15`, `BR-16`):**
   - **Social profiles required (`FD-22`):** onboarding requires **at least one** social account (`creator_social_profiles`: platform, URL, plus staff-recorded `follower_count` and verification fields), stored as `sensitive` and visible only to the creator and authorised staff (`operations`, `trust_safety`, `super_admin`) via logged reveal (`B.1.6`; Support never sees private socials, `FD-21`; brands never see socials or follower counts).
   - **Usage-rights terms required before first match (`BR-15`):** creator configures `creator_profiles.usage_rights_mode` (`included` or `add_on`) and `creator_usage_rights_rates` (`right`, `offered`, `max_term`, `term`, `amount_minor`, `currency`). Any offered right missing a fee displays `"Rights fee to agree"` and blocks staff match approval for campaigns requesting that right (`B.4.1`).
   - **Private shipping address (`BR-16`):** stored in encrypted `creator_private_addresses` (required before confirming a shipping job), accessible **only** to authorised Dynamisia staff via logged reveal, never to brands or agencies.
   - **Creator transparency over staff access (`BKO-026`, `FD-21`, `PRV-004`):** `GET /api/v1/me/privacy-access-log` (and GDPR data export `ACC-030`) surfaces `"Dynamisia team accessed your private details"` entries from `sensitive_reveals` (`created_at`, `reason_code`, `field_group`, omitting staff member names).

### 5.3 Customer vs Back Office sessions (`ACC-012`, `BKO-002`..`003`)

| ID | Requirement |
|---|---|
| TEC-SES-1 | **Customer sign-in (`api`):** performed in the browser with the Firebase SDK (`browserLocalPersistence` for 30-day `"Keep me signed in"`, else `browserSessionPersistence`, `ACC-012`). Customer SPA sends `Authorization: Bearer <ID token>` + `X-Session-Id` (`user_sessions`, `POST /api/v1/me/sessions`; in self-contained local/dev mode without the Firebase emulator, `POST /api/v1/auth/login` issues an `HttpOnly` `dyna_sid` session cookie backed by `user_sessions`). Customer max `auth_time` age is **30 days**. |
| TEC-SES-2 | **Customer step-up (`TEC-SES-5`):** sensitive customer mutations (change password/email/2FA, fund a milestone, update payout bank details, delete account) require `auth_time` within **5 minutes**, else `401 reauth_required`. (Payer release is no longer a separate action because funding `3/3` authorises release on brand approval, `BR-06`, `BR-08`.) |
| TEC-SES-3 | **Back Office staff sessions (`admin-api`, `BKO-003`, `ACC-012`):** staff sign in at `/admin/login` with Firebase email/password + TOTP, then exchange the fresh MFA-verified ID token at `POST /admin/api/auth/login` (`/admin/api/auth/session`) for a server-side session cookie **`__Host-dyna_admin_sid`** (`dyna_admin_sid` over plain `http://127.0.0.1:9011` in local dev; `HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/`, signed/MACed with `admin-session-hmac-key` and backed by `user_sessions` in PostgreSQL + Valkey; in `dev` where `ENABLE_VALKEY=false`, `ADMIN_MAX_INSTANCES=1` keeps in-memory session state consistent). Staff sessions enforce an **8-hour absolute lifetime** and a **45-minute idle timeout** measured from the last authenticated request (the UI shows a warning modal at **40 minutes** idle; `BKO-JOB-020` expires idle sessions every minute and writes `audit_events`). Every state-changing `/admin/api/*` call MUST also carry **`X-CSRF-Token`** (HMAC-bound to the session via `admin-csrf-hmac-key`, `B.7.1`). Service-to-service job triggers use Google-signed OIDC tokens, never staff cookies. |
| TEC-SES-4 | **Back Office 10-minute per-family TOTP Step-Up (`BKO-002a`):** `POST /admin/api/auth/step-up` verifies a live 6-digit TOTP code and records a **10-minute** grant scoped to the specific action family in `admin_sessions` / Valkey (`stepup:{sid}:{family}`). Required (`401 step_up_required` otherwise) before: approving a payout or refund, confirming a two-person approval (`approval_requests`), executing a dispute money outcome, changing configuration or feature flags, changing staff roles, revealing bank details, exporting the audit log, and starting `"View as"`. |
| TEC-SES-5 | **Staff lockout & new-device alerts (`BKO-003a`, `BKO-003b`):** 5 failed password or TOTP attempts within 15 minutes lock the staff account for 15 minutes, send `N-ACC-04`, write an `audit_events` row, and email all Super admins (`N-STF-22`). Any staff sign-in from a new device sends `N-ACC-07` to the staff user and `N-STF-22` to all other Super admins. |
| TEC-SES-6 | **Immediate global revocation:** password change/reset, 2FA reset, staff disable (`POST /admin/api/staff/:id/disable`, `BKO-004a`), role removal, account suspension, or `"sign out everywhere"` updates `users.tokens_valid_after` in Postgres, evicts Valkey `usr:{uid}` and `adm_ses:*` entries, revokes `user_sessions` and `admin_sessions`, and calls Firebase `revokeRefreshTokens`, terminating every customer and staff session immediately. |

### 5.4 Token & session verification and the 6 staff roles (`3.5`, `B.1.2`)

| ID | Requirement |
|---|---|
| TEC-VER-1 | `api` verifies customer Firebase ID tokens locally (pinned `RS256`, JWKS cached per `Cache-Control`, `iss`/`aud`/`exp`/`iat`/`auth_time` validated, clock skew <= 60 s, fail closed if JWKS expired and unreachable). `admin-api` verifies `__Host-dyna_admin_sid` against Valkey/Postgres (`expires_at <= 8h`, `last_active_at <= 45m`, `created_at >= users.tokens_valid_after`), validates `X-CSRF-Token` on mutations, and enforces mandatory `audit_reason` / `X-Audit-Reason` (8-1,000 chars, `422 audit_reason_required`, `BKO-005`). |
| TEC-VER-2 | **6 Staff Roles & Extra Permissions (`3.5`, `3.8`, `B.1.2`, `B.1.3`):** `staff_role_assignments` assigns one or more active roles from **`super_admin`**, **`operations`**, **`finance`**, **`support`**, **`trust_safety`** (replacing `moderator`), and **`account_manager`**, plus optional `extra_permissions` (**`dispute_lead`**, **`ai_review`**). Effective permissions are the union of active roles enforced per endpoint against the 70-row `B.1.3` permission matrix (verified 1:1 in `B.7.2` / Appendix F): `account_manager` is strictly restricted to workspaces where `workspaces.account_manager_id = staff_uid` and agencies where `agencies.account_manager_id = staff_uid` (plus client workspaces where that agency is the payer, `BKO-016..018`); permanent bans (`B.1.3` #27), feature flags (#50), staff role management (#51), audit export (#53), forced transitions (#58), config rollback (#63), DSR execution (#65), glossary renames/legal versions (#67), and daily pilot thresholds (#70) are **`super_admin` only** (`trust_safety` proposes permanent bans; `operations` proposes emergency ownership transfers). |
| TEC-VER-3 | **Read-only `"View as"` (`ACL-007`, `BKO-007`):** permitted for **`super_admin`, `operations`, `support`, and `trust_safety`** (`SA, OPS, SUP, TS` after TOTP step-up `BKO-002a` and `audit_reason`), targeting brand users, agency users, or creators (**never** staff accounts). Creates an `impersonation_sessions` row with a hard **30-minute expiry** (`BKO-JOB-020`), displays the `ACL-007` read-only banner, rejects every non-`GET` customer call with `403 impersonation_read_only`, blocks `variant=original` file downloads (watermarked previews only), disables Dyna calls, suppresses read-receipt side effects, and logs start, end and every route in `impersonation_page_views`. |

### 5.5 Identity Platform alignment notes

| Spec item | Handling |
|---|---|
| `ACC-011` / `BKO-003a` lockout (5 failures in 15 min -> 15 min lock, `N-ACC-04`, plus `N-STF-22` for staff) | Customer sign-in uses Identity Platform throttling + reCAPTCHA Enterprise plus an Identity Platform Cloud Audit Log sink -> Pub/Sub -> `worker` for `N-ACC-04` and `audit_events` (D-4). Staff login (`/admin/login` -> `POST /admin/api/auth/session` and TOTP step-up) tracks exact 5-in-15-min failure counters in Postgres/Valkey (`BKO-003a`) and triggers 15-min lock + `N-ACC-04` + `N-STF-22`. |
| `ACC-01` / `BKO-004b` 2FA recovery codes | Backend-managed 10 single-use hashed `user_recovery_codes` reset TOTP and enforce immediate TOTP re-enrolment (`mfa_reenroll_required = true`) before any workspace or `/admin/*` access (`TEC-AUTH-3`). |
| `ACC-01` per-device session list | Customer devices tracked in `user_sessions` (`X-Session-Id`); staff sessions tracked in `admin_sessions` (`__Host-dyna_admin_sid`). |

---

## 6. Browser notifications: Firebase Cloud Messaging

### 6.1 Scope note

Product spec `NTF-001` keeps browser push optional at launch (`22.12` `push_tokens` / `push_delivery_attempts`). Because this GCP architecture includes FCM HTTP v1, web push is wired behind a feature flag (`feature_web_push`) alongside in-app and email notifications while honouring every rule in Part 21 and `B.10`.

### 6.2 Components & behaviour

| ID | Requirement |
|---|---|
| TEC-PUSH-1 | `firebase-messaging-sw.js` served at `/` from `static` (`Cache-Control: no-cache`). Permission is requested **only from an explicit user gesture** in Notification preferences (`BRD-28`/`CRT-28`). Tokens stored encrypted at rest in `push_tokens` (`POST /api/v1/me/push-tokens`) and sent from `worker` via FCM HTTP v1 (`dyna-sa-worker` OAuth2, no legacy server keys). |
| TEC-PUSH-2 | Unregister on logout (`DELETE /api/v1/me/push-tokens/{id}`), revoke on FCM `UNREGISTERED` / `INVALID_ARGUMENT`, and prune tokens unused for 60 days. |
| TEC-PUSH-3 | **Payload privacy (`PRN-05`, `MSK-001`):** push payloads carry generic localized titles (`LNG-001`), relative allowlisted `deep_link` paths, and `collapse_key` (10-min merge window `NTF-007`); **never** message text, creator legal surnames, addresses, phones, social links, or bank details. Quiet hours (22:00-08:00 recipient local time) suppress non-mandatory pushes (`NTF-004`). |

---

## 7. Backend (Rust modular monolith on Cloud Run)

### 7.1 Language, toolchain and libraries

| Area | Choice |
|---|---|
| Rust | Stable toolchain pinned in `rust-toolchain.toml`; edition 2024; `#![forbid(unsafe_code)]` in all workspace crates |
| Async runtime / HTTP | `tokio`, `axum` (REST JSON, chunked/HTTP2 byte-range streaming for `/api/content/{uuid}`, and zero-DB-connection SSE for `GET /admin/api/stream`), `tower` / `tower-http` (tracing, 15 s timeouts, body limits, compression, request id) |
| Database | `sqlx` (compile-time-checked queries, offline `.sqlx` metadata committed), `sqlx migrate` |
| Serialisation / validation | `serde` (`deny_unknown_fields`), bounded newtypes with `TryFrom`, `csv` for Meta/TikTok/Dynamisia results imports (`RES-003`), `jsonschema` for Dyna outputs |
| API docs | `utoipa` (two isolated OpenAPI 3.1 specs: customer `/api/v1/*` and Back Office `/admin/api/*`) |
| Auth & crypto | `jsonwebtoken` (`RS256` JWKS verification); `aes-gcm` / `chacha20poly1305` envelope encryption with Cloud KMS `dyna-field-kek`; Cloud KMS `macSign`/`macVerify` (`dyna-under18-hmac`, `HMAC_SHA256`); `argon2` / `sha2` (recovery codes & daily `audit_events` hash chain); `hmac` + `subtle` (constant-time comparisons for `__Host-dyna_admin_sid`, `X-CSRF-Token`, `/api/content/{uuid}` tokens, and inbound email `Reply-To` tokens) |
| Real-time, events & cache | Cloud Firestore REST/gRPC client (`/users/{uid}/...` and `/staff/{uid}/topbar`); Google Cloud Pub/Sub client (`dyna-config-events`); `fred` for Memorystore Valkey (TLS + IAM auth) |
| Payments & documents | Typed `reqwest` (`rustls`, no OpenSSL) for Stripe (Payments, Connect, Tax, Invoicing), GCS, Anthropic/Vertex, email, FCM, HIBP, and hourly market FX feeds; `typst` / `typst-pdf` (bundled Plus Jakarta Sans) for `DYN-YYYY-######` invoices (`TAX-001`), monthly statements (`MPO-011`), dispute/case PDFs (`B.1.3` #59) and pilot end reports (`BKO-281`); `async_zip` for streaming ZIPs (`AST-003`, `ACC-030`); `icalendar` for `.ics` feeds |
| Quality gates | `cargo fmt`, `cargo clippy -D warnings`, `cargo deny`, `cargo audit`, `cargo nextest`, `cargo llvm-cov` |

### 7.2 Workspace layout

```text
backend/
  Cargo.toml                (workspace)
  migrations/               forward-only SQL DDL, RLS policies, triggers & 510 v_kpi_* views (embedded by crates/db)
  crates/
    api/            customer HTTP router (/api/v1/*), /api/content/{uuid} streaming, docs/openapi/openapi-customer.json
    admin_auth/     staff sessions, TOTP & 10m step-up verifier, CSRF HMAC, 6-role 70-row RBAC (rbac_manifest.toml),
                    AM workspace/agency scoping, 8-group field redaction, impersonation capability tokens
    admin_api/      Back Office HTTP router (/admin/api/*), RequireAuditReason/rate-limit middleware, Omnibox parser,
                    zero-DB-conn /admin/api/stream SSE, docs/openapi/openapi-admin.json
    app/            use-cases (commands/queries), atomic transactions, Section 3.10 tenancy guards
    domain/         pure types, Part 23 + B.5 state machines, BR-01..BR-19 rules, integer money/rounding
    db/             sqlx repositories, sqlx::migrate!("../../migrations"), workspace RLS helpers, 510-metric queries
    auth/           Identity Platform JWT & Admin client, MFA/recovery codes, customer sessions & capabilities
    payments/       Stripe Connect/Tax/Invoicing, 16-account ledger (T-01..T-18, T-99), hourly FX, R-01..R-09
    shipping/       Dynamisia-managed shipping_tasks & shipping_lines, quote gate, 30d address reveal lock
    content/        editable content_strings, versions, glossary_terms, locale bundles & Pub/Sub cache sync
    notifications/  Part 21 + B.10 registry, locale rendering, in-app, Firestore projections, email, FCM
    storage/        workspace-prefixed GCS streams, resumable quarantine uploads, ClamAV & Transcoder jobs
    documents/      Typst PDFs, streaming async_zip archives, Meta/TikTok CSV results parser, .ics builders
    ai/             Dyna LlmProvider, typed minimal inputs, help retrieval, pre/post-masked translation
    masking/        contact masking (MSK-001) + copy hygiene filters (CPY-002..004)
    jobs/           outbox_messages, scheduled_jobs (BKO-JOB-001..032), audit-export, pilot-daily-snapshot
    common/         config, RFC 9457 errors, UUIDv7 ids, UTC clock, KMS envelope & HMAC helpers
  bin/
    dynamisia/      single binary: `serve | serve-admin | worker | migrate | seed | seed-metrics | bootstrap-admin | job <name>`
```

Dependency rule: `domain` has zero I/O dependencies; `app` depends on `domain` and traits; `api` and `admin_api` (backed by `admin_auth`) are separate HTTP crates compiled into the single `dynamisia` binary and selected at startup via `RUN_MODE`. `migrate` runs `backend/migrations/` and invokes `seed-metrics` idempotently from `docs/dynamisia_metric_catalogue_510.xlsx`.

### 7.3 Cloud Run services, Pub/Sub, jobs and service accounts

| Service / resource | Run mode & identity | Notes |
|---|---|---|
| `api` (Cloud Run Service) | `RUN_MODE=serve`, `dyna-sa-api` | Customer REST API (`/api/v1/*`) and `GET /api/content/{uuid}` chunked byte-stream proxy (**SSE disabled**). `--ingress=internal-and-cloud-load-balancing` behind `dyna-bs-api` + `dyna-armor-api`. Concurrency 80, CPU 1-2, memory 512 MiB-1 GiB, min instances 1 in prod (0 in dev/stg), max instances capped to Cloud SQL connection budget, timeout 900 s (15 s JSON handler timeout). |
| `admin-api` (Cloud Run Service) | `RUN_MODE=serve-admin`, `dyna-sa-admin` | Dedicated Back Office API (`/admin/api/*`) and **`GET /admin/api/stream` SSE** (`FD-12`, `B.11.1`). `--ingress=internal-and-cloud-load-balancing` behind `dyna-bs-admin` + `dyna-armor-admin`. Concurrency 80, CPU 1, memory 512 MiB-1 GiB, min instances 1 in prod (0 in dev/stg), max instances 5-10, timeout 900 s. **SSE handlers subscribe in-memory to Pub/Sub `dyna-config-events` and Valkey channels and NEVER hold a Cloud SQL connection across SSE frames.** |
| `worker` (Cloud Run Service) | `RUN_MODE=worker`, `dyna-sa-worker` | Internal only (`--ingress=internal`, `--no-allow-unauthenticated`), **instance-based billing (`--no-cpu-throttling`)**, `min_instances = 1` in stg/prod. Runs continuous `outbox_messages` dispatch (`BKO-JOB-026`) and 1-minute / 5-minute `scheduled_jobs` SLA loops (`BKO-JOB-001..021`, `028`, `030`: 72 h review reminders/escalations, 72 h confirmation expiry, 48 h replacement window `CAN-005`, 20 h/24 h support SLA alerts, 2/3 & 3/3 funding reminders, 1-min idle staff session & 30-min `"View as"` expiry, 5-min masking case aggregation, and `< 5 min` `content_releases` / `config_releases` Pub/Sub verification). |
| `dyna-config-events` (Cloud Pub/Sub) | Published by `admin-api` / `worker`; subscribed by `api`, `admin-api`, `worker` | EU-pinned (`europe-west1,europe-west4`) topic carrying `config_releases`, `feature_flags`, `content_releases` (`CPY-026`), and Back Office queue invalidation events so every running Cloud Run instance refreshes Valkey/in-process caches in well under 5 minutes and fans out SSE updates to connected staff browsers. |
| `scan-file` (Cloud Run Job) | `RUN_MODE=job`, `dyna-sa-scan` | Triggered via Eventarc (`object.v1.finalized` on `uploads-quarantine` -> `worker` fast `< 2 s` enqueue). Runs `concurrency = 1`, 4 vCPU / 8-16 GiB RAM: size check, ClamAV stream scan, magic-byte check (rejecting SVG/HTML, `DEC-13`), `ffprobe`, and burned-in watermarked 720p review proxy generation (`8.3`). |
| Scheduled Cloud Run Jobs | `RUN_MODE=job`, `dyna-sa-worker` | Triggered by Cloud Scheduler (`50-compute-and-jobs.sh`): `migrate` (pre-deploy DDL + 510-metric seed); **`reconcile-payments`** (`15 * * * *`: hourly webhook-delta check + daily full Stripe balance check across **`R-01..R-09`**, `BKO-JOB-004`); **`fx-rates-sync`** (`0 * * * *`: **hourly** live market FX sync into `fx_rates`, `CUR-004`, `BKO-JOB-029`); **`audit-export`** (`10 1 * * *`: nightly verification of `audit_events` daily SHA-256 chain + signed NDJSON export to locked 10-year `audit-archive` bucket + `audit_export_manifests`, `BKO-JOB-022`); **`pilot-daily-snapshot`** (`5 6 * * *`: 06:30 Europe/Lisbon 50-metric snapshot + 7-day recompute into `pilot_daily_snapshots` + 07:30 `N-STF-25` digest, `BKO-JOB-031`); **`metrics-refresh`** (`*/15 * * * *`: KPI & 510-metric materialized view refresh, `BKO-JOB-025`); **`retention-purge`** (`30 2 * * *`: 12m `audit_request_meta` partition drop, 30d AI prompt purge, **30d post-`Paid`/`Cancelled` shipping-address reveal lock `JOB-008`**, expired `under_18_blocklist` purge `BKO-129`, DSR due reminders `BKO-JOB-024`, 90d notifications, 150d Studio warnings, 90d archived workspaces); `shop-releases` (`10 * * * *`); `digests` (`*/15 * * * *`: unread message batches, daily/weekly digests, open-ticket founder check `BKO-JOB-027`, 7d/30d content-results checkpoints `N-BRD-20` `BKO-JOB-032`); `monthly-statements` (`0 4 1 * *`); `seed` (dev/stg only). |

Service accounts (`infra/scripts/10-iam-and-kms.sh` and `30-storage.sh`, one per workload, zero user-managed keys):

| Identity | Main permissions |
|---|---|
| `dyna-sa-api` (`SA_API`) | Cloud SQL (`app` role, subject to RLS); Secret Manager (`database-url-api`, `db-app-password`, `content-token-hmac-key`, `inbound-email-hmac-key`, `stripe-secret-key`, `stripe-webhook-secret`, `anthropic-api-key`, `email-inbound-webhook-secret`); KMS `cryptoKeyEncrypterDecrypter` on `dyna-field-kek` and `signerVerifier` on `dyna-under18-hmac`; Storage `objectCreator` on `uploads-quarantine` and `objectViewer` on `files` / `exports`; Firestore `datastore.user`; Identity Platform Admin; reCAPTCHA Enterprise Agent; Valkey `dbConnectionUser`; Pub/Sub publisher/subscriber (`dyna-config-events`). |
| `dyna-sa-admin` (`SA_ADMIN`) | Cloud SQL (`staff_admin` / `staff_bypass` role with mandatory transaction-bound `audit_events`); Secret Manager (`database-url-admin`, `db-staff-admin-password`, `admin-session-hmac-key`, `admin-csrf-hmac-key`, `audit-sign-hmac-key`, `content-token-hmac-key`, `stripe-secret-key`, `anthropic-api-key`); KMS `cryptoKeyEncrypterDecrypter` on `dyna-field-kek` and `signerVerifier` on `dyna-under18-hmac`; Storage `objectViewer` on `audit-archive` and `files`, `objectViewer` + `objectAdmin` on `exports`; Firestore `datastore.user`; Identity Platform Admin; Valkey `dbConnectionUser`; Pub/Sub publisher/subscriber (`dyna-config-events`, `dyna-admin-topbar`). |
| `dyna-sa-worker` (`SA_WORKER`) | Cloud SQL (`worker`, `migrator` on `migrate` job, & `readonly` roles); Secret Manager (`database-url-worker`, `database-url-migrator`, `db-worker-password`, `db-migrator-password`, `audit-sign-hmac-key`, `inbound-email-hmac-key`, `stripe-secret-key`, `stripe-webhook-secret`, `anthropic-api-key`, `email-provider-api-key`); KMS `cryptoKeyEncrypterDecrypter` on `dyna-field-kek` and `signerVerifier` on `dyna-under18-hmac`; Storage `objectCreator` on `audit-archive` and `uploads-quarantine`, `objectAdmin` on `files`, `exports`, `public-media`, and `static`; Compute `loadBalancerAdmin` (CDN cache invalidation); FCM Admin; Transcoder Admin; Firestore `datastore.user`; Valkey `dbConnectionUser`; Pub/Sub publisher/subscriber; Run Jobs invoker. |
| `dyna-sa-scan` (`SA_SCAN`) | Storage `objectAdmin` on `uploads-quarantine` (read/delete), `objectCreator` on `files`; Transcoder Admin; Cloud SQL (`worker` role via `database-url-worker` / `db-worker-password`, updating `files` scan/media metadata) and Secret Manager (`audit-sign-hmac-key`). |
| `service-PROJECT_NUMBER@https-lb.iam.gserviceaccount.com` & `service-PROJECT_NUMBER@cloud-cdn-fill.iam.gserviceaccount.com` | GCP-managed LB and Cloud CDN fill service agents: `roles/storage.objectViewer` on `static` and `public-media` private buckets only (`TEC-STA-1`, `TEC-STA-4`). |
| `dyna-sa-ci` (`SA_CI`) | Keyless Workload Identity Federation only: Artifact Registry writer, Cloud Build editor, Cloud Run developer, `serviceAccountUser` on runtime SAs, Secret Manager accessor on `db-migrator-password` / `database-url-migrator`, Storage `objectAdmin` on `static`, Firebase Rules admin, Compute LB admin. |

### 7.4 API conventions: `/api/v1/*`, `/admin/api/*` and `/api/content/{uuid}`

| ID | Requirement |
|---|---|
| TEC-API-1 | **Split API surfaces:** customer REST + JSON lives on `api` under `/api/v1/*`, with workspace-scoped routes under `/api/v1/workspaces/{workspace_id}/...` (`campaigns`, `jobs`, `assets`, `results`, `shipping`, `threads`, `brand-profile`, `goals`, `qualifier`, `people`, `billing`, `exports`) and non-workspace routes under `/api/v1/me/*`, `/api/v1/creator/*` (including `/api/v1/creator/stats`, `CRT-33`), `/api/v1/agency/*`, `/api/v1/help/*`, `/api/v1/content-bundle/{locale}`, `/api/v1/translate`, `/api/v1/public/leads` (`DEC-14`), and `/api/v1/auth/*`. **All staff endpoints live exclusively on `admin-api` under `/admin/api/*`** with dated header `Dynamisia-Api-Version: 2026-11-21` (`B.7.1`, `B.7.2`); there are **no** `/api/v1/staff/*` endpoints on `api`. |
| TEC-API-2 | Errors follow **RFC 9457 `application/problem+json`** with stable machine codes (`reauth_required`, `mfa_required`, `mfa_enrollment_required`, `step_up_required`, `audit_reason_required`, `version_conflict`, `idempotency_key_reused`, `invalid_transition`, `final_third_unfunded`, `usage_rights_exceeds_budget`, `shipping_not_funded`, `impersonation_read_only`, `reconciliation_blocked`, `quota_exceeded`, `rate_limited`) and `request_id`. |
| TEC-API-3 | **Idempotency (`PAY-017`, `B.7.1`):** every mutation that moves money, approves deliverables (which releases payment, `BR-06`), creates records or dispatches notifications MUST send `Idempotency-Key` (UUID), stored in `idempotency_keys` (`scope = actor_id + route`, 24 h TTL); reusing a key with a different payload returns `422 idempotency_key_reused`. |
| TEC-API-4 | **Optimistic concurrency:** mutable entities carry integer `version`; decision and update routes require `If-Match: <version>`, returning `409 version_conflict` (or `412`) on stale versions. |
| TEC-API-5 | Cursor pagination (`?limit=25`, max `100`, `&cursor=...` returning `next_cursor`) and allowlisted `?sort=` fields. |
| TEC-API-6 | Times in RFC 3339 UTC; money as integer minor units + ISO 4217 `currency` (`CUR-006`); campaign deadlines computed at `23:59` in `deadline_tz` (`TIM-002`). |
| TEC-API-7 | JSON body limit 1 MB; file uploads go directly to `uploads-quarantine` via size-locked resumable sessions (`8.2`); file downloads stream out through `GET /api/content/{uuid}` (`TEC-API-10`) in 64 KiB chunks. |
| TEC-API-10 | **Content serving (`GET /api/content/{uuid}`):** streams private files, burned-in watermarked review proxies (`?variant=preview`) and exports from `files` / `exports` behind the LB (`200 OK` or `206 Partial Content` for `<video>` scrubbing). Accepts `Authorization: Bearer` or a 5-minute HMAC capability token (`?t=...` from `POST /api/v1/content/{uuid}/token` bound to `(user_id, workspace_id, file_uuid, variant, disposition, impersonation_flag)`). Enforces `malware_status == 'clean'`, workspace/participant isolation, **`REV-002` (denies `variant=original` before approval and during `"View as"` sessions)**, and `AST-004` (raw footage rights), writing an `audit_events` row (`AST-005`). |

### 7.5 Authorisation, Section 3.10 tenancy model and field redaction

| ID | Requirement |
|---|---|
| TEC-AZ-1 | Centralised policy engine in `auth` / `admin_api`: customer handlers call `can_customer(principal, workspace_ctx, action, resource)` implementing `3.6`, `3.7`, `3.9` and **`3.10` (`ACL-009..015`)**; Back Office handlers call `can_staff(staff_ctx, endpoint_policy, resource_scope)` implementing the 6-role 70-row `B.1.3` matrix, no-self-approval (`BKO-012`), no-self-service (`BKO-013`), and dispute three-person separation (`BKO-014`). |
| TEC-AZ-2 | **Section `3.10` Tenancy and Data Access Model (`ACL-009..015`, `DEC-15`):** the brand workspace is the tenant (`workspace_id uuid NOT NULL` stored directly on every workspace-owned table, including child tables of campaigns and jobs, so RLS never chases joins, `22.0`). Five principal paths are enforced on the server: (1) **`ACL-009` Brand member:** active `memberships` row in that `workspace_id`, scoped by role and `membership_campaign_scopes` / `membership_review_assignments`; (2) **`ACL-010` Agency member:** active `agency_members` row in `agencies` (`agency_organisations`) **plus** active `delegations` (`agency_delegations`) row for that `workspace_id` bounded by `role_ceiling` (`ACL-005`, `BR-12`), with cross-workspace agency summaries (`AGY-01`, `AGY-03`) computed per authorised workspace and never mixing raw rows; (3) **`ACL-011` Creator:** never a workspace member, reaching only creator-facing views of campaigns/briefs/milestones/submissions/threads linked to their own `applications`, `campaign_invitations`, or `jobs`, while creator-owned records (`creator_profiles`, `creator_social_profiles`, `creator_private_addresses`, `creator_usage_rights_rates`, `portfolio_items`, Wallet, Studio, Shop, `CRT-33` stats) remain strictly isolated to `creator_id` (`ACL-014`); (4) **`ACL-012` Staff:** role-scoped across workspaces (with `account_manager` restricted to assigned `workspaces.account_manager_id` / `agencies.account_manager_id`, `BKO-016..018`); (5) **`ACL-013` System processes:** dedicated service identity writing `audit_events` as `"System"` with `process_name`. |
| TEC-AZ-3 | **PostgreSQL Row-Level Security (RLS) defence in depth (`22.13`):** every workspace, agency, creator and user table enforces non-bypassable RLS on the `app` DB role using transaction-local session variables (`SET LOCAL app.principal_kind`, `app.user_id`, `app.workspace_id`, `app.agency_id`, `app.creator_id`). `admin-api` connects as `staff_admin` and sets `SET LOCAL app.staff_user_id` and `app.staff_roles`, requiring an `audit_events` write in the same transaction on every mutation or reveal (`BKO-006`). |
| TEC-AZ-4 | **Read-model separation & staff field redaction (`PRN-05`, `PRV-006`, `BR-16`, `B.1.6`):** brand-facing and agency-facing Rust DTOs structurally omit creator legal surname, email, phone, `creator_private_addresses`, `creator_social_profiles`, follower counts, demographics, and numeric match scores during the pilot (`BR-18`). On `admin-api`, fields outside a staff role's `B.1.6` entitlement serialize as `null` accompanied by `"redacted": ["field_name", ...]`. |
| TEC-AZ-5 | **Audited 5-minute `sensitive_reveals` (`BKO-023..026`):** sensitive fields in `/admin/*` (`messages.original_body`, `creator_private_addresses`, `creator_social_profiles`, `manual_payout_accounts`) are masked by default even for authorised roles until the staff member submits `POST /admin/api/reveals` with a `reason_code` and 8-500 char `audit_reason` (plus TOTP step-up for bank details), creating an `audit_events` row and a 5-minute `sensitive_reveals` grant visible to creators on their Account transparency log (`BKO-026`, `FD-21`). |

### 7.6 State machines, pilot matching, Dynamisia shipping, 72 h review & pre-approval disputes

All customer (Part 23) and Back Office (`B.5.1..B.5.11`) state machines live in `domain` and execute inside single `SERIALIZABLE` / row-locked PostgreSQL transactions writing state updates, `ledger_entries`, `audit_events`, and `outbox_messages` atomically:

- **Approve = Release (`BR-06`, `BR-08`, `REV-004`, `PAY-012`, `CYC-004`, `B.5.11`):**
  - `1/3` (`M1 = floor(B/3)` per slot) + campaign brand fee (`F = 2000` minor units default) are funded at campaign publish (`T-01`: `F` credited to `brand_fee_deferred`, recognised to `platform_fee_revenue` via `T-04` when the campaign's first job enters `In production`).
  - `2/3` (`M2 = floor(B/3)`) is requested (`N-PAY-02`) only after both sides agree (brand selection + creator confirmation within 72 h) and, on shipping campaigns, after Operations saves the shipping quote `S` (`JOB-004`).
  - **`3/3` (`M3 = B - M1 - M2`, plus any `add_on` usage-rights milestone `R`, paid extra round `SLT-006`, and pre-`3/3` shipping cost delta) is requested immediately when the creator submits deliverables (`N-PAY-04`), BEFORE brand approval** (`N-PAY-05` reminders at 24 h and 48 h; `N-STF-09` Operations/Finance task at 48 h). Recurring campaigns (`CYC-004`) follow the identical rule on every cycle (cycles 2+ request `2/3` 3 days before cycle start via `N-PAY-06`, and `3/3` on creator submission before approval; pay-per-campaign recurring is capped at **10 cycles**, and 11-24 cycles require a gated `admin_managed_fund`, `MGF-003`, `DEC-36`).
  - **Atomic release on approval:** the brand `Approve` endpoint (`POST /api/v1/workspaces/{wid}/submissions/{sid}/approve`) is hard-locked (`409 final_third_unfunded`) until `M3` (and any add-on `usage_rights` / `extra_round` milestone) is `funded` (payers approving directly can fund `3/3` and approve in one combined flow, `REV-004`). Approving all assets transitions the job `Submitted -> Approved and released`, creates the `releases` record, posts journal **`T-05`**, enqueues the Stripe Connect transfer (**`T-06`**) or moves `ManualPayout` to `ready` (`MPO-008a`, `N-STF-12`), and dispatches **`N-CRT-11` + `N-CRT-13` together** (`"Approved and paid"`). There is **no** separate customer `/release` endpoint. If a hold, reconciliation block (`BKO-152`) or transfer failure delays settlement, the job surfaces `"Approved, payment on its way"` (`B.5.11`) until `BKO-JOB-010` completes the transfer.
- **Fixed 72-hour brand review window (`REV-009`, `BKO-JOB-001`):** fixed at **72 hours** from submission for both one-time and recurring campaigns (`DEC-25`). Reviewers receive `N-BRD-05` at 48 h and 24 h before `review_due_at`; if undecided at 72 h, `BKO-JOB-001` opens an Operations task and sends `N-STF-05`. **Timeouts NEVER auto-approve and NEVER move money** (`DEC-04`, `DEC-16`).
- **Pre-approval disputes (`BR-17`, `DSP-001`, `DSP-004`):** disputes (`POST /api/v1/workspaces/{wid}/jobs/{jid}/disputes`) can be opened **only before approval** (rejected once job reaches `Approved and released` or `Paid`). Opening a dispute, cancellation request, or rejection case immediately freezes every job milestone `On hold` (`N-PAY-10`), disabling funding, approval and transfers (`BR-07`). Dynamisia Operations proposes outcomes (`creator_gross_minor + refund_minor == funded_minor`, `BKO-API-056`) and Finance confirms money execution (`BKO-API-012`, subject to two-person approval `approval_requests` above threshold and `dispute_lead` separation `BKO-014`).
- **Pilot manual matching, niches & `"Ask Dynamisia"` (`BR-18`, `MNG-004`..`005`, `MSG-001`, `MSG-009`):** while `feature_manual_matching_only = true`:
  - Creator applications and brand invitations enter `pending_staff_review` (`B.5.1`, `B.5.2`) and reach the counterparty only after Operations/Super admin approval (`POST /admin/api/matching/decisions`, recording `matching_decisions` and `learning_records`); creator profiles must be `approved` first (`CRA-004`, `FND-006`), and brand creator profiles show `"Invite"` rather than direct `"Select"` (`JOB-001`).
  - Rule-based `0-100` match scores are stored internally on `applications` / `matching_decisions` for learning, **never serialized to brand or creator responses**; staff-approved matches expose only `fit_label = "80%+ Fit"`.
  - Server-side hard filters (`BKO-064`) enforce: (a) creator offers every requested usage right at `>= campaign.usage_term` with defined rates (`BR-15`, and `R < B` in `included` mode); (b) `campaigns.target_niche` matches the creator's niches, a Super-admin `niche_equivalences` entry, or an acted-on **apply-only** Dyna cross-niche recommendation (`recommendations.cross_niche = true`, `MNG-005`); and (c) portfolio-use compatibility (`RGT-005`).
  - Job threads start with `threads.is_locked = true` until creator confirmation (`MSG-001`); pre-confirmation questions use staff-relayed **`"Ask Dynamisia"`** threads (`threads.kind = 'staff_relay'`, `MSG-009`), which become read-only and link to the unlocked job thread upon confirmation.
- **Dynamisia-managed shipping (`BR-16`, `JOB-008`, `B.5.3`, `BKO-130..136`):**
  - Brands and agencies **never** receive creator addresses or phones (`BRD-20` `/b/shipping` returns status, carrier, tracking link, shipped/received dates only).
  - State machine on `shipping_tasks` (`shipping_lines`): `quote_needed` (created on creator confirmation, `N-STF-16`, 24 h SLA `BKO-JOB-028`) -> `quote_ready` (triggers `N-PAY-02` for `M2 + S`) -> `ready_to_ship` (set automatically when `M2 + S` payment succeeds) -> `shipped` (**hard-blocked with `409 shipping_not_funded` and zero override if `2/3` + `S` is unpaid**, `BKO-API-009`) -> `delivered` (starts `production_window_days` deadline when `deadline_from_receipt = true`; `incident` pauses deadlines).
  - **Brand always pays real carrier cost (`DEC-32`, `JOB-008`):** actual label cost vs quote `S` is settled as a charge/credit line on `3/3` (`T-03` / `T-08`) if recorded before `3/3`, or via a non-blocking separate `shipping_adjustment` milestone (`T-18` shortfall / `T-08` overpayment refund) if recorded after `3/3` (Dynamisia books `shipping_cost_absorbed` in `T-13` only when Dynamisia caused an error).
  - **30-day address lock:** `retention-purge` (`BKO-JOB-023`) and `POST /admin/api/reveals` permanently block staff reveals of `creator_private_addresses` for a job **30 days after `Paid` or `Cancelled`**.

### 7.7 Payments, 16-account double-entry ledger, usage-rights maths & hourly live FX

| ID | Requirement |
|---|---|
| TEC-PAY-1 | Stripe Payments + Connect (Express accounts, separate charges and transfers) + Stripe Tax + Stripe Invoicing (`DEC-05`, D-7). Card and bank debit inputs stay strictly inside Stripe.js / Checkout (PCI SAQ A, `TEC-PAY-2`). |
| TEC-PAY-3 | **16-account double-entry ledger (`B.4.3`, `B.4.4`, `22.12`):** append-only `ledger_entries` per currency across the 16 canonical accounts (`processor_clearing`, `bank_operating`, `payer_funds_held`, `managed_fund_unallocated`, `managed_fund_allocated`, `brand_fee_deferred`, `creator_payable`, `refunds_payable`, `shipping_prepaid`, `platform_fee_revenue`, `platform_commission_revenue`, **`processor_fees`** (`5100`), `shipping_cost_absorbed`, `chargeback_losses`, `fx_difference`, `manual_payout_clearing`) using journal templates **`T-01` through `T-18` and `T-99`**. A `DEFERRABLE INITIALLY DEFERRED` PostgreSQL constraint trigger (`B.9.3`) verifies `SUM(debit) == SUM(credit)` per `(entry_group_id, currency)` at commit. **Stripe processing fees and bank payout fees are absorbed by Dynamisia (`BR-19`, `DEC-28`)** and booked to `processor_fees` (`T-09`, `T-14`). |
| TEC-PAY-4 | **Creator usage-rights fees (`BR-15`, `DEC-31`, `B.4.1`):** when staff approve an application/invitation (`BKO-063`) or add a creator to a managed shortlist (`MNG-002`), the creator's offered rates in `creator_usage_rights_rates` for the campaign's rights and `usage_term` are summed, converted to `campaigns.currency` at the live `fx_rates` rate, rounded half-up to minor units, and locked on the match snapshot (`R`, `usage_rights_mode`). In `included` mode, **`R < B` is enforced** (`409 usage_rights_exceeds_budget` otherwise) and production base is `P = B - R`; in `add_on` mode, `P = B` and `R` creates a `usage_rights` milestone funded alongside `M3`. **Commission is strictly `round_half_up(P * c_bps / 10000)` (0% commission on `R`, `F`, or `S`)**, and `creator_net = P - commission + R` is released in one transfer on approval (`T-05`, `T-06`). |
| TEC-PAY-5 | **Webhooks & `R-01..R-09` reconciliation (`11.7`, `B.4.7`, `BKO-JOB-004`):** `POST /api/v1/webhooks/stripe` verifies signatures, persists raw `webhook_events`, and processes idempotently via `worker` (replayable from `/admin/finance/stripe`). `reconcile-payments` runs **hourly** (webhook totals) and **daily** (full Stripe balance transactions cut-off) verifying all 9 checks (`R-01` entry-group zero balance, `R-02` milestone liability parity, `R-03` creator payable parity, `R-04` Stripe `processor_clearing` parity, `R-05` fee/commission invoice parity, `R-06` creator Wallet parity, `R-07` agency/workspace payer integrity, `R-08` managed-fund & `shipping_prepaid` non-negative parity, `R-09` approval-release 1:1 parity). Any failure writes `reconciliation_failures`, sends `N-STF-10`, and engages the automatic payout block (`BKO-152`). |
| TEC-PAY-6 | **Two-person rule & manual payouts (`11.5a`, `BKO-012`, `BKO-020`):** payouts, refunds, settlements, dispute money outcomes, managed-fund deposits and ledger corrections (`T-99`) above currency threshold create `approval_requests` (`CHECK approved_by <> created_by`, TOTP step-up required on both actors, 24 h `N-STF-17` reminders). Manual bank accounts (`manual_payout_accounts`) are envelope-encrypted and accessible only to `finance` and `super_admin` via logged reveal (`MPO-003`). |
| TEC-PAY-8 | **Tax and dual invoicing (`TAX-001..005`):** Stripe Tax computes VAT/sales tax and validates EU B2B VAT IDs. On approval-release / settlement, Dynamisia generates its sequential gapless `DYN-YYYY-######` PDF invoice (`invoice_sequences` row-locked, covering brand fee, commission, and shipping, `TAX-001`) while Stripe Invoicing issues the creator-fee invoice (`B` + any `add_on` `R`, `TAX-002`). |
| TEC-PAY-9 | **Managed funds (`11.12`, `MGF-001..004`) & Creator Shop (`PAY-050..052`):** `managed_fund_agreements`, `managed_fund_deposits` (`T-10`), `managed_fund_allocations` (`T-11`), and payer `standing_instructions` (`T-11b`) are implemented in schema/domain and **gated off (`feature_managed_funds = false`)** until legal sign-off (`DEC-27`, `DEC-34`). Creator Shop sales hold funds 14 days (`T-17`) and release via hourly `shop-releases`. |
| TEC-PAY-10 | **Hourly live market FX (`CUR-004`, `DEC-33`, `BKO-JOB-029`):** `fx-rates-sync` runs **every hour** (`0 * * * *`) fetching live market exchange rates into `fx_rates(base_currency, quote_currency, rate, as_of_at, source)`. Powers approximate `users.display_currency` conversions (hidden automatically if newest rate is `> 24 h` old, `CUR-004`), match-approval `R` locking (`B.4.1`), creator discovery fee filters, and EUR GMV analytics. Two consecutive fetch failures alert Super admins. |

### 7.8 Dyna (AI) and on-demand translation

| ID | Requirement |
|---|---|
| TEC-AI-1 | `ai` crate `LlmProvider` trait (Anthropic Messages API default `AI-001`, optional Claude on Vertex AI EU endpoint D-5). Zero tools, zero DB access, zero outbound URL fetching (`TEC-AIS-1`). |
| TEC-AI-2 | Typed context minimisation (`AI-004`) scoped strictly to active `workspace_id` or `creator_id`; JSON Schema output validation with one retry then deterministic fallback (`AI-003`); stateful `AI-007` daily/monthly quotas in Valkey + `ai_requests`; encrypted 30-day prompt/output storage accessible only to `super_admin` or `operations` + `ai_review` (`B.1.3` #54, audited). |
| TEC-AI-8 | **Audience-isolated help retrieval (`15.7`, `HLP-004`):** `tsvector` search over published `help_articles` filtered by caller `audience` (`public`, `brands`, `creators`) and `locale` (with English fallback); `staff-only` articles are never retrieved for customer callers. |
| TEC-AI-9 | **Deterministic post-checks (`15.4`, `AI-005..006`, `CPY-002..004`):** numeric verification on pricing/rights explainers; contact masking (`MSK-001`); regulated-category checks (`AI-006`); and automated copy-hygiene rejection of regulated-holding terms (`BR-02`, `CPY-004`), banned trivialising adjectives (`CPY-002`), numeric match scores in pilot mode (`BR-18`), and `U+2014` characters (`CPY-003`). |
| TEC-AI-10 | **On-demand `"Translate"` & CMS locale drafting (`LNG-004`, `LNG-005`, `25.8` `CPY-022..024`):** `POST /api/v1/translate` translates briefs, scripts, messages, proposals and revision comments into the reader's `users.locale`. **Contact masking (`MSK-001`) MUST execute on the source text BEFORE the LLM prompt is built and again on the translated output** (`LNG-004`). Results are cached by `(content_sha256, target_locale)` and labelled `"Translated by Dyna"` with one-click `"Show original"`. In Back Office `/admin/content`, `"Draft with Dyna"` (`translation_jobs`) drafts missing `content_string_versions` (`status = 'ai_draft'`), enforcing placeholder integrity (`{creator_short_name}`, `{amount}`, `CPY-023`), `glossary_terms` rules (`do_not_translate`, `CPY-022`), max character lengths, and `CPY-002..004` filters. |

### 7.9 Contact masking

`masking` crate enforces `MSK-001` across all free-text writes (messages, `"Ask Dynamisia"` staff-relay messages, proposals, delivery notes, invitations, community posts/replies, Shop listings, Studio notes, and pre-translation inputs). Masking hits store encrypted originals (`original_text_encrypted`) in `masking_events` for `trust_safety` / `super_admin` reveal (`B.1.6`) and feed 5-minute rolling `safety_cases` severity aggregation (`BKO-JOB-017`, alerting `N-STF-18` on high/critical).

### 7.10 Real-time updates: customer Firestore vs Back Office zero-DB SSE

- **Customer app (`/b/*`, `/c/*`, `/g/*`, `/account`, `/support`):** **all SSE is disabled on `api`**. Live notification counts, unread message counts, read receipts, thread updates, upload scan completion and job/campaign status refreshes are delivered **exclusively via Cloud Firestore** (`onSnapshot` over read-only signal documents).
- **Back Office (`/admin/*`):** `admin-api` exposes **`GET /admin/api/stream`** (authenticated via `__Host-dyna_admin_sid`), fanning out queue, job, reconciliation and config invalidation events from **Cloud Pub/Sub (`dyna-config-events`) + Valkey** in-memory channels while holding **zero Cloud SQL connections**, paired with Firestore `/staff/{uid}/topbar` (`B.2.5`) for 30-second live SLA pills.

| ID | Requirement |
|---|---|
| TEC-RT-1 | **Projection only (`TEC-P2`):** Firestore and admin SSE carry **lightweight counters, sequence numbers, entity UUIDs and timestamps only** (`PRN-05`, zero PII or unmasked text). Clients re-fetch authoritative, RLS- and redaction-filtered JSON from `/api/v1/*` or `/admin/api/*`. |
| TEC-RT-2 | **Partitioned Firestore paths:** `/users/{uid}/workspaces/{workspace_id}` and `/users/{uid}/workspaces/{workspace_id}/threads/{thread_id}` for workspace members/delegated agency users (deleted immediately when membership or delegation ends); `/users/{uid}/self/state` for creator/account signals; and `/staff/{uid}/topbar` for active staff SLA pills. |
| TEC-RT-3 | **Firestore Security Rules (`infra/configs/firestore.rules`):** deny-all client writes, App Check enforced (`TEC-AUTH-7`), deployed via `40-data-and-identity.sh` and emulator-tested in CI: |

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/{document=**} {
      allow read: if request.auth != null && request.auth.uid == uid;
      allow write: if false;
    }
    match /staff/{uid}/{document=**} {
      allow read: if request.auth != null && request.auth.uid == uid && request.auth.token.staff == true;
      allow write: if false;
    }
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

---

## 8. Files, 6 private GCS buckets and `/api/content/{uuid}`

### 8.1 Buckets and workspace object layout (`infra/scripts/30-storage.sh`)

| Bucket | Location & Access | Content & Retention |
|---|---|---|
| `static` (`${PROJECT_ID}-static`) | `eur4` EU dual-region; private LB backend bucket (`dyna-bb-static`) | Customer SPA (`/app/index.html`), isolated Back Office SPA (`/admin/index.html`, `BKO-004`), pre-rendered public HTML, published locale copy bundles |
| `public-media` (`${PROJECT_ID}-public-media`) | `eur4` EU dual-region; private LB backend bucket (`dyna-bb-public-media`, `/media/*`) | Approved creator profile photos, `public_profile` portfolio media, published public help images (`public/{uuid}`) |
| `uploads-quarantine` (`${PROJECT_ID}-uploads-quarantine`) | Primary EU region (`europe-west1`); private (resumable upload sessions only) | Unscanned uploads (`workspaces/{workspace_id}/quarantine/{uuid}` or `creators/{creator_id}/quarantine/{uuid}`); 7-day lifecycle delete; strict app-origin CORS |
| `files` (`${PROJECT_ID}-files`) | `eur4` EU dual-region; private, CMEK (`dyna-storage-cmek`), versioning + soft delete | Scanned-clean brand files, deliverables, burned-in watermarked 720p review proxies, approved assets, attachments, `DYN-YYYY-######` invoice PDFs, shipping labels (`workspaces/{workspace_id}/{uuid}`, `creators/{creator_id}/{uuid}`); **served via `GET /api/content/{uuid}` only** |
| `exports` (`${PROJECT_ID}-exports`) | `eur4` EU dual-region; private, CMEK (`dyna-storage-cmek`), 7-day lifecycle delete | Async campaign asset ZIPs (`AST-003`), case/dispute PDFs, Finance payout exports, GDPR exports (`ACC-030`); **served via `GET /api/content/{uuid}` or `/admin/api/exports/*` only** |
| `audit-archive` (`${PROJECT_ID}-audit-archive`) | `eur4` EU dual-region; private, CMEK (`dyna-storage-cmek`), **10-year locked retention policy (`315576000s` in prod, `BKO-006a`)** | Nightly signed, SHA-256 hash-chained `audit_events` NDJSON archives (`audit/{yyyy}/{mm}/{dd}.ndjson.gz`) indexed in `audit_export_manifests`; `dyna-sa-worker` has `objectCreator` only and `dyna-sa-admin` has `objectViewer` only |

All **6** buckets enforce Public Access Prevention (`enforced`) and Uniform Bucket-Level Access (`true`), verified post-deploy by `infra/scripts/70-verify-posture.sh`.

### 8.2 Upload, scanning, watermarking and serving (`DEC-13`, `REV-002`)

1. **SVG and HTML banned everywhere (`DEC-13`, `6.2`, `22.10`):** upload session initiation (`POST /api/v1/workspaces/{wid}/files`, `/api/v1/creator/files`, `/admin/api/files`) and magic-byte inspection in `scan-file` reject `image/svg+xml`, XML/SVG headers, and HTML on **every** surface (logos use PNG or WebP).
2. **Direct resumable upload -> quarantine scan:** `dyna-sa-api` opens a size-locked GCS resumable session on `uploads-quarantine`; Eventarc triggers `scan-file` (`ClamAV` + magic-byte check + `ffprobe` + ZIP-bomb ratio caps).
3. **Watermarked review proxies (`REV-002`, `BRD-11`):** every deliverable video produces a 720p H.264 proxy + poster via Transcoder API / `ffmpeg` with a burned-in `"Preview, not approved"` overlay (`workspaces/{wid}/{uuid}.preview.mp4`), and unapproved images get a watermarked re-encoded derivative. `GET /api/content/{uuid}?variant=original` returns `403` until asset approval (`REV-005`) and is always blocked during `"View as"` sessions (`BKO-007`).

---

## 9. PostgreSQL (Cloud SQL), KMS keys, metrics and Valkey

### 9.1 Cloud SQL for PostgreSQL 16

| ID | Requirement |
|---|---|
| TEC-DB-1 | PostgreSQL 16+, Enterprise edition: **Sandbox** preset in `dev` (`--tier=db-f1-micro` shared-core, `ZONAL`, `10 GB` SSD default, PITR off, 7 backups) and dedicated-core (`--cpu=2 --memory=8GiB`) **REGIONAL HA** + 7-day PITR + 30 backups in `stg`/`prod`, **private IP only** (`--no-assign-ip`), `ENCRYPTED_ONLY` TLS, regional CMEK (`locations/${REGION}/keyRings/dyna-keyring/cryptoKeys/dyna-sql-cmek`), `pgaudit` enabled, cross-region DR & analytics read replica in `europe-west4` (`prod.env`). |
| TEC-DB-2 | Connection budget: `(api_max * pool) + (admin_api_max * pool) + worker + jobs + headroom`. Neither `api` (SSE disabled) nor `admin-api` (SSE backed by Pub/Sub + Valkey only) ever holds a DB connection across idle streams. |
| TEC-DB-3 | Separate least-privilege DB roles (`40-data-and-identity.sh` + `backend/migrations/20261126000005_cloudsql_role_grants.sql`): `migrator` (DDL), `app` (`api` DML, strictly bound by RLS), `staff_admin` / `staff_bypass` (`admin-api` audited Back Office access), `worker` (background jobs; granted explicit `pol_worker_*` permissive RLS policies because managed Cloud SQL `cloudsqlsuperuser` cannot grant `BYPASSRLS`), and `readonly` (analytics explorer & 510-metric SQL views on the read replica with sensitive/secret tables explicitly revoked, `BKO-251`). `40-data-and-identity.sh` resolves `dyna-pg`'s private IPv4 and synchronizes both `db-*-password` and `database-url-{migrator,api,worker,admin}` (`?sslmode=require`) in Secret Manager. |
| TEC-DB-4 | Daily automated backups (30-day retention) + 7-day PITR WAL; quarterly restore + Stripe webhook replay + `R-01..R-09` reconciliation drill (`B.11.3`). |
| TEC-DB-6 | Extensions: `pg_trgm`, `citext`, `btree_gin`, `cube` + `earthdistance` (`city_locations` radius filtering). |

### 9.2 Schema, audit hash-chaining, KMS keys and 510-metric views

| ID | Requirement |
|---|---|
| TEC-SCH-1 | Full normalised schema follows product spec `22.0..22.15`, Back Office `B.9.1..B.9.3`, and `portal-dyna-dev-data-structures.md`: UUIDv7 primary keys, `workspace_id NOT NULL` on every workspace-owned table and join table (`22.11`), integer `*_minor` + `currency` for money (`TEC-SCH-2`), `timestamptz` UTC (`TEC-SCH-3`), and `UNIQUE NULLS NOT DISTINCT (snapshot_date, metric_key, currency)` on `pilot_daily_snapshots` (`B.9.2`). |
| TEC-SCH-5 | **Immutable hash-chained audit & double-entry ledger (`BKO-006..006a`, `B.4.3`):** `UPDATE` and `DELETE` are revoked and blocked by trigger on `audit_events` and `ledger_entries`. Every `audit_events` row computes `row_hash = sha256(prev_hash || canonical_row_payload)` chaining sequentially within each UTC day; nightly `audit-export` (`BKO-JOB-022`) verifies the chain, writes signed NDJSON to the 10-year `audit-archive` bucket, and records the digest in `audit_export_manifests`. Request IP/UA metadata lives in monthly-partitioned `audit_request_meta` dropped after 12 months (`26.2`). |
| TEC-SCH-6 | **Column-level encryption & KMS HMAC pepper (`22.0`, `26.3`, `BKO-128`):** every column classed `[sensitive]` or `[secret]` (`creator_private_addresses`, `creator_social_profiles`, `manual_payout_accounts`, `masking_events.original_text_encrypted`, `ai_requests` prompts/outputs, `push_tokens`, `audit_request_meta.ip`) uses envelope encryption wrapped by Cloud KMS symmetric key **`dyna-field-kek`** (90-day automatic rotation). Under-18 compliance identifiers (`under_18_blocklist` & `under_18_blocklist_handles`) use Cloud KMS MAC key **`dyna-under18-hmac`** (`purpose = mac`, `HMAC_SHA256`, no automatic encryption rotation schedule so deterministic MAC lookups remain stable; `roles/cloudkms.signerVerifier` granted only to `dyna-sa-api`, `dyna-sa-admin`, `dyna-sa-worker`). |
| TEC-SCH-10 | **Gapless invoice numbering (`TAX-001`):** `invoice_sequences(entity, year, prefix, next_number)` locked with `SELECT ... FOR UPDATE` inside the invoice transaction (`DYN-YYYY-######`). |
| TEC-SCH-11 | **Content results (`12.3`, `RES-001..010`), Creator `My stats` (`16.7`, `CRT-33`), and 510-metric catalogue (`27.4..27.6`, `B.6`):** (1) `asset_publications` validates at write time that the placement (`organic`, `paid`, `website`, `email`) is covered by the asset's `usage_rights_agreements` and active term (`RES-001`, otherwise returning extension link `AST-006`); (2) `asset_results` stores append-only versioned metrics with `RES-008` CHECK constraints (`likes/comments/complete_views <= views`, `clicks <= impressions`, `as_of_date >= published_at`) and per-publication `shared_organic` (default `true`) / `shared_ads` (default `false`) flags (`RES-005`), plus two-step CSV preview/confirm imports in `results_imports` (`RES-003`); (3) `metric_definitions` is seeded in P0 from the master file `docs/dynamisia_metric_catalogue_510.xlsx` (`metric_key` PK + `catalogue_id` `M-001..M-510`, 382 `pilot`/`live`, 108 `after_pilot`/`draft`, 20 `when_the_feature_exists`/`draft` across 11 domains; `definition` from Excel Col E, parsed numeric `target` + verbatim `target_label`, `amber_threshold`/`red_threshold` `NULL` on seed, data-driven `visibility_roles`) with one versioned SQL view (`v_kpi_<metric_key>`, with `v_kpi_active_campaigns` aliasing `v_active_campaigns` for `M-048`) per metric, powering `/admin/analytics`, the 50-metric Founders' Daily Pilot Review (`pilot_daily_snapshots`, `pilot_review_entries`, `/admin` Today tab, `27.6`), the 27 Brand metrics (26 `live` in pilot + `M-406` `median_roas` `after_pilot`/`draft`, `BRD-23`, `BRD-31`, `27.5`), and the 21 Creator `My stats` metrics (all `live`, `CRT-33`, `16.7`), flagging cells with `< 5` records as `"small sample"` (`RES-007`, `BKO-254`). |

### 9.3 Memorystore for Valkey scope

| Use | Keys | TTL / rule |
|---|---|---|
| Customer stateful quotas (`AI-007`, `ACC-003` resend caps) | `quota:{scope}:{id}:{period}` | 1 min / 24 h / calendar month UTC; reconciled with `ai_requests` |
| Back Office per-staff rate limits (`B.7.1`) | `rate:staff:{uid}:{reads\|mutations\|reveals\|exports}` | `600/min` reads, `60/min` mutations, `10/min` reveals, `5/hour` exports (`429` + `Retry-After`) |
| Idempotency fast path | `idem:{scope}:{key}` | 24 h; backed by `idempotency_keys` in Postgres |
| Customer & staff session / step-up cache | `usr:{uid}`, `ses:{sid}`, `adm_ses:{sid}`, `stepup:{sid}:{family}`, `wsp:{wid}:{uid}` | 60 s (sessions/capabilities) / 10 min (TOTP step-up family `BKO-002a`); evicted on revocation or AM/role change |
| Config, feature flags & locale copy bundles (`25.8`, `B.3.18`) | `cfg:current`, `flags:current`, `i18n:{locale}` | Invalidated in `< 5 min` via Pub/Sub `dyna-config-events` (`BKO-JOB-030`) |
| Distributed job locks (`B.8`) | `lock:job:{name}` (`SET NX PX`) | Per job execution window |

---

## 10. Networking

| ID | Requirement |
|---|---|
| TEC-NET-1 | Custom-mode VPC (`dyna-vpc`) per environment, regional subnet `dyna-run-subnet` (`/24`) for Cloud Run Direct VPC egress (`api`, `admin-api`, `worker`, Jobs) and `dyna-psc-valkey-subnet` (`/24`) with Private Google Access enabled. |
| TEC-NET-2 | Cloud SQL (Private Services Access peering) and Memorystore for Valkey (Private Service Connect) have **private IP endpoints only** inside `dyna-vpc`. |
| TEC-NET-3 | Outbound internet egress from Cloud Run (Stripe, Anthropic, transactional email provider, HIBP k-anonymity API, live market FX feed) traverses **Cloud NAT** bound to static IP `dyna-nat-egress-ip`. Google Cloud APIs (GCS, Firestore, Pub/Sub, KMS, Secret Manager, Transcoder, Identity Platform, FCM) traverse Private Google Access. |
| TEC-NET-4 | Default-deny ingress firewall; zero VMs, zero SSH. Break-glass read-only DB access for production debugging (`BKO-022`) requires Super admin approval, max 4-hour IAM condition expiry, Cloud Audit Logs, and instant `N-STF-22` alert to the other Super admin. |
| TEC-NET-5 | Cloud DNS with DNSSEC on; `A` records for apex, `www`, `app`, and `admin` pointing to `dyna-lb-ip`; SPF, DKIM, DMARC on `dynamisia.com`; inbound `MX` on `reply.dynamisia.com` (`NTF-005`, `SUP-006`); CAA records for Google Trust Services / Let's Encrypt. |

---

## 11. Security (release-blocking)

### 11.0 Baseline (`TEC-SEC-1..10`)

- **TEC-SEC-1..2:** Quarterly STRIDE threat model across money (`BR-06` approval-release, `11.12` managed funds), shipping (`BR-16` zero brand address exposure), uploads (`DEC-13` SVG ban), identity/Back Office (`B.1`), and Dyna/translation (`LNG-004` pre-translation masking); OWASP ASVS Level 2 across both `/app/*` and `/admin/*` (`B.11.4`).
- **TEC-SEC-3..5:** All secrets in EU-replicated Secret Manager (`10-iam-and-kms.sh`), zero secrets in repo or state files; supply-chain verification (`Cargo.lock`, `cargo deny`, `cargo audit`, `npm audit`, Binary Authorization in stg/prod, SBOM); Org Policies (`infra/configs/org-policies/`) enforcing zero SA keys, EU resource locations, PAP, UBLA, and no public Cloud SQL IP.
- **TEC-SEC-6..10:** Redacting Rust types on PII/secrets in logs; Cloud Audit Logs + nightly hash-chained `audit-archive` (`BKO-006a`, 10-year retention); typed minimal AI inputs; pre-launch external penetration test covering both customer app and `/admin/*`; synthetic seed data only in dev/stg (`B.11.6`).

### 11.1 Application, Back Office and data security

| ID | Requirement |
|---|---|
| TEC-APP-1..2 | Strict bounded newtypes + `deny_unknown_fields` + compile-time parameterised `sqlx` queries (zero string-interpolated SQL); raw HTML rendering (`innerHTML` / `dangerouslySetInnerHTML`) banned by lint in both Vite apps; rich text sanitised server-side and rendered safely. |
| TEC-APP-3 | **CSRF & cookies:** customer `/api/v1/*` uses `Authorization: Bearer` headers (no ambient cookies). Back Office `/admin/api/*` uses `__Host-dyna_admin_sid` (`HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/`) paired with mandatory HMAC-bound **`X-CSRF-Token`** validation and `Content-Type: application/json` on every state-changing method (`BKO-003`, `B.7.1`). |
| TEC-APP-5 | **Uploads & `/api/content/{uuid}` isolation:** SVG and HTML rejected everywhere (`DEC-13`). Every `/api/content/{uuid}` response sets `Content-Security-Policy: sandbox; default-src 'none'`, `X-Content-Type-Options: nosniff`, `Cross-Origin-Resource-Policy: same-origin`, `Referrer-Policy: no-referrer`, and magic-byte `Content-Type`; only server-re-encoded preview derivatives use `inline`, while all originals, PDFs, CSVs and ZIPs force `Content-Disposition: attachment`. |
| TEC-APP-11 | **Back Office hardening (`B.1`, `BKO-001..026`):** isolated Cloud Run service (`admin-api`, `dyna-sa-admin`), isolated Vite bundle (`/admin/index.html`, `BKO-004`), dedicated Cloud Armor policy (`dyna-armor-admin` with priority-220 IP allowlist), mandatory TOTP + 14-char passwords, **8-hour absolute / 45-minute idle** cookies (`BKO-003`), **10-minute per-family TOTP step-up** (`BKO-002a`), mandatory **`X-Audit-Reason`** (`BKO-005`), two-person approval (`BKO-012`, `BKO-020`), 5-minute logged `sensitive_reveals` surfaced to creators (`BKO-024..026`), and 30-minute read-only `"View as"` (`SA, OPS, SUP, TS`, `ACL-007`, `BKO-007`). |
| TEC-DAT-1..7 | Every column in Part 22 and `B.9` carries its data class (`public`, `internal`, `personal`, `sensitive`, `secret`). CMEK (`dyna-storage-cmek`, `dyna-sql-cmek`) encrypts Cloud SQL, `files`, `exports`, and `audit-archive`; `dyna-field-kek` (90-day rotation) wraps column-level AEAD ciphertexts; `dyna-under18-hmac` (`HMAC_SHA256`) hashes minor blocklist identifiers (`BKO-128`). |
| TEC-INF-8 | **Automated posture & parity verification:** CI runs `bash -n`, `shellcheck -x`, banned-flag/copy-hygiene lint, URL-map schema validation, **generated 70-row x 6-role Back Office RBAC matrix tests (`B.11.4`)**, Section `3.10` cross-tenant isolation tests (`ACL-015`), Firestore Emulator rule tests, and post-deploy `infra/scripts/70-verify-posture.sh`. |

### 11.2 Go-live security checklist (blocks Stripe live mode)

- [ ] Threat model v1.0 reviewed and signed off; zero open critical/high findings.
- [ ] Independent penetration test of `stg` (covering `/app/*`, `/admin/*`, `api`, `admin-api`, Stripe flows, shipping privacy, and uploads) completed and retested.
- [ ] `dyna-armor-api`, `dyna-armor-admin`, and `dyna-armor-edge` in full enforce mode (`WAF_HIGH_SENSITIVITY_PREVIEW=false`); `70-verify-posture.sh` green across all 6 buckets (`LOCK_AUDIT_BUCKET=true` verified on `portal-dyna-prod-audit-archive`).
- [ ] Both founders provisioned as `super_admin` with 14+ char passwords, TOTP and offline recovery codes (`BKO-019`); zero developer staff accounts in prod (`BKO-022`).
- [ ] Binary Authorization enforced; zero user-managed SA keys; CMEK + `dyna-field-kek` + `dyna-under18-hmac` active.
- [ ] 100% of `/api/v1/*` and `/admin/api/*` endpoints covered by automated `3.10` cross-tenant and `B.1.3` 6-role authorisation matrix tests (`ACL-015`, `B.11.4`).
- [ ] `R-01..R-09` reconciliation, webhook replay, double-approval idempotency (`BR-06`), and quarterly DB restore drills green in `stg`.

---

## 12. Notifications and email (backend side)

| ID | Requirement |
|---|---|
| TEC-NOT-1 | Data-driven notification registry covering all codes in product spec `21.2` and Back Office `B.10.1..B.10.3` (including `N-WSP-06`, `N-BRD-17..20`, `N-CRT-25..28`, `N-STF-16..25`, `N-BRC-01`, shipping-quote-gated `N-PAY-02`, submission-triggered `N-PAY-04` and 24h/48h `N-PAY-05` / `N-STF-09`, pilot-support `N-STF-08` with no hourly rota `SUP-013`, and combined approval-release `N-CRT-11` + `N-CRT-13`). |
| TEC-NOT-2 | Recipient resolution at **send time** (`NTF-008`, `BKO-017`: removed workspace members and reassigned Account Managers receive nothing) and rendered in the recipient's `users.locale` (English fallback, `LNG-001`, using `{creator_short_name}` only and zero `U+2014` characters, `BKO-036`). |
| TEC-NOT-3 | Outbound transactional email (Postmark or Resend, D-6) with bounce/complaint webhook suppression (`email_suppressions`, `POST /api/v1/webhooks/email/events`) and HMAC-signed inbound `Reply-To` (`POST /api/v1/webhooks/email/inbound` via `MX` on `reply.dynamisia.com`), scanning inbound attachments through `uploads-quarantine` and applying `MSK-001` before saving. |
| TEC-NOT-4 | In-app notifications stored 90 days in Postgres (`NTF-002`), projected to Firestore (`/users/{uid}/...`) for customer tabs and to `/admin/api/stream` SSE + `/staff/{uid}/topbar` for staff tabs. |
| TEC-NOT-5 | Scheduled `digests` & pilot digests: 15-min unread message email batching (`MSG-006`), 08:00 local-time daily digests (`NTF-004`), Monday 09:00 local-time creator opportunity digests (`N-CRT-18`, using hard-filter eligibility rather than numeric scores while `feature_manual_matching_only = true`, `9.2`), 09:00 UTC daily open-ticket founder check (`BKO-JOB-027`), 09:00 workspace-time 7-day and 30-day content-results checkpoints (`N-BRD-20`, `BKO-JOB-032`), and 07:30 Europe/Lisbon daily pilot review digest (`N-STF-25`, `BKO-JOB-031`). |

---

## 13. Quality, testing and performance

### 13.1 Test strategy

- **Local dev:** `docker-compose` (Postgres 16, Valkey, Pub/Sub & Firebase Auth/Firestore Emulators, `fake-gcs-server`, ClamAV stub, Stripe CLI) + `dynamisia seed` (synthetic fixtures from product spec Appendix C + 510-metric catalogue seed from `docs/dynamisia_metric_catalogue_510.xlsx`).
- **Unit (`cargo nextest`, Vitest):** Part 23 + `B.5` state machines, `B.4.2` integer rounding & usage-rights `R` / commission fixtures, 16-account `T-01..T-18` balance invariants, `MSK-001` obfuscation cases, `CPY-002..004` copy hygiene, placeholder validator (`CPY-023`), and Vite bundle-isolation checks (`BKO-004`).
- **Integration & security matrix:** Testcontainers PostgreSQL RLS + `3.10` cross-tenant suite (`ACL-015`), generated 6-role x 70-row `/admin/api/*` RBAC & field-redaction matrix (`B.1.3`, `B.1.6`), Firestore Emulator rules tests (`/users` + `/staff`), `/api/content/{uuid}` watermark/impersonation enforcement, and Meta/TikTok CSV results import tests (`RES-003`, `RES-008`).
- **End-to-end (Playwright on `stg`):** automates customer scenarios (`E2E-01..E2E-24` in Part 28, including `3/3`-before-approval release and `E2E-24` content results + daily review) and Back Office scenarios (`B.12`).

### 13.2 Performance targets

| Surface | Target |
|---|---|
| Customer API (`/api/v1/*`) | p50 < 30 ms, p95 < 150 ms reads; p95 < 300 ms writes (excluding external providers); 99.9% monthly availability |
| Back Office API (`/admin/api/*`, `B.11.2`) | List views p95 < 800 ms, drawers p95 < 600 ms, mutations p95 < 1 s, Omnibox p95 < 400 ms, SLA pills <= 30 s, hourly reconciliation < 2 min at 100x pilot volume; 99.5% pilot availability |

---

## 14. Delivery and operations

### 14.1 Infrastructure as code (`gcloud` CLI scripts) and CI/CD

| ID | Requirement |
|---|---|
| TEC-OPS-1 | **Structured `gcloud` CLI scripts (`infra/`):** idempotent, non-interactive Bash scripts (`set -euo pipefail`, `describe`-before-`create`/`update`, explicit `--project`, `--region`/`--location`/`--global`, `--quiet`, `DRY_RUN=1` preview mode) paired with declarative templates (`infra/configs/`) and per-environment overrides (`infra/env/{common,dev,stg,prod}.env`). |
| TEC-OPS-2 | Keyless CI/CD via Workload Identity Federation (`dyna-sa-ci`). Deploy order (`TEC-OPS-3`, automated in `55-deploy-app.sh` + `60-edge-lb-and-armor.sh` + `70-verify-posture.sh`): Cloud Build multi-stage Rust image (`rust:1-slim-bookworm` -> `distroless/cc-debian12:nonroot`) -> `migrate` job (`--wait`) -> operational Cloud Run Jobs (plus `seed` & `pilot-daily-snapshot` in non-prod) -> `api`, `admin-api` and `worker` revisions with `--set-secrets` -> upload isolated `/app` and `/admin` static builds to `gs://<project>-static` -> ALB URL-map validation/import & Cloud Armor -> `70-verify-posture.sh`. |
| TEC-OPS-4..5 | Runtime configuration (`config_versions` + `config_releases`, `B.3.18`), `feature_flags` (`feature_manual_matching_only = true`, `feature_managed_funds = false`, etc.), and editable product copy (`content_releases`, `25.8`) are versioned in Postgres with `audit_events` + `N-STF-19` alerts and broadcast within `< 5 minutes` over Pub/Sub `dyna-config-events`. |

```text
infra/
  README.md                          usage, v1.1 architecture summary, 18 secrets, 10y audit lock, DR
  provision.sh                       entrypoint (--env dev|stg|prod [--dry-run] [--only <step>])
  env/
    common.env                       shared EU regions, 9000+ ports, SAs (incl. dyna-sa-admin), KMS, Pub/Sub, ALB/Armor names
    dev.env                          portal-dyna-dev overrides (dev + admin.dev hostnames, ADMIN_MAX_INSTANCES=1, 1d unlocked audit retention)
    stg.env                          portal-dyna-stg overrides (stg + admin.stg hostnames, 7d unlocked audit retention)
    prod.env                         portal-dyna-prod overrides (HA SQL, DR replica, 10y locked audit-archive, enforce WAF)
  lib/
    common.sh                        strict Bash mode, logging, DRY_RUN wrapper, template renderer
  configs/
    firestore.rules                  deny-all-writes Firestore rules (/users/{uid}/** + /staff/{uid}/**)
    cors-quarantine.json.tpl         strict app-origin CORS for uploads-quarantine (8.2)
    lifecycle-7d.json                7-day object expiry for quarantine and exports (8.1)
    url-map-https.yaml.tpl           ALB routing (/api/*, /healthz, /admin/api/*, /admin/healthz, /a/*->301 /admin/*, /app & /admin SPA fallbacks)
    url-map-http-redirect.yaml.tpl   HTTP -> 301 HTTPS redirect map
    org-policies/                    declarative org-policy YAML templates (11.4)
  scripts/
    00-enable-apis.sh                enable Appendix A APIs (incl. Cloud Build & Pub/Sub) + GCP service agents
    05-org-policies.sh               optional folder/project org-policy enforcement
    10-iam-and-kms.sh                5 service accounts, WIF, Cloud KMS (CMEK + dyna-under18-hmac MAC), 18 Secret Manager secrets
    20-network.sh                    custom VPC, subnets, Cloud NAT static IP, PSA (SQL), PSC (Valkey)
    30-storage.sh                    6 private GCS buckets (incl. 10y audit-archive), CMEK, retention, CORS, IAM
    40-data-and-identity.sh          Cloud SQL PG 16, DB role + database-url-* secrets sync, Valkey, Firestore EU, Identity Platform
    50-compute-and-jobs.sh           Artifact Registry, Pub/Sub, Cloud Run bootstrap (api, admin-api, worker), Jobs, Scheduler
    55-deploy-app.sh                 Cloud Build Rust image, PG migrations & 510-metric seed, Run rollout, isolated SPA upload
    60-edge-lb-and-armor.sh          Global External ALB, SSL cert/policy, CDN, dyna-armor-edge, dyna-armor-api + dyna-armor-admin
    70-verify-posture.sh             read-only security posture audit (6 buckets, retention lock, SAs, SQL, 13 secrets, Run, Armor)
```

### 14.2 Observability and the 510-metric analytics architecture

| ID | Requirement |
|---|---|
| TEC-OBS-1..5 | Structured redacted JSON logs (`request_id`, `trace`, internal UUIDs) -> Cloud Logging; OpenTelemetry traces -> Cloud Trace across LB -> `api` / `admin-api` -> SQL/Valkey/Firestore/PubSub/GCS/Stripe/Anthropic; Cloud Monitoring SLO dashboards and P0 alerts paging both founders (`B.11.7`: any `R-01..R-09` reconciliation discrepancy, > 5 webhook failures in 10 min, money job failure, 5xx > 5% for 5 min); sampled PII-free Web Vitals at `/api/v1/telemetry`. |
| TEC-OBS-6 | **First-party events, 510-metric SQL views & Founders' Daily Pilot Review (`27.1..27.6`, `B.6`):** `POST /api/v1/events` (cookie-consent gated `PRV-003` for non-essential browser events) writes pseudonymised rows (`27.2`, including `asset_publication_added`, `results_added`, `results_imported`, `results_shared`, `stats_viewed`) into monthly-partitioned `product_events` (25-month retention). `metrics-refresh` (`*/15 * * * *`) refreshes materialized views backing the 510 `metric_definitions` (`v_kpi_<metric_key>`, seeded from `docs/dynamisia_metric_catalogue_510.xlsx`, with `v_kpi_active_campaigns` aliasing `v_active_campaigns`) queried via `readonly` on the `europe-west4` read replica (with optional nightly BigQuery export at scale, `BKO-251`), serving `/admin/analytics`, `pilot_daily_snapshots` (`pilot-daily-snapshot` at `06:05 UTC` / `06:30 Europe/Lisbon` + `07:30` `N-STF-25` digest), Brand Insights/Results (27 metrics: 26 `live` in pilot + `M-406` `median_roas` `after_pilot`/`draft`), and Creator `My stats` (21 `live` metrics). |

### 14.3 Resilience and recovery

| Item | Target |
|---|---|
| Customer RPO / RTO | RPO <= 5 minutes (PITR on regional HA Cloud SQL), RTO <= 1 hour; Back Office pilot RPO <= 15 minutes, RTO <= 4 hours (`B.11.3`) |
| Post-restore money gate | Stripe is authoritative for external money state (`11.7`, `B.11.3`); after any DB failover or restore, Stripe webhook replay and a clean `R-01..R-09` full reconciliation run MUST pass before lifting the payout gate |
| Region failure | Promote `europe-west4` Cloud SQL replica and re-run `REGION=europe-west4 ./infra/provision.sh --env prod --only 20|50|60`; durable `eur4` buckets (`static`, `public-media`, `files`, `exports`, `audit-archive`) and `eur4` KMS keys remain online without data copy |

---

## 15. Compliance mapping

| Spec rule | Technical control |
|---|---|
| `PRV-001/004` GDPR & DSRs (`B.5.10`) | EU residency (`europe-west1` + `europe-west4` / `eur4` / `eur3`), `data_subject_requests` workflow (`BKO-JOB-024` 30-day SLA reminders, Super admin execution), creator `sensitive_reveals` transparency log (`BKO-026`, `FD-21`) |
| `PRV-003` & `DEC-14` cookie/script hygiene | Zero third-party form embeds (`POST /api/v1/public/leads` first-party), self-hosted fonts, non-essential telemetry gated on consent |
| `BKO-128..129` & `DEC-36` minor protection | Non-exportable Cloud KMS `HMAC_SHA256` (`dyna-under18-hmac`) digests in `under_18_blocklist` (zero plaintext minor emails/phones/handles retained; automatic expiry at age 18 + 1 y or 5 y via `retention-purge`) |
| `26.2` & `BKO-006a` retention & audit | Daily `retention-purge` (incl. 12m `audit_request_meta` partition drop & 30d post-`Paid`/`Cancelled` shipping-address reveal lock); nightly SHA-256 hash-chained `audit_events` exported to 10-year retention-locked `audit-archive` bucket |
| `BR-02` & `CPY-002..004` copy hygiene | CI lint, CMS publish checks (`CPY-022`), and Dyna post-checks (`TEC-AI-9`) block forbidden regulated-holding terms (`BR-02`, `CPY-004`), banned trivialising adjectives (`CPY-002`), pilot numeric match scores (`BR-18`), and `U+2014` characters (`CPY-003`) across source, translations, templates and docs |

---

## 16. Risks

| ID | Risk | Impact | Mitigation |
|---|---|---|---|
| R-1 | Customer Firebase sign-in runs browser-to-Google, so customer lockout notifications rely on Identity Platform audit sink | Minor latency on `N-ACC-04` | Identity Platform throttling + reCAPTCHA + Cloud Audit Log sink (D-4); staff `/admin/login` enforces exact 5-in-15-min lockout directly in `admin-api` (`BKO-003a`) |
| R-2 | Customer ID tokens live in SDK browser storage (30-day refresh) | XSS exposure on `/app/*` | Strict CSP, zero third-party marketing scripts (`DEC-14`), 5-min `auth_time` step-up, `tokens_valid_after` revocation; staff console uses `HttpOnly` `__Host-dyna_admin_sid` cookies (`8 h` / `45 m` idle) |
| R-3 | Malware scanning and watermarked 720p transcoding on 4 GB / 10 GB deliverables | Queue latency | Isolated `scan-file` Cloud Run Job (`concurrency = 1`, 4 vCPU / 8-16 GiB RAM) + Transcoder API; benchmark in Phase 0 spike |
| R-4 | iOS Safari web push works only for Home Screen web apps | Lower iPhone push reach | In-app and email remain primary mandatory channels |
| R-5 | SPA deep links and `/admin/*` vs `/app/*` bundle separation behind ALB | Wrong HTML shell or leaked admin JS | Explicit `routeRules` `customErrorResponsePolicy` (`/admin/index.html` vs `/app/index.html`) + `/a/* -> 301 /admin/*` in `url-map-https.yaml.tpl` + CI bundle-graph check (`BKO-004`) |
| R-6 | Cross-workspace BOLA or creator PII leak (`BR-16`, `PRN-05`) | Severe data breach | Section `3.10` server guards, PostgreSQL RLS, separate brand/creator/staff DTOs (`creator_private_addresses` omitted from all brand code), automated `ACL-015` + `B.1.3` matrix tests |
| R-7 | Cloud Run scaling exhausts Cloud SQL connections | DB connection exhaustion | Customer SSE disabled on `api`; Back Office `/admin/api/stream` SSE holds **zero** DB connections (Pub/Sub + Valkey fan-out); capped `max_instances` |
| R-8 | Stripe Connect holding model, creator self-billing invoices and gated managed funds require payments-lawyer review (`OPEN-09`, `DEC-34`) | Regulatory/tax adjustments | Keep `feature_managed_funds = false` (`MGF-004`); config-driven fee/tax rules; legal sign-off once pilot data is gathered (`DEC-34`) |
| R-9 | Cross-border LLM data transfer (`AI-010`) or PII leaked during `"Translate"` (`LNG-004`) | Privacy risk | Typed minimal inputs (`TEC-AI-2`), mandatory `MSK-001` masking **before** translation (`TEC-AI-10`), Vertex AI EU option (D-5) |
| R-11 | Compromised staff account or insider misuse of `/admin/*` | Unauthorized payouts or data reveals | 14-char passwords + TOTP, `8 h`/`45 m` `HttpOnly` cookies, `dyna-armor-admin` IP allowlist, 10-min TOTP step-up, two-person money rule, `X-Audit-Reason`, 5-min `sensitive_reveals` visible to creators (`BKO-026`), 10y locked `audit-archive` |
| R-13 | Malicious upload served from same-origin `/api/content/{uuid}` | Stored XSS / malware | Quarantine ClamAV scan, SVG/HTML banned everywhere (`DEC-13`), sandboxed CSP + `nosniff` + `attachment` headers on originals (`TEC-APP-5`) |

---

## 17. Product spec alignment and stack extensions

### 17.1 Items from Technical Spec v0.2 now folded into Product Spec v2.0 & Back Office Spec v2.6

The following technical review items from v0.2 have been formally adopted in `dynamisia-product-spec.md` v2.0 and `dynamisia_back_office_spec_v2.6.md` v2.6 and require no further amendment:

| Reference | Adopted rule in v2.0 / v2.6 |
|---|---|
| `DEC-13` (`6.2`, `22.10`) | SVG files are banned across **every** upload surface on the platform (brand logos use PNG or WebP). |
| `DEC-14` (`4.1`) | Third-party form embeds/scripts (including HubSpot) are forbidden on `PUB-02` and `PUB-03`; pre-launch lead capture uses Dynamisia's native first-party form (`public_leads`). |
| `DEC-15` (`3.10`, `22.0`, `22.13`) | Brand workspace tenancy model (`ACL-009..015`), non-null `workspace_id` on every workspace-owned row, normalised join tables (`22.11`), and explicit data classification (`public`, `internal`, `personal`, `sensitive`, `secret`). |
| `DEC-26` (`22.1`, `26.3`, `B.11.1`) | Cloud SQL for PostgreSQL + Firebase Identity Platform mandated; passwords and TOTP secrets live exclusively in Identity Platform, never in PostgreSQL. |
| `ACC-012` / `BKO-003` / `ACL-007` | Staff console moved to `/admin/*` (`301` from `/a/*`), 6 staff roles (`trust_safety` + `account_manager`), 8-hour absolute / 45-minute idle server-side cookie sessions, TOTP step-up, and 30-minute `"View as"` including `trust_safety`. |
| `DEC-16..38` (`BR-06`, `BR-15..19`, `12.3`, `16.7`, `25.8`, `27.4..27.6`) | Approve = release (`3/3` funded on submission), pre-approval disputes, Dynamisia-managed shipping, creator usage-rights fees, manual pilot matching (`"80%+ Fit"`), Stripe fees absorbed, hourly live FX, editable `content_strings`, content results, Creator `My stats`, and the 510-metric catalogue + daily pilot review. |

### 17.2 Remaining stack-specific extensions

| Spec reference | Technical extension |
|---|---|
| `NTF-001` (`22.12`) | Browser Web Push via FCM HTTP v1 (`section 6`) is wired behind `feature_web_push` (off by default at pilot launch per `22.12`, ready to switch on without schema changes). |
| `ACC-011` (`5.5`) | Customer password sign-in uses Identity Platform native abuse throttling + reCAPTCHA Enterprise with Cloud Audit Log sink notifications for `N-ACC-04` (D-4), while staff login enforces exact 5-in-15-min lockout counters in `admin-api` (`BKO-003a`). |
| `22.10` / `26.3` (`8.2`) | Private downloads and burned-in watermarked review previews stream through same-origin `GET /api/content/{uuid}` using 5-minute HMAC capability tokens (`POST /api/v1/content/{uuid}/token`) rather than exposing `storage.googleapis.com` signed URLs in browser markup. |
| `AI-001` / `AI-010` | If Claude on Vertex AI EU (`D-5`) is selected over direct Anthropic API, sub-processor and transfer disclosures update accordingly. |

---

## 18. Open decisions

| ID | Decision | Recommendation | Needed by |
|---|---|---|---|
| D-1 | Primary EU GCP region (`europe-west1` vs `europe-southwest1`) | `europe-west1` (paired with `europe-west4` DR replica, `eur4` buckets/KMS, `eur3` Firestore) | Before running `infra/provision.sh` |
| D-2 | Frontend framework (React/Preact/Svelte) | React or Preact + TanStack Router/Query in a dual-entry Vite workspace (`app` + `admin`) | Before Phase 1 |
| D-3 | Hostname topology | `dynamisia.com` (`app.dynamisia.com`) for public/customer + `admin.dynamisia.com` (`BKO-003c`) behind one ALB | Before prod SSL cut-over |
| D-4 | Customer login lockout notification (`5.5`) | Identity Platform throttling + reCAPTCHA + Cloud Audit Log sink for customer `N-ACC-04`; exact counter in `admin-api` for staff (`BKO-003a`) | Before Phase 1 |
| D-5 | Claude via Anthropic API vs Vertex AI EU | Start with Anthropic API behind `LlmProvider` trait; switchable to Vertex AI EU per legal review (`OPEN-13`, `DEC-34`) | Before live pilot |
| D-6 | Transactional email + inbound `MX` provider | Postmark or Resend (EU region support + signed inbound parse webhook) | Before notifications |
| D-7 | Stripe Connect charge/invoicing flow | Express connected accounts, separate charges & transfers + Stripe Tax & Invoicing; lawyer review after initial pilot data (`DEC-34`) | Before scaling live payouts |
| D-8 | Large-file malware scanner | ClamAV streaming in `scan-file` Cloud Run Job (`4 vCPU / 16 GiB` in prod); validate 4 GB MP4 + 10 GB ZIP in Phase 0 spike | End of Phase 0 |
| D-9 | Cloud Armor tier | Standard at launch (supports all `dyna-armor-api` and `dyna-armor-admin` WAF, CIDR and IP rate rules); revisit Enterprise later | Before launch |
| D-10 | VPC Service Controls perimeter in prod | Enable around Cloud SQL, GCS, Secret Manager and KMS before live bank/identity data | Before prod launch |
| D-11 | External penetration test & SCC tier | Book independent pen test covering `/app/*` and `/admin/*` ahead of live payments | Before Phase 3 gate |
| D-12 | Named security owner & incident commander | Assign founder security owner + deputy before Phase 1 | Before Phase 1 |

---

## 19. Delivery plan (vertical slices aligned with v2.0 & Back Office B.13)

| Phase | Outcome & security gate |
|---|---|
| 0. Foundations | Provision `portal-dyna-dev` via `./infra/provision.sh --env dev` (VPC, SQL, Valkey, Firestore + rules, 6 private buckets incl. `audit-archive`, KMS incl. `dyna-under18-hmac`, Pub/Sub `dyna-config-events`, `api` + `admin-api` + `worker`, ALB + `dyna-armor-api` & `dyna-armor-admin`), WIF CI, dual Vite builds (`/app` + `/admin` zero-leak check `BKO-004`), 4 GB `scan-file` + watermarked Transcoder spike. **Gate:** `shellcheck`, URL-map validation, `70-verify-posture.sh` green, threat model v1.0. |
| 1. Identity, tenancy, copy & staff core | Customer sign-up (`public_leads` + under-18 HMAC check), verification, TOTP + recovery codes, optional personal workspace + `0..N` memberships + agency delegations (`3.10` RLS), `bootstrap-admin`, `/admin/login` (`__Host-dyna_admin_sid` 8h/45m + CSRF + 10m step-up + `X-Audit-Reason`), 6 staff roles, `"View as"` (`SA, OPS, SUP, TS`), editable `content_strings` + `dyna-config-events` sync, hash-chained `audit_events` + `audit-export`. **Gate:** `ACL-015` cross-tenant + `B.1.3` 6-role matrix tests green. |
| 2. Pilot marketplace, manual matching & shipping | Brand profile (SVG rejected, `DEC-13`), wizard (`target_niche`, 72 h review window, 10-cycle recurring cap), creator onboarding (`>= 1` social profile + `creator_usage_rights_rates` + `creator_private_addresses`), `/admin/creators` verification, `/admin/matching` gate (`"80%+ Fit"`, zero exposed scores, Dyna cross-niche recommendations), locked job threads + `"Ask Dynamisia"` (`staff_relay`), Dynamisia `/admin/shipping` desk + brand `/b/shipping` status view, hourly `fx-rates-sync`, `"Translate"` (`LNG-004` pre-masked), Firestore + `/admin/api/stream` SSE. **Gate:** masking fuzzing, zero-PII/zero-score brand DTO tests, Firestore rules emulator suite. |
| 3. Delivery, Approve = Release, 16-account ledger & disputes | Resumable uploads, `scan-file`, watermarked proxies (`REV-002`), `/api/content/{uuid}`, `3/3` (+ add-on `R` + shipping delta) funded on submission (`N-PAY-04`/`05`), atomic **Approve = Release** (`BR-06`, `T-05` + `T-06` / manual payouts), `T-01..T-18` ledger (`processor_fees` absorbed `BR-19`), hourly/daily `R-01..R-09` reconciliation + payout block, `DYN-YYYY-######` + Stripe creator invoices, pre-approval disputes (`BR-17`) + two-person approvals. **Gate:** malicious upload corpus, webhook replay/idempotency/reconciliation drills, external pen test of `stg`. |
| 4. Content results, 510 metrics, Dyna & growth | `asset_publications` (`RES-001` rights check), `asset_results` + Meta/TikTok CSV import (`BRD-31`, `BRD-23`), Creator `My stats` (`CRT-33`), 510-metric SQL views (`/admin/analytics`), Founders' Daily Pilot Review (`/admin` Today tab + `pilot-daily-snapshot` + `N-STF-25`), Dyna brief/Qualifier/Studio/Guide features, Academy, challenges, Community, Trust & Safety (`safety_cases`, `under_18_blocklist`), Shop. **Gate:** AI injection & copy-hygiene (`CPY-002..004`) suites, `staff-only` help isolation tests. |
| 5. Staging E2E gate, DR drill & production launch | Full `Part 28` (`E2E-01..24`) and `B.12` staging acceptance pass, DB restore + Stripe reconciliation drill, `LOCK_AUDIT_BUCKET=true` on `portal-dyna-prod-audit-archive`, Binary Authorization + Cloud Armor enforce mode, go-live sign-off (`11.2`). |

---

## Appendix A. GCP services and APIs to enable

`compute` (Global External ALB, Cloud Armor, Cloud CDN, Cloud NAT), `run` (`api`, `admin-api`, `worker`, Jobs), `sqladmin`, `memorystore` (Valkey) + `networkconnectivity` + `servicenetworking`, `storage` (6 private buckets + `gcloud storage service-agent`), `firestore` + `firebaserules` + `firebase` + `identitytoolkit` + `fcm` + `fcmregistrations` + `firebaseappcheck`, `recaptchaenterprise`, `pubsub` (`dyna-config-events`, `dyna-admin-topbar` + Eventarc transport), `eventarc`, `cloudscheduler`, `secretmanager`, `cloudkms` (CMEK + `dyna-field-kek` + `dyna-under18-hmac`), `artifactregistry` + `cloudbuild` + `containerscanning`, `transcoder`, `dns`, `logging`, `monitoring`, `cloudtrace`, `clouderrorreporting`, `iam` + `iamcredentials` + `sts`, `binaryauthorization` (stg/prod), and `aiplatform` (only if Vertex AI EU is chosen).

## Appendix B. Configuration inventory (per environment)

| Name | Where | Notes |
|---|---|---|
| `FIREBASE_PROJECT_ID`, `FIRESTORE_DATABASE_ID` | env + frontend config | Token `iss`/`aud` check; EU Firestore Native database |
| `FIREBASE_WEB_API_KEY`, `VAPID_PUBLIC_KEY`, `RECAPTCHA_SITE_KEY` | frontend build config | Restricted by HTTP referrer and API (`TEC-AUTH-6`) |
| `PUBSUB_CONFIG_TOPIC`, `PUBSUB_ADMIN_TOPBAR_TOPIC` | env | `dyna-config-events` & `dyna-admin-topbar` (`< 5m` config/copy cache sync & admin SSE) |
| `KMS_FIELD_KEY`, `KMS_UNDER18_HMAC_KEY` | env (KMS resource names) | `dyna-field-kek` (envelope AEAD) & `dyna-under18-hmac` (`HMAC_SHA256`) |
| `GCS_BUCKET_{STATIC,PUBLIC_MEDIA,QUARANTINE,FILES,EXPORTS,AUDIT_ARCHIVE}` | env | 6 private buckets (`8.1`) |
| `ADMIN_ALLOWED_CIDRS` | `infra/env/*.env` (+ DB config `admin_ip_allowlist`) | Optional edge priority-220 CIDR allowlist on `dyna-armor-admin` (`BKO-003c`) |
| `db-app-password`, `db-staff-admin-password`, `db-worker-password`, `db-migrator-password` | Secret Manager (4 secrets) | Per-role Cloud SQL credentials auto-synced in `40-data-and-identity.sh` |
| `database-url-api`, `database-url-admin`, `database-url-worker`, `database-url-migrator` | Secret Manager (4 secrets) | Private-IP `postgres://...?sslmode=require` connection strings bound via `--set-secrets` in `55-deploy-app.sh` |
| `admin-session-hmac-key`, `admin-csrf-hmac-key` | Secret Manager (2 secrets, `dyna-sa-admin` only) | 32-byte CSPRNG HMAC keys signing `__Host-dyna_admin_sid` (8h / 45m idle) and `X-CSRF-Token` (`BKO-003`) |
| `audit-sign-hmac-key` | Secret Manager (1 secret, `dyna-sa-worker` + `dyna-sa-admin`) | 32-byte CSPRNG HMAC key signing nightly `audit_export_manifests` (`BKO-006a`, `BKO-JOB-022`) |
| `content-token-hmac-key`, `inbound-email-hmac-key` | Secret Manager (2 secrets) | 32-byte CSPRNG HMAC keys for 5-min `/api/content/{uuid}` tokens (`8.2`) and `Reply-To` tokens (`12`) |
| `stripe-secret-key`, `stripe-webhook-secret` | Secret Manager (2 secrets) | Test keys in dev/stg; live keys in prod after `11.2` checklist |
| `anthropic-api-key`, `email-provider-api-key`, `email-inbound-webhook-secret` | Secret Manager (3 secrets) | External LLM and transactional/inbound email secrets (18 Secret Manager containers total) |

## Appendix C. Reference: end-to-end flow (v1.0)

1. **Public & sign-up:** Browser loads `https://dynamisia.com/` -> Global ALB -> `dyna-armor-edge` -> Cloud CDN -> private `static` bucket. User signs up via `POST /api/v1/auth/signup` -> `dyna-armor-api` (`1010`) -> Cloud Run `api` (`dyna-sa-api`) checks HIBP + `dyna-under18-hmac` against `under_18_blocklist`, creates Identity Platform user + Postgres rows, and sends localized verification email.
2. **Manual pilot match & shipping quote (`BR-15`, `BR-16`, `BR-18`):** Brand publishes a EUR 300 shipping campaign and funds `1/3` + EUR 20 brand fee (`T-01`). Approved creator Ana applies; Operations signs in at `https://admin.dynamisia.com/admin/login` (receiving `HttpOnly` `__Host-dyna_admin_sid`, 8h/45m idle, via `dyna-bs-admin` -> `admin-api`) and approves the match (`POST /admin/api/matching/decisions` with `X-CSRF-Token` and `X-Audit-Reason`), locking Ana's usage-rights fee `R` at live `fx_rates` and showing `"80%+ Fit"` to the brand. Brand selects Ana; Ana confirms; Operations reveals Ana's encrypted `creator_private_addresses` (`POST /admin/api/reveals`, logged and visible on Ana's Account privacy page `BKO-026`) and saves shipping quote `S`, triggering `N-PAY-02` (`2/3` + `S`). Once paid (`T-02`, `T-04`), the job enters `In production`, the job thread unlocks, and Dynamisia ships (`BRD-20` `/b/shipping` shows tracking only, never Ana's address).
3. **Submission, `3/3` before approval, and Approve = Release (`BR-06`):** Ana uploads deliverables to `uploads-quarantine` -> `scan-file` scans and builds burned-in watermarked 720p proxies in `files` -> Firestore `/users/{uid}/workspaces/{wid}` updates live. Submitting triggers `N-PAY-04` asking the payer to fund `3/3` (+ any `add_on` `R` and shipping delta, `T-03`) within the 72 h review window (`REV-009`). Once `3/3` is funded, the brand's `Approve` button unlocks; clicking `Approve` atomically transitions the job to `Approved and released`, records `T-05`, initiates the Stripe transfer (`T-06`), unlocks `variant=original` on `GET /api/content/{uuid}`, issues `DYN-YYYY-######` and creator invoices, and sends `N-CRT-11` + `N-CRT-13` together.

## Appendix D. Final Product Revision (`correction_v6`, Migration `000016`)

Implemented in `backend/migrations/20261211000016_correction_v6_features.sql`, `backend/crates/domain/src/lib.rs`, `backend/crates/api/src/v6_routes.rs`, `backend/crates/admin_api/src/v6_routes.rs`, `frontend/src/shared/lib/telemetry.ts`, `frontend/src/app/*`, and `frontend/src/admin/boBrainsAdmin.tsx`:

1. **Global UI & Calm Visual Pace:** Unified `.dyna-nav-glow-btn` back-glow (`::before` Gaussian radial blur, GPU-composited `transform`/`opacity`) across all Creator & Brand header buttons; Brand header adds top-level **`Brand Brain`** tab immediately after `Messages`; calm, compact Goals/KPIs/Challenges and Brand KPIs layouts.
2. **Creator Diary Unified Hub & MCP:** Page titled **`Creator Diary`** (no parenthetical suffix), Notebook view default, compact expandable `"Add to Diary"` top bar, MCP connection chip next to the view switcher (`get_creator_diary`, `add_creator_diary_entry`), and `GET /api/v1/creator/diary/hub` syncing Profile, Connected Social Platforms, and Third-Party Documents (`Already Uploaded`).
3. **Real-Time Short-String Translation:** `POST /api/v1/messages/translate` enhanced with case-preserving, word-boundary-aware short greeting & phrase handling (`"Hi"` -> `"Olá"`, etc.) across `en`, `pt`, `es`, `fr`, `de`, `it` in both Creator & Brand Messages.
4. **Dyna Stars Wallet (`dyna_stars_ledger`):** Dedicated **`Dyna Stars`** tab (`GET /api/v1/creator/wallet/dyna-stars`, `POST /api/v1/creator/wallet/dyna-stars/award`) with automatic `+15` newcomer welcome grant, 6-month `expires_at` automatic expiration, `UNIQUE(creator_id, source_type, source_id)` anti-duplication idempotency, earned breakdown ledger, and v1 exclusions (no cash conversion rate, no pending/confirmed split, no breakdown filters).
5. **"Ask Dina" 24h SLA, GDPR Support Routing & Payment Methods (`entity_payment_methods`):** `"Ask Dina"` persists into `support_tickets` with 24-hour SLA notice and `Coming soon` badge on Dina AI; self-service account deletion removed from Account Settings in favor of manual GDPR Support Requests; unified **IBAN (EIBAN)**, **Stripe**, and **MasterCard** payment/payout methods (`GET`/`POST`/`DELETE /api/v1/payment-methods`) plus live Creator Reference Rate (`GET`/`PUT /api/v1/creator/reference-rate`).
6. **Brand Brain Public Link Enrichment (`public_link_enrichments`), BlueSky, Video Metrics (`brand_video_asset_metrics`) & Campaign Pricing Math:**
   - Public-only link enrichment (`POST /api/v1/workspaces/{wid}/brand-brain/enrich-links`) for Website, Instagram, LinkedIn, TikTok, **BlueSky**, blogs, and newsletters, generating Brand Brain summary + editable `positioning_draft`, one-click `"Open All Links"`, `"Create Reporting Note"`, and MCP read/write tools (`get_brand_brain`, `update_brand_brain`).
   - Standardized **`Views`**, **`1st Hook`**, and **`2nd Hook`** video metrics (`GET /api/v1/workspaces/{wid}/video-metrics`) across Brand Insights & Assets.
   - Deterministic `calculate_campaign_pricing` engine (`POST /api/v1/campaigns/pricing-preview`) with Rust unit tests reconciling `Creator Budget`, `Due Now (Milestone 1 + Platform Fee)`, `Scheduled Future Milestones`, `Total Brand Campaign Cost`, and `Creator Net Payout` (`-15%`), plus active payment-method gate on `Publish Live to Creators`.
7. **Platform Telemetry (`product_telemetry_events`) & Back Office `Brand Brain Admin` / `All Admin`:** `POST /api/v1/telemetry/events` + `visibilitychange`-aware `useDwellTelemetry` tracking click counts, Creator Diary / Brand Brain dwell time, and Performance/Insights/KPI dwell time alongside Google Analytics; Back Office `/admin/api/brains`, `/admin/api/brains/{entity_type}/{entity_id}`, `/admin/api/brains/creator/{creator_id}/dyna-stars/adjust`, and `/admin/api/gdpr-requests` (+ `/resolve`) under strict staff RBAC and audit logging.

*End of technical specification.*
