# Dynamisia dev platform review log

**Owner:** Laura Andrade (CEO)
**Started:** 1 December 2026
**Sites compared:** dev.dynamisia.com (build under review) · test.dynamisia.com (approved mockup, "Option A") · dynamisia.com (live public site)

**Source documents (latest versions, confirmed 1 Dec):**
- Product spec **v2.0**, 22 Nov 2026: `claude/dynamisia-product-spec.md`
- Back Office spec **v2.6**, 22 Nov 2026: `claude/dynamisia_back_office_spec_v2.6.md`
- Changes file v1.4 → v2.0: `claude/dynamisia-product-spec_changes_v1.4_to_v2.0.md`
- Note: the three `dynamisia-product-spec.md` files at the project root are the OLD v1.4 (19 Nov). Do not use them. Back Office v2.1 to v2.5 are superseded by v2.6.
- Note: the test mockup predates the 21–22 Nov decisions in places (Profile, Opportunities, Job page, Wallet). Where test conflicts with v2.0, v2.0 wins unless Laura decides otherwise.

## How this review works

1. We go screen by screen, in the order below.
2. For each screen Claude checks the spec, the test mockup and dev, and lists the gaps.
3. Points Vandana already raised (section C) are not repeated; they are only referenced.
4. Laura decides each open point. Decisions are logged in section A and override the mockup and the spec.
5. Rule for conflicts: Laura's decision > product spec v2.0 / Back Office v2.6 > test mockup > dev.
6. Decisions marked **Spec change** are collected and applied to v2.0 / Back Office v2.6 in one update at the end of the review.

## A. Decisions made so far

