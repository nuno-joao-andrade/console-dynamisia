# Dynamisia: alterations and dev vs test differences (product spec v2.0 → v2.1, Back Office v2.6 → v2.7)

**Date:** 2 December 2026
**Owner:** Laura Andrade (CEO)
**Source:** the screen-by-screen review of dev.dynamisia.com against test.dynamisia.com (approved mockup), the live dynamisia.com, product spec v2.0 and Back Office v2.6, held on 1 and 2 December 2026. Every decision is logged as D-01 to D-58 in `claude/dev-platform-review-log.md`.
**Applies to:** `claude/dynamisia-product-spec_v2.1.md` (full spec with these changes applied) and `claude/dynamisia_back_office_spec_v2.7.md` (full Back Office spec with these changes applied).
**Visual reference:** `claude/dynamisia-final-preview.html` (every screen with every change, for comparison with dev).

Rule for conflicts, unchanged: Laura's decision > product spec v2.1 / Back Office v2.7 > test mockup > dev.

---

## 1. Summary

| Area | What changes |
|---|---|
| Design | Plus Jakarta Sans actually loaded everywhere (app, staff console, emails, PDFs); test's icon set; bridge logo; test's status colours; creator side peach and pink, brand side cool blue; phone bottom dock |
| Every screen | Microphone (speech to text) in every box where people write; show/hide on every password field; post-pilot features shown as a preview with a small "Coming soon" badge |
| Accounts | Google and LinkedIn sign-in at launch (was post-pilot); new Reset password, Verify email and Accept invitation screens; Terms and 18+ boxes always start unticked; one Access denied screen with "Ask for access" |
| Public site | For brands and How it works link to dynamisia.com; For creators, Log in, Sign up and legal pages stay in the app |
| Creator | Home exactly like test with 4 money and Stars cards; fit number with a peach bar for creators; one-click Accept brief; Ask Dyna merges the AI and "ask the Dynamisia team"; Write in my language in messages; automatic payouts plus "Pay out now"; browser push notifications at launch; usage-rights pricing from one 12-month price; Creator Shop moves after the pilot |
| Brand | Overview adds Suggested creators and Notifications; brands keep "80%+ Fit" only; wizard keeps test's 7 steps with real Dyna writing all 15 sections; review page funds the final 1/3 then "Approve and release"; Insights and Goals show content results; invoices split per TAX-002 |
| Agency | Needs-action count, spend and filters on Clients; "Request to pay for this client" on brand-owned workspaces; no auto-created client |
| Staff console | 510 metrics organised in 10 colour-coded groups with charts; same design system as the app; new social-login flag; Coming soon where a flag is off |

---

## 2. Product spec v2.0 → v2.1

Format: decision · spec location · the new rule (replaces or extends the v2.0 text).

### 2.1 Part 1 and Part 29: decisions

| New decision | Rule |
|---|---|
| DEC-39 (D-05) | Pilot fit display for **creators**: the creator sees their real fit number with a peach bar that strengthens with the score. Brands keep "80%+ Fit" only (DEC-29 unchanged for brands, D-34). With no profile data the creator sees "Complete your profile to see your fit". |
| DEC-40 (D-13) | **Ask Dyna** is one entry point that combines Dyna (AI) and "Ask the Dynamisia team" (MSG-009). Replies are labelled "Dyna (AI)" or "Dynamisia team". The **Dynamisia Guide** (articles) stays separate. "Get help from Dynamisia" and "AI Creator Guide" entries are merged into these two. |
| DEC-41 (D-43) | Microphone on every free-text box (see 25.3). |
| DEC-42 (D-44) | Show/hide on every password field (see 25.3). |
| DEC-43 (D-45) | Post-pilot features are shown as a preview with a small "Coming soon" badge (see 25.3), not hidden. |
| DEC-44 (D-53) | Google and LinkedIn sign-in at launch (ACC-006 rewritten). |
| DEC-45 (D-19) | Creator payouts are automatic, with an optional "Pay out now" (PAY-033 extended). Who pays the instant-payout fee: OPEN (Q-08). |
| DEC-46 (D-24) | Browser push notifications at launch (NTF-001 rewritten). |
| DEC-47 (D-45) | Creator Shop moves to after the pilot (Part 19). |
| DEC-48 (D-51) | For brands and How it works live on dynamisia.com only; the app links there (PUB-02, PUB-04). |
| DEC-49 (D-56) | Plus Jakarta Sans everywhere (25.2). |

### 2.2 Part 4: navigation and screens

| Item | v2.1 rule |
|---|---|
| NAV-005, 4.4 (D-31) | Below 900 px: icon-only top bar (logo, wallet chip on creator side, Ask Dyna, bell, help, avatar) and a **bottom dock** with Home · Opportunities · My campaigns · Messages · More (creator) or Home · Campaigns · Creators · Messages · More (brand). Help button sits above the dock. Menus close on navigation (NAV-004). |
| 4.4 creator nav (Vandana #1) | Calendar and My stats are tabs on Home only. |
| Logo (D-27) | Bridge mark + wordmark ("UGC Dynamisia" creator side, "Dynamisia" brand and staff), never a "D" square, nothing beside it. It must not overlap the first menu item at any width. |
| PUB-02, PUB-04 (D-51) | Removed as in-app pages; links open dynamisia.com. |
| PUB-11 to PUB-13 (D-53) | Reset password, Verify email, Accept invitation are one-card screens: Reset (email → "Check your inbox" → new password, 12+ characters, show/hide → signed in, other devices signed out); Verify ("Check your inbox", Resend after 60 s, Change email); Accept invitation (who invited you, workspace, role in plain words, Accept or Decline, create password or log in). |
| ACL-002 (D-50) | One access-denied screen everywhere: "This page isn't available to your role" + **Go home** + **Ask for access** (request to the workspace Owner; staff areas: to Super admins). Unknown or forbidden routes never fall through to another page. |

### 2.3 Part 5: accounts and onboarding

| Item | v2.1 rule |
|---|---|
| ACC-006 (D-53) | **Google and LinkedIn sign-in at launch.** Same verified email = same account; the person still chooses brand, agency or creator on first sign-in; Terms and (creators) 18+ are still ticked by the person; staff accounts can't use social login. |
| 5.1 (D-52) | Terms and 18+ checkboxes always start unticked; email is never pre-filled; no demo accounts or passwords on any page; no "Prototype" text. Sign-up adds "Workspace or company name" for brands and agencies. Funding text: "Posting funds the first 1/3. You add the 2/3 when your creator confirms, and the final 1/3 when they submit. Approval releases payment." |
| 5.1, 5.3, 5.4 (findings) | Sign-up → verify email → onboarding form → dashboard, for every role. Onboarding field labels are linked to their inputs. |
| AGS-001 (D-47) | No client workspace is created automatically for a new agency; the agency lands on "No client workspaces yet · Add your first client". |
| AGS-007 (D-46) | Agency Clients shows needs-action count, spend this month (admin, payer) and filters: ownership, needs action, assigned to me. Add client asks for target niche. |
| AGY-05 (D-47) | On a brand-owned workspace the payer option reads "Request to pay for this client" and needs the brand's agreement. |
| AGD-007 (D-46) | Agencies only see invoices for campaigns they pay. |
| ACC-01 Account settings (D-48) | Personal details, change password, 2FA, active sessions, workspaces and agency access, "Download my data (JSON)", "Delete my account", **plus** interface language, display currency with live rate, and "When the Dynamisia team viewed your private details". |

### 2.4 Part 6 and 7: brand

| Item | v2.1 rule |
|---|---|
| 6.1 Overview (D-32) | Test's overview + **Suggested creators** (top 3, View, Invite) + latest 3 **Notifications**. Objective status respects KPI direction (a cost above target is "Behind"); an objective without full SMART details shows "Needs details". Brief Qualifier button stays next to New campaign (D-33). |
| BRD-12, FND (D-34, D-39) | Brands see "80%+ Fit" only, and only on staff-approved matches. Find creators lists **Approved creators only**. Brands never see age or gender values (PRV-006) or any address line (BR-16), and no external links. Creator profile shows the creator's usage-rights terms. |
| 7.x Wizard (D-35) | Test's 7 steps: Basics, Audience, Content, Brief with Dyna, Creators, Rights and budget, Review. Target niche required in step 2. Budget hint "Covers production. Each creator's usage-rights fee is shown before you select them." Rights figure is guidance only. Review window shown as fixed 72 h. 3/3 "added when the creator submits". Real VAT line. Dyna writes **all 15 sections**, each editable with "Try another approach" and Copy, with the AI disclaimer. |
| BRD-04 Qualifier (D-36) | Chat with Dyna · Quick quiz · Paste text; completeness % with "Still missing"; "Nothing here scores or rejects your brand". |
| BRD-05 to 10, 31 (D-37) | Campaign header (status, deadline, funding, budget, creators, next step) and tabs Overview, Brief, Creators, Deliverables, Payments, **Results**, Activity. Activity uses people's names. |
| BRD-11 Review (D-38) | Step 1 "Add the final 1/3 + rights fee", step 2 "Approve and release" (locked until funded). A payer sees one combined "Add the final 1/3 and approve" (REV-004). Pre-approval "Open a dispute" box. No internal paths or spec codes on screen. |
| BRD-19 to 22 (D-41) | Assets: results chips, "Add where it's published", rights end date, download, Extend usage rights. Shipping: status and tracking only. Payments: saved payment methods. Billing: legal entity and VAT fields; invoices split per TAX-002. |
| BRD-23 to 28 (D-42) | Insights adds a Content results block (charts); Goals add content-results KPIs; Settings keep the approval workflow choice (One approver / Two-step / Dynamisia pre-check). |

### 2.5 Part 8 and 16: creator

| Item | v2.1 rule |
|---|---|
| 8.1 Home (D-02 to D-06) | "Hi [first name]" + status badge; 4 cards: **Available · Secured for active campaigns · Pending approval · Dyna Stars**; notes under cards are editable product text, shown behind an ⓘ. Never list the creator's own jobs as opportunities. |
| CRP-001 (D-10) | Profile completion counts 17 items: photo, display name, legal name, bio (40+ characters), city and country, languages, niches, formats, turnaround, starting fee, at least 3 portfolio samples, availability, usage-rights rates, social profiles, 18+ confirmation, payout onboarding complete, shipping address (when the creator accepts product campaigns). |
| CRP-002 (D-11) | Portfolio: no drag-to-reorder, no 3-Featured limit. |
| 5.4 / CRP (D-08) | Social profiles required and private (staff only). |
| 5.4 usage rights (D-09) | The creator enters one **12-month price per right**; 3 months (×0.6), 6 months (×0.8) and perpetual (×1.5) are filled in automatically and stay editable. |
| OPP, CRT-02/03 (D-12) | One-click "Accept brief". In the pilot it still goes through the staff gate and shows "Accepted · Dynamisia is confirming" (Q-09 to confirm). Cards show "You receive" split into production after 15% and rights at 0%. |
| CRT-07 (D-14) | Withdraw on pending applications; "Expires in X days" on invitations; plain statuses. |
| CRT-04 to 06 (D-15) | Grouped Needs you · Waiting on the brand · Paid out; job timeline per v2.0; recurring cycle rule; shipping block with "Mark as received"; "Something's wrong with this job" before approval; private delivery checklist; Translate on the brief tab; real uploader. |
| CRT-23/24 (D-18) | Wallet commission on production only (Treino: €184.80 production + €25.20 rights → €182.28); transaction list with gross, commission, rights, net, status, payout date; filters; Export CSV. |
| CRT-33 (D-21) | My stats: own record only, visual, "–" with "No jobs yet" when empty; per-creator staff metrics move to the back office. |
| 16.x Grow (D-22) | Lessons as square tappable tiles with a short looping animation, pause control, reduced-motion support. |

### 2.6 Parts 10 to 14, 19, 21

| Item | v2.1 rule |
|---|---|
| PAY-033 (D-19) | Payouts are automatic on the Stripe schedule; the creator may also tap **"Pay out now"** for an instant payout where Stripe supports it. Fee: OPEN (Q-08; options: Dynamisia absorbs it per BR-19, or the creator sees and accepts it first). |
| LNG-004 (D-17) | Adds **"Write in my language"** in messages: Dyna translates the writer's message before sending; the message shows "Translated by Dyna" and "Show original". Masking runs before translation. Applies to brand and creator messages. |
| MSG-009 (D-13) | "Ask Dynamisia" lives inside Ask Dyna as "Ask the Dynamisia team". |
| 14.x Guide and support (D-49) | Support page: table of requests (ticket, topic, campaign, sent, status), 24 h first-reply promise with its explanation. Guide articles state "15% commission on production fees only, 0% on usage rights". |
| Part 19 Shop (D-45) | Creator Shop is post-pilot: CRT-20 to 24 and CRT-31 shown as a preview with "Coming soon", buying and selling disabled; Wallet "Shop sales" tab and creator-made courses get the same badge. |
| NTF-001 (D-24) | Channels at launch: in-app, email and **browser push** (opt-in, plain wording). SMS and mobile push stay out of scope. |

### 2.7 Part 25: design system

| Item | v2.1 rule |
|---|---|
| 25.2 font (D-25, D-56) | Plus Jakarta Sans 400, 500, 600, 700, 800, self-hosted in production, used in the app, staff console, public pages, emails, PDFs and charts. The build must actually load it (dev renders Inter today). |
| 25.2 colour (D-30) | Creator side: peach and pink (ground-peach #FDE6D6, ground-blush #FDD2D8, pop-apricot #FEB28E, pop-peach #FDC4A7) for highlights, active tab, stat bubbles, progress and fit bars, creator message bubbles. Brand side stays cool blue. Accent colours never used for small text on white. Titles semi-bold (600). |
| 25.3 icons (D-26) | Test's custom icon set on every section, card, deadline type and stat. |
| 25.3 microphone (D-43) | Every free-text box (messages, pitches, briefs, rough ideas, revision notes, bios, posts, support requests, Ask Dyna, Qualifier chat) has a mic button "Speak instead of typing": speech becomes editable text in the user's language; nothing is sent until the user presses Send or Save; audio is not stored; masking runs on the text; hidden where the browser can't record. Not on short fields. |
| 25.3 password (D-44) | Every password field has a show/hide eye ("Show password" / "Hide password"), off by default, hidden again after submit. |
| 25.3 Coming soon (D-45) | Small pill "Coming soon", tooltip "We're working on this. Available after the pilot." Preview visible, buttons disabled, no fake data presented as real. Current list: managed funds, calendar sync, ad-account connections, benchmarks, Dyna support replies, Creator Studio rendering, Creator Shop. |
| 25.3 wallet chip and Ask Dyna (D-29) | Wallet = white glass chip with icon and amount; Ask Dyna = small spark icon button with tooltip. |
| 25.4 status colours (D-28) | Blue in progress, gold waiting, peach needs your attention, green done, red problem, grey draft or closed. Plain words, never raw codes or ISO dates. |
| 25.6 empty states (findings) | Every list has an empty state with an icon, one line and a next step. |

### 2.7b Matching labels (D-59, 2 Dec, replaces D-05 and D-34)

| Item | v2.1 rule |
|---|---|
| DEC-39, DEC-29, BR-18, BRD-12, CRT-01/02 | **No fit score and no "80%+ Fit" label for anyone.** Dynamisia staff choose every match by hand. Brands see a small badge "Matched by Dynamisia" on staff-approved creators. Creators see "Requirements you meet" ticks (and what is missing) instead of a number. |

### 2.7c Staff management, campaign review, Academy (D-61 to D-65, 2 Dec)

| Item | v2.1 rule |
|---|---|
| 16.1 Academy (D-61) | Creator Academy stays "Coming soon" (preview, disabled). Challenges, goals, levels and Dyna Stars stay live. |
| 23.1 Campaign status (D-63) | New status "Pending Dynamisia review" between publish and going live (pilot): staff Accept, Return with notes, or Reject with full refund. Reply within 24 h. |
| Brand Insights, creator Home (D-65) | Cards "From the Dynamisia team": insights, tips, campaign reports. |
| Staff console (D-62, D-64) | Staff can manage everything (capability map) and see usage and engagement. See section 3. |

### 2.8 Also decided (brand messages and legal pages)

| Decision | Rule |
|---|---|
| D-40 (brand applications, messages, calendar) | Applications show "80%+ Fit" (never a number), plain statuses, Select · Shortlist · Decline (optional neutral reason) · Ask Dyna. Brand messages get the same fixes as creator messages (D-16, D-17), brand bubbles blue; fix dev threads not opening and the masking miss. Brand calendar exactly like test (launch, funding, selection, deadline, delivery, revision, approval, publishing window). |
| D-54 (Terms, Privacy, Cookies, usage rights) | Test's plain-English text + dev's privacy details (address protection, masking, staff-reveal log); remove "for the prototype" and codes such as PRV-003; keep "Draft, to be reviewed by a qualified lawyer before public launch" until sign-off; the usage-rights page explains 0% commission on rights fees. |

---

## 3. Back Office v2.6 → v2.7

| New founder decision | Rule | Where |
|---|---|---|
| FD-24 (D-55) | **Metric groups with charts.** Every one of the 510 metrics is assigned to a group, a sub-group and a chart type (B.6.6, and the list `claude/dynamisia_metric_groups_510.csv`). The 510 metrics are shown in 10 colour-coded groups, each answering one question: Brands (blue) · Creators (pink) · Matching and supply (violet) · Production and SLA (gold) · Creative quality (green) · Content performance (peach: Video attention, Engagement, Paid ads, Publishing and rights) · Money (navy) · Retention and unit economics (teal) · Funnels (sky) · Trust, support and AI (red). Each group dashboard: question, 4 headline numbers, 2–4 charts (bar, line with target, donut, gauge, funnel), sub-group chips, full metric list. The Today tab uses the same groups and colours. Staff only. | New B.6.5; B.6.3; B.6.4 |
| FD-25 (D-56, D-57) | **Same design system as the customer app**: Plus Jakarta Sans, Canopy cards, status colour families, icons. | B.2.6 (BKO-032a) |
| FD-26 (D-53) | New flag `feature_social_login` = true at launch (Google, LinkedIn for customers). BKO-001 unchanged: staff can never use social login. | B.3.18 |
| FD-27 (D-45) | When a flag is off, the customer screen shows the preview with "Coming soon" (managed funds, Academy lessons, Shop selling, Studio, Dyna support replies). | B.3.18 |
| FD-28 (D-19) | "Pay out now" requests and their status appear in Payouts and approvals, tab Stripe Connect transfers. | B.3.13 E |
| FD-29 (D-21) | Per-creator performance metrics (selection rate, on-time, first-version approval, turnaround) are shown on the staff creator detail page; creators see only their own record. | B.3.3 (BKO-074) |
| FD-31 (D-59, D-60) | **Matching board.** All campaigns and all creators side by side; each campaign has a requirement checklist (R1 to R17: profile approved, 18+, niche, languages, location, formats, raw or edited, required capabilities, shipping address, usage rights, budget, turnaround, availability, payout ready as must-haves; demographics, portfolio match and delivery record as nice-to-haves). Creators must meet every must-have; locked ones (approved, 18+, niche) can never be overridden; others only if the brand agrees, recorded. No score shown. | New B.3.2a (BKO-300 to BKO-311) |
| FD-32 (D-62) | **Capability map**: everything staff can see and do, by area and role (campaigns, matching, creators, brands, agencies, accounts, reviews, disputes, shipping, money, messages, support, usage, analytics, community, safety, content). | New B.3.0 |
| FD-33 (D-63) | **Campaign review before going live**: queue "New campaigns", Accept / Return / Reject, 24 h SLA, flag `feature_campaign_review`. Plus campaign edit on the brand's behalf, unpublish, delete draft, archive (BKO-105), and review management: extra revision round, reopen a review before release, "Not ready for review" (BKO-118). | New B.3.7a, BKO-105, BKO-118 |
| FD-34 (D-64) | **Usage and engagement view** and metric group 11 (slate, M-511 to M-530): active users, sessions, features used, brand engagement with the platform and with creators, reply and review times, who needs attention. Catalogue now 530 metrics. | New B.3.24, B.6.5, B.6.6, `claude/dynamisia_metric_groups_530.csv` |
| FD-35 (D-65) | **Insights and help**: send insights and tips, campaign reports, nudges, help a person (tickets, threads, View as, help call). | New B.3.25 |
| FD-36 (D-61) | **Academy "Coming soon"**: staff can prepare tracks; creators see a preview. | BKO-192 |
| FD-30 (D-50) | Staff areas use the same access-denied screen with "Ask for access" (request goes to Super admins). | B.1.4 (BKO-011) |

Not changed: roles and permissions, money model, ledger, audit, matching gate, disputes, shipping, safety, configuration keys other than the new flag.

---

## 4. Build fixes that need no spec change (spec already says so; dev or test is wrong)

1. **Critical:** dev lists an unapproved, empty creator in Find creators with "80%+ Fit" and Invite (BR-18, CRA-004, FND-006).
2. Dev has no email verification and no onboarding forms for any role (5.1, ONB-001).
3. Dev pre-ticks Terms and 18+, and pre-fills an email on sign-up.
4. Dev account menu opens behind the page: users can't log out (NAV-004).
5. Dev stats show 100% with zero jobs; blank pages with no empty state.
6. Dev routes /admin, /for-brands, /how-it-works, /login and /signup for a signed-in user to a workspace page.
7. Dev prints a dev password on the log-in page; test shows "Prototype" text and demo account lists.
8. Test Wallet takes commission on usage rights (€178.50 instead of €182.28) (BR-15, DEC-31).
9. Test shows age and gender to brands (PRV-006); dev shows a brand's invoice to an agency (AGD-007).
10. Test onboarding labels aren't linked to their inputs (accessibility).
11. Placeholder and developer text on both sites ("simulated", "placeholder", "/api/content/…", "Firebase Cloud Messaging", spec codes on screen).
12. Dev masking missed "ines at gmail dot com"; dev message threads don't open.

---

## 5. Still open

| # | Question | Default until decided |
|---|---|---|
| Q-01 | Date format on cards | "Fri 5 Dec" on cards, full date on detail pages |
| Q-04 | Past deadlines faded? | Fade only completed items; overdue stays red with words |
| Q-07 | Landing page buttons | App entry next to pilot and waitlist forms |
| Q-08 | "Pay out now" fee | Dynamisia absorbs it (BR-19) |
| Q-09 | Does one-click Accept still go through the staff gate? | Yes (MNG-004) |
| Staff console live check | Needs a staff login with 2FA on dev and test | Built from Back Office v2.6 + this file |


---

## 6. Differences between dev, test and the final spec (what dev must fix)

For each screen: what dev does today, what test (the approved mockup) does, and the fix. Test is the visual reference; where test is wrong too, it says so.

### 6.1 Blockers: fix before anyone outside the team uses dev

| # | Problem on dev | Why it matters | Fix | Ref |
|---|---|---|---|---|
| B1 | A brand-new, unapproved creator with an empty profile appears in Find creators with "80%+ Fit" and an Invite button minutes after signing up | Breaks the pilot promise that every creator is checked by Dynamisia | List only Approved creators; show "80%+ Fit" only on staff-approved matches; block matching for unreviewed profiles | BR-18, CRA-004, D-39, BKO-064 |
| B2 | An agency user sees the brand's own invoice (Loopwise) | Financial privacy breach | Agencies see only invoices for campaigns they pay | AGD-007, D-46 |
| B3 | Sign-up pre-ticks Terms and the 18+ box, and pre-fills an email | Consent and age confirmation aren't valid if pre-ticked | Boxes start unticked; no pre-filled email | 5.1, D-52 |
| B4 | No email verification and no onboarding form for any role | Unverified accounts; no data for matching or briefs | Sign-up → verify email → onboarding form → dashboard | 5.1, ONB-001, D-53 |
| B5 | The account menu opens behind the page, so nobody can log out | Users are stuck signed in | Menu above page content; close on navigation | NAV-004 |
| B6 | Signed-in users opening /admin, /for-brands, /how-it-works, /login or /signup get a workspace page instead of the right page or an access-denied screen | Wrong routing; role checks look unreliable | Unknown or forbidden routes show the access-denied screen; public routes always render | ACL-002, D-50 |
| B7 | The log-in page prints a dev password and demo accounts | Credentials exposed | Remove from every page and every build | BKO-004, D-52 |
| B8 | Brand messages: masking missed "ines at gmail dot com"; threads don't open | Contact leaks and broken messaging | Fix masking rules for spelled-out emails; fix thread opening | MSK-001, D-16, D-40 |

Also wrong on **test** (the mockup), so don't copy these: the Wallet takes commission on usage rights (shows €178.50, must be **€182.28**); brand screens show creators' age and gender (PRV-006); onboarding labels aren't linked to inputs; "Prototype" text and demo-account lists on the log-in page.

---

### 6.2 Design pass (every screen)

| # | Fix | Ref |
|---|---|---|
| G1 | **Font:** dev names Plus Jakarta Sans but never loads it, so it draws Inter (measured: same text 486 px on dev = Inter's width; 543 px on test = real Plus Jakarta Sans). Load 400–800, self-hosted, everywhere: app, staff console, public pages, emails, PDFs, charts | D-25, D-56 |
| G2 | **Icons:** use test's icon set (test Home has 43 icons, dev 13 generic ones) | D-26 |
| G3 | **Logo:** bridge mark + wordmark, never the "D" square; nothing beside it; fix the overlap with the first menu item (both sites) | D-27 |
| G4 | **Status colours** like test: blue in progress, gold waiting, peach needs you, green done, red problem, grey draft or closed; no raw codes like `open_for_applications`, no ISO dates | D-28 |
| G5 | **Creator side peach and pink**, brand side cool blue (Vandana's feedback) | D-30 |
| G6 | **Wallet chip and Ask Dyna** as small glass chip and spark icon, not dev's big gradient pill | D-29 |
| G7 | **Phone view:** icon-only top bar and bottom dock; today Messages, Grow and Community are pushed off-screen and unreachable on a phone | D-31 |
| G8 | **Microphone** on every box where people write | D-43 |
| G9 | **Show/hide** on every password field | D-44 |
| G10 | **"Coming soon"** badge on post-pilot previews (managed funds, calendar sync, ad-account connections, benchmarks, Dyna support replies, Studio, Creator Shop) | D-45 |
| G11 | **Empty states** with an icon, one line and a next step on every list (dev shows blank pages) | 25.6 |
| G12 | Remove all placeholder and developer text: "simulated", "placeholder", "files stay in your browser", "Prototype…", "Firebase Cloud Messaging", "/api/content/…", spec codes such as "(BR-17)" | Fixed by rule |

---

### 6.3 Public pages and accounts

| # | Screen | Fix on dev | Ref |
|---|---|---|---|
| A1 | Landing | Match dynamisia.com (hero, Who we are, Mission, Values, brand pilot form, creator waitlist); keep dev's milestone and usage-rights calculator; add cookie banner | D-01 |
| A2 | For brands, How it works | No in-app pages: link to dynamisia.com | D-51 |
| A3 | For creators | Use test's page; remove "instant payout on approval" | D-51 |
| A4 | Log in | Test's design; Google and LinkedIn; show/hide; "Keep me signed in (30 days)"; no demo accounts | D-52, D-53 |
| A5 | Sign up | Role cards; unticked boxes; 18+ for creators; workspace name field; v2.0 funding wording | D-52 |
| A6 | Reset password, Verify email, Accept invitation | Build (missing on both sites) | D-53 |
| A7 | Terms, Privacy, Cookies, Usage rights | Test's plain-English text + dev's address-protection section; keep "draft, lawyer to review" | D-54 |
| A8 | Account settings | Add password change, 2FA, active devices, data export, delete account (dev only has language, currency and the staff-access log, which stay) | D-48 |
| A9 | Support requests | Table of requests with the 24 h promise (dev has only a button) | D-49 |
| A10 | Dynamisia Guide | Test's design; remove junk tags; fix commission wording (15% on production only) | D-49 |
| A11 | Access denied | One screen, Go home + Ask for access | D-50 |

---

### 6.4 Creator side

| # | Screen | Fix on dev | Ref |
|---|---|---|---|
| C1 | Home | Exactly test: "Hi Inês" + status badge; 4 cards (Available, Secured, Pending approval, Dyna Stars); For you, next deadline, profile %, tip, portfolio, invitations, campaigns, upcoming, notifications, opportunities (never own jobs), skill level, challenges | D-02 to D-06 |
| C2 | Profile | Test layout + v2.0 fields; socials required and private; one 12-month price per right with auto-filled terms; 17-item completion | D-07 to D-10 |
| C3 | Portfolio | Exactly test (dev is a stub) | D-11 |
| C4 | Opportunities and brief | Filters and sorting, fit number with peach bar, "You receive" split, one-click Accept → "Dynamisia is confirming", plain-words summary, Translate, How you get paid (dev cards are thin; detail page has no brief) | D-05, D-12 |
| C5 | Applications and invitations | Withdraw, expiry, plain statuses, Ask Dyna | D-14 |
| C6 | My campaigns, job page, upload | Grouped lists, progress bars, v2.0 timeline, shipping block, dispute button, private checklist, real uploader (dev asks to type a file name) | D-15 |
| C7 | Messages | Fix thread not opening; peach and blue bubbles, avatars, side panel; Write in my language | D-16, D-17 |
| C8 | Wallet | Full transaction list, commission on production only, automatic payouts + Pay out now, payout set-up prompt (dev shows three numbers) | D-18, D-19 |
| C9 | Calendar | Exactly test | D-20 |
| C10 | My stats | Own record, visual; "–" when no jobs (dev shows 100% with zero jobs and raw metric codes) | D-21 |
| C11 | Grow | Animated lesson tiles; fix Challenges link (opens Profile on dev) | D-22 |
| C12 | Community | Exactly test; remove raw codes and "xgxfc" | D-23 |
| C13 | Shop | Preview with Coming soon | D-45 |
| C14 | Ask Dyna | Merge AI + Dynamisia team; 7 helper topics | D-13 |
| C15 | Notifications | Test's page + browser push | D-24 |
| C16 | Onboarding assignment and new-creator state | Status badge, checklist, assignment card, empty states; remove "unlock priority 80%+ Fit matching" | ONB-011, D-23 |

---

### 6.5 Brand side

| # | Screen | Fix on dev | Ref |
|---|---|---|---|
| R1 | Overview | "Good morning, Marta · n things need you today"; objectives with KPI direction; stat cards; next actions; deadlines; funding table; Suggested creators; Notifications; keep Brief Qualifier button | D-32, D-33 |
| R2 | Campaign wizard | Test's 7 steps; correct objectives and formats; required target niche; real Dyna writing all 15 sections; dev's money calculation; real VAT line (dev shows raw codes and fills 3 of 15 sections) | D-35 |
| R3 | Brief Qualifier | Exactly test (dev has one box) | D-36 |
| R4 | Campaign detail | Header + tabs + Results; "80%+ Fit" not "100/100"; names in Activity | D-37 |
| R5 | Review and approval | Test's review tools + dev's "Fund final 1/3 → Approve and release" + dispute box | D-38 |
| R6 | Find creators, profile, saved | Test's 11 creators and filters; privacy fixes; Approved only | D-39 |
| R7 | Applications, Messages, Calendar | "80%+ Fit", plain statuses; message fixes; calendar exactly test | D-40 |
| R8 | Assets, Shipping, Payments, Billing | Results chips, publish logging, extend rights; shipping status only; saved payment methods; TAX-002 invoice split; remove duplicated milestone row | D-41 |
| R9 | Insights, Goals, Profile, People, Settings, Notifications | Content results charts; KPI fix; approval workflow choice; remove placeholder text | D-42 |
| R10 | Brand onboarding and empty states | Copy test's sign-up → onboarding → first-run dashboard (dev has none; shows "Suggested 80%+ Fit creators" with no campaign) | ONB-001 |

---

### 6.6 Agency

| # | Screen | Fix on dev | Ref |
|---|---|---|---|
| Y1 | Onboarding | Build test's agency onboarding (dev has none) | D-47 |
| Y2 | Fake client | Stop auto-creating "[Agency] Client Workspace" | D-47 |
| Y3 | Clients | Needs-action count, spend, filters | D-46 |
| Y4 | Client page | Build (missing on dev); "Request to pay for this client" on brand-owned workspaces | D-47 |
| Y5 | Team, Billing, Add client | Test's pages; target niche; v2.0 wording; invoice privacy | D-46 |

---

### 6.7 Staff console (back office)

**Not checked live.** The staff console on dev and test needs a staff login with two-step verification; you'll need to sign in so it can be compared. The spec and preview are built from Back Office v2.6 plus this review's decisions:

| # | Fix | Ref |
|---|---|---|
| K1 | All 31 views per Back Office v2.7, in the customer design system (font, cards, icons, status colours) | FD-25 |
| K2 | **Analytics explorer:** 510 metrics in 10 colour-coded groups with charts (Brands blue, Creators pink, Matching violet, Production gold, Quality green, Content peach, Money navy, Retention teal, Funnels sky, Trust red). Content performance splits into Video attention (hook rate, completion, watch time), Engagement, Paid ads (CTR, CPM, CPC, CPA, ROAS), Publishing and rights | FD-24, B.6.5 |
| K3 | Today tab with the same groups, "Stuck now", decisions and actions, "Mark today reviewed" | B.6.4 |
| K4 | New flag `feature_social_login`; Coming soon where flags are off | FD-26, FD-27 |
| K5 | Pay out now requests in Payouts; per-creator performance panel on creator detail | FD-28, FD-29 |
| K6 | Matching blocks unreviewed creators (fixes B1 at the source) | BKO-064 |
| K7 | **Matching board:** all campaigns and all creators side by side, each campaign's requirement checklist (must-haves and nice-to-haves), ticks per creator, approve only when every must-have is met | FD-31, B.3.2a |
| K9 | **Capability map, campaign review queue, usage and engagement, insights and nudges** in the staff console | FD-32 to FD-35 |
| K10 | Creator Academy as a "Coming soon" preview | D-61 |
| K8 | **Remove "80%+ Fit" everywhere**; brands see "Matched by Dynamisia", creators see "Requirements you meet" | D-59 |

---

---

## 7. Appendix: all decisions D-01 to D-65 (full text)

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
| D-31 | 1 Dec | Creator phone view | **Phone view must be fixed to match test:** icon-only top bar (logo, wallet, Ask Dyna, bell, help, avatar), **bottom dock** Home · Opportunities · My campaigns · Messages · More (spec NAV-005, 4.4), one-column cards, section tabs scroll sideways, help button sits above the dock and never covers content, menus close on navigation. Today on dev, Messages, Grow and Community are pushed off-screen with no dock, so a creator on a phone cannot reach them; account menu stays open over content; Calendar tab cut off. |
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

## 8. Appendix: screen-by-screen build list

Order: creator side first, then brand, agency, back office, public pages.

**Creator:** CRT-01 → CRT-25 → CRT-26 → CRT-02/03 → CRT-07 → CRT-04/05/06 → CRT-08 → CRT-23/24 → CRT-09 → CRT-33 → CRT-11–16 → CRT-17–22 → CRT-10 → CRT-28 → CRT-27/29.
**Brand:** BRD-01 → BRD-03 → BRD-04 → BRD-05–10, 31 → BRD-11 → BRD-12–15 → BRD-16 → BRD-17 → BRD-18 → BRD-19 → BRD-20 → BRD-21/22 → BRD-23 → BRD-24–28.
**Agency:** AGY-01 to 06. **Back office:** Back Office v2.6 (7 domains, 31 views). **Public:** PUB-01 to 13.

#### CRT-01 Creator Home — DECIDED (D-02 to D-06)
1. "Hi [first name]" + status badge + "Browse opportunities". 2. Four stat cards (D-04), icon-led, peach, editable notes. 3. For you (2–4 Dyna cards, AI label, "Suggestions only"). 4. Next deadline. 5. Profile completion (D-10). 6. Daily tip. 7. My portfolio. 8. Invitations. 9. My campaigns. 10. Upcoming (14 days). 11. Notifications (3). 12. Relevant opportunities (never own jobs; fit number + peach bar). 13. Skill level. 14. Current challenges. Fill sample data.

#### CRT-25 Creator Profile — DECIDED (D-07 to D-10)
Header + Approved badge + Preview public profile · completion + This month · personal details (photo upload, display name, private legal name, handle, city, country, region, travel radius, where you work, bio) · about you (private: age range, 18+ required, demographic opt-in) · languages, dialects, style · formats, niches, skills, equipment, experience + ONB-010 line · availability and rates · usage rights (plain words, I offer this, longest term, 12m price, auto-filled terms, included / added on top, "Rights fee to agree", "No Dynamisia commission on usage-rights fees") · goals link · portfolio preview · social profiles (required, private) · private: shipping address (BR-16 copy), currency, language · feedback from brands.

#### CRT-26 Portfolio — DECIDED (D-11)
Exactly test; remove developer text.

#### CRT-02/03 Opportunities — DECIDED (D-05, D-12, D-13)
List: search, filters (format, language, shipped), sorting, Open/Saved, invitation banner. Card: logo, title, gross + net, deliverables, timeline, "You receive … (production · rights)", exclusivity, funding ribbon, equipment, location, language, dialect, capabilities, social mode, "Why it matches you" + fit number/peach bar, View brief, Accept brief, Save, Ask Dyna.
Detail: key facts, Dyna plain-language summary (AI label), How you get paid (v2.0 copy), full brief, Translate, Accept brief, Save, Ask Dyna. After Accept: "Accepted · Dynamisia is confirming".

#### CRT-07 Applications and invitations — DECIDED (D-14)
Invitations: logo, time, brand note, "Expires in X days", Accept and confirm availability, Decline, Ask Dyna. Applications table: campaign, brand, fee, applied, plain status (Applied · Dynamisia is confirming / Sent to brand / Shortlisted / Selected, please confirm / Not progressed / Withdrawn / Invitation expired), Withdraw (pending only), Ask Dyna.

#### CRT-04/05/06 My campaigns, job page, upload — DECIDED (D-15)
List grouped Needs you / Waiting on the brand / Paid out, with ribbon, "€200 of €300", days left, next step.
Job page as test with v2.0 fixes:
1. Timeline: … Content submitted → Final 1/3 funded → Approved and paid → Payout arrived.
2. Recurring: cycle 1 = 1/3, 2/3, 3/3; cycles 2+ = 2/3 in one payment at cycle start, final 1/3 at that cycle's submission (CYC-004).
3. Shipping block for product jobs: carrier, tracking, "Mark as received".
4. "Something's wrong with this job" (dispute, before approval only, DSP-001).
5. Private delivery checklist from the brief (10.2).
6. Translate on the brief tab (LNG-004).
7. Real uploader (final video, raw/ZIP, clips, supporting files), limits, progress, notes, confirmations.

#### CRT-08 Messages — DECIDED (D-16, D-17)
Test layout + fixes (time order, real attach button, one Ask Dyna button) + Translate / Show original, Draft a reply with Dyna, masking warning before send, locked state "Chat opens once you're confirmed. Ask Dyna in the meantime." + Write in my language (D-17) + creator peach / brand blue, avatars, side panel (brief, checklist, next milestone). Dev: fix thread not opening.

#### CRT-23/24 Wallet — DECIDED (D-18, D-19)
Test layout with fixes: commission on production only; "Pending approval" = "Final thirds funded when you submit; released when the brand approves"; 3/3 copy per v2.0; transaction list (date, campaign, gross, commission, net, status, payout date, amount received), filters, Export CSV, "Manage payout details"; automatic payouts + "Pay out now"; remove prototype text.

#### CRT-09 Calendar — DECIDED (D-20)
Exactly test: month name, ‹ › arrows, Today, Month / Week, campaign filter, icon legend (deadline ▲, delivery ■, revision ↺, review ◐, payment €, onboarding ○, challenge ★, community ◇), dashed planned dates. Remove prototype note. Google/Outlook sync later.

#### CRT-33 My stats — DECIDED (D-21, closes Q-03)
No test design exists (test shows "Page not found"). Build: period filter (30 days, 90 days, 12 months, all time) · 4 big tiles (jobs completed, on-time %, approval %, earned) · peach charts (earnings over time; results per video) · work record (first-version approval, revision rate, average turnaround, applications and selection rate, invitation acceptance, profile views by brands, times shortlisted) · earnings (released, on the way, usage-rights fees separately, link to Wallet) · brand-shared content results (views, hook rate, completion, watch time, engagement, shares and saves per 1,000 views; ad results only when shared) · STA-005 copy. Never: metric codes (M-013…), "per creator" labels, comparisons with other creators, "small sample" on every row. Per-creator staff metrics move to the back office. Fix dev numbers (100% approval and 100% revision at once; "Usage-rights fees released" showing the earnings total; "Completed jobs 0 | 2").

#### CRT-11 to 16 Grow — DECIDED (D-22)
Test (level card "Starter · 1 of 5 tracks · Next: Rising…", 5 launch tracks with time and Dyna Stars, Challenges, Goals, Studio, creator-made courses) + Vandana #11: lessons as square tappable tiles with a short looping animation, less text; pause control and reduced-motion support. Fix dev: Challenges link opens Profile.

#### CRT-17 to 22, CRT-10, CRT-28, CRT-27 — DECIDED (D-23, D-24)
- Community: exactly test (search, topic + region categories, groups, community display name, guidelines, posts with tags, ♥, Helpful, Report, pinned team post, masking). Remove dev raw codes and "xgxfc".
- Shop: exactly test (type filters, product cards, Your products, Your purchases with refund status). Remove "Purchases are simulated".
- Ask Dyna: test's 7 helper topics + "Ask the Dynamisia team" option (D-13); replies labelled "Dyna (AI)" / "Dynamisia team"; keep "It won't accept briefs, give legal advice or promise results".
- Notifications: test (All / Unread, Mark all as read, preferences table with Required rows) + **browser push now** (D-24, plain wording; remove "Firebase Cloud Messaging (FCM Web Push)" text).
- Onboarding assignment: test (48 h window, one restart, review 48 h–7 days, 5 review criteria, +50 Dyna Stars) + the 3 suggested topics (OBA-001) + real uploader. Remove "Prototype timing" and dev's false promise "unlock priority 80%+ Fit matching".

#### Creator design system and phone view — DECIDED (D-25 to D-31)
Measured on 1 Dec: dev and test share the same colour tokens, background gradient, glass cards (white 45%, blur 18px, white edge, shadow 0 16 48 rgba(23,42,52,.08), 16 px radius) and pill buttons, so those stay. What changes: font loading (D-25), icon set (D-26), logo (D-27), status colours (D-28), wallet chip and Ask Dyna (D-29), peach/pink creator palette (D-30), phone layout (D-31).

#### New-creator and empty states — checked 1 Dec (test creator "Rita Review" on dev; account in `claude/dev-test-accounts.md`)
Fixed by existing rules (spec 5.1–5.4, ONB-011, CRA-004, GLB-002, 16.7):
1. **Sign-up:** the Terms box and the "I'm 18 or older" box are **pre-ticked**. Both must start unticked; the creator ticks them.
2. **No email verification and no creator onboarding form.** After "Create account" dev drops the new creator straight on the dashboard. Must go: verify email → creator onboarding form (CRT-29, spec 5.4 fields) → dashboard.
3. **No status.** A brand-new creator with no photo, niches, languages or samples sees no "Incomplete" badge, no checklist "Add a photo and one sample to send your profile for review" (ONB-011) and no onboarding assignment card.
4. **Fake fit label.** Every brief shows "80%+ Fit" to a creator with an empty profile. Fit must come from the creator's real data (D-05); with no data, show "Complete your profile to see your fit".
5. **Stats lie when empty:** 0 jobs but "On-time 100%", "First-round approval 100%", "Invitation acceptance 100%". Empty rates must show "–" with "No jobs yet".
6. **Blank pages:** My campaigns and Messages show only a title. Each needs an empty state with an icon, one line and a next step (for example "No campaigns yet. Browse opportunities" / "Messages open once you're selected for a campaign").
7. **Wallet:** no prompt to set up payouts. Must show "Add your payout details to accept paid work" (GLB-002) until Stripe or bank details are ready.
8. **Account menu bug (blocking):** the avatar menu opens **behind** the page content, so its lower items (Profile, Portfolio, Onboarding, **Log out**) can't be seen or clicked. Users cannot log out on dev. Fix stacking order (menu above page) and close on navigation (NAV-004).

#### Font proof (1 Dec)
Measured the same text in each font: on dev, "Plus Jakarta Sans" renders at exactly the width of **Inter** (486 px vs Inter 486 px), so dev draws Inter. On test it renders at 543 px, the real Plus Jakarta Sans, with weights 400–800 loaded. Confirms D-25.

#### New-brand state — checked 1 Dec (test brand "Bruno Review / Review Brand Co" on dev and test)
- **Test (good, target):** sign-up → **brand onboarding form** (company, website, industry, stage, contact, country, timezone, currency, budget band, description, product, audience, objective, socials; spec 5.3) → dashboard "Good morning, Bruno · Nothing needs you right now", "Complete your brand profile 2 of 7 · 29%" checklist, "Launch your first campaign", "Set your goals and KPIs" card, and a friendly empty state in every block ("You're all caught up", "No deadlines in the next two weeks", "No messages yet").
- **Dev (wrong):** no onboarding form at all (straight to dashboard, ONB-001), no email verification, "Good day, Review Brand Co", readiness "2/5", blank blocks with no empty-state text, "Suggested 80%+ Fit creators" shown with no campaign, Terms and 18+ boxes pre-ticked at sign-up.
- **Test bugs found:** onboarding field labels aren't linked to their inputs (screen readers read "Acme", "Who buys it?"); fix label/for pairs (accessibility, spec 25).
- Fix: dev must copy test's sign-up → onboarding → first-run dashboard exactly.

#### Still to do on the creator side
- Click-through journeys (accept invitation → confirm → upload → revision → paid): not run (Laura chose not to change Inês's demo data). Must be tested end to end before launch.

**Creator side screen review complete (1 Dec).**

#### Brand side — DECIDED (D-32 to D-42), 1 Dec
All 20 brand screens reviewed against spec v2.0, test and dev (signed in as Marta, Loopwise). Also apply to the brand side: D-25 font, D-26 icons, D-27 logo, D-28 status colours, cool-blue brand palette (25.1), and a phone layout with bottom dock (NAV-005: first four sections + More) like test.

#### Agency — DECIDED (D-46, D-47), 1 Dec
Reviewed as Mila Costa (dev) and Maya Jensen (test), plus a new test agency "Review Agency Studio" on both sites for onboarding and empty states.

#### Shared screens done (D-48 to D-50), 1 Dec
- Extra finding (Access denied): test shows two different screens for the same case ("Page not found or not available to your role / Go home" and "Access denied / You do not have permission to view this record / Return to my dashboard"). Use one screen everywhere (D-50).
- Extra finding (routing, Critical for launch): on dev, a signed-in user who opens /for-brands, /how-it-works, /login or /signup sees the workspace page "Published assets and performance · 0" (the same fall-through as /admin). Public pages must always render, or send signed-in users to their Home, never to a random page.
- Creator onboarding form (CRT-29): test can only be checked with a test creator account on test (Rita exists on dev only). Already noted: test's onboarding labels are not linked to their inputs; dev has no onboarding form.

#### Public pages done (D-51 to D-54), 2 Dec
- Signed out of dev and test (Laura approved logging out of both). Laura must sign back in to test.

#### Back office: built from Back Office v2.6 + D-55 to D-57 (not checked live), 2 Dec

#### Next: Laura signs in as staff (2FA) so the live staff console on dev and test can be compared; answer Q-01, Q-04, Q-07, Q-08, Q-09; then run the end-to-end journey on dev.