| # | Date | Screen | Decision |
|---|---|---|---|
| D-01 | 30 Nov | Landing | The dev landing page must match the live public site dynamisia.com. |
| D-02 | 1 Dec | CRT-01 | Creator Home exactly like test. Greeting "Hi [first name]". |
| D-03 | 1 Dec | CRT-01 | Profile status = small badge next to the greeting ("Approved", "In review", "Changes requested"). |
| D-04 | 1 Dec | CRT-01 | Stat cards: Available balance · Secured for active campaigns · Pending approval · Dyna Stars. **Spec change** (8.1). |
| D-05 | 1 Dec | CRT-01, CRT-02 | **Spec change (DEC-29 / BR-18 for creators):** creators see the fit number with a peach bar that strengthens with the score. Brand side open (BRD-12). |
| D-06 | 1 Dec | CRT-01 | Stat card notes = editable product text (CPY-020), start from test's wording; dev placeholders removed. (Laura to confirm reading.) |
| D-07 | 1 Dec | CRT-25 | Profile = test layout + v2.0 items (rate card, legal name, photo upload, 18+, demographic opt-in, private labels, ONB-010 line, language and currency). |
| D-08 | 1 Dec | CRT-25 | Social profiles required and private. |
| D-09 | 1 Dec | CRT-25 | **Spec change (5.4):** one 12-month price per right; other terms auto-filled (×0.6 / ×0.8 / ×1.5) and editable. |
| D-10 | 1 Dec | CRT-25 | **Spec change (CRP-001):** completion % = both lists merged (17 items). |
| D-11 | 1 Dec | CRT-26 | Portfolio exactly like test. **Spec change (CRP-002):** no drag-to-reorder, no 3-Featured limit. Remove developer text. |
| D-12 | 1 Dec | CRT-02/03 | One-click "Accept brief" (as test). Assumed still via pilot staff check ("Accepted · Dynamisia is confirming"); Laura to confirm (Q-09). **Spec change** (8.5). |
| D-13 | 1 Dec | All | **Ask Dyna** = AI + "ask the Dynamisia team" (MSG-009) + "Get help from Dynamisia" merged; **Dynamisia Guide** = articles, separate. Replies labelled "Dyna (AI)" or "Dynamisia team". **Spec change** (MSG-009, CRT-10, Part 14). |
| D-14 | 1 Dec | CRT-07 | Applications and invitations = test + Ask Dyna on each item + "Withdraw" on pending applications + "Expires in X days" on invitations + plain statuses. |
| D-15 | 1 Dec | CRT-04/05/06 | My campaigns, job page and upload = test + 7 v2.0 fixes (see E). |
| D-16 | 1 Dec | CRT-08 | Messages = test + fixes + v2.0 items + Vandana's colours by role, avatars, useful side panel. |
| D-17 | 1 Dec | CRT-08 (and brand Messages) | **"Write in my language":** Dyna translates before sending; "Translated by Dyna"; "Show original". Masking before translation. Closes Q-05. **Spec change** (LNG-004 extended). |
| D-18 | 1 Dec | CRT-23/24 | Wallet = test layout + money fixes (see E). |
| D-19 | 1 Dec | CRT-23 | Automatic Stripe payouts + optional "Pay out now". **Spec change** (PAY-033). Fee → Q-08. |
| D-20 | 1 Dec | CRT-09 | Calendar exactly like test. |
| D-21 | 1 Dec | CRT-33 | My stats: own record, visual (no test design exists). Per-creator staff metrics move to back office. Closes Q-03. |
| D-22 | 1 Dec | CRT-11–16 | Grow = test + animated tappable lesson tiles (Vandana #11). |
| D-23 | 1 Dec | CRT-17–22, 10, 28, 27 | Community, Shop, Ask Dyna, Notifications, Onboarding = test + listed fixes (see E). |
| D-24 | 1 Dec | CRT-28 | **Browser push notifications at launch** (as test, plain wording). **Spec change** (NTF-001). |
| D-25 | 1 Dec | All (design) | **Font:** dev must actually load Plus Jakarta Sans (400, 500, 600, 700, 800). Today dev names it in CSS but never loads the file, so it falls back to a system font (looks like Inter). Test loads it from Google Fonts; recommended for production: self-host the font files (no third-party request, matches DEC-14 privacy spirit). |
| D-26 | 1 Dec | All (design) | **Icons:** dev must use test's custom icon set (test Home has 43 icons; dev has 13 generic Lucide icons). Every section, card, deadline type and stat gets its test icon. |
| D-27 | 1 Dec | All (design) | **Logo:** use test's bridge mark + wordmark ("UGC Dynamisia" for creators, "Dynamisia" for brands), never the "D" square; no name or workspace next to it (Vandana #2). Fix the overlap on both sites: at 1280 px the logo box covers the first menu item (test shows "UGC Dynamisi" cut by "Home"; dev covers "Home"). |
| D-28 | 1 Dec | All (design) | **Status colours like test** (spec 25.4 families): blue = in progress, gold = waiting, peach = needs your attention, green = done, red = problem, grey = draft/closed. Plain words, never raw codes or ISO dates. |
| D-29 | 1 Dec | Creator top bar | **Wallet chip and Ask Dyna like test:** wallet = white glass chip with wallet icon and amount; Ask Dyna = small spark icon button (label in tooltip / accessible name), not dev's big gradient pill. |
| D-30 | 1 Dec | Creator side | **Peach and pink per Vandana:** creator panels, highlights, active tab, stat bubbles, progress bars, fit bars, creator message bubbles use peach/pink (ground-peach #FDE6D6, ground-blush #FDD2D8, pop-apricot #FEB28E, pop-peach #FDC4A7) instead of blue. Status pills keep their colour families (D-28) so states stay readable. Softer peach-pink for "UGC" in the logo; titles semi-bold (600). Accent colours never used for small text on white (contrast rule 25.2). |
| D-32 | 1 Dec | BRD-01 | Brand Overview = test (greeting by time + first name, "n things need you today", objectives cards with SMART chips, 4 stat cards incl. "Review now" and budget bar, next actions, upcoming deadlines, funding-stage table, this week, recent messages, your campaigns; profile card hidden when complete) **+ Suggested creators (top 3, View, Invite) + latest 3 Notifications** (spec 6.1). Fix objective status: respects KPI direction (cost "33 of 28 €" = behind, not "On track"); incomplete SMART = "Needs details". Brand side stays cool blue (25.1). |
| D-33 | 1 Dec | BRD-01 | Keep the **Brief Qualifier** button next to New campaign on the brand dashboard (from dev). |
| D-34 | 1 Dec | Brand side | Brands keep the pilot label **"80%+ Fit"** only, no number (DEC-29 unchanged for brands). Closes Q-06. |
| D-35 | 1 Dec | BRD-03 | Campaign wizard = test's 7 steps + v2.0 fixes (required target niche in step 4; budget hint "Covers production. Each creator's usage-rights fee is shown before you select them"; rights figure shown as guidance only; review window fixed 72 h; 3/3 = "added when the creator submits"; real VAT line instead of "VAT placeholder"; step 3 Dynamisia shipping fields) + dev's money calculation (€300 + €100 rights on top + €20 fee = €420; creator €355) + **real Dyna AI generating all 15 brief sections**, each editable with "Try another approach", Copy, and the AI disclaimer. Dev today: raw codes, wrong objectives (conversions/awareness/consideration), no formats, Dyna fills 3 of 15 sections. Test today: template draft, not real AI. |
| D-36 | 1 Dec | BRD-04 | Brief Qualifier exactly like test (Chat with Dyna / Quick quiz / Paste text, Suggest with Dyna, completeness % with "Still missing", what happens next, "Nothing here scores or rejects your brand"). Remove dev's single box and "Score & structure brief" wording. |
| D-37 | 1 Dec | BRD-05–10, 31 | Campaign detail = test (header with status, deadline, funding ribbon, budget, creators, next step; tabs Overview, Brief, Creators, Deliverables, Payments, Activity) **+ Results tab** (BRD-31, from spec/dev) + fixes: "80%+ Fit" not "100/100"; v2.0 timeline order and 3/3 wording; Activity shows people's names, not "the brand Owner". |
| D-38 | 1 Dec | BRD-11 | Review and approval = test's layout and tools (per-video players with timestamp comments, raw ZIP, creator notes and confirmations, approval steps, Request a revision, Reject with a reason, Dyna "Structure my notes", acceptance criteria, rights) **+ dev's v2.0 money flow**: "Fund final 1/3 (€120)" then "Approve and release", approve locked until funded; payer sees one combined "Add the final 1/3 and approve" (REV-004) **+ dev's pre-approval dispute box**. Remove "/api/content/…" text (test) and "(BR-17)" spec codes (dev). |
| D-39 | 1 Dec | BRD-12–15 | Find creators, creator profile, saved creators = test (11 creators, full filters, Match against campaign; profile with Reviewed by Dynamisia, level, badges, bio, portfolio, what they make, rate, turnaround, platform record; saved with notes, tags, previous campaigns, quick invite) **+ creator's usage-rights terms on the profile** (from dev, v1.8). Privacy fixes: brands never see age/gender values (PRV-006) or any shipping-address line (BR-16); no external links. **Only Approved creators listed; "80%+ Fit" only on staff-approved matches** (fixes the critical dev bug). |
| D-40 | 1 Dec | BRD-16–18 | Applications = test + "80%+ Fit" (not "100"), plain statuses, Select / Shortlist / Decline (optional neutral reason) / Ask Dyna. Messages = test + same fixes as creator side (D-16, D-17), brand bubbles blue; fix dev thread not opening and masking miss. Calendar = exactly test (brand legend: launch, funding, selection, deadline, delivery, revision, approval, publishing window). |
| D-41 | 1 Dec | BRD-19–22 | Assets = test + results chips, "Add where it's published", rights end date, download, Extend usage rights (from dev). Shipping status = dev's page (status and tracking only, never addresses) in test's design with plain statuses (test has no shipping page). Budget and payments = test + dev's saved payment methods, v2.0 wording, no placeholder/prototype text. Billing = test + dev's legal entity and VAT fields; **invoices split per TAX-002** (creator fee invoiced via Stripe on the creator's behalf; Dynamisia invoices only brand fee, commission, shipping); fix duplicated milestone row. |
| D-42 | 1 Dec | BRD-23–28 | Insights = test + **Content results block** (6.5) as blue charts; no metric codes, no "small sample" everywhere, no prototype text; fix contradictory numbers. Brand profile and People = exactly test. Goals = test + content-results KPIs (6.3.3) + v2.0 disclaimer + KPI-direction fix. Settings = test + dev's approval workflow choice (One approver / Two-step / Dynamisia pre-check) in plain words; remove tax placeholder text. Notifications = test + browser push (D-24). |
| D-43 | 1 Dec | All screens (creator, brand, agency, staff) | **Microphone on every text box where people write** (messages, pitches, briefs and rough ideas, revision notes, bios, community posts, support requests, Ask Dyna, Brief Qualifier chat): tap the mic, speak, the words appear in the box to edit before sending. Uses the user's language (LNG-001); nothing is sent until the user presses Send/Save; audio is not stored, only the text; contact masking still runs on the text; mic button has a label/tooltip "Speak instead of typing" and an accessible name; hidden where the browser can't record. Not on short fields (name, email, numbers, passwords). **Spec change** (new rule in 25.3 components). |
| D-44 | 1 Dec | All password fields (log in, sign up, reset, account settings, staff) | **Show/hide password** eye button inside every password field ("Show password" / "Hide password", accessible name), off by default, switches back to hidden after submit. **Spec change** (ACC, 25.3). |
| D-45 | 1 Dec | All screens | **Features planned for after the pilot are shown as a preview with a small badge**, not hidden and not big: a small pill **"Coming soon"** with tooltip/one line "We're working on this. Available after the pilot." The preview is visible but its buttons are disabled; no fake data presented as real. Known post-pilot items so far: managed funds (MGF, `feature_managed_funds`), Google/Outlook calendar sync, TikTok/Meta ad-account connections for automatic results (12.3 P2), anonymous benchmarks for brands (RES-009), Dyna-assisted support replies (SUP-013), Creator Studio video rendering, **Creator Shop** (Laura, 1 Dec: Shop moves to after the pilot; CRT-20 to 24 and CRT-31 show test's Shop design as a preview with the "Coming soon" badge, buying and selling disabled; Wallet "Shop sales" tab and creator-made courses in Grow get the same badge; replaces the "build now" part of D-23 for Shop). The badge text is editable product text (CPY-020). **Spec change** (25.3). |
| D-46 | 1 Dec | AGY-01–03, 06 | Agency = test (Clients cards with ownership, role, campaigns, in review, currency, Open workspace, Client settings; Agency team with roles per client, "Waiting for brand approval", invite, "no Owner/Finance roles"; Agency billing with funding steps, "Funding is added by [agency payer]", Request funding, agency-private re-bill and margin; Add client with Create / Connect existing) **+** needs-action count, spend this month (admin, payer) and filters (ownership, needs action, assigned to me) on Clients (AGS-007) **+** target niche in Add client (from dev) **+** v2.0 wording (payer funds; brand approval releases) **+ privacy fix:** agencies only see invoices for campaigns they pay; dev today shows Loopwise's own invoice to the agency (breaks AGD-007). Remove prototype text. |
| D-47 | 1 Dec | AGY-04, AGY-05 | Agency onboarding = exactly test (agency name, website, country, time zone, billing currency, team size, primary contact, typical number of clients, services → "Save and open my agency dashboard" → Clients empty state "No client workspaces yet · Add your first client"). Dev has no onboarding and auto-creates a fake client "[Agency] Client Workspace" with the agency as manager: remove (AGS-001). Client page = test (ownership, default payer, assigned staff, assign, Disconnect with open-money warning); on a brand-owned workspace the payer toggle becomes "Request to pay for this client" (brand must agree). Dev has no client page. Fix test top-bar overlap ("Workspace" switcher over "Home"). |
| D-48 | 1 Dec | ACC-01 Account settings | Final = **test's page + dev's extras**: personal details (email change by verification link), change password (12+ chars, show/hide, revokes other devices), 2FA TOTP (required for staff, Owners, agency payers), active sessions with sign-out, workspaces and agency access, GDPR "Download my data (JSON)" and "Delete my account"; **plus** from dev: interface language (en/pt/es/fr), display currency with live FX preview, and the "Sensitive data access transparency" log (staff reveals, no staff identities). Dev today lacks password, 2FA, sessions, export, delete; test lacks language and currency. |
| D-49 | 1 Dec | BRD-29 / CRT-30 Support, BRD-30 Guide | **Test + fixes.** Support = test's table (ticket, topic, campaign, sent, status), "A person replies within 24 hours" plus the note that the promise is a first reply, not a resolution; dev has only a button. Guide = test's design (topic counts, search, "Get help from Dynamisia"); use dev's sharper article titles (e.g. keep 100% of usage-rights fees); fix test's wording "15% commission on creator payouts" → "15% commission on production fees only, 0% on usage rights" (BR-15); remove dev's junk tags ("account +12", "Help"). |
| D-50 | 1 Dec | Access denied (all roles) | Any route a role can't use shows test's screen "Page not found or not available to your role" + **Go home**, **plus a new "Ask for access" button** that sends a request to the workspace Owner (or to staff for staff-only areas) — Spec change. Bug on dev: /admin as an agency user rendered an agency page ("Published assets and performance") instead of blocking — fix routing so unknown/forbidden routes never fall through to another page. |
| D-51 | 2 Dec | PUB-02, PUB-04 For brands, How it works | Neither site has these pages (test redirects to Log in; dev shows its log-in page). **Decision: no in-app pages; the "For brands" and "How it works" links go to dynamisia.com** (the live public site, D-01). For creators stays in the app (test's page) with fixes: remove dev's false "instant payout on approval" (payouts are automatic + "Pay out now", D-19). |
| D-52 | 2 Dec | PUB-09, PUB-10 Log in, Sign up | **Test + fixes:** test's design; v2.0 funding text on sign-up ("Posting funds the first 1/3. You add the 2/3 when your creator confirms, and the final 1/3 when they submit. Approval releases payment."); remove "Prototype: access checks run in your browser…", the demo-account lists and dev's printed password; show/hide password (D-44); Terms and 18+ boxes start unticked; 18+ box for creators; add dev's "Workspace or company name" field for brands and agencies; no pre-filled email (dev pre-fills marta@loopwise.io); remove dev's stray "80%+ Fit" and the "D" logo. Keep test's "Keep me signed in (30 days; 12 hours for staff)". |
| D-53 | 2 Dec | PUB-11–13 Reset, Verify, Accept invitation + ACC-006 | Missing on both sites. Simple one-card screens in test's design: **Reset** (email → "Check your inbox" → new password with show/hide and 12+ rule → signed in, other devices signed out); **Verify email** ("Check your inbox", Resend after 60 s, Change email); **Accept invitation** (who invited you, workspace, role, Accept / Decline, create password or log in). **Google and LinkedIn sign-in at launch** (Laura: "why can't we add it now?") — Supabase Auth supports both with little effort; rules: same email = same account, role still chosen on first sign-in, 18+ and Terms still ticked by the user, staff accounts keep password + 2FA and cannot use social login. Removed from the D-45 Coming-soon list. **Spec change** (ACC-006 moves from post-pilot to launch). |
| D-54 | 2 Dec | PUB-06–08 Terms, Privacy, Cookies (+ usage rights) | **Test's plain-English text + dev's privacy details** (address protection, masking, staff-reveal log). Remove "for the prototype" and codes such as "PRV-003". Keep "Draft, to be reviewed by a qualified lawyer before public launch" until a lawyer signs off. Usage-rights section explains the 0% commission on rights fees (BR-15). |
| D-55 | 2 Dec | Staff console · Analytics (B.6.3, B.6.4) | **The 510 metrics are organised in 10 colour-coded groups, each answering one question, with charts** (Laura, 2 Dec: "categorize them in the admin board… use graphics… colors like pink and blue"). Groups and colours: Brands (blue, M-189–236, 48) · Creators (pink, M-237–286, 50) · Matching and supply (violet, M-001–048 + M-141–188, 96) · Production and SLA (gold, M-287–334, 48) · Creative quality (green, M-049–094, 46) · Content performance (peach, M-391–426, 36; sub-groups Video attention: hook rate, completion, watch time · Engagement: engagement rate, shares and saves per 1,000 views · Paid ads: CTR, CPM, CPC, CPA, ROAS · Publishing and rights) · Money (navy, M-335–390, 56) · Retention and unit economics (teal, M-095–140, 46) · Funnels (sky, M-427–468, 42) · Trust, support and AI (red, M-469–510, 42). Each group dashboard: the question, 4 headline numbers, 2–4 charts (bars, lines with target line, donuts for mixes, gauges for pilot targets, funnels), sub-group chips, then the full metric list. The Today tab uses the same groups and colours. Staff console only, not brands or creators. **Spec change** (Back Office B.6.3 / new B.6.5). |
| D-56 | 2 Dec | All (design) | **Plus Jakarta Sans everywhere**: customer app, staff console, public pages, emails, PDFs (invoices, pilot report) and charts. Weights 400–800, self-hosted in production (D-25). No Inter or system font fallback visible in normal use. **Spec change** (25.2). |
| D-57 | 2 Dec | Staff console (all 31 views) | Back office = Back Office v2.6 + this review's rules: same Canopy design system and status colours as the app (D-28, D-56); Coming soon badge where a flag is off (managed funds, Academy, Shop selling, Studio, Dyna support replies) (D-45); new flag `feature_social_login` on at launch (D-53); access denied + Ask for access (D-50); creator staff-access log stays (D-48); "Pay out now" requests visible in Payouts (D-19); per-creator stats move here (D-21); Today tab and explorer use D-55 groups. **Not checked live**: the staff console on dev and test needs a staff login with 2FA (Laura to sign in). **Spec change** (Back Office v2.7). |
| D-58 | 2 Dec | Deliverables | Laura asked for: (1) the alterations-only file, (2) full product spec v2.1 with alterations, (3) full Back Office spec v2.7 with alterations, (4) a full-platform HTML preview of every screen with every fix, for side-by-side comparison as the final end-to-end demo, (5) a report of everything that needs fixing on dev. |
| D-59 | 2 Dec | All (brand, creator, staff) | **Remove the fit score and the "80%+ Fit" label everywhere.** Dynamisia staff do all matching by hand, so no number is shown to anyone. Brands: a staff-approved creator shows a small badge "Matched by Dynamisia" (nothing else). Creators: opportunity cards and briefs show "Requirements you meet" as ticks (language, format, location, niche, product shipping) and, for any requirement not met, what is missing; no percentage, no bar. Replaces D-05 and D-34. Config `approved_match_fit_label` becomes "Matched by Dynamisia". The hidden background score (BKO-058) is kept for later learning, never shown. **Spec change.** |
| D-60 | 2 Dec | Staff console · Matching board | **New Matching board for the Dynamisia team: all campaigns and all creators in one place, matched by hand against each campaign's requirements.** See Back Office v2.7 B.3.2a (BKO-300 to BKO-311). Creators must meet every must-have requirement of a campaign to be approvable. **Spec change.** |
| D-61 | 2 Dec | CRT-11, CRT-12 Creator Academy | **The Creator Academy stays "Coming soon".** Tracks and lessons are shown as a preview with the "Coming soon" badge (D-45), buttons disabled; `feature_academy_lessons` = false. Challenges, goals, levels and Dyna Stars stay live in Grow. The animated lesson tiles (D-22) apply when the Academy opens. **Spec change.** |
| D-62 | 2 Dec | Staff console | **The Dynamisia team can see and manage everything**: campaigns (accept, edit with the brand's OK, pause, unpublish, cancel, delete drafts, archive), creators (accept, request changes, reject, suspend), brands and agencies, accounts, reviews, disputes, shipping, money, every message thread, support, content and settings. One capability map in Back Office v2.7 B.3.0. **Spec change (Back Office).** |
| D-63 | 2 Dec | Campaign publishing | **Staff accept every campaign before it goes live (pilot).** After publish and 1/3 funding the campaign is "Pending Dynamisia review"; the brand sees "Dynamisia is checking your campaign. We reply within 24 hours." Staff Accept, Return with notes (back to Draft, 1/3 stays held) or Reject (full refund including the brand fee). **Spec change** (23.1). |
| D-64 | 2 Dec | Staff console · Usage and engagement | Staff see platform usage (active users, sessions, features used) and how each brand engages with the platform and with creators (logins, messages, reply times, review times, Dyna use). New metric group 11, M-511 to M-530. **Spec change (Back Office).** |
| D-65 | 2 Dec | Brand Insights, creator Home | **Insights and help from the team**: staff can send a brand or creator an insight or tip, shown as a card "From the Dynamisia team" in brand Insights or creator Home ("Thanks", "Ask a question"); share a campaign report; nudge people who are stuck. **Spec change.** |
| D-31 | 1 Dec | Creator phone view | **Phone view must be fixed to match test:** icon-only top bar (logo, wallet, Ask Dyna, bell, help, avatar), **bottom dock** Home · Opportunities · My campaigns · Messages · More (spec NAV-005, 4.4), one-column cards, section tabs scroll sideways, help button sits above the dock and never covers content, menus close on navigation. Today on dev, Messages, Grow and Community are pushed off-screen with no dock, so a creator on a phone cannot reach them; account menu stays open over content; Calendar tab cut off. |

### Fixed by existing rules (no decision needed)
- CRT-25 shipping address copy: "Only the Dynamisia team sees this. Brands never see your address." (BR-16, DEC-18).
- CRT-03 funding copy: "The final third is added when you submit your delivery. Approval releases your payment." (BR-06, DEC-16).
- CRT-03 Dyna brief draft: fix template text ("If you're products that look great online…"); no "[brand to confirm…]" on published briefs.
- All screens: replace "Prototype…" disclaimers and placeholder or developer text ("simulated", "placeholder", "files stay in your browser", "Prototype rewards may change", "Firebase Cloud Messaging", "/api/content/{uuid}") with production wording.
- CRT-01 and CRT-02: never list the creator's own active jobs as opportunities.
- **CRT-23 Wallet money bug in test:** commission 15% of production only, never of usage rights (BR-15, DEC-31). Treino: €184.80 production + €25.20 rights → creator receives **€182.28** (test shows €178.50). Loopwise card must add up too.
- CRT-27 dev: remove false promise "unlock priority 80%+ Fit matching".
- **CRITICAL (dev BRD-12):** a brand-new, unapproved creator with an empty profile (test account Rita Review) appears in Find creators with "80%+ Fit" and "Invite to campaign" minutes after sign-up. Pilot rule: only Approved creators are listed and "80%+ Fit" only on staff-approved matches (BR-18, CRA-004, FND-006).
- Dev has no email verification; test shows a "Verify your email" banner with Verify / Resend link. Dev must add it (spec 5.1).

## B. Findings so far (Claude)

### B.1 Landing page (dev vs dynamisia.com)
- Hero, nav, buttons and sections differ from dynamisia.com ("Real people. Real content. Fair for everyone.", Who we are, Mission, Values, brand pilot form, creator waitlist form).
- Dev: plain "D" square instead of the bridge logo; no cookie banner; `1/3 -> 2/3 -> 3/3` in plain text; dev password printed on login page (remove before launch).
- Keep from dev: the milestone and usage-rights calculator.

### B.2 Brand side (Loopwise, Marta) — first pass, detailed review next
- Top bar: "D" square, wrapping logo text, "Messages" cut off, generic avatar.
- Greeting "Good day, Loopwise" instead of "Good morning, Marta. 2 things need you today."
- SMART objectives plain rows; placeholder stat captions; thin funding tracker; raw `open_for_applications`; overdue deadline not flagged.
- Find creators: 3 filters, 3 creators, no photos. Content: one file, raw `tiktok: 42000`. Messages: empty; masking missed "ines at gmail dot com". No mobile dock.
- Security: brand user opening `/c/dash` sees a creator page instead of "Access denied" (ACL-002).

### B.3 Creator side (Inês)
- Home thin; own jobs listed as opportunities; placeholder captions. Opportunities: thin cards, no brief on detail. Portfolio: stub. My campaigns: typed file name instead of uploader; raw statuses. Messages: thread doesn't open. Wallet: three numbers only. Stats: raw metric codes. Challenges link opens Profile. Community: "xgxfc". Account menu stays open across pages.

## C. Vandana's feedback (1 Dec), confirmed on dev
1. Everywhere: no computer words; ⓘ instead of explanation lines; fewer words, more icons and bars; creator side peach; Dashboard/Stats/Calendar tabs only on Home; friendly dates.
2. Top bar: bolder title; softer peach-pink "UGC"; remove creator name beside logo; "Community" cut off.
3. Menus stay open after changing page.
4. Merge help entries (D-13); remove "AI Creator Guide" label.
5. Home: icon-based boxes; peach bubbles; normal words in deadlines; urgent brighter, past faded; filters on recommended briefs.
6. Stats: graphs, peach, move per-creator admin metrics to admin (D-21).
7. Calendar: month name and arrows (D-20).
8. Opportunities: filters and sorting; peach fit bars.
9. My campaigns: less text, progress bars for 1/3, 2/3, 3/3.
10. Messages: creator peach, brand blue; avatars; typing help (D-17); fill empty space.
11. Grow/Academy: icons, GIFs, short looping animations (D-22).
12. Community: normal language (more feedback to come).

## D. Open decisions for Laura
| # | Topic | Spec says | Proposal |
|---|---|---|---|
| Q-01 | Dates | "19 Nov 2026" (TIM-004) | "Fri 5 Dec" on cards, full date on detail pages |
| Q-02 | Merge help entries | — | Closed by D-13 |
| Q-03 | Stats metrics | — | Closed by D-21 |
| Q-04 | Past deadlines faded | Overdue = red | Fade only completed items; overdue stays red with words |
| Q-05 | English typing help | — | Closed by D-17 |
| Q-06 | Fit numbers | Pilot: "80%+ Fit" only | Creators D-05. Brands: decide at BRD-12 |
| Q-07 | Landing CTAs | — | App entry vs pilot / waitlist buttons |
| Q-08 | "Pay out now" fee | BR-19: Dynamisia absorbs Stripe fees | Dynamisia absorbs it, or creator pays and sees it before tapping |
| Q-09 | D-12 staff check | MNG-004 staff gate | Confirm one-click Accept still goes through staff review |

## E. Screen-by-screen review

Order: creator side first, then brand, agency, back office, public pages.

**Creator:** CRT-01 → CRT-25 → CRT-26 → CRT-02/03 → CRT-07 → CRT-04/05/06 → CRT-08 → CRT-23/24 → CRT-09 → CRT-33 → CRT-11–16 → CRT-17–22 → CRT-10 → CRT-28 → CRT-27/29.
**Brand:** BRD-01 → BRD-03 → BRD-04 → BRD-05–10, 31 → BRD-11 → BRD-12–15 → BRD-16 → BRD-17 → BRD-18 → BRD-19 → BRD-20 → BRD-21/22 → BRD-23 → BRD-24–28.
**Agency:** AGY-01 to 06. **Back office:** Back Office v2.6 (7 domains, 31 views). **Public:** PUB-01 to 13.

### CRT-01 Creator Home — DECIDED (D-02 to D-06)
1. "Hi [first name]" + status badge + "Browse opportunities". 2. Four stat cards (D-04), icon-led, peach, editable notes. 3. For you (2–4 Dyna cards, AI label, "Suggestions only"). 4. Next deadline. 5. Profile completion (D-10). 6. Daily tip. 7. My portfolio. 8. Invitations. 9. My campaigns. 10. Upcoming (14 days). 11. Notifications (3). 12. Relevant opportunities (never own jobs; fit number + peach bar). 13. Skill level. 14. Current challenges. Fill sample data.

### CRT-25 Creator Profile — DECIDED (D-07 to D-10)
Header + Approved badge + Preview public profile · completion + This month · personal details (photo upload, display name, private legal name, handle, city, country, region, travel radius, where you work, bio) · about you (private: age range, 18+ required, demographic opt-in) · languages, dialects, style · formats, niches, skills, equipment, experience + ONB-010 line · availability and rates · usage rights (plain words, I offer this, longest term, 12m price, auto-filled terms, included / added on top, "Rights fee to agree", "No Dynamisia commission on usage-rights fees") · goals link · portfolio preview · social profiles (required, private) · private: shipping address (BR-16 copy), currency, language · feedback from brands.

### CRT-26 Portfolio — DECIDED (D-11)
Exactly test; remove developer text.

### CRT-02/03 Opportunities — DECIDED (D-05, D-12, D-13)
List: search, filters (format, language, shipped), sorting, Open/Saved, invitation banner. Card: logo, title, gross + net, deliverables, timeline, "You receive … (production · rights)", exclusivity, funding ribbon, equipment, location, language, dialect, capabilities, social mode, "Why it matches you" + fit number/peach bar, View brief, Accept brief, Save, Ask Dyna.
Detail: key facts, Dyna plain-language summary (AI label), How you get paid (v2.0 copy), full brief, Translate, Accept brief, Save, Ask Dyna. After Accept: "Accepted · Dynamisia is confirming".

### CRT-07 Applications and invitations — DECIDED (D-14)
Invitations: logo, time, brand note, "Expires in X days", Accept and confirm availability, Decline, Ask Dyna. Applications table: campaign, brand, fee, applied, plain status (Applied · Dynamisia is confirming / Sent to brand / Shortlisted / Selected, please confirm / Not progressed / Withdrawn / Invitation expired), Withdraw (pending only), Ask Dyna.

### CRT-04/05/06 My campaigns, job page, upload — DECIDED (D-15)
List grouped Needs you / Waiting on the brand / Paid out, with ribbon, "€200 of €300", days left, next step.
Job page as test with v2.0 fixes:
1. Timeline: … Content submitted → Final 1/3 funded → Approved and paid → Payout arrived.
2. Recurring: cycle 1 = 1/3, 2/3, 3/3; cycles 2+ = 2/3 in one payment at cycle start, final 1/3 at that cycle's submission (CYC-004).
3. Shipping block for product jobs: carrier, tracking, "Mark as received".
4. "Something's wrong with this job" (dispute, before approval only, DSP-001).
5. Private delivery checklist from the brief (10.2).
6. Translate on the brief tab (LNG-004).
7. Real uploader (final video, raw/ZIP, clips, supporting files), limits, progress, notes, confirmations.

### CRT-08 Messages — DECIDED (D-16, D-17)
Test layout + fixes (time order, real attach button, one Ask Dyna button) + Translate / Show original, Draft a reply with Dyna, masking warning before send, locked state "Chat opens once you're confirmed. Ask Dyna in the meantime." + Write in my language (D-17) + creator peach / brand blue, avatars, side panel (brief, checklist, next milestone). Dev: fix thread not opening.

### CRT-23/24 Wallet — DECIDED (D-18, D-19)
Test layout with fixes: commission on production only; "Pending approval" = "Final thirds funded when you submit; released when the brand approves"; 3/3 copy per v2.0; transaction list (date, campaign, gross, commission, net, status, payout date, amount received), filters, Export CSV, "Manage payout details"; automatic payouts + "Pay out now"; remove prototype text.

### CRT-09 Calendar — DECIDED (D-20)
Exactly test: month name, ‹ › arrows, Today, Month / Week, campaign filter, icon legend (deadline ▲, delivery ■, revision ↺, review ◐, payment €, onboarding ○, challenge ★, community ◇), dashed planned dates. Remove prototype note. Google/Outlook sync later.

### CRT-33 My stats — DECIDED (D-21, closes Q-03)
No test design exists (test shows "Page not found"). Build: period filter (30 days, 90 days, 12 months, all time) · 4 big tiles (jobs completed, on-time %, approval %, earned) · peach charts (earnings over time; results per video) · work record (first-version approval, revision rate, average turnaround, applications and selection rate, invitation acceptance, profile views by brands, times shortlisted) · earnings (released, on the way, usage-rights fees separately, link to Wallet) · brand-shared content results (views, hook rate, completion, watch time, engagement, shares and saves per 1,000 views; ad results only when shared) · STA-005 copy. Never: metric codes (M-013…), "per creator" labels, comparisons with other creators, "small sample" on every row. Per-creator staff metrics move to the back office. Fix dev numbers (100% approval and 100% revision at once; "Usage-rights fees released" showing the earnings total; "Completed jobs 0 | 2").

### CRT-11 to 16 Grow — DECIDED (D-22)
Test (level card "Starter · 1 of 5 tracks · Next: Rising…", 5 launch tracks with time and Dyna Stars, Challenges, Goals, Studio, creator-made courses) + Vandana #11: lessons as square tappable tiles with a short looping animation, less text; pause control and reduced-motion support. Fix dev: Challenges link opens Profile.

### CRT-17 to 22, CRT-10, CRT-28, CRT-27 — DECIDED (D-23, D-24)
- Community: exactly test (search, topic + region categories, groups, community display name, guidelines, posts with tags, ♥, Helpful, Report, pinned team post, masking). Remove dev raw codes and "xgxfc".
- Shop: exactly test (type filters, product cards, Your products, Your purchases with refund status). Remove "Purchases are simulated".
- Ask Dyna: test's 7 helper topics + "Ask the Dynamisia team" option (D-13); replies labelled "Dyna (AI)" / "Dynamisia team"; keep "It won't accept briefs, give legal advice or promise results".
- Notifications: test (All / Unread, Mark all as read, preferences table with Required rows) + **browser push now** (D-24, plain wording; remove "Firebase Cloud Messaging (FCM Web Push)" text).
- Onboarding assignment: test (48 h window, one restart, review 48 h–7 days, 5 review criteria, +50 Dyna Stars) + the 3 suggested topics (OBA-001) + real uploader. Remove "Prototype timing" and dev's false promise "unlock priority 80%+ Fit matching".

### Creator design system and phone view — DECIDED (D-25 to D-31)
Measured on 1 Dec: dev and test share the same colour tokens, background gradient, glass cards (white 45%, blur 18px, white edge, shadow 0 16 48 rgba(23,42,52,.08), 16 px radius) and pill buttons, so those stay. What changes: font loading (D-25), icon set (D-26), logo (D-27), status colours (D-28), wallet chip and Ask Dyna (D-29), peach/pink creator palette (D-30), phone layout (D-31).

### New-creator and empty states — checked 1 Dec (test creator "Rita Review" on dev; account in `claude/dev-test-accounts.md`)
Fixed by existing rules (spec 5.1–5.4, ONB-011, CRA-004, GLB-002, 16.7):
1. **Sign-up:** the Terms box and the "I'm 18 or older" box are **pre-ticked**. Both must start unticked; the creator ticks them.
2. **No email verification and no creator onboarding form.** After "Create account" dev drops the new creator straight on the dashboard. Must go: verify email → creator onboarding form (CRT-29, spec 5.4 fields) → dashboard.
3. **No status.** A brand-new creator with no photo, niches, languages or samples sees no "Incomplete" badge, no checklist "Add a photo and one sample to send your profile for review" (ONB-011) and no onboarding assignment card.
4. **Fake fit label.** Every brief shows "80%+ Fit" to a creator with an empty profile. Fit must come from the creator's real data (D-05); with no data, show "Complete your profile to see your fit".
5. **Stats lie when empty:** 0 jobs but "On-time 100%", "First-round approval 100%", "Invitation acceptance 100%". Empty rates must show "–" with "No jobs yet".
6. **Blank pages:** My campaigns and Messages show only a title. Each needs an empty state with an icon, one line and a next step (for example "No campaigns yet. Browse opportunities" / "Messages open once you're selected for a campaign").
7. **Wallet:** no prompt to set up payouts. Must show "Add your payout details to accept paid work" (GLB-002) until Stripe or bank details are ready.
8. **Account menu bug (blocking):** the avatar menu opens **behind** the page content, so its lower items (Profile, Portfolio, Onboarding, **Log out**) can't be seen or clicked. Users cannot log out on dev. Fix stacking order (menu above page) and close on navigation (NAV-004).

### Font proof (1 Dec)
Measured the same text in each font: on dev, "Plus Jakarta Sans" renders at exactly the width of **Inter** (486 px vs Inter 486 px), so dev draws Inter. On test it renders at 543 px, the real Plus Jakarta Sans, with weights 400–800 loaded. Confirms D-25.

### New-brand state — checked 1 Dec (test brand "Bruno Review / Review Brand Co" on dev and test)
- **Test (good, target):** sign-up → **brand onboarding form** (company, website, industry, stage, contact, country, timezone, currency, budget band, description, product, audience, objective, socials; spec 5.3) → dashboard "Good morning, Bruno · Nothing needs you right now", "Complete your brand profile 2 of 7 · 29%" checklist, "Launch your first campaign", "Set your goals and KPIs" card, and a friendly empty state in every block ("You're all caught up", "No deadlines in the next two weeks", "No messages yet").
- **Dev (wrong):** no onboarding form at all (straight to dashboard, ONB-001), no email verification, "Good day, Review Brand Co", readiness "2/5", blank blocks with no empty-state text, "Suggested 80%+ Fit creators" shown with no campaign, Terms and 18+ boxes pre-ticked at sign-up.
- **Test bugs found:** onboarding field labels aren't linked to their inputs (screen readers read "Acme", "Who buys it?"); fix label/for pairs (accessibility, spec 25).
- Fix: dev must copy test's sign-up → onboarding → first-run dashboard exactly.

### Still to do on the creator side
- Click-through journeys (accept invitation → confirm → upload → revision → paid): not run (Laura chose not to change Inês's demo data). Must be tested end to end before launch.

**Creator side screen review complete (1 Dec).**

### Brand side — DECIDED (D-32 to D-42), 1 Dec
All 20 brand screens reviewed against spec v2.0, test and dev (signed in as Marta, Loopwise). Also apply to the brand side: D-25 font, D-26 icons, D-27 logo, D-28 status colours, cool-blue brand palette (25.1), and a phone layout with bottom dock (NAV-005: first four sections + More) like test.

### Agency — DECIDED (D-46, D-47), 1 Dec
Reviewed as Mila Costa (dev) and Maya Jensen (test), plus a new test agency "Review Agency Studio" on both sites for onboarding and empty states.

### Shared screens done (D-48 to D-50), 1 Dec
- Extra finding (Access denied): test shows two different screens for the same case ("Page not found or not available to your role / Go home" and "Access denied / You do not have permission to view this record / Return to my dashboard"). Use one screen everywhere (D-50).
- Extra finding (routing, Critical for launch): on dev, a signed-in user who opens /for-brands, /how-it-works, /login or /signup sees the workspace page "Published assets and performance · 0" (the same fall-through as /admin). Public pages must always render, or send signed-in users to their Home, never to a random page.
- Creator onboarding form (CRT-29): test can only be checked with a test creator account on test (Rita exists on dev only). Already noted: test's onboarding labels are not linked to their inputs; dev has no onboarding form.

### Public pages done (D-51 to D-54), 2 Dec
- Signed out of dev and test (Laura approved logging out of both). Laura must sign back in to test.

### Back office: built from Back Office v2.6 + D-55 to D-57 (not checked live), 2 Dec

### Next: Laura signs in as staff (2FA) so the live staff console on dev and test can be compared; answer Q-01, Q-04, Q-07, Q-08, Q-09; then run the end-to-end journey on dev.
