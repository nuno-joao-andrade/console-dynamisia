# Dynamisia: Product Specification for Development

**Version:** 2.1 (review of dev against the approved mockup, 1–2 December 2026, decisions D-01 to D-58 applied, see 0.10; v2.0: second independent review fixes of 22 November 2026, see 0.9; earlier versions see 0.6 to 0.9)
**Date:** 2 December 2026 (v2.0: 22 November 2026; v1.6: 19 November 2026)  
**Companion document:** `dynamisia_back_office_spec` v2.7 (staff console `/admin/*`). The two documents MUST agree; where they overlap, the Back Office spec details staff behaviour and this document details customer behaviour.
**Owner:** Laura Andrade, Dynamisia
**Status:** Approved product scope. Items marked **OPEN** need a founder decision before the related build phase starts.
**Reference prototype:** the final product preview `claude/dynamisia-final-preview.html` (2 Dec 2026, every screen with every v2.1 change) and the approved Canopy demo (demo.dynamisia.com, and the latest claude.ai artifact). When this document and the prototype disagree, this document wins. When this document is silent, the prototype shows the intended behaviour and visual design.

---

## 0. How to read this document

### 0.1 Purpose

This is the complete functional specification for building Dynamisia end to end: the public website, the brand and agency platform, the creator platform, and the internal staff console. It describes **what** the product must do, for whom, when, and with which rules. It deliberately avoids prescribing programming languages, frameworks or hosting. Where an external service is named (Stripe, Anthropic Claude, an email provider, a video service), the specification describes the functional behaviour required from that service, not the code.

### 0.2 Requirement language

- **MUST**: required for launch. Missing it means the feature is not done.
- **SHOULD**: expected for launch unless the founders explicitly defer it.
- **MAY**: optional; build if cheap.
- **MUST NOT**: forbidden behaviour.
- **OPEN**: a decision is still needed. A default is given so work can continue; the default is used until the founders decide otherwise.

Every requirement has an identifier such as `ACC-012`. Use these identifiers in tickets, tests and pull requests.

### 0.3 Structure

| Part | Contents |
|---|---|
| 1 | Product overview, principles, business rules, scope |
| 2 | Global settings: markets, currencies, languages, time, formats |
| 3 | Users, roles and the full permission matrix |
| 4 | Information architecture, navigation and the screen inventory |
| 5 | Accounts, sign-up, login, workspaces, invitations, agencies |
| 6 | Brand workspace: profile, goals and KPIs, settings, people, billing |
| 7 | Campaigns: wizard, Dyna brief assistant, Brief Qualifier, publishing |
| 8 | Creators: onboarding, profile, portfolio, approval, opportunities, applications |
| 9 | Discovery and matching |
| 10 | Jobs, delivery, review, approval, revisions, rejection, disputes |
| 11 | Payments: protected milestone funding, Stripe Connect, fees, invoices, tax |
| 12 | Assets and usage rights |
| 13 | Messaging, contact masking and reporting |
| 14 | Support, help widget and Dynamisia Guide |
| 15 | Dyna (AI) functional specification |
| 16 | Creator growth: Academy, levels, challenges, goals, For you, Dyna Stars |
| 17 | Community |
| 18 | Creator Studio |
| 19 | Creator Shop |
| 20 | Staff console |
| 21 | Notifications and emails |
| 22 | Data structure: every entity and field |
| 23 | Status machines and transitions |
| 24 | Screen specifications, user journeys and screen flows |
| 25 | Design system, copy rules and accessibility |
| 26 | Privacy, security behaviour, audit and compliance (functional) |
| 27 | Analytics and marketplace KPIs |
| 28 | End-to-end acceptance scenarios |
| 29 | Founder decisions and open items |
| 30 | Appendices: option lists, sample data, prototype map |

### 0.4 Glossary

| Term | Meaning |
|---|---|
| Brand | A company that commissions content. Represented by a **brand workspace**. |
| Workspace | The brand's space on Dynamisia. Owned by the brand. Holds campaigns, assets, billing and people. |
| Agency | An organization that manages campaigns for several brands. Gets access to a brand workspace only through a **delegation** granted by that brand. |
| Creator | A person who produces UGC content. Not required to have followers. |
| Staff | Dynamisia team members using the staff console. |
| Campaign | A brief plus requirements, budget and rights, published by a brand to find one or more creators. |
| Job | One creator's engagement on one campaign. For recurring campaigns, each cycle creates one job per creator (a "cycle job", 7.7). Called a "match" in the prototype. |
| Deliverable | A versioned submission of files by a creator for a job. |
| Milestone | One third of a creator's budget on a job. Three milestones per job. |
| Protected milestone funding | Dynamisia's payment model: the payer funds the job in three cumulative thirds; the brand's approval of the deliverables releases the payment (BR-06). MUST NOT be called escrow. |
| Payer | The party that funds a campaign (funding the final third lets approval release it): the brand (brand-paid) or the agency (agency-paid). |
| Brand fee | A fixed fee per published campaign, paid by the payer. |
| Commission | The percentage Dynamisia deducts from creator payouts and from Shop sales. |
| Dyna | Dynamisia's AI assistant. Drafts and suggests; never sends, approves, pays or decides. |
| Dynamisia Guide | The help center: articles written by the Dynamisia team. |
| Dyna Stars | Non-cash recognition points for creators. No monetary value. |
| Brief Qualifier | Guided brand intake that prepares a brief and records learning signals. Never scores or rejects brands. |
| Creator Studio | Creator workspace to improve drafts, create versions and get AI suggestions. |
| Creator Shop | Marketplace for digital products made by creators, bought only by creators. |
| Masking | Automatic replacement of contact details with "[contact hidden]". |

---

### 0.6 Changes in v1.7 (22 November 2026)

v1.7 brings this document into line with the Back Office spec v2.2/v2.3 and the founder decisions of 21 November 2026 (DEC-16 to DEC-29). Every conflicting rule was rewritten in place; nothing below is left as a contradiction elsewhere in the document.

| Topic | What changed | Where |
|---|---|---|
| Approval releases the payment | Approval is the last step and releases the money; the final 1/3 is requested when the creator submits and must be funded before approval; no separate Release step; timeout still never approves | BR-06, BR-08, REV-004, REV-009, PAY-012, 11.3, 23.2, J-B10, J-B11, J-C08, N-PAY-04/05, N-STF-09 |
| Disputes | Only before approval; freeze all money; run by Dynamisia | BR-17, DSP-001, DSP-004 |
| Shipping | Always by Dynamisia; quote paid with 2/3; brands see status and tracking only | BR-16, JOB-004, JOB-008, BRD-20, step 3, J-B09, PRV-006, 22.14 |
| Usage-rights fee | Per creator, included or added on top, locked at the match | BR-15, creator onboarding, step 5, JOB-002, JOB-003, 11.1, RGT-001, TAX-002, 22.14 |
| Matching | Manual staff gate, "Matched by Dynamisia", target niche, Dyna cross-niche path | BR-18, step 4, 9.2, MNG-004, MNG-005, MSG-001 |
| Language and currency | Interface per user language; local display currency | LNG-001, CUR-004, CPY-001, DEC-02 |
| Staff | Roles: Trust and safety replaces Moderator, Account manager added; console at `/admin/*`; 8 h sessions; staff matrix rewritten to match Back Office B.1.3 | 3.5, 3.8, 4.5, ACC-012, 22.1 |
| Support | No hourly rota in the pilot | SUP-013, N-STF-08 |
| Money extras | Stripe fees absorbed; managed funds section (gated); recurring cap 10 cycles without a managed fund | BR-19, 11.10, 11.12, step 3 |
| Notifications | New codes N-BRD-17 to 19, N-CRT-25 to 27, N-WSP-06, N-STF-16 to 24, N-BRC-01; re-scoped N-PAY-02, N-PAY-04, N-PAY-05, N-STF-08, N-STF-09 | 21.2 |
| Review window | 72 hours | REV-009, 10.5, step 5 |

Both documents were then compared by script (36 checks: notification codes, staff roles, staff permissions, paths, shared values and timers, leftover wording, statuses, flags, cross-references, founder decisions): all pass. The report is Appendix H of the Back Office spec (v2.4 holds the latest run).


### 0.7 Changes in v1.8 (22 November 2026, final decisions)

| Topic | What changed | Where |
|---|---|---|
| Languages | Users choose their language; English is the pilot language; Dyna drafts translations of product text; "Translate" buttons for briefs, scripts and messages | LNG-001, LNG-004, LNG-005, CPY-024, DEC-30 |
| Usage rights | Creator sets the rights they offer, the longest term and the fee; matching respects it; full breakdown at the match; no commission on the fee | BR-15, creator onboarding, 9.2, DEC-31 |
| Shipping | Brand always pays the real cost; differences settled with the final third | BR-16, 11.1, DEC-32 |
| Exchange rates | Live market rates, refreshed at least hourly | CUR-004, DEC-33 |
| Legal | Lawyer once the pilot has more data | DEC-34 |
| Editable text | Every product text is a text key editable from the staff console, per language, versioned, with a keyword glossary | 25.8, DEC-35, Back Office B.3.23 |

OPEN-BKO-18 to OPEN-BKO-21 are closed by these decisions. The two documents were re-checked by script after these changes (Back Office Appendix H).


### 0.8 Changes in v1.9 (22 November 2026, independent review)

An independent review (Gemini) compared v1.8 with the Back Office spec v2.4. Every real finding is fixed here and in Back Office v2.5:

| Finding | Fix | Where |
|---|---|---|
| Trust and safety missing from "View as" | Added | 20.5, ACL-007, 20.1 |
| Staff summary missing two rows | Emergency ownership transfer, AI request review | 3.8 |
| Recurring cycles still funded the final 1/3 after approval | Final 1/3 when the creator submits | CYC-004 |
| Pending-review creators unclear in the pilot | Pilot: profile approved first; only Approved creators listed; Invite instead of direct select | CRA-004, FND-006, JOB-001, JOB-001a |
| Match score still shown on several screens | Pilot notes on every screen | 4.3, 6.1, 7.5, 8.1, 8.5, 8.7, 9.1, Dyna cards, journeys, PUB-02 |
| Usage-rights fee conversion and rounding | Live rate at match approval, whole minor units | 11.1 |
| Usage-rights inputs and missing fees | Table of rights and terms; creator's currency; "Rights fee to agree" | 5.4 |
| Shipping difference timing | Before or after the final 1/3; never blocks approval | JOB-008 |
| "Ask Dynamisia" had no screens | Buttons, thread label, rules | MSG-009 |
| Creator job stages outdated | "Approved and paid" | 10.2 |
| Where Dyna cross-niche campaigns appear | "For you" and Opportunities with a tag; apply only | OPP-001, MNG-005 |



### 0.9 Changes in v2.0 (22 November 2026, second independent review)

A second independent review (Gemini) checked v1.9 against the Back Office spec v2.5. Every real finding is fixed here and in Back Office v2.6 (full list in its Appendix E):

| Finding | Fix | Where |
|---|---|---|
| Match score still mentioned on the brand-facing creator profile and in a help article | Pilot notes ("Matched by Dynamisia") | CRP-005, HLP-003 |
| Recurring cycles: trailing text | Sentence rewritten | CYC-004 |
| When the usage-rights fee is locked for a managed shortlist | When Operations adds the creator | 11.1, MNG-002 |
| Included usage-rights fee larger than the budget | Must be lower than the budget, otherwise the match can't be approved | 11.1 |
| Late shipping adjustment had no ledger template | Back Office T-18 (no customer-facing change) | Back Office B.4.4 |
| Staff defaults still open | Confirmed by the founder (DEC-36, Back Office FD-21) | 29.1, MGF-003 |
| 510-metric catalogue not available | Built and loaded now (DEC-37, Back Office FD-22) | 27.4, 29.1 |
| Third review fixes: content results table columns, milestone kinds, journey screen, catalogue counts (brands 27, creators 21 metrics) | Fixed | 22.7, 22.15, 24.5.3, 27.4, 27.5 |
| Part 1 heading missing; content results numbered 12.4 with no 12.3; 25.8 placed before 25.7 | Heading restored; renumbered 12.3; 25.8 moved after 25.7 | 1, 12.3, 25.7, 25.8 |
| Brands and creators had no content-performance metrics; no daily pilot routine | Content results, My stats, founders' daily review (DEC-38, Back Office FD-23) | 6.3, 6.5, 7.5, 12.3, 16.4, 16.7, 21.2, 22.15, 27.2, 27.4 to 27.6 |

---

### 0.10 Changes in v2.1 (2 December 2026, review of dev against the approved mockup)

Decided by Laura Andrade screen by screen on 1–2 December 2026 (log: `claude/dev-platform-review-log.md`, D-01 to D-58; alterations only: `claude/dynamisia-spec-changes_v2.0-to-v2.1_BO_v2.6-to-v2.7.md`). Each rule below is also written in place in the section it changes, marked **(v2.1)**. Where this section and older text disagree, this section wins.

#### Summary
| Area | What changes |
|


Format: decision · spec location · the new rule (replaces or extends the v2.0 text).

#### 0.10.1 Part 1 and Part 29: decisions

| New decision | Rule |
|---|---|
| DEC-39 (D-05, replaced by D-59) | No fit score or fit label anywhere for brands or creators (D-59). Dynamisia staff choose every match by hand against the campaign requirements; a staff-approved creator carries the small badge "Matched by Dynamisia" on the brand side; creators see "Requirements you meet" (ticks for language, format, location, niche) instead of a number. |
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

#### 0.10.2 Part 4: navigation and screens

| Item | v2.1 rule |
|---|---|
| NAV-005, 4.4 (D-31) | Below 900 px: icon-only top bar (logo, wallet chip on creator side, Ask Dyna, bell, help, avatar) and a **bottom dock** with Home · Opportunities · My campaigns · Messages · More (creator) or Home · Campaigns · Creators · Messages · More (brand). Help button sits above the dock. Menus close on navigation (NAV-004). |
| 4.4 creator nav (Vandana #1) | Calendar and My stats are tabs on Home only. |
| Logo (D-27) | Bridge mark + wordmark ("UGC Dynamisia" creator side, "Dynamisia" brand and staff), never a "D" square, nothing beside it. It must not overlap the first menu item at any width. |
| PUB-02, PUB-04 (D-51) | Removed as in-app pages; links open dynamisia.com. |
| PUB-11 to PUB-13 (D-53) | Reset password, Verify email, Accept invitation are one-card screens: Reset (email → "Check your inbox" → new password, 12+ characters, show/hide → signed in, other devices signed out); Verify ("Check your inbox", Resend after 60 s, Change email); Accept invitation (who invited you, workspace, role in plain words, Accept or Decline, create password or log in). |
| ACL-002 (D-50) | One access-denied screen everywhere: "This page isn't available to your role" + **Go home** + **Ask for access** (request to the workspace Owner; staff areas: to Super admins). Unknown or forbidden routes never fall through to another page. |

#### 0.10.3 Part 5: accounts and onboarding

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

#### 0.10.4 Part 6 and 7: brand

| Item | v2.1 rule |
|---|---|
| 6.1 Overview (D-32) | Test's overview + **Suggested creators** (top 3, View, Invite) + latest 3 **Notifications**. Objective status respects KPI direction (a cost above target is "Behind"); an objective without full SMART details shows "Needs details". Brief Qualifier button stays next to New campaign (D-33). |
| BRD-12, FND (D-34, D-39) | Brands see "Matched by Dynamisia" only, and only on staff-approved matches. Find creators lists **Approved creators only**. Brands never see age or gender values (PRV-006) or any address line (BR-16), and no external links. Creator profile shows the creator's usage-rights terms. |
| 7.x Wizard (D-35) | Test's 7 steps: Basics, Audience, Content, Brief with Dyna, Creators, Rights and budget, Review. Target niche required in step 2. Budget hint "Covers production. Each creator's usage-rights fee is shown before you select them." Rights figure is guidance only. Review window shown as fixed 72 h. 3/3 "added when the creator submits". Real VAT line. Dyna writes **all 15 sections**, each editable with "Try another approach" and Copy, with the AI disclaimer. |
| BRD-04 Qualifier (D-36) | Chat with Dyna · Quick quiz · Paste text; completeness % with "Still missing"; "Nothing here scores or rejects your brand". |
| BRD-05 to 10, 31 (D-37) | Campaign header (status, deadline, funding, budget, creators, next step) and tabs Overview, Brief, Creators, Deliverables, Payments, **Results**, Activity. Activity uses people's names. |
| BRD-11 Review (D-38) | Step 1 "Add the final 1/3 + rights fee", step 2 "Approve and release" (locked until funded). A payer sees one combined "Add the final 1/3 and approve" (REV-004). Pre-approval "Open a dispute" box. No internal paths or spec codes on screen. |
| BRD-19 to 22 (D-41) | Assets: results chips, "Add where it's published", rights end date, download, Extend usage rights. Shipping: status and tracking only. Payments: saved payment methods. Billing: legal entity and VAT fields; invoices split per TAX-002. |
| BRD-23 to 28 (D-42) | Insights adds a Content results block (charts); Goals add content-results KPIs; Settings keep the approval workflow choice (One approver / Two-step / Dynamisia pre-check). |

#### 0.10.5 Part 8 and 16: creator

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

#### 0.10.6 Parts 10 to 14, 19, 21

| Item | v2.1 rule |
|---|---|
| PAY-033 (D-19) | Payouts are automatic on the Stripe schedule; the creator may also tap **"Pay out now"** for an instant payout where Stripe supports it. Fee: OPEN (Q-08; options: Dynamisia absorbs it per BR-19, or the creator sees and accepts it first). |
| LNG-004 (D-17) | Adds **"Write in my language"** in messages: Dyna translates the writer's message before sending; the message shows "Translated by Dyna" and "Show original". Masking runs before translation. Applies to brand and creator messages. |
| MSG-009 (D-13) | "Ask Dynamisia" lives inside Ask Dyna as "Ask the Dynamisia team". |
| 14.x Guide and support (D-49) | Support page: table of requests (ticket, topic, campaign, sent, status), 24 h first-reply promise with its explanation. Guide articles state "15% commission on production fees only, 0% on usage rights". |
| Part 19 Shop (D-45) | Creator Shop is post-pilot: CRT-20 to 24 and CRT-31 shown as a preview with "Coming soon", buying and selling disabled; Wallet "Shop sales" tab and creator-made courses get the same badge. |
| NTF-001 (D-24) | Channels at launch: in-app, email and **browser push** (opt-in, plain wording). SMS and mobile push stay out of scope. |

#### 0.10.7 Part 25: design system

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

---


#### 0.10.8 Also decided (brand messages and legal pages)

| Decision | Rule |
|---|---|
| D-40 (brand applications, messages, calendar) | Applications show "Matched by Dynamisia" (never a number), plain statuses, Select · Shortlist · Decline (optional neutral reason) · Ask Dyna. Brand messages get the same fixes as creator messages (D-16, D-17), brand bubbles blue; fix dev threads not opening and the masking miss. Brand calendar exactly like test (launch, funding, selection, deadline, delivery, revision, approval, publishing window). |
| D-54 (Terms, Privacy, Cookies, usage rights) | Test's plain-English text + dev's privacy details (address protection, masking, staff-reveal log); remove "for the prototype" and codes such as PRV-003; keep "Draft, to be reviewed by a qualified lawyer before public launch" until sign-off; the usage-rights page explains 0% commission on rights fees. |

### 0.11 Full decision list and screen-by-screen build checklist (v2.1)

This section makes the spec self-contained: every decision from the 1–2 December review (D-01 to D-58), the build fixes that the spec already required, and the screen-by-screen build list. The visual reference is test.dynamisia.com (the approved mockup): build each screen like test, then apply the rules below.

#### 0.11.1 All decisions, D-01 to D-58

| # | Date | Screen | Decision |
|---|---|---|---|
| D-01 | 30 Nov | Landing | The dev landing page must match the live public site dynamisia.com. |
| D-02 | 1 Dec | CRT-01 | Creator Home exactly like test. Greeting "Hi [first name]". |
| D-03 | 1 Dec | CRT-01 | Profile status = small badge next to the greeting ("Approved", "In review", "Changes requested"). |
| D-04 | 1 Dec | CRT-01 | Stat cards: Available balance · Secured for active campaigns · Pending approval · Dyna Stars. **Spec change** (8.1). |
| D-05 | 1 Dec | CRT-01, CRT-02 | **(Replaced by D-59.)** **Spec change (DEC-29 / BR-18 for creators):** creators see the "Requirements you meet" ticks (D-59) that strengthens with the score. Brand side open (BRD-12). |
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
| D-34 | 1 Dec | Brand side | **(Replaced by D-59.)** Brands keep the pilot label **"Matched by Dynamisia"** only, no number (DEC-29 unchanged for brands). Closes Q-06. |
| D-35 | 1 Dec | BRD-03 | Campaign wizard = test's 7 steps + v2.0 fixes (required target niche in step 4; budget hint "Covers production. Each creator's usage-rights fee is shown before you select them"; rights figure shown as guidance only; review window fixed 72 h; 3/3 = "added when the creator submits"; real VAT line instead of "VAT placeholder"; step 3 Dynamisia shipping fields) + dev's money calculation (€300 + €100 rights on top + €20 fee = €420; creator €355) + **real Dyna AI generating all 15 brief sections**, each editable with "Try another approach", Copy, and the AI disclaimer. Dev today: raw codes, wrong objectives (conversions/awareness/consideration), no formats, Dyna fills 3 of 15 sections. Test today: template draft, not real AI. |
| D-36 | 1 Dec | BRD-04 | Brief Qualifier exactly like test (Chat with Dyna / Quick quiz / Paste text, Suggest with Dyna, completeness % with "Still missing", what happens next, "Nothing here scores or rejects your brand"). Remove dev's single box and "Score & structure brief" wording. |
| D-37 | 1 Dec | BRD-05–10, 31 | Campaign detail = test (header with status, deadline, funding ribbon, budget, creators, next step; tabs Overview, Brief, Creators, Deliverables, Payments, Activity) **+ Results tab** (BRD-31, from spec/dev) + fixes: "Matched by Dynamisia" not "100/100"; v2.0 timeline order and 3/3 wording; Activity shows people's names, not "the brand Owner". |
| D-38 | 1 Dec | BRD-11 | Review and approval = test's layout and tools (per-video players with timestamp comments, raw ZIP, creator notes and confirmations, approval steps, Request a revision, Reject with a reason, Dyna "Structure my notes", acceptance criteria, rights) **+ dev's v2.0 money flow**: "Fund final 1/3 (€120)" then "Approve and release", approve locked until funded; payer sees one combined "Add the final 1/3 and approve" (REV-004) **+ dev's pre-approval dispute box**. Remove "/api/content/…" text (test) and "(BR-17)" spec codes (dev). |
| D-39 | 1 Dec | BRD-12–15 | Find creators, creator profile, saved creators = test (11 creators, full filters, Match against campaign; profile with Reviewed by Dynamisia, level, badges, bio, portfolio, what they make, rate, turnaround, platform record; saved with notes, tags, previous campaigns, quick invite) **+ creator's usage-rights terms on the profile** (from dev, v1.8). Privacy fixes: brands never see age/gender values (PRV-006) or any shipping-address line (BR-16); no external links. **Only Approved creators listed; "Matched by Dynamisia" only on staff-approved matches** (fixes the critical dev bug). |
| D-40 | 1 Dec | BRD-16–18 | Applications = test + "Matched by Dynamisia" (not "100"), plain statuses, Select / Shortlist / Decline (optional neutral reason) / Ask Dyna. Messages = test + same fixes as creator side (D-16, D-17), brand bubbles blue; fix dev thread not opening and masking miss. Calendar = exactly test (brand legend: launch, funding, selection, deadline, delivery, revision, approval, publishing window). |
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
| D-52 | 2 Dec | PUB-09, PUB-10 Log in, Sign up | **Test + fixes:** test's design; v2.0 funding text on sign-up ("Posting funds the first 1/3. You add the 2/3 when your creator confirms, and the final 1/3 when they submit. Approval releases payment."); remove "Prototype: access checks run in your browser…", the demo-account lists and dev's printed password; show/hide password (D-44); Terms and 18+ boxes start unticked; 18+ box for creators; add dev's "Workspace or company name" field for brands and agencies; no pre-filled email (dev pre-fills marta@loopwise.io); remove dev's stray "Matched by Dynamisia" and the "D" logo. Keep test's "Keep me signed in (30 days; 12 hours for staff)". |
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

#### 0.11.2 Build fixes already required by the spec (dev or test is wrong today)

- CRT-25 shipping address copy: "Only the Dynamisia team sees this. Brands never see your address." (BR-16, DEC-18).
- CRT-03 funding copy: "The final third is added when you submit your delivery. Approval releases your payment." (BR-06, DEC-16).
- CRT-03 Dyna brief draft: fix template text ("If you're products that look great online…"); no "[brand to confirm…]" on published briefs.
- All screens: replace "Prototype…" disclaimers and placeholder or developer text ("simulated", "placeholder", "files stay in your browser", "Prototype rewards may change", "Firebase Cloud Messaging", "/api/content/{uuid}") with production wording.
- CRT-01 and CRT-02: never list the creator's own active jobs as opportunities.
- **CRT-23 Wallet money bug in test:** commission 15% of production only, never of usage rights (BR-15, DEC-31). Treino: €184.80 production + €25.20 rights → creator receives **€182.28** (test shows €178.50). Loopwise card must add up too.
- CRT-27 dev: remove false promise "unlock priority Matched by Dynamisia matching".
- **CRITICAL (dev BRD-12):** a brand-new, unapproved creator with an empty profile (test account Rita Review) appears in Find creators with "Matched by Dynamisia" and "Invite to campaign" minutes after sign-up. Pilot rule: only Approved creators are listed and "Matched by Dynamisia" only on staff-approved matches (BR-18, CRA-004, FND-006).
- Dev has no email verification; test shows a "Verify your email" banner with Verify / Resend link. Dev must add it (spec 5.1).

#### 0.11.3 Screen-by-screen build list

Order: creator side first, then brand, agency, back office, public pages.

**Creator:** CRT-01 → CRT-25 → CRT-26 → CRT-02/03 → CRT-07 → CRT-04/05/06 → CRT-08 → CRT-23/24 → CRT-09 → CRT-33 → CRT-11–16 → CRT-17–22 → CRT-10 → CRT-28 → CRT-27/29.
**Brand:** BRD-01 → BRD-03 → BRD-04 → BRD-05–10, 31 → BRD-11 → BRD-12–15 → BRD-16 → BRD-17 → BRD-18 → BRD-19 → BRD-20 → BRD-21/22 → BRD-23 → BRD-24–28.
**Agency:** AGY-01 to 06. **Back office:** Back Office v2.6 (7 domains, 31 views). **Public:** PUB-01 to 13.

#### CRT-01 Creator Home — DECIDED (D-02 to D-06)
1. "Hi [first name]" + status badge + "Browse opportunities". 2. Four stat cards (D-04), icon-led, peach, editable notes. 3. For you (2–4 Dyna cards, AI label, "Suggestions only"). 4. Next deadline. 5. Profile completion (D-10). 6. Daily tip. 7. My portfolio. 8. Invitations. 9. My campaigns. 10. Upcoming (14 days). 11. Notifications (3). 12. Relevant opportunities (never own jobs; "Requirements you meet" ticks (D-59)). 13. Skill level. 14. Current challenges. Fill sample data.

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
- Onboarding assignment: test (48 h window, one restart, review 48 h–7 days, 5 review criteria, +50 Dyna Stars) + the 3 suggested topics (OBA-001) + real uploader. Remove "Prototype timing" and dev's false promise "unlock priority Matched by Dynamisia matching".

#### Creator design system and phone view — DECIDED (D-25 to D-31)
Measured on 1 Dec: dev and test share the same colour tokens, background gradient, glass cards (white 45%, blur 18px, white edge, shadow 0 16 48 rgba(23,42,52,.08), 16 px radius) and pill buttons, so those stay. What changes: font loading (D-25), icon set (D-26), logo (D-27), status colours (D-28), wallet chip and Ask Dyna (D-29), peach/pink creator palette (D-30), phone layout (D-31).

#### New-creator and empty states — checked 1 Dec (test creator "Rita Review" on dev; account in `claude/dev-test-accounts.md`)
Fixed by existing rules (spec 5.1–5.4, ONB-011, CRA-004, GLB-002, 16.7):
1. **Sign-up:** the Terms box and the "I'm 18 or older" box are **pre-ticked**. Both must start unticked; the creator ticks them.
2. **No email verification and no creator onboarding form.** After "Create account" dev drops the new creator straight on the dashboard. Must go: verify email → creator onboarding form (CRT-29, spec 5.4 fields) → dashboard.
3. **No status.** A brand-new creator with no photo, niches, languages or samples sees no "Incomplete" badge, no checklist "Add a photo and one sample to send your profile for review" (ONB-011) and no onboarding assignment card.
4. **Fake fit label.** Every brief shows "Matched by Dynamisia" to a creator with an empty profile. Fit must come from the creator's real data (D-05); with no data, show "Complete your profile to see your fit".
5. **Stats lie when empty:** 0 jobs but "On-time 100%", "First-round approval 100%", "Invitation acceptance 100%". Empty rates must show "–" with "No jobs yet".
6. **Blank pages:** My campaigns and Messages show only a title. Each needs an empty state with an icon, one line and a next step (for example "No campaigns yet. Browse opportunities" / "Messages open once you're selected for a campaign").
7. **Wallet:** no prompt to set up payouts. Must show "Add your payout details to accept paid work" (GLB-002) until Stripe or bank details are ready.
8. **Account menu bug (blocking):** the avatar menu opens **behind** the page content, so its lower items (Profile, Portfolio, Onboarding, **Log out**) can't be seen or clicked. Users cannot log out on dev. Fix stacking order (menu above page) and close on navigation (NAV-004).

#### Font proof (1 Dec)
Measured the same text in each font: on dev, "Plus Jakarta Sans" renders at exactly the width of **Inter** (486 px vs Inter 486 px), so dev draws Inter. On test it renders at 543 px, the real Plus Jakarta Sans, with weights 400–800 loaded. Confirms D-25.

#### New-brand state — checked 1 Dec (test brand "Bruno Review / Review Brand Co" on dev and test)
- **Test (good, target):** sign-up → **brand onboarding form** (company, website, industry, stage, contact, country, timezone, currency, budget band, description, product, audience, objective, socials; spec 5.3) → dashboard "Good morning, Bruno · Nothing needs you right now", "Complete your brand profile 2 of 7 · 29%" checklist, "Launch your first campaign", "Set your goals and KPIs" card, and a friendly empty state in every block ("You're all caught up", "No deadlines in the next two weeks", "No messages yet").
- **Dev (wrong):** no onboarding form at all (straight to dashboard, ONB-001), no email verification, "Good day, Review Brand Co", readiness "2/5", blank blocks with no empty-state text, "Suggested Matched by Dynamisia creators" shown with no campaign, Terms and 18+ boxes pre-ticked at sign-up.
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

---

## 1. Product overview

### 1.1 What Dynamisia is

Dynamisia is an AI-assisted, two-sided marketplace for user-generated content (UGC). Brands (startups, SaaS companies, agencies and selected consumer-product brands) commission short-form video assets from creators. Creators are treated as content producers, not influencers: follower count is never an eligibility criterion. Dynamisia operates as a **managed marketplace**: self-service flows are prominent, and the Dynamisia team can review, match, intervene and resolve at every stage.

Two brand faces exist in the product:

- **Dynamisia** (brand side, B2B): cool blue visual language.
- **UGC Dynamisia** (creator side): warm peach and pink visual language.

### 1.2 Core promise

- **Brands:** get authentic, usable UGC without paying 100% upfront, with clear briefs, the right creators and control over approval.
- **Creators:** get clear paid briefs, fair opportunities without needing a big following, protected payment and visible progress from acceptance to payout.

### 1.3 Product principles (apply to every screen)

| ID | Principle |
|---|---|
| PRN-01 | Every screen makes the next required action obvious. Campaign and job screens always show status, deadline, payment status and next action. |
| PRN-02 | Brands pay for agreed creative deliverables, never for views, reach, engagement, clicks or sales. No screen may promise performance. |
| PRN-03 | AI assists, people decide. AI output is always labelled, editable and dismissible. AI never sends, approves, pays, rejects or scores people. |
| PRN-04 | Trust is visible: milestone funding, statuses, timelines, audit trails and named reviewers. |
| PRN-05 | Privacy by default: brands never see a creator's surname, contact details, social profiles, external links or address. |
| PRN-06 | Plain English, confident and helpful. No jargon, no em dashes, never the word "simple". |
| PRN-07 | Creator flows are mobile-first. Brand, agency and staff dashboards are desktop-first and fully responsive. |
| PRN-08 | Managed first: staff can see, act on, and correct any record, and every staff action is logged. |

### 1.4 Business rules (non-negotiable)

| ID | Rule |
|---|---|
| BR-01 | **Protected milestone funding** in three cumulative thirds per job: 1/3 at campaign commitment, 2/3 once **both sides have agreed** (the brand selected the creator and the creator confirmed the job; the payer is never asked for 2/3 on the brand's selection alone), 3/3 when the creator submits, before approval (approval then releases the payment, BR-06). Shown as "1/3, 2/3, 3/3", never as percentages to users. |
| BR-02 | The words "escrow" or "escrowed" MUST NOT appear anywhere in the product, emails or help content, unless a regulated escrow structure is put in place and legally approved. Use "protected milestone funding", "payment held pending approval", "released on approval". |
| BR-03 | Payer pays the creator budget plus a **brand fee** per published campaign. Default brand fee: 20 units of the campaign currency (EUR 20, USD 20, GBP 20). Confirmed by Laura (DEC-01). |
| BR-04 | Creators receive the budget minus **15% commission**. Example in EUR: budget 300, payer pays 320 in total, creator receives 255, Dynamisia keeps 65 (20 fee plus 45 commission). |
| BR-05 | Commission and fee rates are configurable by Finance staff and are copied onto each payment at the moment it is created. Changing the rate never changes past or in-flight payments. |
| BR-06 | **Approval releases the payment** (v1.7). The brand's approval of every asset is the final step: in the same action the job's payment is released to the creator (one transfer of the creator net, or the manual payout queue). Approval is possible only when 3/3, plus any add-on usage-rights fee and shipping adjustment, is funded. A review window that ends without a decision never approves anything (DEC-04). |
| BR-07 | Release is blocked while any milestone on the job is On hold or Disputed. |
| BR-08 | Only the campaign's payer can fund: the brand Owner (brand-paid) or the agency's designated payer (agency-paid). Campaign Managers can only request funding. By funding the final third, the payer authorises Dynamisia to release the payment when an allowed brand role approves the deliverables (3.6). |
| BR-09 | Shop sales carry a separate configurable commission (default 15%) and no brand fee. Only creators can buy in the Shop. |
| BR-10 | Dyna Stars are non-cash: no shop, no redemption, no transfer, no cash value, no cash leaderboard. |
| BR-11 | Revision rounds are set per campaign (default 1). Requests beyond the included rounds require the brand to choose how the extra round is handled before sending. |
| BR-12 | Revoking an agency's access never cancels campaigns, files or amounts owed. |
| BR-13 | Support promise: a first reply from a person within 24 hours, every day of the week. It is a first-reply promise, not a resolution promise. |
| BR-14 | Users who meet through Dynamisia agree to contract and pay for work through the platform for 12 months after their last collaboration (anti-circumvention clause, subject to legal review). |
| BR-15 | **Creator usage-rights terms** (v1.7, completed in v1.8): usage rights are the creator's own terms, set in their profile: which rights they offer (organic social, paid social, website, email, raw footage, exclusivity), the longest term they accept for each (3, 6, 12 months or perpetual), the fee for each right and term, and whether the fee is **included in the budget** or **added on top**. A creator is matched only to campaigns asking for rights and terms they offer. The fee for a campaign is calculated from the campaign's rights, described in full while the match is made (staff, the brand and the creator all see the same breakdown), locked when Dynamisia approves the match, accepted by the brand at selection and re-confirmed by the creator. Fees added on top are paid with the final third. **No commission is ever charged on the usage-rights fee**, in either mode. |
| BR-16 | **Shipping always goes through Dynamisia** (v1.7): brands never see creator addresses or phone numbers. Dynamisia quotes the shipping cost when the creator confirms; the quote is paid with the 2/3 payment; Dynamisia ships only after that payment succeeds. **The brand always pays the real shipping cost**: any difference from the quote is charged (or credited) with the final third, and replacement shipments are charged to the brand unless Dynamisia caused the problem (v1.8). |
| BR-17 | **Disputes happen before approval** (v1.7): a dispute can be opened only before the brand approves. It freezes all money on the job and Dynamisia runs it to the end. After approval the payment is final on the platform (card chargebacks excepted, PAY-042). |
| BR-18 | **Pilot matching is manual** (`feature_manual_matching_only`, v1.7): Dynamisia staff approve every application and invitation before the other side sees it; matches show the label "Matched by Dynamisia" instead of a score. A creator is matched only within the campaign's target niche, a niche a Super admin lists as equivalent, or a campaign Dyna recommended to them from their own inputs and that they acted on. Dyna suggests; staff decide. |
| BR-19 | **Stripe processing fees are absorbed by Dynamisia** (v1.7). |

### 1.5 Scope of version 1

In scope: everything described in Parts 2 to 28.

Out of scope for version 1 (MUST NOT be built unless the founders approve):

- Native mobile apps (the web app must work fully on mobile browsers).
- Real escrow or regulated holding structures beyond what Stripe Connect provides and legal approves.
- Public creator ratings or reviews.
- Follower analytics, audience verification, social account connections for creators. (Dynamisia staff may record follower counts by hand for review; never shown to brands.)
- Ad-account integrations (Meta, TikTok, Google) and performance attribution.
- Automated legal contracting and e-signature.
- Cryptocurrency, tokens or any cash-like reward.
- Automated assessment or scoring of creators or brands, and automated rejection. (Dyna recommendations to creators, BR-18, are suggestions, not scores.)
- Real server-side video rendering in Creator Studio (edit decisions are stored; rendering is a later phase).
- Live video calls inside the platform.

---

## 2. Global settings

### 2.1 Markets

| ID | Requirement |
|---|---|
| GLB-001 | The platform MUST accept brands and creators from any country (global launch). |
| GLB-002 | A creator can accept a **paid** job when one of these is true: (a) they completed Stripe payout onboarding and their country is supported by Stripe (Part 11.5); or (b) their country isn't supported by Stripe and they saved verified **bank details for a manual payout** (Part 11.5a). Manual payouts are paid by bank transfer, only after the job is done (approved, 3/3 funded and released by the payer), and only by an admin staff member (Finance or Super admin) (DEC-07). Creators with neither option can register, build a profile, use Academy, Community, Challenges and the Shop as buyers, and apply to campaigns; the Confirm action shows "Add your payout details to accept paid work" with a link to Wallet. |
| GLB-003 | Brands from any country can create workspaces and pay by card or other methods offered by the payment provider in their country. |
| GLB-004 | Campaigns can restrict creator location by country (multiple) and optionally by city or radius for local campaigns. |
| GLB-005 | Sanctioned countries and regions blocked by the payment provider MUST be blocked at sign-up with a neutral message: "Dynamisia isn't available in your region yet." |

### 2.2 Currencies

| ID | Requirement |
|---|---|
| CUR-001 | Supported campaign currencies at launch: **EUR, USD, GBP**. Finance staff can add further currencies supported by the payment provider without code changes (configuration list). |
| CUR-002 | Each brand workspace has a **billing currency**, chosen at onboarding (default from the brand's country: EUR for euro-area countries, GBP for the United Kingdom, USD otherwise). It can be changed only when the workspace has no unpaid or in-flight milestones. |
| CUR-003 | Every campaign uses the workspace billing currency at the moment of publishing. The currency of a published campaign never changes. |
| CUR-004 | Every user (brand users and creators) can choose a **display currency** in Account settings (default from their country; any currency the rate source provides). Amounts are always shown in the campaign currency, plus the approximate value in the display currency at the **live market exchange rate** (refreshed at least every hour), labelled "approximately" with the time of the rate (v1.8). If no rate newer than 24 hours is available, only the campaign amount is shown. The display never changes what is charged or paid; payouts convert at Stripe's rate at transfer time (CUR-005). |
| CUR-005 | Creators are paid in their payout currency. Conversion is performed by the payment provider at transfer or payout time; the creator wallet shows the amount in the campaign currency and, after payout, the amount received in their currency. |
| CUR-006 | Amounts are displayed with the currency symbol and two decimals when not whole (EUR 320, EUR 4.25). Store all amounts as integers in the smallest currency unit. |
| CUR-007 | Budget minimum per creator per campaign: 50 units of the campaign currency. Maximum: 10,000. Finance can change both. |

### 2.3 Languages and content

| ID | Requirement |
|---|---|
| LNG-001 | **Interface language: the user chooses** (v1.8). Every user picks their language in Account settings (default from the browser if available, else English) from the list of live languages; screens, emails and notifications follow it, falling back to English when a text has no translation. **English is the pilot language**; any other language (for example Japanese, to work with Japanese creators) can be switched on by Dynamisia at any time using LNG-005. The staff console stays in English. |
| LNG-002 | Campaign content language and creator languages are selected from the language list (Appendix A.6), with optional dialects or accents (Appendix A.7). The list is configurable by Operations staff. |
| LNG-003 | Dyna MUST draft briefs and scripts in the campaign's main content language when the brand chooses it, and in English by default. |
| LNG-004 | **Translate on request** (v1.8): briefs, scripts, messages, proposals and revision comments show a "Translate to [my language]" button. Dyna translates for that reader only; the original stays the official version and is always one click away ("Show original"); translated text is labelled "Translated by Dyna". Contact masking runs before translation. A brand and a creator who don't share a language can work together this way. **(v2.1, D-17)** Messages also offer "Write in my language": Dyna translates the writer's message into the thread language before sending; the message shows "Translated by Dyna" and "Show original"; contact masking runs before translation. |
| LNG-005 | **Adding a language** (v1.8): Dyna drafts every product text in the new language from the English source (Part 25.8); a Dynamisia staff member checks the key screens and the masking rules for that language, then switches it live. Until a text is checked it can still be shown, labelled internally as "AI draft", and is improved over time from the content editor. |

### 2.4 Time, dates and deadlines

| ID | Requirement |
|---|---|
| TIM-001 | Every account has a time zone (detected at sign-up, editable). Workspaces have a time zone (brand's). |
| TIM-002 | Deadlines are dates. A deadline is reached at 23:59 in the **campaign's** time zone (the workspace time zone at publishing). Users see deadlines in their own time zone with the date and, when it differs, the local time. |
| TIM-003 | Relative times ("in 2 days", "3 hours ago") appear next to absolute dates on all lists. |
| TIM-004 | Date format: day month year ("19 Nov 2026"). Time format follows the viewer's locale (24-hour by default). |
| TIM-005 | The 24-hour support timer runs on absolute time, every day (BR-13). |

### 2.5 Units and formats

- Video length options: "Up to 15 seconds", "15–30 seconds", "20–40 seconds", "30–60 seconds", "60–90 seconds", "Longer than 90 seconds". (Display with an en dash range; the no-em-dash rule applies to sentences.)
- File sizes shown in MB or GB with one decimal.


---

## 3. Users, roles and permissions

### 3.1 Account types

Every person has exactly one **account** (one email address, one login). An account has one **account type**:

| Account type | Who | How they get access |
|---|---|---|
| Brand user | People working for a brand or for an agency | Sign-up as a brand, invitation to a workspace, or invitation to an agency |
| Creator | Content creators | Sign-up as a creator |
| Staff | Dynamisia team | Created only by a Super admin in the staff console. Never through public sign-up. |

A brand user can belong to several workspaces (directly or through an agency) and to at most one agency organization. A creator account cannot also be a brand user; a person who needs both uses two email addresses. Confirmed: separate accounts (DEC-08).

### 3.2 Brand workspace roles

Each membership of a brand user in a workspace has exactly one role.

| Role | Purpose |
|---|---|
| **Owner** | Controls the workspace: people, agency access, billing, funding (brand-paid campaigns; funding the final third lets approval release the payment), archive and deletion. A workspace has one or two active Owners; never zero, never more than two. |
| **Campaign Manager** | Runs campaigns day to day. Scope: all campaigns, or a list of campaigns chosen by the Owner. |
| **Content Reviewer** | Reviews submissions assigned to them. Nothing else. |
| **Finance** | Sees billing for brand-paid campaigns and exports spend. Cannot fund. |
| **Viewer** | Sees approved items an Owner shared with them. Read-only. |

### 3.3 Agency roles

Agency roles live on the **agency organization**, not on brand workspaces:

| Agency role | Purpose |
|---|---|
| Agency admin | Manages agency staff and assigns them to client workspaces, within each client's role ceiling. Can see agency billing. |
| Agency payer | Funds agency-paid campaigns of clients that granted access. May hold no workspace membership. |
| Agency member | Works only in the client workspaces they were assigned to, with the role assigned there. |

An agency member's power inside a client workspace comes from their **workspace membership** (Campaign Manager, Content Reviewer or Viewer in brand-owned workspaces; Finance is also possible in agency-managed workspaces; never Owner), limited by the client's **delegation** (role ceiling and approval rule).

### 3.4 Creator

One role. A creator can see and act only on their own profile, applications, invitations, jobs, threads, wallet, Grow content, Community, Studio and Shop.

### 3.5 Staff roles

| Staff role | Purpose |
|---|---|
| **Super admin** | Manages staff accounts and staff roles; has every staff permission. At least one active Super admin at all times. |
| **Operations** | Campaigns, matching, creator approval, Brief Qualifier reviews, deliverable moderation, challenges, workspaces and accounts (except staff), read-only preview. |
| **Finance** | Payment states, holds, refunds, releases on behalf of payers when instructed in writing, fees and commission configuration, payouts, invoices, Shop products' money side. |
| **Support** | Support queue, replying to tickets, joining threads as Dynamisia team, read-only preview, help articles. |
| **Trust and safety** | Community moderation, Trust and safety (masking cases with unmasked text, reports, warnings, restrictions, suspensions, ban proposals), under-18 blocklist, Shop product approval, challenge submissions review. Replaces the v1.6 Moderator role. |
| **Account manager** | Only the brand workspaces and agencies assigned to them: content and budget strategy, campaign follow-up, managed-fund allocations, workspace threads. |

A staff account can hold several staff roles. Every staff action writes an audit event (Part 26). The complete staff permission matrix, with field-level redaction and the endpoint for each action, is in the Back Office spec (B.1.3, Appendix F); the summary in 3.8 matches it.

### 3.6 Permission matrix: brand workspace

Legend: **Y** = allowed, **N** = not allowed, **S** = allowed within scope (assigned campaigns for Managers; assigned submissions for Reviewers; shared items for Viewers), **P** = only if they are the campaign's payer.

| Action | Owner | Manager | Reviewer | Finance | Viewer | Agency member (by assigned role) |
|---|---|---|---|---|---|---|
| See workspace dashboard | Y | Y (scoped) | Review queue only | Billing only | Shared items only | As role |
| Edit brand profile: identity, website, socials | Y | N | N | N | N | N |
| Edit brand profile: audience, positioning, tone, guidelines, files | Y | Y | N | N | N | As role |
| Edit goals, KPIs, initiatives | Y | Y | N | N | N | As role |
| Edit company, billing settings, campaign defaults | Y | N | N | N | N | N |
| Invite, change role, remove members | Y | N | N | N | N | N |
| Connect, limit, revoke agency access; approve agency proposals | Y | N | N | N | N | N |
| Create, edit, publish campaigns | Y | S | N | N | N | Manager role only |
| Use Brief Qualifier and Dyna brief assistant | Y | S | N | N | N | Manager role only |
| Search creators, view creator profiles | Y | S | Assigned creators only | N | N | As role |
| Invite creators, shortlist, select | Y | S | N | N | N | Manager role only |
| Message creators | Y | S | S (threads of jobs assigned to them) | N | N | Manager or Reviewer role |
| See raw footage and all versions | Y | S | S (submissions assigned to them) | N | N | Manager or Reviewer role |
| Approve a deliverable version (releases the payment, BR-06; needs 3/3 funded) | Y | S | S in Single approver mode; recommend only in Two-step mode (REV-003) | N | N | Manager or Reviewer |
| Request revision, reject | Y | S | S | N | N | Manager or Reviewer |
| Fund a milestone (the release itself happens at approval, BR-06) | P | N | N | N | N | Never (agency payer acts from agency billing) |
| Request funding from payer | Y | S | N | N | N | Manager role only |
| Open a dispute or cancellation request, use No-fault cancellation | Y (or payer) | S | N | N | N | Manager role only |
| Propose a paid extra revision round | Y | S | S | N | N | Manager or Reviewer |
| Offer a rights extension | Y | S | N | N | N | Manager role only |
| Close open creator slots | Y | S | N | N | N | Manager role only |
| See milestone status on campaigns | Y | S | N | Y (brand-paid) | N | Manager role only |
| See invoices, export spend | Y | N | N | Y | N | N |
| Change billing contact | Y | N | N | Y | N | N |
| Share approved assets with Viewers, allow downloads | Y | N | N | N | N | N |
| Download shared approved assets | Y | S | N | N | If allowed | As role |
| See shipping status and tracking (never the address, BR-16) | Y | S | N | N | N | Manager role only |
| Archive workspace, request deletion | Y | N | N | N | N | N |
| See workspace audit log | Y | N | N | N | N | N |
| Create support tickets | Y | Y | Y | Y | Y | Y |

### 3.7 Permission matrix: agency

| Action | Agency admin | Agency payer | Agency member |
|---|---|---|---|
| See agency portfolio (clients they can access) | Y | Y (agency-paid campaigns) | Y (assigned clients) |
| Assign agency staff to a client, within ceiling | Y | N | N |
| Remove agency staff from a client | Y | N | N |
| See agency billing and private margins | Y | Y | N |
| Fund agency-paid campaigns | N (unless also payer) | Y | N |
| Add or remove agency staff accounts | Y | N | N |
| Create a client workspace (agency-managed) | Y | N | N |
| Request a connection to an existing brand workspace | Y | N | N |
| Set agency staff roles and scopes per client | Y | N | N |
| Invite brand people (including an Owner) to an agency-managed workspace | Y | N | N |
| Owner-level actions inside an agency-managed workspace (except deleting it, and changing its billing currency after campaigns exist) | Y | N | N |
| Change a campaign's payer before the first funding (AGD-008) | Y | N | N |
| Accept, decline or withdraw connection requests | Y | N | N |
| Fund inside a client workspace when the Agency admin also holds the payer role | Y (as payer) | Y | N |
| Disconnect a brand-owned client or archive an agency-managed client | Y | N | N |

### 3.8 Permission matrix: staff

| Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|
| Manage staff accounts and roles | Y | N | N | N | N | N |
| View workspaces, campaigns and jobs | Y | Y | Y (read) | Y (read) | Y (read) | Assigned only (read) |
| View creator directory and profiles (private fields per B.1.6) | Y | Y | Read | Read | Read | N |
| Read-only "View as" preview | Y | Y | N | Y | Y | N |
| Approve, reject, request changes on creator profiles | Y | Y | N | N | N | N |
| Flag, suspend, reinstate creators | Y | Y | N | N | Y | N |
| Matching queue (view) | Y | Y | N | Read | Read | Assigned (read) |
| Matching decisions, managed shortlists, invite on behalf of brands | Y | Y | N | N | N | N |
| Campaign interventions (extend deadline, pause, close slots, reassign approver) | Y | Y | Read | Read | Read | Assigned (extend deadline, reassign approver) |
| Cancel campaigns, forced status changes | Y (forced: Super admin only) | Y (cancel) | N | N | N | N |
| Holds, refunds, settlements, releases on a payer's written instruction | Y | N | Y | N | N | N |
| Fee, commission, currency configuration | Y | N | Y | N | N | N |
| Feature flags | Y | N | N | N | N | N |
| Support queue, replies | Y | Y | Y | Y | Read | Assigned (read) |
| Internal notes | Y | Y | Y | Y | Y | Assigned |
| Join a thread as Dynamisia team | Y | Y | N | Y | Y | Assigned |
| Moderate deliverables | Y | Y | N | N | Y (block for safety) | N |
| Community moderation | Y | Y | N | Read | Y | N |
| Trust and safety cases | Y (unmasked) | Masked read | N | Masked read | Y (unmasked) | N |
| Warnings, restrictions, suspensions | Y | N | N | N | Y | N |
| Permanent ban | Y | N | N | N | Proposes | N |
| Under-18 blocklist | Y | Read, can file a review | N | N | Y | N |
| Shipping desk (quotes, shipping, incidents) | Y | Y | Read (costs) | Read (no address) | N | Assigned (read, no address) |
| Creator shipping address (logged reveal) | Y | Y | N | N | Read | N |
| Shop product approval | Y | N | N | N | Y | N |
| Shop refunds | Y | N | Y | Y (decides when the seller declines or doesn't reply) | N | N |
| Challenge reviews, Dyna Stars adjustments | Y | Y | N | N | Y | N |
| Brief Qualifier reviews, rules, learning records | Y | Y | N | N | N | Assigned (read) |
| Help articles (Dynamisia Guide) | Y | Y | N | Y | Read | Read |
| Analytics dashboard | Y | Y | Y | Support metrics | Safety metrics | Assigned accounts |
| Founders' daily pilot review: write notes, decisions and actions | Y | Y | Y | N | N | N |
| Audit log | Y | Read | Read | N | Read | N |
| View and verify manual payout bank details | Y | N | Y | N | N | N |
| Record manual payouts; confirm as second admin (different person) | Y | N | Y | N | N | N |
| Managed-fund deposits | Y | N | Y | N | N | N |
| Managed-fund allocations | Y | N | Y | N | N | Assigned |
| Settlement payments (SLT-005) | Y | N | Y | N | N | N |
| Handle disputes (non-money steps) | Y | Y | Read | Read | Account actions only | N |
| Confirm dispute money outcomes | Y | N | Y | N | N | N |
| Emergency workspace ownership transfer | Y | Proposes | N | N | N | N |
| AI request review | Y | With AI review permission | N | N | N | N |
| Dispute second review (Dispute lead permission) | Y | Y (with Dispute lead) | N | N | N | N |
| Product text and translations: view, draft, draft with Dyna | Y | Y | N | Suggest changes | N | N |
| Product text: publish and roll back (sensitive texts need a second approver) | Y | Y | N | N | N | N |
| Glossary rename across all texts; legal page versions | Y | N | N | N | N | N |

### 3.9 Universal access rules

| ID | Rule |
|---|---|
| ACL-001 | Every page and every action checks permission on the server. Hidden buttons are not a security measure. |
| ACL-002 | Opening a URL the user cannot access shows the **Access denied** page: "You don't have access to this page. If you think you should, ask your workspace Owner." with a "Return to my dashboard" button. The attempt is logged. Never reveal whether the record exists. This is the only access-denied wording used in the product. |
| ACL-003 | Brand-side views show creators as first name plus last-name initial ("Inês C."). This applies to every brand-facing screen, export, email, notification and Dyna output. |
| ACL-004 | Brand-side views never show a creator's surname, email, phone, address, social links, external portfolio links or follower data. |
| ACL-005 | A membership counts only when active; an agency membership counts only while the delegation is active and the role is within the ceiling. |
| ACL-006 | Agency members never see clients they are not assigned to: not in navigation, totals, search, exports, notifications or Dyna. |
| ACL-007 | Staff read-only preview ("View as") renders exactly what the target user sees, disables every action, shows a banner "Viewing as [name]. Read-only preview: every action is disabled and this session is in the audit log." and logs start and end. Allowed for Super admin, Operations, Support and Trust and safety (3.8); targets can be brand users, agency users or creators, never staff accounts; sessions end after 30 minutes. |
| ACL-008 | Internal notes (support, qualifier, admin notes) are never visible to non-staff. |

### 3.10 Tenancy and data access model (who can see which records)

**The tenant is the brand workspace.** Every campaign, slot, job, milestone, submission, asset, brief, message thread, brand file, goal and invoice belongs to exactly one workspace, and that workspace ID is stored on the record (including records that belong to a job, so no record has to be resolved through a chain of joins to find its tenant). Workspaces never share records.

Four kinds of principal reach workspace data, each by a different path. Access is decided on the server for every read and write, from the principal and the record, never from a single "current workspace" value alone:

| ID | Principal | How access is granted | What they can reach |
|---|---|---|---|
| ACL-009 | **Brand member** (direct) | An active membership in that workspace, within its role and scope (3.2, 3.6) | That workspace's records allowed by role and scope. A person with several workspaces works in one at a time; every page, export and notification is scoped to the active workspace (WSP-002). |
| ACL-010 | **Agency member** | An active agency membership plus an active delegation for that workspace, with an assignment within the role ceiling (5.7, 5.7a, ACL-005) | Each assigned client workspace, one at a time, exactly like a brand member with that role. **Cross-workspace views** (AGY-01 Clients, AGY-03 Agency billing) are computed per workspace, each with that role's scope, and then combined; they only show summaries and agency-paid money, never another workspace's raw records in one list. |
| ACL-011 | **Creator** | Not a workspace member. Access comes from a participant link: an application, an invitation, or a job they hold (any status, including completed) | Only the records attached to their own applications, invitations and jobs: the campaign's creator-facing view, the brief versions shared with them, their own submissions, their job's milestones (states and amounts only), and their own threads. Plus public opportunity listings (OPP-001) and their own profile, wallet, Studio, purchases and growth data, which belong to the creator, not to a workspace. A creator never sees other creators' jobs, applications, submissions or messages, nor brand-internal data (notes, files not attached to the brief, invoices, other campaigns). |
| ACL-012 | **Staff** | A staff role (3.5, 3.8) | Across all workspaces, limited by staff role; every read of private data and every "View as" is logged (26.3, 26.4). |
| ACL-013 | **System processes** (reminders, timers, digests, payment events, reconciliation, exports, AI calls) | Run as a dedicated system identity, never as a user | Across all workspaces, only for the job they perform; every change they make is written to the audit log as "System" with the process name, and any message or notification they create is addressed using the same rules as above (a digest for a creator contains only that creator's jobs; a digest for an agency member contains only assigned clients). |

| ID | Rule |
|---|---|
| ACL-014 | A record that belongs to a creator rather than a workspace (creator profile, portfolio, wallet, payout details, Studio, Academy, goals, Shop products and purchases, Community posts) is never visible to brands or agencies, except the brand-facing profile fields listed in CRP-005. |
| ACL-015 | Cross-tenant isolation MUST be tested automatically before launch: for each principal type, attempts to read or change another workspace's records (or another creator's) are refused and return no data. |

---

## 4. Information architecture, navigation and screen inventory

### 4.1 Public website (logged out)

| Screen ID | Path | Screen | Purpose |
|---|---|---|---|
| PUB-01 | / | Home | Explain the two-sided promise. CTAs: "Create a campaign", "Join as a creator". |
| PUB-02 | /brands | For brands | Brand value proposition, how milestone funding works, pricing (brand fee and example), CTA. |
| PUB-03 | /for-creators | For creators | Creator value proposition, "no follower minimum", how payment works (net after 15%), CTA. |
| PUB-04 | /how | How it works | Step-by-step flow for both sides, milestone diagram, FAQ. |
| PUB-05 | /terms | Terms, usage rights and policies | Terms, usage-rights explanations, privacy notice link, anti-circumvention clause, community guidelines link. |
| PUB-06 | /help | Dynamisia Guide | Help center (public). |
| PUB-07 | /help/:article | Help article | Public article page. |
| PUB-08 | /login | Log in | Email and password, "Forgot password", links to sign-up. |
| PUB-09 | /signup | Sign up | Role choice (brand, agency or creator), name, email, password, terms checkbox. |
| PUB-10 | /reset | Reset password | Request link; set new password from link. |
| PUB-11 | /verify | Verify email | Landing page from the verification email. |
| PUB-12 | /invite/:token | Accept invitation | Join a workspace or agency from an invitation link. |
| PUB-13 | /privacy, /cookies | Privacy notice, cookie policy | Legal pages. |

Public header: logo, For brands, For creators, How it works, Help, Log in, primary CTA. Footer: product links, Terms and usage rights, Privacy, Cookies, Dynamisia Guide, contact.

PUB-02 and PUB-03 MUST NOT load third-party form embeds or scripts (for example HubSpot), so the app's security policy (Content Security Policy) can stay strict (DEC-14). Before launch they use Dynamisia's own interest form (name, email, role: brand or creator, company or main niche, marketing-consent checkbox), stored in the Dynamisia database; after launch they show the sign-up CTAs. If leads should also reach HubSpot, the server forwards each submission through HubSpot's API after the person has consented, never from the browser.

### 4.2 Brand app navigation (role-dependent)

**Principle (NAV-001):** the top bar shows at most **five main sections**. Related pages are grouped under one section and reached through **section tabs** shown directly under the top bar. Settings live behind a **gear icon**, and personal items behind the **avatar** (account menu). Labels are short nouns, and icons always have a visible label or a tooltip plus an accessible name.

**Top bar, left to right:** logo · workspace switcher (only when the person has more than one workspace) · main sections · "New campaign" button (Owner, Manager) · Notifications bell (unread count) · Help icon ("Get help from Dynamisia") · Settings gear (Owner, Manager) · Avatar (account menu). The help widget button stays at the bottom right (Part 14).

**Main sections and their tabs (Owner and Campaign Manager):**

| Section | Tabs under the top bar | Screens |
|---|---|---|
| Home | Overview · Insights (Owner only) · Calendar | BRD-01, BRD-23, BRD-18 |
| Campaigns | All campaigns · Applications and invitations | BRD-02, BRD-16 (campaign pages BRD-03 to BRD-11 and BRD-04 also highlight Campaigns) |
| Creators | Find creators · Saved creators | BRD-12, BRD-15 (creator profiles BRD-13/14 highlight Creators) |
| Content | Assets · Shipping status | BRD-19, BRD-20 |
| Messages | (no tabs) | BRD-17 |

**Settings gear menu:** Owner: Brand profile · Goals and KPIs · People and access · Company and billing · Budget and payments. Campaign Manager: Brand profile · Goals and KPIs. Other roles have no gear. Settings pages keep their own tabs (Company and billing, Brand profile, Goals and KPIs, People and access).

**Account menu (avatar):** name, email, role and workspace (and "via [Agency]" for agency members) at the top; then Notifications and preferences (BRD-28), Account settings (ACC-01), My support requests (BRD-29), Policies (PUB-05); then Log out.

**Single-purpose roles** see one section only: Content Reviewer → Review queue; Finance → Billing; Viewer → Shared with me. **Agency roles** see an extra first section, **Agency**, with tabs Clients (AGY-01) · Agency team (AGY-02, admin) · Agency billing (AGY-03, admin and payer), followed by the sections of their role in the client workspace they have open.

| ID | Requirement |
|---|---|
| NAV-002 | The active section is highlighted in the top bar; the active tab is highlighted in the section tabs. Every page belongs to exactly one section (deep pages highlight their parent section). |
| NAV-003 | Counts appear on sections, not tabs: the section badge shows the total of items needing action in that section (for example Campaigns = submissions waiting for review + campaigns waiting for funding; Messages = unread threads). |
| NAV-004 | Gear and avatar menus open on click or Enter, close on Escape, on an outside click or when a link is chosen; only one menu is open at a time; focus returns to the icon when closed. |
| NAV-005 | Desktop below 1,100 px wide: section labels collapse to icons with tooltips and accessible names. Below 900 px: the top bar keeps only logo and icons (New campaign as an icon, bell, help, gear, avatar) and the sections move to a **bottom dock** with the first four sections plus **More**. More opens a full-screen menu listing every section and its tabs, Settings, Account and the workspace switcher. |
| NAV-006 | The top bar never wraps onto a second line at any width from 320 px. |

| Screen ID | Path | Screen | Roles |
|---|---|---|---|
| BRD-01 | /b/dash | Overview (Owner, Manager) / Review queue (Reviewer) / Billing (Finance) / Shared with me (Viewer) | All |
| BRD-02 | /b/campaigns | Campaign list with filters | Owner, Manager |
| BRD-03 | /b/new | Campaign wizard (7 steps) | Owner, Manager |
| BRD-04 | /b/qualify | Brief Qualifier | Owner, Manager |
| BRD-05 | /b/c/:id | Campaign detail, tab Overview | Owner, Manager |
| BRD-06 | /b/c/:id/brief | Campaign detail, tab Brief | Owner, Manager |
| BRD-07 | /b/c/:id/creators | Campaign detail, tab Creators (recommended, applicants, invited, shortlisted) | Owner, Manager |
| BRD-08 | /b/c/:id/deliverables | Campaign detail, tab Deliverables | Owner, Manager |
| BRD-09 | /b/c/:id/payments | Campaign detail, tab Payments | Owner, Manager |
| BRD-10 | /b/c/:id/activity | Campaign detail, tab Activity | Owner, Manager |
| BRD-11 | /b/review/:jobId | Review and approval | Owner, Manager, assigned Reviewer |
| BRD-12 | /b/find | Find creators (search, filters, match score; pilot: fit label, BR-18) | Owner, Manager |
| BRD-13 | /creator/:id | Creator profile (brand view) | Owner, Manager; Reviewer for assigned creators |
| BRD-14 | /creator/:id?view=portfolio | Creator portfolio | Same as BRD-13 |
| BRD-15 | /b/saved | Saved creators with notes and tags | Owner, Manager |
| BRD-16 | /b/applications | Applications and invitations | Owner, Manager |
| BRD-17 | /b/messages | Messages | Owner, Manager; Reviewer (threads of assigned jobs only) |
| BRD-18 | /b/calendar | Calendar | Owner, Manager |
| BRD-19 | /b/assets | Assets | Owner, Manager |
| BRD-20 | /b/shipping | Shipping status (tracking only, never addresses, BR-16) | Owner, Manager |
| BRD-21 | /b/payments | Budget and payments | Owner |
| BRD-22 | /b/billing | Billing | Owner, Finance |
| BRD-23 | /b/insights | Insights | Owner |
| BRD-24 | /b/people | People and access | Owner |
| BRD-25 | /b/settings | Company and billing settings | Owner |
| BRD-26 | /b/workspace | Brand profile | Owner, Manager |
| BRD-27 | /b/goals | Goals and KPIs | Owner, Manager |
| BRD-28 | /b/notifications | Notifications and preferences | All brand roles |
| BRD-29 | /support | My support requests | All |
| BRD-30 | /help | Dynamisia Guide (in-app) | All |
| BRD-31 | /b/c/:id/results | Campaign detail, tab Results (content results, 12.3) | Owner, Manager |
| AGY-01 | /g/portfolio | Clients (agency portfolio) | Agency roles |
| AGY-02 | /g/team | Agency team | Agency admin |
| AGY-03 | /g/billing | Agency billing | Agency admin, Agency payer |
| AGY-04 | /onboard/agency | Agency onboarding (first login) | Agency admin |
| AGY-05 | /g/clients/:id | Client page: ownership, team roles per client, brand people, payer default | Agency admin (others read-only) |
| AGY-06 | /g/clients/new | Add a client brand: create a workspace or connect an existing one | Agency admin |

### 4.4 Creator app navigation

> **v2.1 (D-31, D-27):** below 900 px an icon-only top bar and a bottom dock (Home · Opportunities · My campaigns · Messages · More); bridge logo with no overlap; menus close on navigation.

**Top bar, left to right:** UGC Dynamisia logo · six main sections · Wallet chip showing the available balance (opens Wallet) · Ask Dyna icon · Notifications bell · Help icon · Avatar (account menu). Help widget bottom right, above the mobile dock. The same NAV-001 to NAV-006 rules apply.

| Section | Tabs under the top bar | Screens |
|---|---|---|
| Home | Dashboard · Stats · Calendar | CRT-01, CRT-33, CRT-09 |
| Opportunities | Open briefs · Applications and invitations (saved opportunities as a filter) | CRT-02, CRT-03, CRT-07, CRT-32 |
| My campaigns | (no tabs) | CRT-04, CRT-05, CRT-06 |
| Messages | (no tabs) | CRT-08 |
| Grow | Academy · Challenges · Goals · Studio (Grow's own tabs) | CRT-11 to CRT-16 |
| Community | Forum · Creator Shop | CRT-17 to CRT-22, CRT-31 |

**Account menu (avatar):** name, email and "Creator account" at the top; then Profile (CRT-25), Portfolio (CRT-26), Wallet (CRT-23), Onboarding assignment (CRT-27), Notifications and preferences (CRT-28), Account settings (ACC-01), My support requests (CRT-30), Policies; then Log out.
Mobile dock (below 900 px): Home, Opportunities, My campaigns, Messages, More. The Wallet chip shrinks to an icon; Ask Dyna hides below 380 px and stays in More.

| Screen ID | Path | Screen |
|---|---|---|
| CRT-01 | /c/dash | Dashboard (KPIs, For you, next deadline, invitations, current challenges, level) |
| CRT-02 | /c/opps | Opportunities (open briefs that fit) |
| CRT-03 | /c/opp/:id | Opportunity detail and apply |
| CRT-04 | /c/jobs | My campaigns (jobs list) |
| CRT-05 | /c/job/:jobId | Job detail (brief, milestones, deadline, next action) |
| CRT-06 | /c/upload/:jobId | Deliverable upload |
| CRT-07 | /c/applications | Applications and invitations |
| CRT-08 | /c/messages | Messages |
| CRT-09 | /c/calendar | Calendar |
| CRT-10 | /c/guide | Ask Dyna (creator helper) |
| CRT-11 | /c/grow/academy | Creator Academy |
| CRT-12 | /c/grow/academy/:track | Track and lesson player, learning check |
| CRT-13 | /c/grow/challenges | Challenges |
| CRT-14 | /c/grow/challenges/:id | Challenge detail and submission |
| CRT-15 | /c/grow/goals | Goals and KPIs |
| CRT-16 | /c/grow/studio | Creator Studio |
| CRT-17 | /c/community | Community forum |
| CRT-18 | /c/community/post/:id | Post and replies |
| CRT-19 | /c/community/guidelines | Community guidelines |
| CRT-20 | /c/shop | Creator Shop |
| CRT-21 | /c/shop/:id | Product page |
| CRT-22 | /c/shop/new | Sell a product |
| CRT-23 | /c/wallet | Wallet, tab Campaigns |
| CRT-24 | /c/wallet?tab=shop | Wallet, tab Shop sales |
| CRT-25 | /c/profile | Profile editor |
| CRT-26 | /c/portfolio | Portfolio manager |
| CRT-27 | /c/onboarding | Onboarding assignment |
| CRT-28 | /c/notifications | Notifications and preferences |
| CRT-29 | /onboard/creator | Creator onboarding form (first login) |
| CRT-30 | /support | My support requests (creator) |
| CRT-31 | /c/shop/purchases | Your purchases (Shop) |
| CRT-32 | /c/opps?saved=1 | Saved opportunities |
| CRT-33 | /c/stats | My stats (work record and content results, 16.7) |

### 4.5 Staff console navigation

**v1.7:** the staff console now lives at `/admin/*` with a persistent left rail of 7 domains and 31 views, including Content and translations (25.8), Shipping desk, Under-18 blocklist, Ledger and reconciliation, Budgets and managed funds, Invoices, Payouts and approvals, Chargebacks and webhooks, and AI review. The authoritative list is Back Office spec B.2.2; old `/a/*` paths redirect (B.2.3). The grouping below is kept as the summary of what each area contains; items a staff role can't use are hidden.

| Section | Tabs |
|---|---|
| Overview | Overview · Analytics |
| Marketplace | Campaigns · Creators · Brands · Accounts |
| Money | Payments (incl. Manual payouts) · Disputes |
| Quality | Deliverables · Trust and safety · Community |
| Support | Support queue · Messages · Help articles |
| Growth | Creator growth · Brief Qualifier · Academy and Shop |

The avatar menu holds Staff accounts (Super admin), Configuration (Super admin, Finance), Audit log, Policies and Log out.

| Screen ID | Path | Screen |
|---|---|---|
| STF-01 | /admin | Overview and KPI cards |
| STF-02 | /admin/campaigns | All campaigns, filters, risk flags |
| STF-03 | /admin/campaigns/:id | Campaign management (matches, notes, statuses, payments) |
| STF-04 | /admin/creators | Creator approvals and list |
| STF-05 | /admin/brands | Brands and workspaces |
| STF-06 | /admin/finance/payments | Payments and payouts |
| STF-07 | /admin/deliverables | Deliverable moderation |
| STF-08 | /admin/disputes | Disputes and cancellation requests |
| STF-09 | /admin/analytics | Analytics |
| STF-10 | /admin/accounts | Accounts, organizations, delegations, "View as" |
| STF-11 | /admin/safety | Trust and safety |
| STF-12 | /admin/support | Support queue and ticket detail |
| STF-13 | /admin/growth | Challenge reviews, shared creator goals |
| STF-14 | /admin/community | Community moderation |
| STF-15 | /admin/qualifier | Brief Qualifier: review, rules, records, insights, data protection |
| STF-16 | /admin/shop | Academy and Shop |
| STF-17 | /admin/help-cms | Help article editor |
| STF-18 | /admin/staff | Staff accounts and roles |
| STF-19 | /admin/audit-log | Audit log |
| STF-20 | /admin/messages | Thread oversight and joining |
| STF-21 | /admin/config | Configuration: currencies, fees, commission, option lists, limits |
| ACC-01 | /account | Account settings (all users): name, email, password, two-step verification and recovery codes, sessions and devices, notification preferences link, data export, delete account, "I work at an agency" (brand users) |

### 4.6 Global UI elements

| ID | Element | Behaviour |
|---|---|---|
| UI-001 | Toasts | Short confirmations at the bottom centre, auto-hide after 4 seconds, announced to screen readers. |
| UI-002 | Modals | Focus-trapped, close with Escape and a Close button, return focus to the trigger. |
| UI-003 | Status pills | One colour family per status group (Part 25). Always with text, never colour alone. |
| UI-004 | Empty states | Every list has an empty state with one sentence and one action. |
| UI-005 | Loading | Skeletons for lists; button spinners for actions; never block the whole screen. |
| UI-006 | Errors | Inline field errors under the field, plus a summary at the top of long forms. Network errors show "Something went wrong. Try again." with a retry. |
| UI-007 | Confirmation dialogs | Required before any money action, deletion, removal, revocation or cancellation. Money dialogs show workspace, campaign, creator (short name), payer, amount and "No card is charged until you confirm" (or the real equivalent once live). |
| UI-008 | Unsaved changes | Leaving a form with unsaved changes asks "Leave without saving?" |
| UI-009 | Pagination | Lists over 25 items paginate (25 per page) or load more on scroll for feeds. |
| UI-010 | Search | Debounced 300 ms; results highlight matching words. |
| UI-011 | Menus and section tabs | Gear and avatar menus are small panels anchored to their icon (NAV-004). Section tabs are a pill row under the top bar, scrollable sideways on small screens, with the active tab in white. |

---

## 5. Accounts, sign-up, login, workspaces, invitations and agencies

### 5.1 Sign-up

| ID | Requirement |
|---|---|
| ACC-001 | Sign-up form fields: role (I'm a brand / I'm an agency / I'm a creator, required), full name (required, 2–80 characters), email (required, valid, unique), password (required, minimum 12 characters, must not appear in a known-breached list), terms checkbox (required, links to Terms and Privacy). |
| ACC-002 | Validation errors appear inline. A duplicate email shows "An account with this email already exists. Log in or reset your password." without confirming whether the account is a brand or creator. |
| ACC-003 | On submit, the account is created as **unverified**, a verification email is sent (N-ACC-01), and the user continues to onboarding. Unverified accounts can complete onboarding and browse, but cannot publish a campaign, fund, apply, accept, upload deliverables or message until verified. A banner shows "Check your inbox to verify your email" with "Resend email" (rate limit: one per minute, five per day). |
| ACC-004 | Verification links expire after 48 hours. Expired links show a page with "Send a new link". |
| ACC-005 | Sign-up through an invitation link pre-fills and locks the email, skips role choice (brand user), and skips brand onboarding (they join the existing workspace). |
| ACC-006 | **(v2.1, D-53)** Google and LinkedIn sign-in MUST be available at launch for brand, agency and creator accounts. The same verified email links to the same account; the person still chooses the account type on first sign-in; Terms and (creators) 18+ are ticked by the person; staff accounts MUST NOT use social login (Back Office BKO-001). |
| ACC-007 | Sign-up captures country (from IP, editable in onboarding) and time zone (from the browser). Blocked regions are refused (GLB-005). |
| ACC-008 | Bot protection on sign-up, login and password reset (invisible challenge). |

### 5.2 Login, sessions and passwords

| ID | Requirement |
|---|---|
| ACC-010 | Login with email and password. Errors never say which of the two is wrong: "That email and password don't match." |
| ACC-011 | After 5 failed attempts in 15 minutes, the account is locked for 15 minutes and an email is sent (N-ACC-04). |
| ACC-012 | Sessions last 30 days on "Keep me signed in", otherwise until the browser closes. Staff sessions last 8 hours, end after 45 minutes idle, and always require two-step verification (Back Office BKO-003). |
| ACC-013 | Two-step verification (authenticator app) is available to all users and **mandatory for staff, workspace Owners and agency payers** (anyone who can move money). Enforced at next login after the role is granted. |
| ACC-014 | Forgot password sends a reset link valid for 1 hour (N-ACC-03). The confirmation page always says "If an account exists for that email, we've sent a link", whether it exists or not. |
| ACC-015 | Changing password, email or two-step settings sends a security email to the old address (N-ACC-05). Email changes require verifying the new address before switching. |
| ACC-016 | Account menu shows: name, email, current role and workspace, Profile/Account settings, Notification preferences, Log out. |
| ACC-017 | After login, users land on: brand user with one workspace → that workspace's dashboard for their role; several workspaces → the last used workspace; agency user with no workspace → agency portfolio or agency billing (payer); creator → creator dashboard (or onboarding if incomplete); staff → staff overview. A `next` parameter returns the user to the page they tried to open. |

### 5.3 Brand onboarding (first workspace)

Shown once after a brand sign-up.

| Field | Rules |
|---|---|
| Company name | Required, 2–80 characters |
| Website URL | Optional, valid domain (scheme optional) |
| Industry | Required, from Appendix A.3 |
| Company stage | Required, from Appendix A.4 |
| Primary contact name | Required, defaults to the account name |
| Contact email | Required, defaults to the account email |
| Country | Required, from the full country list |
| Time zone | Required, defaults from browser |
| Billing currency | Required, defaults from country (CUR-002) |
| Brand description | Optional, up to 500 characters |
| Product or service | Optional, up to 120 characters |
| Target audience | Optional, up to 300 characters |
| Primary marketing objective | Required, from Appendix A.1 |
| Typical content budget | Required: Under 500 / 500–2,000 / 2,000–5,000 / 5,000+ per month (in the billing currency) |
| Brand social links | Optional: Instagram, TikTok, LinkedIn (each a URL) |

| ID | Requirement |
|---|---|
| ONB-001 | Submitting creates the workspace, makes the user its **Owner**, and opens the **brand dashboard** (not the campaign wizard). Toast: "Welcome to Dynamisia. Your dashboard is ready." |
| ONB-002 | The dashboard shows the "Complete your brand profile" card (6.1.4) and the "Set your goals and KPIs" card until completed. |
| ONB-003 | A welcome email is sent (N-ACC-06) with three next steps: complete the brand profile, set goals, launch the first campaign or use the Brief Qualifier. |
| ONB-004 | The new workspace is visible to Operations staff in the Brands list with a "New" badge for 7 days. |

### 5.4 Creator onboarding

> **v2.1 (D-07 to D-09, D-52):** social profiles required and private; usage rights priced from one 12-month price per right with 3 months (×0.6), 6 months (×0.8) and perpetual (×1.5) filled in and editable; sign-up → verify email → onboarding form → dashboard; Terms and 18+ start unticked.

Shown once after a creator sign-up. Mobile-first single page with sections.

| Field | Rules |
|---|---|
| Creator display name | Required (first name + surname collected as legal name separately; brands see first name + initial) |
| Legal first name, legal surname | Required, private |
| Profile photo | Optional at onboarding, required before approval; JPG/PNG/WebP, max 10 MB, cropped square |
| Country, city | Required |
| Languages | Required, at least one; optional dialects or accents |
| Age range | Optional: 18–24, 25–34, 35–44, 45–54, 55+. Creators must confirm they are 18 or older (required checkbox). |
| Gender identity, other demographic fields | Optional, opt-in, used only as filters a brand can apply when the creator opted in |
| Niches | Required, 1–5 from Appendix A.9 |
| Content formats | Required, at least one from Appendix A.2 |
| Capabilities | Optional, from Appendix A.10, plus "Other" free text |
| Equipment | Optional, from Appendix A.11 |
| Creator styles | Optional, from Appendix A.12 |
| Raw footage available | Yes/No |
| SaaS or app demo experience | Yes/No |
| Physical product experience | Yes/No |
| Typical turnaround | Required: 2, 3, 5, 7, 10, 14 days |
| Starting fee | Required: what the creator wants to receive per video brief after the commission, in their chosen currency (shown to brands converted to campaign currency, with "receives") |
| Usage-rights terms | Required before the first match (v1.7, completed in v1.8 and v1.9, BR-15). Shown as a table: one row per right (organic social, paid social, website, email, raw footage, exclusivity) with an "I offer this" switch, the longest term the creator accepts (3, 6, 12 months, perpetual) and a fee for each term up to that limit. Fees are entered in the creator's chosen currency (the same as the starting fee) and converted for each campaign (11.1). One mode for all jobs: "Included in my fee" or "Added on top of the budget". A right switched on without a fee shows **"Rights fee to agree"**: the creator gets a prompt to add it, and Dynamisia can't approve a match that needs that right until it's filled. Brands see these terms on the creator's profile and the exact fee for their campaign at the match. |
| Language and display currency | Defaults from the browser and country; editable in Account settings (LNG-001, CUR-004). |
| Availability | Available / Limited / Not available |
| Portfolio use | Required choice: "Flexible: I can accept jobs where the work can't be shown in my portfolio" (default) or "Portfolio use required: I only take jobs I can show in my portfolio". Explains: "If you require portfolio use, you won't see or be matched to campaigns where the brand doesn't allow it." (RGT-003) |
| Portfolio samples | At least one required before approval: uploaded video (max 500 MB, MP4/MOV/WebM) or image; hosted on Dynamisia only |
| Social profiles | Required (v1.7): at least one, and every account the creator holds on supported platforms (Instagram, TikTok, YouTube, LinkedIn, Snapchat, X, Facebook, Pinterest, other), plus a website if any. Private: visible only to the creator and Dynamisia staff, used for review and matching; never shown to brands. |
| Shipping address | Optional, private; required before accepting a job that ships a product. Seen only by Dynamisia staff, never by brands (BR-16). |

| ID | Requirement |
|---|---|
| ONB-010 | Profile copy states clearly: "Audience size isn't what we look at. Brands choose you for your work." |
| ONB-011 | After saving, the creator lands on the dashboard. Profile status is **Pending review** if a photo and at least one portfolio sample exist, otherwise **Incomplete** with a checklist "Add a photo and one sample to send your profile for review" (23.6). The onboarding assignment card (8.4) shows either way. |
| ONB-012 | Creator welcome email (N-CRT-01). |

### 5.5 Workspaces

| ID | Requirement |
|---|---|
| WSP-001 | A brand user with access to several workspaces sees a workspace switcher in the top bar listing each workspace with the user's role there ("Loopwise · Owner"). Switching reloads the dashboard of that workspace. |
| WSP-002 | Every page, export and notification is scoped to the active workspace. Data from different workspaces never mixes in one view, except the agency portfolio (which lists only clients the user can access, each computed with that role's scope). |
| WSP-003 | Owners can create an additional workspace from the account menu ("Create another brand workspace"), which runs brand onboarding again. |
| WSP-004 | Archive: Owner only; blocked while any milestone is funded but not released or refunded, or any dispute or cancellation request is open. Archived workspaces are read-only and hidden from switchers; Owners can restore within 90 days. |
| WSP-005 | Deletion request: Owner only; same blockers; creates a staff task for Operations and Finance; completed within 30 days in line with retention rules (Part 26). |

### 5.6 Members and invitations

| ID | Requirement |
|---|---|
| MEM-001 | People and access lists every membership: person (name, email), role, access via (Direct or agency name), scope (all campaigns / listed campaigns / assigned submissions / number of shared items), status (Active, Agency proposal, No access). |
| MEM-002 | Invite form (sends N-WSP-01): email (required), role (required), campaigns (Managers; empty = all), review assignment (Reviewers; select a submission). |
| MEM-003 | Invitations expire after **7 days**. List shows email, role, sent date, expiry, status (Pending, Accepted, Expired, Revoked), actions Resend (resets 7 days) and Revoke. |
| MEM-004 | Accepting an invitation: existing account → added immediately; no account → sign-up with email locked. The inviter receives N-WSP-02. |
| MEM-005 | A workspace keeps one or two active Owners. The last Owner cannot leave, be removed or be downgraded; the UI shows "Last Owner. Add another Owner first". Inviting a third Owner is blocked: "A workspace can have at most two Owners". |
| MEM-006 | Role changes take effect immediately and are logged; the person receives N-WSP-03. |
| MEM-007 | Removing a member ends access immediately and notifies them (N-WSP-04). Their past actions stay in the audit log and their messages keep their name. |
| MEM-008 | Owners can see the workspace audit log on People and access (latest 100 events, filter by person, action type, date; export CSV). |

### 5.7 Agency delegation

| ID | Requirement |
|---|---|
| AGD-001 | An agency organization has a name, admins, payers and members. Agencies sign up on their own with "I'm an agency" (DEC-10, 5.7a), or are created by Operations staff. An existing brand user can also create an agency from account settings ("I work at an agency"). |
| AGD-002 | A brand Owner connects an agency from People and access by entering the agency admin's email. The agency admin receives N-AGY-01 and must accept. |
| AGD-003 | Each delegation has: **role ceiling** (Campaign Manager, Content Reviewer or Viewer), **assignments need my approval** (yes/no), status (Pending, Active, Revoked), created date. |
| AGD-004 | Agency admins assign their staff to a client with a role up to the ceiling. If approval is required, the assignment appears to the brand Owner as an **Agency proposal** with Approve and Decline (N-WSP-05). |
| AGD-005 | Lowering the ceiling pauses any agency membership above the new ceiling (shown as "No access"). Raising it again restores them. |
| AGD-006 | Revoking a delegation removes agency access immediately (ACL-005). Campaigns, files, records and amounts owed stay in place (BR-12). Agency staff receive N-AGY-02. Owners can grant access again later. |
| AGD-007 | Agencies never see the brand's invoices, Finance data or other agencies. Brands never see the agency's margins, internal notes or agency invoices. |
| AGD-008a | Delegations created from a brand Owner's side (AGD-002) and connections requested from the agency side (AGS-003) produce the same delegation record and follow the same rules. |
| AGD-008 | Campaign payer: when a campaign is created by an agency member in a client workspace, the payer defaults to **the agency**; when created by a direct member, to **the brand**. The Owner (brand-paid) or agency admin (agency-paid) can change the payer only before the first milestone is funded. |

### 5.7a Agency self-serve sign-up and client brands (DEC-10)

Agencies sign up on their own, then build their own list of client brands inside the agency dashboard. Each client brand is a separate workspace (a separate "tenant"): its campaigns, files, creators, messages, payments and people never mix with another client's.

**Agency onboarding** (shown once after an agency sign-up):

| Field | Rules |
|---|---|
| Agency name | Required, 2–80 characters |
| Website | Optional, valid domain |
| Country, time zone | Required |
| Agency billing currency | Required (CUR-001 list); used for agency-level reports and the agency's invoice summaries. Each campaign is still charged in its workspace currency (CUR-003); any conversion is done by the agency's card issuer or bank. Agency-managed workspaces created by the agency default to this currency. |
| Team size | Required: 1–5 / 6–20 / 21–50 / 51+ |
| Services | Optional, multiple: UGC production, Paid social, Social media management, Performance marketing, Branding, Full-service, Other |
| Primary contact name and email | Required, default from the account |
| Typical number of client brands | Optional: 1–3 / 4–10 / 11+ |

| ID | Requirement |
|---|---|
| AGS-001 | Submitting creates the agency organization and makes the user its **Agency admin** and **Agency payer** (two-step verification is required before the first payment, ACC-013). The admin lands on the agency **Clients** dashboard (AGY-01) with the empty state "Add your first client brand". Welcome email N-AGY-03. |
| AGS-002 | Self-serve agencies appear in the staff Brands and Accounts lists with a "New agency" badge (N-STF-14). Operations can mark an agency **Verified** (badge visible to brands and creators on agency-run campaigns) or flag/suspend it. Unverified agencies can do everything except exceed 5 client workspaces (configurable) until verified. |
| AGS-003 | **Add a client brand**, two ways: (1) **Create a client workspace**: the agency fills the brand onboarding fields (5.3) for the client; (2) **Connect an existing workspace**: the agency enters the email of the brand's Owner; the Owner receives a connection request (N-AGY-06) and accepts or declines (N-AGY-07). Accepting means choosing the role ceiling and whether assignments need approval (AGD-003). |
| AGS-004 | **Agency-managed workspaces** (created by the agency): ownership status "Managed by [Agency]". There is no brand Owner yet; the Agency admin holds Owner-level rights in that workspace except deleting it and changing its billing currency after campaigns exist. The workspace header shows "Managed by [Agency]" to the agency team. Payer is always the agency while there is no brand Owner: brand-paid is unavailable ("Brand payment needs a brand Owner. Invite one first."). Agency staff assignments here are direct, with no proposals. |
| AGS-005 | **Invite the brand to join or take ownership** (optional, from the client page): the agency invites a person at the brand by email (N-AGY-04) as either **Owner** (takes ownership) or another role (Campaign Manager, Content Reviewer, Finance, Viewer). While an Owner invitation is pending, the ownership status is **Claim pending**; it returns to Managed if the invitation expires or is revoked. When a brand person accepts Owner, the workspace becomes "Brand-owned, connected to [Agency]": the new Owner sets the agency's role ceiling (default Campaign Manager) and approval setting; existing campaigns, files, payers and amounts owed stay as they are (BR-12). The agency is told (N-AGY-05). |
| AGS-006 | **Roles per client**: in each client the Agency admin assigns agency staff with a role (Campaign Manager, Content Reviewer, Viewer; plus Finance in agency-managed workspaces) and a scope (all campaigns or listed campaigns). In brand-owned workspaces assignments respect the ceiling and approval setting (AGD-004). The same person can hold different roles in different clients ("Manager at Loopwise, Reviewer at Brightjar"). |
| AGS-007 | **Agency dashboard (Clients)**: one card per client with logo, name, ownership status (Managed by us / Brand-owned / Connection pending / Claim pending), the user's role there, active campaigns, items needing action, spend this month (agency-paid only, admin and payer only), and Open. Filters: ownership status, needs action, assigned to me. Totals across clients only include clients the user can access (WSP-002, ACL-006). |
| AGS-008 | **Client page** (AGY-05): client details, ownership status, agency team assigned with roles and scopes (add, change, remove), brand-side people (read-only for brand-owned workspaces), payer default, actions: Invite brand people, Open workspace, Disconnect (brand-owned) or Archive (agency-managed, blocked while money is in flight, WSP-004). |
| AGS-009 | **Disconnecting**: the agency or the brand Owner can end the connection; agency access ends at once (ACL-005) and both sides get N-AGY-07. Agency-paid campaigns in progress keep the agency as payer until completed or cancelled. An agency-managed workspace with no brand Owner can't be disconnected; it can be archived or handed over by inviting an Owner first. |
| AGS-010 | Agencies never see other agencies, brands they aren't connected to, or brand Finance data in brand-owned workspaces; brands never see the agency's margins, internal notes or agency invoices (AGD-007). |
| AGS-011 | Agency members are invited from Agency team (AGY-02) by email with an agency role (Admin, Payer, Member). Invitations expire after 7 days (MEM-003 rules). |

### 5.8 Account deletion and data export (users)

| ID | Requirement |
|---|---|
| ACC-030 | Any user can request their data export from account settings; a downloadable archive (JSON plus files list) is emailed within 7 days (N-ACC-08). |
| ACC-031 | Account deletion: blocked while the user is the last Owner of a workspace, an agency payer with unpaid agency-paid milestones, or a creator with jobs not yet paid or cancelled. Otherwise the account is deactivated at once and personal data is deleted or anonymized within 30 days, except records kept for legal, tax and dispute reasons (Part 26). |

---

## 6. Brand workspace

> **v2.1 (D-63, D-65):** new campaigns wait for Dynamisia acceptance (pilot) with the status "Pending Dynamisia review"; brand Insights can show cards "From the Dynamisia team" (insights, tips, campaign reports).

> **v2.1 (D-32 to D-42):** see 0.10.4 for the brand Overview, wizard, Qualifier, campaign page, review and approval, Find creators, assets, shipping, payments, billing, Insights, Goals and Settings rules.

### 6.1 Brand dashboard (Owner and Campaign Manager)

| Region | Content |
|---|---|
| Header | "Good morning/afternoon/evening, [first name]" (by viewer's local time), one line: "[n] things need you today." or "Nothing needs you right now.", primary button "Launch a campaign" |
| Profile card | "Complete your brand profile" with a 7-item checklist and progress ring (6.1.4). Hidden when complete. |
| Goals card | "Your objectives": top three objectives with SMART badges, status and progress bar; or "Set your goals and KPIs" when none (6.3). |
| KPI row | Active campaigns; Assets awaiting approval (with "Review now"); Monthly budget allocated (bar vs monthly content budget); Payment held pending approval (total) |
| Needs you | List of next actions across campaigns (approve, fund, select, reply), each with campaign, due date and a button |
| This week | Calendar items in the next 7 days |
| Messages | Latest three creator messages in scope |
| Suggested creators | For the first open campaign not fully staffed: top three by match score with "View" and "Invite"  Pilot (BR-18): the number isn't shown; lists may still be ordered by it, and staff-approved matches show "Matched by Dynamisia". |
| Notifications | Latest three |

Campaign Managers see only campaigns in their scope (ACL rules).

#### 6.1.4 Brand profile checklist

Items: Website; Social links (at least one); Brand description; What makes you different; Tone of voice; Brand guidelines text or at least one brand file; Logo. Each item ticks automatically when filled. Card text: "Creators and Dyna use it in every brief. [x] of 7 done." Buttons: "Open brand profile", and "Launch your first campaign" when the workspace has no campaigns.

### 6.2 Brand profile (BRD-26)

Sections, saved with one "Save brand profile" button (files save on upload):

**Identity** (Owner edits; Manager read-only): brand name, website, industry, main product or service, brand description, logo (from Brand files).
**Social links** (Owner edits): Instagram, TikTok, LinkedIn, YouTube, Other link. URLs validated; stored as entered.
**Positioning and voice** (Owner and Manager edit): target audience, what makes you different (value proposition), tone of voice, claims you can back up or things to avoid (Dyna only uses claims listed here or in a campaign), brand guidelines for creators.
**Brand files** (Owner and Manager): upload logo, brand guidelines, product images, past ads or examples, other. Each file: name, type, size, date, who added it, Remove. Allowed: images (JPG, PNG, WebP), PDF, MP4/MOV, ZIP; max 200 MB per file, 5 GB per workspace. Uploading a file of type Logo sets the logo. SVG files are not accepted anywhere on the platform, because they can carry scripts (DEC-13); the upload shows "SVG files aren't accepted. Upload your logo as a PNG (transparent background works best) or WebP." Visibility note: "Visible to your workspace and the Dynamisia team. Attach files to a campaign brief to share them with the creators you select."
**Archive or delete this workspace** (Owner): see WSP-004/005.

Header tag: "[x] of 7 complete". Every save writes an audit event.

### 6.3 Goals and KPIs (BRD-27)

Purpose: capture the brand's positioning, SMART objectives, KPIs and planned initiatives so Dyna and the team can shape briefs and matching. Disclaimer at the top: "Dynamisia delivers the agreed creative assets. Business KPIs such as sign-ups or cost per lead are tracked and shared by your team; Dynamisia doesn't guarantee them. KPIs marked 'Dynamisia, automatic' come from your campaigns here, and KPIs marked 'From your content results' come from the results you add (12.3)."

#### 6.3.1 Positioning

Six fields build a live statement: "For [audience] who [need], [brand] is the [category] that [benefit]. Unlike [alternative], [brand] [what makes you different]." Audience and difference default from the brand profile. Save with "Save positioning".

#### 6.3.2 SMART objectives

Form fields:

| Field | Letter | Rules |
|---|---|---|
| What do you want to achieve? | S | Required, 12–200 characters |
| KPI | M | Text with suggestions from the KPI list |
| Baseline | M | Number |
| Target | M | Number |
| Unit | M | Text (for example sign-ups, €, %) |
| How will you get there? | A | Text, up to 300 |
| Why does it matter to the business? | R | Text, up to 300 |
| Deadline | T | Date, must be in the future when created |
| Owner | | Optional person name |

Rules:

| ID | Requirement |
|---|---|
| GOL-001 | SMART check per letter: S = specific text at least 12 characters; M = KPI, baseline and target present; A, R = text present; T = deadline present. Shown as five badges that light up. Saving shows "Saved. This objective is SMART" or "Saved. Still missing: Achievable, Relevant". Incomplete objectives can be saved. |
| GOL-002 | Each objective card shows: progress ring, title, SMART badges, status, owner, KPI, baseline → target and unit, "Current (shared by your team)" editable number, deadline, a one-line summary ("[Specific] by [date]: [kpi] from [baseline] to [target]. How: [...]. Why: [...]."), linked initiatives, Edit, Delete, "Current value updated [date]". |
| GOL-003 | Progress = (current − baseline) ÷ (target − baseline), clamped 0–100%. Works for decreasing targets (cost per trial 38 → 28). No progress when any value is missing ("No data yet"). |
| GOL-004 | Status: Achieved (progress 100%); On track (progress + 10 ≥ % of time elapsed between creation and deadline); Behind plan (otherwise); No data yet. Status is derived from numbers the brand shared and labelled as such. |
| GOL-005 | Saving an objective whose KPI isn't in the KPI list adds it to the list. |
| GOL-006 | Reminder: if a current value hasn't been updated for 30 days, the objective owner (or all Owners) receive N-BRD-12 "Update your objective numbers". |

#### 6.3.3 KPIs you track

Table: KPI name, unit, source (free text, for example "Meta Ads Manager"; or "Dynamisia, automatic"), how often (Weekly, Monthly, Quarterly), current value (editable unless automatic), Remove. Automatic KPIs provided by Dynamisia: **Approved assets in the last 31 days**, **Version approval rate** (approved versions ÷ decided versions). KPIs from content results (12.3, source "From your content results"): **Median views per organic post**, **Hook rate** (3-second view rate), **Engagement rate**, **Paid CTR**, **CPA**; their current value updates when results are added. Updating a KPI current value updates objectives using that KPI.

#### 6.3.4 What you plan to implement (initiatives)

Table: initiative name, content needed, supports (objective), when (free text), status (Planned, In progress, Done), actions: Create campaign / Open campaign, Remove.

"Create campaign" opens the wizard at step 2 prefilled: title = initiative name; objective inferred (hook/paid/cost/CTR → "Hook variations for paid ads"; testimonial → "Founder-style testimonial"; raw/b-roll/library → "Raw footage for in-house editing"; otherwise the workspace default); audience from positioning; idea = content needed + objective summary + key benefit; notes = objective, KPI ("tracked by the brand"), tone. The initiative becomes In progress and, after publishing, links to the campaign.

#### 6.3.5 Connections

- The Brief Qualifier reads the first objective and KPI names into its goal and KPI fields; when the page is empty, Qualifier answers create a first objective and KPIs.
- Staff see objectives and positioning on Qualifier reviews and on the staff campaign page.
- Dyna's brief drafting receives positioning, the linked objective and tone as context.

### 6.4 Company and billing settings (BRD-25, Owner)

Sections: **Company** (brand or company name, industry, company size 1–10 / 11–50 / 51–200 / 201–1,000 / 1,000+, country, primary contact, email, brand description); **Billing** (legal company name, billing address, VAT or tax ID with validation where the payment provider supports it, billing currency (CUR-002), billing contact email, monthly content budget); **Campaign defaults** (default objective, default product, default target audience, default usage-rights duration, default approval workflow: Single approver / Two-step: reviewer then approver / Dynamisia pre-check, then brand approval); **Notifications** (link to preferences); **Integrations** (Coming later, disabled buttons). Header note links to Brand profile for website, socials, tone and files.

### 6.5 Insights (BRD-23, Owner)

Content-operations objectives with targets editable by the Owner: produce [n] assets this month, generate [n] hook variations, test [n] creator styles, build a raw-footage library (10 clips), testing cadence (recurring campaigns), clearer demos. KPI cards: delivered assets, approval rate, average turnaround, creator response rate, brief completion rate, content ready to use, awaiting review, asset production (31 days). Private creator feedback list. Formats commissioned chart. **Content results block** (12.3, RES-006): published assets, results reporting at 7 and 30 days, medians of views, hook rate, completion, watch time and engagement (organic) and CTR, CPM, cost per click, CPA and ROAS (paid), compared by format, hook, creator, objective, platform and placement, with the best and weakest assets. Disclaimer: "Results are the numbers your team adds. Dynamisia doesn't promise views, engagement, sales or ad performance, and payment never depends on them."

### 6.6 Budget and payments (BRD-21, Owner) and Billing (BRD-22, Owner and Finance)

Budget and payments: per campaign table (campaign, status, budget × creators, brand fee, total cost, funded to date, released, next funding step) and a payment history list. Billing: KPIs (spend this month, funded to date, released to creators, brand fees), campaign milestones table, invoices table (number, date, campaign, item, amount, Download invoice), billing contact, Export monthly spend CSV and PDF. Agency-paid campaigns are excluded with a note.

---

## 7. Campaigns

### 7.1 Campaign wizard (BRD-03)

Seven steps shown as a clickable step bar: 1 Basics, 2 Objective and audience, 3 Content, 4 Creators, 5 Budget and rights, 6 Brief, 7 Review and publish. Users can move between steps freely; validation blocks only publishing. The right column shows a "Missing campaign details" card listing what's still needed, each item linking to its step, plus a rotating tip.

The draft autosaves every 10 seconds and on step change (WIZ-002). "Save draft" saves explicitly and shows a toast. Drafts appear in the campaign list with status Draft.

When a brand starts a new campaign with no draft and the workspace is new, step 1 shows the **Brief Qualifier card**: "Not sure where to start? Answer a few questions first." with "Start the Qualifier".

#### Step 1: Basics

| Field | Rules |
|---|---|
| Campaign title | Required to publish, 4–90 characters |
| Company | Prefilled from workspace, editable |
| Product or service | Required to publish, up to 120 characters |
| Website URL | Prefilled from brand profile |
| Industry | From Appendix A.3, prefilled |

#### Step 2: Objective and audience

| Field | Rules |
|---|---|
| Campaign objective | Required, single choice (Appendix A.1), prefilled with the workspace default |
| Target audience | Required to publish, at least 12 characters |
| Rough idea | Required to publish ("Dyna can draft from this, if you want"), up to 2,000 characters |
| Claims you can back up, or things to avoid | Optional, up to 1,000 characters. Hint: "Dyna drafts only use product claims you list here." |
| Linked objective | Optional: choose one of the brand's SMART objectives (6.3). Its summary is passed to Dyna. |

#### Step 3: Content

| Field | Rules |
|---|---|
| Suggested formats card | Shows formats typical for the chosen objective (Appendix A.13) with "Add suggested formats" |
| Content formats | Required, at least one, multiple choice grouped (Appendix A.2) |
| Platforms | Multiple: TikTok, Instagram Reels, Meta ads, YouTube Shorts, Website, LinkedIn |
| Assets per creator | Required, 1–20 |
| Video length | Required (2.5) |
| Delivery format | Required: Raw footage only / Lightly edited video / Fully edited video / Both raw and edited |
| Delivery deadline | Required, date at least 3 days from today |
| Delivery schedule | One-time delivery, or Recurring delivery: frequency (Weekly, Every 2 weeks, Monthly, Custom every N days 3–90), first delivery date, ends after N cycles (2–10 for pay-per-campaign; up to 24 with a Dynamisia managed fund, DEC-36) or on an end date, brand review window per cycle (72 hours), creator revision window (1–7 days, default 3) |
| Product shipping | No / Yes, Dynamisia ships the product (BR-16). If yes: product description, pickup address or fulfilment instructions, quantity, declared value, whether it must come back, and "Start the deadline when the product arrives" with a production window in days. The creator's address is required before they confirm and is seen only by Dynamisia staff. The shipping cost is quoted by Dynamisia after the creator confirms and paid with the 2/3 payment. |

#### Step 4: Creators

| Field | Rules |
|---|---|
| Target niche | Required to publish, one from Appendix A.9. Creators are matched only within this niche, a niche Dynamisia lists as equivalent, or through a Dyna recommendation the creator acted on (BR-18). |
| Number of creators | Required, 1–20 |
| How should we find creators? | Open for applications / Invite-only / Managed match by Dynamisia |
| Creator language | Required, at least one (Appendix A.6) |
| Dialect or regional accent | Optional (Appendix A.7) |
| Creator location | Optional countries (empty = worldwide); optional city and radius for local campaigns |
| Required capabilities | Optional (Appendix A.10) plus "Other" which requires a description |
| Creator social channels | "Delivered to the brand only" (default) / "Creator social profile required" (profiles reviewed by Dynamisia for matching, never shown to the brand) / "Creator posts on their channel" (choose platforms, posts per creator 1–10, agreed posting expectations text; the brand receives the published-post link as the result). Note: "Most UGC is delivered to the brand only. No audience size is required either way." |
| Required equipment | Optional (Appendix A.11) |
| Demographic preferences | Optional free text; only matches creators who opted in to share those fields |

#### Step 5: Budget and rights

| Field | Rules |
|---|---|
| Budget per creator | Required, in the workspace currency, within CUR-007 limits. Hint: "Covers production. Each creator's usage-rights fee for the rights you choose is shown before you select them: some creators include it in the budget, others add it on top (BR-15)." |
| Included revision rounds | 0, 1, 2 or 3 (default 1, from the workspace default if set) |
| Usage rights | Multiple: Organic social only; Organic + paid social ads; Website / landing pages; Email marketing; Raw footage rights included; Exclusivity requested (with hints, Appendix A.8) |
| Usage term | 3 months, 6 months, 12 months, Perpetual |
| Raw rights rule | When the delivery format includes raw footage (Raw only, or Both), "Raw footage rights included" is selected automatically and locked: "Raw footage is part of the delivery, so raw rights are included." |
| Review and revision windows | Under "Advanced": brand review window fixed at 72 hours for one-time and recurring campaigns (set by Dynamisia) and creator revision window 1–7 days (default 3). For one-time and recurring campaigns. |
| Portfolio use | Required choice: **Creators may show this work in their portfolio** (default) or **No portfolio use (required)**. Choosing "No portfolio use" makes it a non-negotiable condition of the campaign: creators who accept the job must accept it, and creators who require portfolio use are not matched (RGT-003 to RGT-007). Hint: "Choose No portfolio use only if the work must stay private, for example an unreleased product." |
| Additional instructions | Optional, up to 2,000 characters |

Displays on this step:

- **Fee breakdown** for one creator and in total: budget per creator × number of creators, brand fee (once per campaign), "You pay", and "Each creator receives after the 15% commission". For recurring campaigns: per cycle and total planned commitment, with "Protected funding applies to each cycle on its own. Nothing is charged automatically for future cycles, and approving one cycle doesn't approve the next."
- **Usage-rights fees** (v1.7): "Each creator sets their own fee for the rights you choose. You'll see it before you select anyone; fees added on top are paid with the final 1/3."
- **Shipping** (if chosen): "Dynamisia quotes the shipping cost after the creator confirms; it's paid with the 2/3 payment."
- **Value split** (informational guidance only; the amount actually agreed is each creator's own usage-rights fee, BR-15; shown to brand and creator): production versus rights. Rights share = budget × (paid 15% + website 5% + email 3% + raw 5%) × term factor (3 months 0.6, 6 months 0.8, 12 months 1.0, Perpetual 1.5); exclusivity = 10% of budget when requested; production = the rest. Finance can edit these percentages (configuration).
- **Protected milestone funding explainer** for one creator: three steps with cumulative amounts (1/3, 2/3, 3/3).
- Dyna card: "Pricing, rights and funding in plain language".

#### Step 6: Brief (Dyna brief assistant)

See 15.2 for AI behaviour. The step shows:

- Disclaimer (always visible): "Dyna drafts are a starting point. Brands are responsible for verifying factual claims, legal requirements, advertising compliance, and product accuracy before publishing a brief."
- Buttons: "Draft with Dyna" (whole brief), "Skip and write it myself".
- Brief sections, each editable in place and each with "Redraft this section": Campaign angle; Target audience summary; Main audience pain point; Product value proposition; Recommended video format; Tone of voice; Hook options (3–5); Video concept; Full draft script; Shot list; B-roll suggestions; On-screen text suggestions; CTA options; Delivery checklist; "Do not say" and compliance notes.
- "Copy brief" and "Download as PDF".
- A label on each section: "Drafted by Dyna", "Edited by you" or "Written by you".

#### Step 7: Review and publish

- Summary of every step with Edit links.
- Rights summary in plain language (the same text creators see).
- Fee table and funding explainer.
- Missing details list; Publish is disabled until it's empty.
- Publish button: payer → "Publish and fund 1/3 ([amount])"; non-payer (Manager, agency member when the agency pays) → "Publish and request 1/3 funding".

### 7.2 Publishing rules

| ID | Requirement |
|---|---|
| CMP-001 | Publishing requires: title, product, audience (12+ characters), idea, at least one format, at least one language, usage rights, a brief (Dyna or written), deadline ≥ 3 days ahead, verified email, and (payer) a payment method. |
| CMP-002 | When the publisher is the payer: a confirmation dialog shows workspace, campaign, amount = Milestone 1 of every creator slot (floor(B ÷ 3) per slot, 11.2) plus the brand fee, and the payer confirms. Payment is collected (11.4). On success the campaign status is **Open for applications** (or **Matching in progress** for managed campaigns). |
| CMP-003 | When the publisher is not the payer: the campaign is published with commitment funding **requested**. The payer receives N-PAY-01 and a dashboard banner. Until funded, the campaign is visible to creators as "Funding pending", creators can apply, but brands cannot select. |
| CMP-004 | The brief's state becomes **Approved, version 1** on publishing. |
| CMP-005 | Visibility: Open for applications → listed in creator Opportunities for matching creators; Invite-only → only invited creators see it; Managed → not listed; Operations receives a task and must shortlist within 48 hours (N-STF-02). |
| CMP-006 | After publishing, the brand can edit: additional instructions, brief text (creates the next brief version, state Shared; selected creators are notified, N-CRT-10, and acknowledge it, BRF-001), deadline (only later; earlier needs every selected creator's agreement), number of creators (only increase, which funds 1/3 for the new slot). Budget, currency, usage rights, term and revision rounds cannot change after the first creator is selected. |
| CMP-007 | Cancel campaign: before any creator is selected → cancelled at once by the Owner or Manager; everything paid (every slot's 1/3 and the brand fee) is refunded **automatically** (DEC-03, PAY-040). After a creator is selected → "Cancel campaign" creates one cancellation request per active job (CAN-001 to CAN-004), and Open slots are closed and refunded (SLT-003). |
| CMP-008 | Duplicate campaign: creates a draft with the same fields and brief (new version 1). |
| CMP-009 | Recurring campaigns follow the cycle lifecycle in 7.7. |

### 7.3 Brief states and versions

| State | Meaning | Who can see |
|---|---|---|
| Draft | Being written | Owner, Managers in scope |
| Shared | Edited after publishing; waiting for confirmation | Owner, Managers, assigned Reviewers, selected creators (with "Updated" badge) |
| Approved | Final for this version | Owner, Managers, assigned Reviewers, selected creators, applicants (summary only before selection) |

Each change after publishing increments the version; the creator view shows version number and a "What changed" list.

| ID | Requirement |
|---|---|
| BRF-001 | When a new version is Shared, each selected creator chooses **"I've read version [n]"** or **"This changes the scope"** within 3 days (N-CRT-10). Uploading a delivery requires acknowledging the latest version first. |
| BRF-002 | The version becomes **Approved** when every selected creator has acknowledged it; the brand sees each creator's acknowledgement (N-BRD-11). |
| BRF-003 | "This changes the scope" (with a reason) notifies Operations, who mediate: the brand reverts the change, agrees a deadline extension, or the job is cancelled as brand-initiated (CAN-003 "brand changed scope"). |
| BRF-004 | No reply in 3 days: a reminder, then Operations follows up. The creator keeps working from the last Approved version until they acknowledge. |

### 7.4 Campaign list (BRD-02)

Filters: status (all statuses, Appendix B.1), objective, created by, date range, search by title. Columns or cards: title, product, status pill, creators (filled/needed), next action, deadline (with relative time), payment status, budget. Sort: deadline (default), newest, status. Actions per row: Open, Duplicate, Cancel (when allowed).

### 7.5 Campaign detail (BRD-05 to BRD-10, BRD-31)

Header on every tab: title, status pill, deadline with relative time, payment status ("1/3 funded", "2/3 funded", "3/3 funded: approve to release"), next action button (for example "Select a creator", "Fund 2/3", "Review delivery"), and a commitment banner when 1/3 isn't funded yet.

| Tab | Content |
|---|---|
| Overview | One panel per selected creator (short name, stage, milestones ribbon, deadline, next action); campaign facts (objective, formats, assets, length, delivery, platforms, languages, location, capabilities, social mode, shipping); rights summary; activity preview |
| Brief | The brief, version, state; brief state card (Draft → Shared → Approved actions); Copy and Download PDF |
| Creators | Recommended creators with match score; applicants (proposal, availability, match score, Select, Shortlist, Decline); invited (status); shortlisted; "Request a managed match from Dynamisia"  Pilot (BR-18): the number isn't shown; lists may still be ordered by it, and staff-approved matches show "Matched by Dynamisia". |
| Deliverables | Per creator: submissions with versions, status, files (raw hidden from roles without access), review button |
| Payments | Per creator: three milestones with state, amount, cumulative total, dates; actions for the payer (Fund 2/3, Fund 3/3; approval releases the payment, BR-06); locked line for others "Funding is added by [payer]" plus "Request funding" |
| Activity | Chronological log of campaign events (created, published, funded, selected, submitted, approved, released, messages count, staff actions visible to the brand) |
| Results (BRD-31) | Per creator and per approved asset: where it's published (RES-001), latest results, computed rates, reporting status at 7 and 30 days, "Add results" and "Import CSV"; best asset by the metric the brand picks (hook rate, engagement, CTR, CPA) (12.3) |

### 7.6 Brief Qualifier (BRD-04)

Purpose: guided intake that prepares a brand profile and a proposed campaign, and records structured learning signals. It never scores, ranks or rejects a brand.

| ID | Requirement |
|---|---|
| QLF-001 | Entry points: card on step 1 of a new campaign; link in the welcome email; "Not sure where to start?" on the empty campaign list. |
| QLF-002 | Three intake modes sharing one set of answers; users switch tabs without losing data: **Chat with Dyna** (one question at a time, in this order: who you are, website, what makes you different, tone, goal, KPIs, budget range, timeline, socials (skippable); already-known answers are skipped); **Quick quiz** (a numbered form, labelled "A guided intake form, not an assessment"); **Paste text** (a large text box; Dyna extracts website, budget, timeline, key sentences, tone words). |
| QLF-003 | Fields: website, brand social links, who you are, tone of voice, what makes you different, guideline and sample uploads, goal for this campaign, KPIs, budget range (Under 200 / 200–400 / 400–800 / Over 800 per creator, in workspace currency), timeline. Required for manual review: who you are, goal, budget range. |
| QLF-004 | Prefill: fields start from the brand profile (website, description, tone, value proposition, social links, file names) and goals (first objective, KPI names). |
| QLF-005 | "Suggest with Dyna" proposes: audience, objective (from Appendix A.1), tone, key message, content format. Each value carries a label: **You provided**, **Suggested by Dyna** or **Confirmed**. Editing a value or pressing Confirm marks it Confirmed. |
| QLF-006 | **Brief completeness** (0–100): sum of weights of filled fields ÷ total weights. Default weights: website 10, socials 5, who you are 15, tone 10, what makes you different 15, uploads 10, goal 15, KPIs 5, budget 10, timeline 5. Shown as a ring with "Still missing" checklist and the text: "Brief completeness only counts filled fields. It isn't a brand quality score, a creator rating, a matching score or an assessment." |
| QLF-007 | Status: Needs input (required fields missing or not sent) → Ready for manual review (sent) → Reviewed (staff saved a review). |
| QLF-008 | "Continue in the brief assistant" opens the wizard at step 2 with title "[Company]: [objective]", objective, audience, idea (message, tone, goal), first format, a budget per creator from the range (Under 200 → 150, 200–400 → 300, 400–800 → 600, Over 800 → 1,000, in the workspace currency), website, notes (KPIs, timeline, brand files). Available at any time; never blocked by review. |
| QLF-009 | "Send for manual review" (requires QLF-003 required fields) notifies Operations (N-STF-03). Nothing is blocked while the team reviews. |
| QLF-010 | On handoff or sending, confirmed answers fill empty brand profile fields (website, description, value proposition, tone, audience), socials, files and, if the Goals page is empty, a first objective and KPI names. |
| QLF-011 | Every suggestion, confirmation and handoff writes a learning record (20.13). |

### 7.7 Recurring campaigns: cycle lifecycle

| ID | Requirement |
|---|---|
| CYC-001 | The **Delivery deadline** field becomes the **first delivery date**. Each later cycle's deadline = the previous deadline + the frequency (or N days). A cycle starts the day after the previous cycle's deadline. |
| CYC-002 | Creators are selected once for the whole schedule. At confirmation the creator sees and accepts every cycle date and the per-cycle amount ("[n] cycles × [net] = [total] if all cycles run"). |
| CYC-003 | Each cycle creates one **cycle job** per creator, with its own submissions, revision counter, review window and three milestones. |
| CYC-004 | **Cycle 1** follows the normal flow (1/3 at publishing, 2/3 at confirmation, 3/3 when the creator submits, before approval). **Cycles 2 onward**: the payer funds 2/3 in one payment when the cycle is requested, 3 days before it starts (N-PAY-06), because commitment and confirmation already happened; the final 1/3 when that cycle's creator submits, before approval (BR-06). Nothing is charged automatically. Approval releases each cycle's payment (BR-06), which is why the final 1/3 is always funded before approval. |
| CYC-005 | The brand fee is charged once per campaign, with the first payment. |
| CYC-006 | If a cycle isn't funded by its start date + 3 days, it is **skipped** (no charge, no work); the creator is told, Operations gets a task, and the next cycle is requested on schedule. A skipped cycle can be funded late only if the creator agrees to the new date. Two skipped cycles in a row pause the campaign until the payer resumes it. |
| CYC-007 | A creator can stop continuing with 7 days' notice before a cycle starts ("Stop after this cycle"); the slot reopens for the remaining cycles. The brand can end the schedule before any cycle starts; started cycles finish normally. |
| CYC-008 | Approving one cycle never approves another. Each cycle job is released separately, at its own approval. |
| CYC-009 | The campaign is Completed when the last cycle job is Paid, or the schedule was ended and every started cycle job is Paid or Cancelled. |

---

## 8. Creators

### 8.1 Creator dashboard (CRT-01)

> **v2.1 (D-02 to D-06):** exactly like the mockup: "Hi [first name]" + status badge; four cards Available · Secured for active campaigns · Pending approval · Dyna Stars, notes behind ⓘ as editable text; Calendar and My stats are tabs on Home; never list the creator's own jobs as opportunities; "Requirements you meet" ticks (D-59) (DEC-39).

| Region | Content |
|---|---|
| Header | "Hi [first name]", profile status line (approved: "Your profile is approved, you can accept any open brief that fits." / pending: "Your profile is being reviewed. You can browse opportunities meanwhile."), "Browse opportunities" |
| KPI row | Available balance (link to Wallet), Secured campaign funding, Active jobs, Dyna Stars ("Non-cash reward points") |
| For you | 2–4 recommendation cards (16.5) |
| Next deadline | Job, date, relative time, next action |
| Profile completion | Percentage bar and missing items |
| Dyna daily tip | Dismissible card |
| Invitations | Pending invitations with Accept and Decline |
| My campaigns | Active jobs with stage |
| Upcoming | Calendar items next 14 days |
| Notifications | Latest three |
| Relevant opportunities | Top three open campaigns by match score  Pilot (BR-18): the number isn't shown; lists may still be ordered by it, and staff-approved matches show "Matched by Dynamisia". |
| Skill level | Starter / Rising / Pro with badges and "Open Academy" |
| Current challenges | Two current challenges with link to all |

### 8.2 Creator profile (CRT-25) and portfolio (CRT-26)

The creator edits every onboarding field (5.4). Additional rules:

| ID | Requirement |
|---|---|
| CRP-001 | **(v2.1, D-10)** Profile completion % counts 17 items: photo, display name, legal name, bio (40+ characters), city and country, languages, niches, formats, turnaround, starting fee, at least three portfolio samples, availability, usage-rights rates, social profiles (private), 18+ confirmation, payout onboarding complete, shipping address (only when the creator accepts product campaigns). |
| CRP-002 | Portfolio: upload videos (MP4, MOV, WebM up to 500 MB, up to 3 minutes) and images; title, format tag, niche tag, optional description; mark samples as Featured (no limit; no drag-to-reorder, v2.1 D-11); delete. External links are not allowed for brand display. |
| CRP-003 | Changing country, languages, formats or adding samples after approval does not require re-approval. Changing the profile photo or legal name sends the profile back to Pending review only if Operations has enabled "re-review on identity change" (configuration, default on). |
| CRP-004 | Private fields (legal surname, email, phone, address, social profiles, demographic fields not opted in) are labelled "Private: only you and the Dynamisia team see this". |
| CRP-005 | Brand-facing profile (BRD-13) shows: photo, short name, city and country, region, approval badge "Reviewed by Dynamisia", languages and dialects, niches, formats, capabilities, styles, equipment, turnaround, starting fee (converted), availability, skill level and Academy badges, platform record ("[n] campaigns completed on Dynamisia · [x]% on time"), bio, featured samples, "View portfolio", match score breakdown when opened from a campaign (pilot: hidden while `feature_manual_matching_only` is on; a staff-approved match shows "Matched by Dynamisia" instead, BR-18), and actions (Select for [campaign], Invite to apply, Save). Never: surname, contact details, socials, external links, follower counts, quiz answers, Academy progress, goals. |

### 8.3 Creator approval (staff)

| ID | Requirement |
|---|---|
| CRA-001 | Profile statuses: Incomplete → Pending review → Approved / Changes requested / Rejected / Suspended. |
| CRA-002 | Operations reviews: identity plausibility, portfolio quality, onboarding assignment result, private social profiles if provided. Actions: Approve, Request changes (with a required message), Reject (with a reason from a list: insufficient samples, quality, policy, duplicate, other), Flag (internal), Suspend. |
| CRA-003 | Target review time: within 7 days of the onboarding assignment submission (configurable). Creators see "Review in 48 hours to 7 days". |
| CRA-004 | Pending creators can apply and can be selected (DEC-09), but only after the brand explicitly acknowledges that the creator hasn't been reviewed yet (JOB-001a). The "Pending review: not yet reviewed by Dynamisia" badge appears on every card, profile, application, shortlist and selection dialog. Rejected, Changes requested and Suspended creators can't be selected. **Pilot (BR-18, `feature_manual_matching_only` on):** staff approve a creator's profile before passing their application or any invitation to the brand, and Find creators lists only Approved creators, so JOB-001a doesn't happen in the pilot. |
| CRA-005 | Each status change notifies the creator (N-CRT-02, N-CRT-03, N-CRT-04). |

### 8.4 Onboarding assignment (CRT-27)

| ID | Requirement |
|---|---|
| OBA-001 | A short practice brief that helps staff assess how the creator follows a brief. Three topics are proposed based on niches (for example "Show one app you use every day in 30 seconds", "First impressions of something in your kitchen", "A problem/solution hook about a daily frustration"). |
| OBA-002 | 48-hour window from "Start"; one restart allowed. Statuses: Not started, In progress (hours left), Submitted (Under review), Reviewed (with feedback). |
| OBA-003 | Submission: one video (max 200 MB) and an optional note. Staff review with a short feedback text and tags (hook, clarity, lighting, audio, brief adherence), visible to the creator. Practice submissions are never shown to brands unless the creator adds them to the portfolio. |

### 8.5 Opportunities (CRT-02, CRT-03)

| ID | Requirement |
|---|---|
| OPP-001 | Lists open campaigns visible to the creator: open campaigns whose language and location requirements the creator meets (location empty = worldwide) and whose portfolio setting is compatible with theirs (RGT-005), plus invite-only campaigns they're invited to. Campaigns with "Funding pending" show that label. **Dyna recommendations (v1.9, BR-18):** campaigns Dyna recommends outside the creator's niche appear in the dashboard "For you" card and in Opportunities with a "Recommended for you by Dyna" tag and the reason; only these out-of-niche campaigns are shown. |
| OPP-002 | Card: brand name and logo, campaign title, objective, formats, assets × length, deadline (relative), budget (campaign currency plus approximate payout currency), "You receive [amount] after the 15% commission", shipping badge, social mode badge, match score with breakdown on hover/tap.  Pilot (BR-18): the number isn't shown; lists may still be ordered by it, and staff-approved matches show "Matched by Dynamisia". |
| OPP-003 | Filters: format, niche, budget range, deadline window, shipping, language, remote/local. Sort: best match (default), newest, highest budget, soonest deadline. Save opportunity (bookmark). |
| OPP-004 | Detail: brief summary (angle, audience, format, tone, deliverables, checklist; the full script appears after selection), rights summary in plain language ("For 12 months, the brand can run the videos as paid ads..."), value split, funding steps with cumulative amounts, revision rounds, deadline, brand profile summary (company, industry, description, website), Apply button. |
| OPP-005 | Apply form: proposal (required, 40–1,000 characters, contact details masked), availability confirmation (required checkbox: "I can deliver by [deadline]"), optional proposed delivery date (on or before deadline), optional sample selection (up to 3 portfolio items). One application per creator per campaign; editable until the brand acts; withdrawable. |
| OPP-006 | Applying requires an approved or pending profile and a verified email. Accepting a job additionally requires a payout method ready: Stripe payouts Active or verified manual bank details (GLB-002) and, for shipping campaigns, a shipping address. |

### 8.6 Invitations

| ID | Requirement |
|---|---|
| INV-001 | Brands (or Operations on their behalf) invite compatible creators (RGT-005) to a campaign with an optional message (masked). The creator receives N-CRT-05. |
| INV-002 | Invitation states: Pending, Accepted (becomes an application marked "Invited"), Declined (optional reason), Expired (after 5 days or when the campaign is fully staffed). |
| INV-003 | Accepting an invitation is the same as applying (OPP-005) with the proposal optional. |

### 8.7 Applications and invitations page (BRD-16 and CRT-07)

Brand view: grouped by campaign; each application shows creator short name, match score (pilot: "Matched by Dynamisia" label instead, BR-18), proposal, availability, samples, status (New, Shortlisted, Selected, Declined, Withdrawn), actions Select, Shortlist, Decline (optional reason sent to creator as a neutral message). Creator view: tabs Applications (status per campaign) and Invitations (Accept, Decline).

---

## 9. Discovery and matching

### 9.1 Find creators (BRD-12)

| ID | Requirement |
|---|---|
| FND-001 | Search by keyword across display name, bio, niches, formats, capabilities. |
| FND-002 | Filters: portfolio use (Flexible / Required), country, city and radius; language and dialect; niche; content format; raw footage available; SaaS or app demo experience; physical product experience; capabilities; equipment; styles; starting fee range (in workspace currency); turnaround (max days); availability; skill level; portfolio quality (staff-assigned tier: Standard, Strong, Outstanding; only shown as a filter, not on profiles); demographic preferences (only matches creators who opted in). |
| FND-003 | Choosing a campaign ("Match for: [campaign]") sorts by match score and shows the score on every card.  Pilot (BR-18): the number isn't shown; lists may still be ordered by it, and staff-approved matches show "Matched by Dynamisia". |
| FND-004 | Card: photo, short name, city, languages, top formats, starting fee, turnaround, skill level, approval badge, featured sample thumbnail, match score, Save, View, Invite.  Pilot (BR-18): the number isn't shown; lists may still be ordered by it, and staff-approved matches show "Matched by Dynamisia". |
| FND-005 | Saved creators (BRD-15): saved per workspace with private notes and tags; visible to Owner and Managers. |
| FND-006 | Approved creators appear, plus pending creators with the "Pending review" badge (selectable with acknowledgement, JOB-001a). A filter "Reviewed by Dynamisia only" is on by default for new workspaces and can be turned off. Suspended and rejected creators never appear. **Pilot (BR-18):** only Approved creators are listed; the badge and acknowledgement apply when the flag is off. |

### 9.2 Match score (transparent, rules-based)

Total 0–100, shown with its breakdown. **Pilot (v1.7, BR-18): while `feature_manual_matching_only` is on, the score is computed and stored for learning but never shown to brands or creators; staff-approved matches show the label "Matched by Dynamisia" instead, and N-CRT-18 uses hard-filter eligibility instead of a score.**

| Factor | Weight | Scoring |
|---|---|---|
| Language | 30 | 1.0 if the creator speaks every required language; 0.6 if at least one; 0 if none; 1.0 when no language is required |
| Format capability | 25 | Share of required formats the creator offers (no formats required = 1.0) |
| Location (and shipping) | 20 | 1.0 if location is open or the creator's country is listed, else 0.3; if the campaign ships a product and the creator has no physical-product experience, capped at 0.2 |
| Budget | 15 | Compares the creator's starting fee (what they want to receive) with the campaign's net per creator (budget × 0.85): 1.0 if fee ≤ net; 0.5 if fee ≤ net × 1.2; else 0 (fee converted to campaign currency) |
| Turnaround | 10 | 1.0 if turnaround ≤ days to deadline − 1; 0.5 if equal to days to deadline; else 0 |

**Hard filters before scoring:** usage rights (the creator offers every right the campaign asks for, at that term or longer, BR-15), target niche (exact, a listed equivalence, or an acted-on Dyna recommendation, BR-18), portfolio-use compatibility (RGT-005), and the brand's "Reviewed by Dynamisia only" filter when on. Creators failing a hard filter get no score for that campaign.

Score = Σ weight × factor, rounded. Weights are configurable by Operations; changes apply to new calculations only. The match score is a sorting aid; it never hides creators, never blocks selection and is never shown to creators as a judgement of quality (creators see "How well this brief fits your profile").

### 9.3 Managed match

| ID | Requirement |
|---|---|
| MNG-001 | Brand chooses Managed match at publishing or later ("Request a managed match from Dynamisia" on the Creators tab). |
| MNG-002 | Operations shortlists at least 3 creators within 48 hours, records the reason for each ("Portuguese and English, SaaS demo samples, 3-day turnaround") and invites them on the brand's behalf. The brand sees the shortlist, labelled "Recommended by Dynamisia (Matched by Dynamisia)", with reasons and each creator's usage-rights fee for the campaign (BR-15, locked when Operations added the creator), and selects. |
| MNG-003 | Each recorded reason becomes a learning record (source: matching). |
| MNG-004 | **Staff gate in the pilot** (BR-18): applications wait in "Pending Dynamisia review" and reach the brand only after staff approve them; brand invitations reach the creator only after staff approve them. Creators see "Applied"; declined items use neutral copy (Back Office B.3.2). |
| MNG-005 | **Dyna cross-niche recommendations** (BR-18): Dyna may show a creator an open campaign outside their niche in "For you", based only on the creator's own inputs (portfolio tags, capabilities, past formats, stated experience), with a "Why you're seeing this" line. If the creator applies from it, staff may approve that match; without it, a niche mismatch can't be approved. Brand and staff invitations stay within the niche rule. |

---

## 10. Jobs, delivery, review, approval, revisions, rejection and disputes

A **job** is one creator's engagement on one campaign (or one cycle of a recurring campaign). A campaign with 3 creators has 3 jobs. Milestones, submissions, revisions and payouts belong to the job.

### 10.1 Selecting a creator

| ID | Requirement |
|---|---|
| JOB-001 | Brand selects from Applicants, Shortlisted, Recommended, a Managed shortlist or a creator profile ("Select for [campaign]"). Requirements: campaign 1/3 funded (CMP-003), an open creator slot (11.11), and the creator is Approved, or Pending review with the JOB-001a acknowledgement. Selection does **not** require a payout method: that check happens when the creator confirms (JOB-003, GLB-002). If the creator has no payout method yet, the dialog says "[Creator] still needs to add payout details before confirming". **Pilot (BR-18):** brands select from staff-approved applications and managed shortlists; on a creator profile, "Select for [campaign]" is replaced by "Invite", which goes through the staff gate (MNG-004). |
| JOB-001a | **Selecting a creator who is pending review** (DEC-09; only when `feature_manual_matching_only` is off): the selection dialog shows an amber warning block before anything else: "[First name L.] hasn't been reviewed by Dynamisia yet. We haven't checked their identity, portfolio or onboarding assignment. You can still work with them; protected milestone funding and the review step apply as usual." The brand must tick "I understand this creator is still pending review and I want to select them" before the Confirm button activates. The acknowledgement (who, when, wording version) is stored on the job and shown in Activity. Operations is alerted (N-STF-13) and reviews that creator first, within 48 hours. If the creator is then rejected or suspended before the job is Paid, Operations contacts the brand, who can use **No-fault cancellation** (CAN-004). Funding and release still go only to creators with a payout method ready. |
| JOB-002 | Selection dialog: creator short name, campaign, deliverables, deadline, creator receives (net), rights summary, the creator's usage-rights fee and mode (accepted here, BR-15), and the funding line "Next: 2/3 funding is added when [creator] confirms." Confirm creates the job with status **Selected, awaiting creator confirmation** and notifies the creator (N-CRT-06). |
| JOB-003 | The creator must confirm within **72 hours** (configurable). Confirm screen: brief (full script now visible), deliverables, deadline, revision rounds, rights summary and usage-rights fee, shipping address (if needed; seen only by Dynamisia), net amount, funding steps, and two required checkboxes: "I've read the brief and can deliver by [deadline]" and "I agree to the usage rights summary and the Dynamisia creator terms". Confirm or Decline (optional reason). Confirm stays disabled until the creator has a payout method ready (Stripe Active or verified bank details), with "Add your payout details to accept paid work" and a link to Wallet (GLB-002). |
| JOB-004 | Milestone 2 is requested only when **both sides have agreed**: the brand has selected the creator (JOB-002) and the creator has confirmed (JOB-003). When the creator confirms: the payer is asked to fund **2/3** (N-PAY-02); for shipping campaigns this request waits for Dynamisia's shipping quote and includes it as a separate line (BR-16). Payer funds → job status **In production**; creator notified (N-CRT-07 "You're cleared to start"). Until 2/3 is funded, the creator sees "Waiting for the brand to add 2/3 funding. Don't start production yet." |
| JOB-005 | If the payer hasn't funded 2/3 within 72 hours of creator confirmation (for shipping campaigns, of the shipping quote): reminders at 24 h and 48 h (N-PAY-03), at 72 h a staff task for Operations (N-STF-04). When 2/3 is funded more than 24 hours after confirmation, the deadline moves later by the whole days between confirmation and funding, rounded up (confirmed Monday 10:00, funded Friday 09:00 → 4 days), automatically, with a note in Activity. |
| JOB-006 | If the creator declines or the 72 hours pass: the slot returns to Open, the brand is notified (N-BRD-03) and can select someone else or close the slot (11.11). The slot's 1/3 stays on the slot until it's filled or closed. |
| JOB-007 | When all slots are filled the campaign status becomes **Creator selected**, open applications are closed with a neutral message (N-CRT-08), and pending invitations expire. |
| JOB-008 | **Shipping campaigns** (BR-16): when the creator confirms, Dynamisia Operations creates a shipping task and quotes the cost (target within 24 hours); the 2/3 request includes the quote; once it is paid, Dynamisia ships and adds carrier and tracking. The brand sees status and tracking only (BRD-20), never the address. The creator or Dynamisia marks "Received". When the campaign uses "Start the deadline when the product arrives", the deadline becomes the receipt date plus the production window. Lost or damaged parcels pause the deadline until a replacement ships. Staff can no longer reveal the address 30 days after the job is Paid or Cancelled. Workflow: Back Office B.3.10. **Real shipping cost (v1.9, BR-16):** Operations records the actual cost when the label is bought. If that's before the final 1/3 is requested, the difference is a line on the final-third payment (an extra charge, or a credit that lowers it; a credit larger than the final-third payment is refunded). If the actual cost or a replacement shipment comes after the final 1/3 is paid, a separate "Shipping adjustment" payment request is sent for a shortfall (N-PAY-01) or an automatic refund is made for an overpayment (N-PAY-08). Shipping adjustments never block approval or the creator's payment; an unpaid adjustment after 7 days creates a Finance task. |

### 10.2 Job detail for creators (CRT-05)

Header: campaign, brand, status pill, deadline (relative), next action, net amount, milestones ribbon (1/3, 2/3, 3/3 with states). Sections: Brief (current version, What changed), Deliverables checklist (from the brief, the creator ticks while working; private), Shipping (address used, tracking, "Mark as received"), Submissions (versions, feedback), Messages (link to thread), Rights summary, Help ("Ask Dyna about this brief", "Get help from Dynamisia").

Creator job stages (shown to the creator): Invited, Applied, Selected, Awaiting confirmation, Brief received, In production, Submitted, Revision requested, Approved and paid, Payment on its way (only while a release is blocked or a transfer is processing), Paid, Cancelled.

### 10.3 Deliverable upload (CRT-06)

| ID | Requirement |
|---|---|
| DLV-001 | Upload slots by type: Final edited video(s), Raw footage (clips or ZIP), Separate clips, Thumbnail or preview image (optional), Supporting files (optional). Only slots matching the campaign delivery format are required (Raw only → raw required; Edited → final required; Both → both). |
| DLV-002 | Accepted: MP4, MOV, WebM (video up to 4 GB each), JPG, PNG, WebP, PDF, ZIP (up to 10 GB). Uploads are resumable, show progress per file and continue if the screen locks on mobile. |
| DLV-003 | Each file is checked for: type, size, malware, duration (warns if it doesn't match the brief's length by more than 20%), orientation (warns if the brief says vertical and the video is horizontal). Warnings never block. |
| DLV-004 | Fields: notes to the brand (optional, up to 1,000 characters, masked), "Which assets are these?" mapping each final file to an asset number (asset 1 of 3, etc.), confirmation checkboxes (required): "I followed the brief and its checklist", "I own or have permission for everything in these files (music, people, locations)", "I agree the brand may use these files as summarized in the usage rights". |
| DLV-005 | Submitting creates a **submission version** (v1, v2, ...), moves the job to **Submitted for review**, notifies the brand reviewers (N-BRD-04) and starts the brand review timer (10.5). |
| DLV-006 | Creators can submit early. A creator can replace files only before the brand opens the submission; after that a new version is needed. |
| DLV-007 | Late submission: after the deadline, the upload page shows "You're past the deadline. Submit as soon as you can or message the brand." Operations sees the job in the delivery risk list (20.3). |
| DLV-008 | For "Creator posts on their channel" campaigns, after the content is approved the creator adds the published-post link(s) per platform; the brand confirms "Post received". Payment release is not conditional on views or engagement. |

### 10.4 Review and approval (BRD-11)

Layout: video player (large) with frame-accurate timeline, file list per asset, version selector (v1, v2 ...), brief side panel (checklist, script, hooks), creator notes, revision counter ("1 of 1 included revision rounds used"), approval workflow status, and action bar.

| ID | Requirement |
|---|---|
| REV-001 | Reviewers can add **timestamped comments** by clicking the timeline or pressing "Comment at 0:12". Each comment: timestamp (or "General"), text, linked checklist item (optional), category (Hook, Script, Visuals, Audio, Text on screen, Brand accuracy, Other). Comments stay drafts until sent with a decision. |
| REV-002 | Actions: **Approve** (all assets or per asset), **Request revision**, **Reject with reason**, **Download** (only after approval, or raw files after approval). Preview streams with a watermark "Preview, not approved" until approved. |
| REV-003 | Approval workflow by workspace setting: **Single approver** (the Owner, a Manager, or the Reviewer assigned to that submission decides); **Two-step** (Content Reviewer recommends "Ready to approve" or "Needs changes", then Owner or Manager decides); **Dynamisia pre-check** (Operations moderates first, 20.7, then the brand decides). The status line shows each step and who did it. |
| REV-004 | Approve dialog (v1.7, BR-06): "Approving confirms these assets meet the brief and releases [creator net] to [creator short name] now." The button is enabled only when 3/3 (plus any add-on usage-rights fee) is funded; otherwise it reads "Waiting for the final 1/3" and the payer sees "Add the final 1/3 to approve". A payer who approves gets one combined dialog: "Add the final 1/3 ([amount]) and approve." Confirm → job status **Approved and released**; the release (one transfer of the creator net, or the manual payout queue) is created in the same action; the creator is notified (N-CRT-11 and N-CRT-13 together). |
| REV-005 | Partial approval: approved assets become downloadable at once. The next version contains only the assets not yet approved. The job is Approved and released when every asset is approved; partial approval releases nothing. |
| REV-006 | One revision request counts as **one round**, however many assets or comments it covers. **Request revision** requires at least one timestamped or checklist-linked comment, each with a requested change. If included rounds are used up, the reviewer must choose before sending: "Ask the creator for an extra round (the creator can accept or decline)", "Offer an extra payment for the extra round (amount, funded on acceptance)", or "Ask Dynamisia to help". |
| REV-007 | The creator has the campaign's revision window (default 3 days, set in step 5) to submit the next version; the counter appears on the job. Within-scope revisions follow the brief; a creator can mark a comment "Outside the brief", which notifies Operations. |
| REV-008 | **Reject with reason**: reason list (doesn't follow the brief, technical quality, wrong product or claims, policy or legal issue, not delivered, other) plus required details. Rejection doesn't end the job: it opens a resolution case with Operations (10.8) and freezes the milestones (On hold). |
| REV-009 | Brand review window: **72 hours** from submission for one-time and recurring campaigns (v1.7; set by Dynamisia). When the creator submits, the payer is asked to fund the final 1/3 (N-PAY-04), with reminders at 24 h and 48 h (N-PAY-05) and a staff task at 48 h (N-STF-09). Reminders to reviewers at 48 h and 24 h before the end (N-BRD-05). If there is no decision when it ends, the job is escalated to Operations (N-STF-05), who contacts the brand. There is no auto-approval: Operations follows up until a decision is made (DEC-04). |
| REV-010 | **Revision history**: every version, every comment, decision, who and when, kept and visible to brand roles in scope, the creator and staff. |
| REV-011 | After approval, the brand can leave private feedback for the creator (1–5 on: followed the brief, communication, on time, quality; plus optional text). Private: visible to the creator and staff only, never public, never shown to other brands (feeds the platform record only as "% on time"). The creator can leave the same private feedback about the brand. |

### 10.5 Timers and deadlines summary

| Timer | Default | What happens |
|---|---|---|
| Creator confirmation | 72 h after selection | Reminder at 48 h (N-CRT-06R); slot freed at end |
| Payer 2/3 funding | 72 h after creator confirmation | Reminders 24 h, 48 h; staff task; deadline auto-extended |
| Delivery deadline | Campaign field | Reminders to creator 3 days and 1 day before (N-CRT-09); at deadline + 1 day, delivery risk flag and staff task |
| Brand review | 72 hours | Reminders 48 h, 24 h before end; escalation |
| Creator revision | 3 days | Reminder 1 day before (N-CRT-12); risk flag |
| Payer final 1/3 | During review, from submission | Reminders 24 h and 48 h (N-PAY-05); staff task at 48 h (N-STF-09); approval stays locked until funded |
| Shipping quote | 24 h after creator confirmation | Staff alert (N-STF-24); the 2/3 request waits for the quote |
| Managed shortlist | 48 h | Staff SLA, internal alert at 36 h |
| Support first reply | 24 h every day | See Part 14 |

### 10.6 Cancellation

| ID | Requirement |
|---|---|
| CAN-001 | Either side can request cancellation of a job from the job page with a reason (creator: can't deliver, brand changed scope, payment not added, other; brand: creator unresponsive, project cancelled, other). |
| CAN-002 | Mutual cancellation: if the other side agrees within 72 hours, the outcome table (CAN-003) is applied (automatic for rule-based refunds; settlements need Finance, 11.11) and the job becomes Cancelled. If not, it becomes a dispute (10.8). The slot then returns to Open (brand can select again) or is closed (11.11). |
| CAN-003 | Default outcomes (configurable; staff can override with a reason): **before production** (2/3 not funded): refund everything funded for that slot; **in production, nothing submitted, creator at fault**: refund everything funded for that slot; **in production, brand at fault or brand changed scope**: a settlement of 1/3 of the budget to the creator (11.11), the rest refunded; **after submission**: decided by staff (settlement or refund). Brand fee: see CAN-005. |
| CAN-005 | **Replacement window and the brand fee** (DEC-11): when the campaign's only remaining job ends before any job has reached In production (the creator cancels, declines or is removed), a **48-hour replacement window** starts. The brand can select a replacement, and Operations is alerted to help find one (N-STF-15); the brand sees a banner with the countdown (N-BRD-16). If a replacement creator is selected within 48 hours, the brand fee is kept. If not, the brand fee is refunded automatically when the window ends (N-PAY-08). The slot stays open and the brand can keep looking or close it (SLT-003); filling it later doesn't charge the brand fee again. |
| CAN-004 | **No-fault cancellation** (brand only, Owner or Manager): available when the creator was rejected or suspended by Dynamisia, or deleted their account, before the job is Paid. No creator agreement needed. Everything funded for that slot is refunded automatically, the job becomes Cancelled (no fault), and the slot returns to Open. If the creator had submitted work, Operations decides whether a settlement is due. |

### 10.7 Statuses that block money

A job with an open cancellation request, a rejection case or a dispute puts all its milestones **On hold** and notifies the payer and creator (N-PAY-10) (shown as "Disputed" or "On hold" in the payment column). No funding, approval or release is possible while on hold (BR-07).

### 10.8 Disputes

| ID | Requirement |
|---|---|
| DSP-001 | Open a dispute: brand Owner, Manager, payer or creator, from the job page ("Something's wrong with this job"), **only before approval** (BR-17). Reason (quality, missed deadline, scope, payment, conduct, rights, other), description (required), evidence attachments. Opening it puts every milestone On hold at once and disables approval and funding for both sides; Dynamisia runs the case from there. After approval the action isn't available; later problems go to Support. |
| DSP-002 | Dispute statuses: Open → Waiting for brand / Waiting for creator → Proposed resolution → Resolved / Closed without action. Every change notifies both parties (N-DSP-01..04). |
| DSP-003 | Operations handles the case (STF-08) with access to the brief, versions, comments, messages and payments. Staff target: first response within 24 hours, proposed resolution within 5 working days. |
| DSP-004 | Resolutions: continue with extra time; extra revision round; partial release (amount set by staff, Finance confirms, never more than the money held); full release (treated as approval; needs 3/3 held); full or partial refund; cancel with outcome table; account action (warning, suspension). Money outcomes need Finance confirmation (two-person rule above a threshold, default per currency in 11.11; the second person must be a different admin). |
| DSP-005 | Both parties can accept or contest the proposed resolution once within 72 hours; contested cases go to a second staff reviewer (Super admin, or an Operations staff member with the Dispute lead permission who wasn't the first handler). The second decision is final within the platform. |
| DSP-006 | Internal notes on the dispute are staff-only. |
| DSP-007 | Dispute rate and outcomes feed analytics (Part 27). |

---

## 11. Payments: protected milestone funding, Stripe Connect, fees, invoices and tax

This part is the functional contract for money. The provider is **Stripe** (Stripe Payments plus Stripe Connect). Everything below states what the product must do; the developer chooses the exact API calls, but the behaviour, states and events listed here are mandatory.

> Legal note shown internally: protected milestone funding is a contractual arrangement where Dynamisia, as marketplace, collects payments and transfers creator earnings after approval and release. It is not escrow. The structure (merchant of record, holding period, licences in each market) is built on Stripe Payments and Stripe Connect (DEC-05). A payments lawyer reviews the structure as soon as the company is registered and before live payments start (**OPEN-09**, remaining legal step).

### 11.1 Money model per job

For one creator slot with budget B (campaign currency), commission rate c (default 15%), brand fee F (once per campaign, default 20):

| Item | Formula | Example (B = 300) |
|---|---|---|
| Milestone 1 (commitment) | floor(B ÷ 3), in minor units | 100 |
| Milestone 2 (both sides agreed: brand selected, creator confirmed) | floor(B ÷ 3), in minor units | 100 |
| Milestone 3 (delivery approval) | B − M1 − M2 | 100 |
| Brand fee | F, charged once per campaign with the first commitment payment | 20 |
| Payer total | (B + R added on top + shipping) × creators + F | 320 (R = 0, no shipping) |
| Commission | round(P × c), where P = B (fee added on top) or B − R (fee included); never on R, F or shipping | 45 |
| Creator net | P − commission + R | 255 (R = 0) |
| Usage-rights fee R (BR-15) | Creator's rates converted to the campaign currency at the live rate when Dynamisia approves the match (for a managed shortlist: when Operations adds the creator to it), rounded half up to whole minor units (cents), then locked. Added on top: funded with the final third. Included: inside B, and must be lower than B (otherwise Dynamisia can't approve the match: "Usage-rights fee is more than the budget") | R = 100: added on top → payer 420, creator 355; included → payer 320, creator 270 |
| Shipping (BR-16) | Dynamisia's quote, paid with the 2/3 payment; the brand always pays the real cost (difference charged or credited with the final third) | e.g. 12.90 |
| Dynamisia revenue | F + commission | 65 |

Display to users is always cumulative: "1/3 funded (100 of 300)", "2/3 funded (200 of 300)", "3/3 funded (300 of 300)". Stripe processing fees are absorbed by Dynamisia (BR-19). Ledger accounts and journal templates: Back Office B.4.

### 11.2 Rounding

| ID | Requirement |
|---|---|
| PAY-001 | All amounts are integers in minor units (cents, pence). M1 and M2 = floor(B ÷ 3) in minor units; M3 takes the remainder, so the three always add up to B exactly. |
| PAY-002 | Commission = round half up of P × c, in minor units (P as in 11.1). |
| PAY-003 | The rates (c, F) are copied onto the campaign at publishing and onto every milestone at creation (BR-05). |

### 11.3 Milestone states

| State | Shown to users as | Meaning |
|---|---|---|
| not_funded | Not funded | Nothing collected |
| requested | Funding requested | A non-payer asked the payer to fund |
| authorizing | Awaiting payment authorization | Payment started (card authentication, bank transfer pending) |
| funded | Funded, held pending approval | Payment succeeded; amount held on the platform |
| on_hold | On hold | Frozen by cancellation request, rejection case or dispute |
| ready | Approved, payment on its way | Approved (all assets) with 3/3 funded; the release is processing or waiting for a hold, the reconciliation block or a failed transfer to clear |
| released | Released | Transfer to the creator's connected account done |
| refunded | Refunded / Partly refunded | Money returned to the payer |
| failed | Payment failed | Charge failed; retry needed |
| disputed | Disputed | Card chargeback or platform dispute in progress |

Release applies to the whole job: when the brand approves every asset (BR-06), all three milestones become released together and one transfer of the creator net is made and the creator is notified (N-CRT-13). Exceptions: settlements, extra rounds and rights extensions (11.11). Confirmed (DEC-06): nothing is released before the deliverables are approved. Creators can see the state of each milestone at every step (PAY-036).

### 11.4 Payer flows

| ID | Requirement |
|---|---|
| PAY-010 | **Fund 1/3 at publishing** (CMP-002). One payment covers M1 for every slot plus the brand fee. Payment page shows a breakdown and the button "Pay [amount]". |
| PAY-011 | **Fund 2/3** after a creator confirms (one payment per job). |
| PAY-012 | **Fund 3/3** when the creator submits (any time after 2/3 is also allowed): "Add the final 1/3 ([amount])", with any add-on usage-rights fee and shipping adjustment as separate lines. There is no separate Release step: approval releases the payment (BR-06, REV-004). |
| PAY-013 | Payment methods: card (with 3-D Secure where required), Apple Pay and Google Pay where available, SEPA Direct Debit (EUR), Bacs Direct Debit (GBP), ACH Direct Debit (USD), bank transfer for amounts above a threshold (default 2,000). The set is controlled by Stripe's available methods for the payer's country. Debit methods stay **Awaiting payment authorization** until Stripe confirms success; the creator is told "Funding is on its way" and production does not start until funded. |
| PAY-014 | Saved payment methods per workspace (Owner) and per agency (agency payer). Default method selection. Removing a method doesn't affect completed payments. |
| PAY-015 | Failed payment: status failed, payer notified (N-PAY-07) with a retry link; after 3 days a staff task. |
| PAY-016 | Non-payers see "Request funding" which notifies the payer (N-PAY-01) with a deep link to the exact funding step. |
| PAY-017 | Every money action shows the confirmation dialog in UI-007 and writes an audit event with the actor, payer, amount, currency and Stripe object ID. |

### 11.5 Creator payouts (Stripe Connect)

| ID | Requirement |
|---|---|
| PAY-030 | Each creator has one **Stripe connected account** (Express type recommended) created when they start payout onboarding from Wallet ("Set up payouts"). Stripe hosts identity verification, bank details and tax forms. Dynamisia stores only the account ID and status fields. |
| PAY-031 | Payout status shown in Wallet: Not set up; In progress; Action needed (with Stripe's requirement text and "Continue setup"); Active; Restricted (payouts paused by Stripe); "Stripe payouts aren't available in your country: use bank transfer payout" with a button to the bank details form (11.5a). |
| PAY-032 | Accepting paid work requires Stripe status Active, or verified manual bank details for creators in countries Stripe doesn't support (GLB-002, 11.5a). If the account becomes Restricted after a job starts, the creator can finish the job; release waits, and the creator is notified (N-CRT-14) to fix the account. Funds stay on the platform until fixed. |
| PAY-033 | **Release** (created by approval, BR-06) creates a transfer of the creator net to the connected account in the campaign currency. Stripe then pays out to the creator's bank on the account's payout schedule (default daily automatic; creators can see "Expected in your bank by [date]" when Stripe provides it). Currency conversion happens at Stripe (CUR-005). **(v2.1, D-19)** Payouts are automatic on the account's schedule; the creator MAY also tap "Pay out now" for an instant payout where Stripe supports it. Who pays the instant-payout fee is OPEN (Q-08); default: Dynamisia absorbs it (BR-19). |
| PAY-034 | Wallet (CRT-23): Available (released, on its way or paid out), Secured campaign funding (funded but not released, per job, "Held pending approval"), Pending (selected but not funded yet), lifetime earned; transaction list (date, campaign, gross, commission, net, status, payout date, amount received in the payout currency); filters; Export CSV; link "Manage payout details" (Stripe Express dashboard). |
| PAY-036 | Milestone visibility for creators: the job page and Wallet show each of the three milestones with its current state (Not funded, Funding requested, Awaiting payment authorization, Funded and held pending approval, On hold, Approved and payment on its way, Released, Refunded), the cumulative amount (1/3, 2/3, 3/3 of the budget) and the date it changed. Creators see states and amounts only, never the payer's payment method or invoices. |
| PAY-035 | Cross-border: the list of countries Stripe supports for payouts comes from configuration maintained by Finance, aligned with Stripe's cross-border payout list. Creators outside that list use manual bank payouts (11.5a); they are never blocked from paid jobs once their bank details are verified. |

### 11.5a Manual bank payouts (countries Stripe doesn't support) (DEC-07)

| ID | Requirement |
|---|---|
| MPO-001 | **Who can use it:** only creators whose payout country is not on the Stripe-supported list. Creators in supported countries must use Stripe payouts. |
| MPO-002 | **Bank details form** (Wallet, "Set up payouts" shows "Bank transfer payout" instead of Stripe): account holder full legal name (must match the legal name on the profile), holder address, bank name, bank country, account currency, IBAN or local account number, SWIFT/BIC, routing or branch code where the country needs one, optional intermediary bank details, and a confirmation checkbox "These are my own bank details and I'm responsible for any tax due on my earnings in my country". Optional upload: a bank statement header or bank letter showing the holder name. |
| MPO-003 | **Privacy:** bank details are private (P), encrypted, never shown to brands, agencies, Operations, Support, Trust and safety or Account managers. Only Finance and Super admin can view them, and every view is logged. The creator sees the details masked (last 4 characters) after saving. |
| MPO-004 | **Verification:** Finance verifies the details once (name match, IBAN/SWIFT format check, document check if uploaded). Statuses: Not set up, Waiting for verification, Verified, Changes needed (with a message), Rejected. Only Verified lets the creator confirm paid jobs. Saving details sends N-STF-12 to Finance; each verification result sends N-CRT-24. Changing bank details after verification sends them back to Waiting for verification and holds pending manual payouts until verified again (N-CRT-24). |
| MPO-005 | **Timing:** a manual payout can only be created when the job is done: approved with 3/3 funded (approval releases it, BR-06). Funds stay on the platform until then, exactly like Stripe payouts. There are no partial or early manual payouts (DEC-06). |
| MPO-006 | **Manual payout queue** (staff Payments page, tab "Manual payouts"): every released job of a manual-payout creator appears with creator, country, job, net amount in campaign currency, release date, bank details status and days waiting. Target: paid within 5 working days of release (configurable). New items send N-STF-12. |
| MPO-007 | **Recording the payout (admin only):** a Finance or Super admin staff member makes the bank transfer from Dynamisia's bank account outside the platform, then records it: date sent, amount sent, currency sent, exchange rate used, transfer fees (who paid them), bank reference, proof of transfer (file upload, required). Above the two-person threshold (11.11) a different admin confirms before it's marked Sent. |
| MPO-008 | **Statuses:** Waiting for release → Ready for manual payout → Sent (with reference and date) → Confirmed received (creator presses "I received it") or Returned by bank (Finance re-opens it and asks the creator to fix details). Each change notifies the creator (N-CRT-23). |
| MPO-008a | **Release for manual-payout creators:** approval works the same; instead of a Stripe transfer it moves the ManualPayout to Ready for manual payout and sends N-STF-12. The milestones show Released; the job becomes **Paid** when the admin records the payout as Sent. |
| MPO-009 | **Creator view:** Wallet shows "Manual bank payout" with the same milestone states as everyone (PAY-036), then the payout status, expected timing ("Usually within 5 working days after release"), and after sending the amount, currency, reference and date. |
| MPO-010 | **Fees and currency:** the creator receives the net amount (budget minus 15% commission). Bank or conversion fees for manual transfers are paid by Dynamisia by default (configurable by Finance per country); the amount actually received may differ because of the creator's own bank charges, and the Wallet says so. |
| MPO-011 | **Invoices and records:** the payer still gets the creator-fee invoice through Stripe and Dynamisia's own invoice (TAX-002). The creator gets a payout statement (PDF) per manual payout and in the monthly earnings statement. Manual payouts are included in Finance exports and in reconciliation (marked "manual"). |
| MPO-012 | **Disputes and refunds:** a job on hold or in dispute can't move to the manual payout queue. Once Sent, a manual payout can't be reversed by the platform; any correction is handled by Finance with the creator directly and recorded. |

### 11.6 Refunds, chargebacks and failures

| ID | Requirement |
|---|---|
| PAY-040 | Refunds are created by Finance staff, or **automatically** by the system for rule-based cases with no judgement involved: campaign cancelled before selection (CMP-007), closed slots (11.11), refunds in CAN-003 rows other than settlements, and No-fault cancellation (CAN-004). Finance sees every automatic refund in the refunds list. A refund is linked to the original payment(s); partial refunds allowed; the brand fee is refunded when a campaign is cancelled before any creator is selected (DEC-03). |
| PAY-041 | Refund statuses: pending, succeeded, failed. The payer is notified (N-PAY-08) with the amount and expected timing. |
| PAY-042 | Card chargebacks (Stripe disputes): all milestones paid by that charge become disputed; Finance receives an urgent task (N-STF-07) with the Stripe response deadline; Finance uploads evidence through the staff console (brief, approvals, delivery logs, messages). If the chargeback is lost after the creator was paid, Dynamisia absorbs the loss for the creator (creators are never clawed back without a staff decision) and the workspace is flagged. |
| PAY-043 | Transfer failures and payout failures: shown on the staff Payments page with the Stripe error; the creator is notified with the action required. |

### 11.7 Stripe events the product must handle

| Stripe event | Product effect |
|---|---|
| checkout.session.completed / payment_intent.succeeded | Milestone(s) → funded; campaign or job status advances; notifications to payer (receipt N-PAY-09), creator, brand roles |
| payment_intent.processing | Milestones → authorizing |
| payment_intent.payment_failed | Milestones → failed; N-PAY-07 |
| charge.refunded / refund.updated | Refund record status; milestone → refunded |
| charge.dispute.created / updated / closed | Milestones → disputed; Finance task; outcome recorded |
| account.updated | Creator payout status (PAY-031); notify on change to Action needed or Restricted |
| transfer.created / transfer.reversed | Release record status; reversal alerts Finance |
| payout.paid / payout.failed (connected accounts) | Wallet payout lines; creator notified (N-CRT-15 paid, N-CRT-16 failed) |
| invoice.finalized (if Stripe Invoicing used) | Invoice record available for download |

Requirements: every webhook is verified, processed idempotently (same event ID processed once), stored with its payload reference, and replayable by Finance from the staff console. If Stripe and Dynamisia disagree, Stripe's state wins and a reconciliation alert is raised (daily reconciliation job comparing funded, released and refunded totals; mismatches appear on STF-06).

### 11.8 Invoices, receipts and tax

| ID | Requirement |
|---|---|
| TAX-001 | Payers receive a **receipt** per payment (N-PAY-09) and a downloadable **invoice** from Dynamisia for the brand fee, commission and shipping (platform services). Invoice numbering: sequential per legal entity, prefix DYN-YYYY-, no gaps. |
| TAX-002 | Creator fees are invoiced through **Stripe** (DEC-05): for each job, Stripe Invoicing issues the invoice for the creator's fee (the creator budget, plus any usage-rights fee added on top) on the creator's behalf, and Dynamisia issues its own invoice for the brand fee, commission and any shipping. Both invoices are linked to the job, emailed to the payer and downloadable from Billing. Creators receive a copy of each invoice issued in their name plus a monthly earnings statement in Wallet. The payments lawyer confirms the self-billing wording and tax treatment per country after company registration. |
| TAX-003 | VAT/sales tax: Stripe Tax (or equivalent) calculates tax on Dynamisia's fees according to the payer's location and VAT ID (reverse charge for valid EU B2B VAT IDs). Tax amounts appear on the breakdown before paying. |
| TAX-004 | Creators provide tax information through Stripe's onboarding (for example W-9/W-8 for US reporting). Year-end tax forms (1099-K or equivalent) are generated through Stripe where applicable. Dynamisia shows "Tax documents" in Wallet when available. |
| TAX-005 | Billing exports: monthly spend CSV and PDF (BRD-22), creator earnings CSV, Finance exports by period, currency, entity. |

### 11.9 Shop payments

| ID | Requirement |
|---|---|
| PAY-050 | Shop purchases are paid by card at checkout by the buying creator. The seller receives price minus the Shop commission (default 15%) as a transfer to their connected account after the 14-day refund window closes with no open refund request. |
| PAY-051 | Sellers must have payout status Active to publish a paid product. Free products are allowed without payouts. |
| PAY-052 | Shop refunds: buyer requests within 14 days with a reason; seller can approve; if the seller doesn't respond in 3 days or declines, Support decides (Support, Finance or Super admin can approve the refund). |

### 11.10 Configuration owned by Finance

Commission rate (campaigns), Shop commission rate, brand fee per currency, budget min/max per currency, bank transfer threshold, two-person rule threshold, payout country list, refund outcome table, value-split percentages (7.1 step 5), invoice entity details, display currencies and the live exchange-rate refresh interval (default 60 minutes). Full key list: Back Office B.3.18. Every change is versioned with who, when, old and new value.

### 11.11 Slots, settlements, extra rounds, rights extensions and thresholds

| ID | Requirement |
|---|---|
| SLT-001 | **Creator slots.** Publishing creates one **slot** per creator needed (CampaignSlot). Milestone 1 of each slot is funded at publishing and belongs to the slot. At selection the slot gets the job, and its Milestone 1 moves to that job. If the job ends (declined, expired, cancelled), Milestone 1 returns to the slot (minus anything refunded or settled). |
| SLT-002 | Slot states: Open → Filled (job confirmed) → Completed (job Paid); Open → Closed (refunded); Filled → Open (job ended). Increasing the number of creators after publishing adds slots and funds their Milestone 1 (CMP-006). |
| SLT-003 | **Close remaining slots.** The Owner or Manager can close any Open slot at any time ("Close this slot" or "Close all open slots"). Its Milestone 1 is refunded automatically. Two days before the campaign deadline, open slots trigger a prompt to the brand ("[n] slots haven't been filled. Keep looking or close them?"). On the deadline, slots still Open are closed and refunded automatically, with N-PAY-08. |
| SLT-004 | Campaign status is derived from slots that aren't Closed (23.1). A campaign with 3 slots where 1 was closed completes when the other 2 are Paid. If every slot is closed with no job ever reaching In production, the campaign becomes Cancelled and the brand fee is refunded (DEC-03), unless it was already refunded under CAN-005. |
| SLT-005 | **Settlement payments** (exception to "release only after approval", DEC-06): only Finance or Super admin can create one, only as the outcome of a cancellation (CAN-003) or dispute (DSP-004). Fields: job, amount (gross, up to the funded total), reason. Commission = 15% of the settlement amount (rounded half up). The creator receives the net by Stripe transfer or manual payout; the rest of the funded amount is refunded. Milestones show Released (settled) for the paid part and Refunded for the rest. Above the two-person threshold a different admin confirms. |
| SLT-006 | **Paid extra revision round** (REV-006): the Owner, Manager or assigned Reviewer proposes it with an amount; the creator accepts or declines in the job (ExtraRoundOffer). On acceptance the payer is asked to fund it (N-PAY-01); the creator starts the extra round only after funding. Commission 15%, no brand fee. It must be funded before approval and is released together with the job at approval. |
| SLT-007 | **Rights extension** (AST-006): the Owner or Manager offers a new term and amount; the creator accepts; the payer funds it and it is released immediately in one step (exception to the whole-job rule because the job is already Paid). Commission 15%, no brand fee. On release, a UsageRightsAmendment updates the agreement's end date and the assets' rights end dates, and both parties get a copy of the new rights summary. |
| SLT-008 | **Two-person threshold** (manual payouts, settlements, dispute money outcomes, staff refunds): per currency, default EUR 1,000, USD 1,100, GBP 900, configurable by Finance. The second admin must be a different person from the one who created the action. |

---

### 11.12 Managed funds (gated) (v1.7)

| ID | Requirement |
|---|---|
| MGF-001 | A brand workspace can work in `admin_managed_fund` mode: the brand deposits a budget (for example USD 2,000) and a Dynamisia account manager allocates it across campaigns and sets the content and budget strategy with the brand. |
| MGF-002 | Deposits are held in Stripe, earmarked per workspace in the ledger and never used for anything else. Drawing from the fund for a milestone still needs the payer's confirmation in the app, or a standing instruction the payer recorded (BR-08). |
| MGF-003 | Recurring campaigns with more than 10 cycles need a managed fund (DEC-36). |
| MGF-004 | The feature stays off (`feature_managed_funds = false`) until the payments lawyer clears it (OPEN-09). Staff workflow: Back Office B.3.4 and B.3.13 C. |

---

## 12. Assets and usage rights

### 12.1 Assets library (BRD-19)

| ID | Requirement |
|---|---|
| AST-001 | Lists every **approved** asset in the workspace (scope applies): thumbnail, campaign, creator short name, asset number, format, length, orientation, approved date, rights summary chip ("Paid social · 12 months"), rights end date, tags. |
| AST-002 | Filters: campaign, creator, format, rights type, rights status (Active, Ending in 30 days, Expired), tags, date. Search by campaign or tag. |
| AST-003 | Actions: Preview, Download (original file), Download all for a campaign (ZIP), Copy share link (logged-in workspace members only), Add tags, View rights. |
| AST-004 | Raw footage is downloadable only when the campaign included raw footage rights. |
| AST-005 | Each download writes an audit event (who, what, when). |
| AST-006 | Rights expiry: 30 days before a time-limited term ends, Owners and Managers get N-BRD-09 "Usage rights end soon" with the list of assets; on the end date the asset gets an "Expired rights" badge (files remain downloadable for archive but the badge warns "Don't use in new ads"). Extending rights: "Ask the creator to extend" opens a message template and an extension offer (amount, new term) the creator accepts; it is paid as a separate one-step payment (SLT-007). |

### 12.2 Usage rights model

| Right | Meaning shown to both sides |
|---|---|
| Organic social | The brand may post the videos on its own social accounts, unpaid |
| Paid social ads | The brand may run the videos as paid ads on social platforms |
| Website and landing pages | The brand may use the videos on its own website and landing pages |
| Email marketing | The brand may use the videos or stills in its emails |
| Raw footage | The brand receives and may edit the raw clips |
| Exclusivity | The creator won't make content for direct competitors in the same category during the term |
| Term | 3, 6, 12 months, or Perpetual, from the approval date |

| ID | Requirement |
|---|---|
| RGT-001 | A **usage rights agreement** record is created when the creator confirms the job: rights list, term, the creator's usage-rights fee and mode (BR-15), start (approval date), end, exclusivity category text, both acknowledgements (brand at publish, creator at confirmation) with timestamps, and the plain-language summary text exactly as shown. |
| RGT-002 | The summary is generated from the selections (not by AI) using fixed templates, for example: "For 12 months from approval, [Brand] may post these videos on its social accounts and run them as paid ads. [Brand] receives the raw clips. No exclusivity." |
| RGT-003 | **Portfolio use is a two-sided setting** (DEC-12). Brand side, per campaign (step 5): "Creators may show this work in their portfolio" (default) or "No portfolio use (required)". Creator side, on the profile: "Flexible: I can accept no-portfolio jobs" (default) or "Portfolio use required: I only take jobs I can show in my portfolio". |
| RGT-004 | **A requirement can't be negotiated.** When the brand sets "No portfolio use (required)", the creator can't ask to change it: the opportunity, application, invitation and confirmation screens all show "No portfolio use: this work can't be shown in your portfolio. This is a requirement of the brand." and the creator accepts it by confirming the job. |
| RGT-005 | **Matching respects both sides (hard filter).** A creator with "Portfolio use required" is never matched to a campaign with "No portfolio use (required)": the campaign doesn't appear in their Opportunities, they can't apply or be invited, they're excluded from Recommended creators, managed shortlists and the brand's "Match for" results for that campaign. In Find creators without a campaign context they appear normally. If a brand opens their profile from that campaign, it shows "Not available for this campaign: this creator requires portfolio use." with Select and Invite disabled. |
| RGT-006 | **Changes after matching.** A brand can switch a published campaign to "No portfolio use" only before any creator is selected; applicants who require portfolio use are told their application was closed because the brand changed the conditions (neutral message). A creator who switches to "Portfolio use required" keeps the jobs already confirmed under their original terms; the new setting applies to future matching only. |
| RGT-007 | When portfolio use is allowed, the creator can add approved assets to their Dynamisia portfolio only after the brand has approved them, and must not include brand-confidential material from the brief. The usage rights agreement (RGT-001) records the portfolio setting. |
| RGT-008 | The Terms page (PUB-05) explains each right with examples. Legal review required before launch. |

### 12.3 Content results (BRD-19, BRD-23, BRD-31; DEC-38)

Brands record where each approved video is published and how it performs on social media and in ads. The numbers come from the brand (typed in or imported), never from Dynamisia's own measurement. Direct connections to TikTok, Meta or other ad accounts are later (P2). In the pilot, adding results is part of the pilot terms (DEC-38). Results are information only: they never change approval, payment, release or a creator's fee (PRN-02, BR-06).

| ID | Requirement |
|---|---|
| RES-001 | **Where it's published.** On each approved asset (Assets, campaign Results tab): "Add where it's published": platform (TikTok, Instagram, Facebook, YouTube, LinkedIn, X, Pinterest, Snapchat, Website, Email, Other), placement (Organic post, Paid ad, Website or landing page, Email), link (required for organic posts, optional for ads), ad or post ID (optional, used by CSV import), published date, notes. One asset can have many publications. **Rights check:** a placement must be covered by the asset's usage rights and still inside the term (12.2); otherwise saving is refused with "Your usage rights don't cover [placement] for this video. Ask the creator to extend." and a link to the extension offer (AST-006). |
| RES-002 | **Results form.** Per publication, results "as of" a date. Organic: views, reach, likes, comments, shares, saves, 3-second views, complete views, average watch time (seconds), follows gained, link clicks. Paid: impressions, reach, 3-second video plays, complete views, clicks, spend (currency), conversions (with the brand's name for it, for example "Trial sign-ups"), conversion value. Required to save: views (organic) or impressions and spend (paid); everything else optional. Whole numbers of 0 or more; spend and value in minor units of the stated currency. Each save is a new version; the latest one is shown and earlier ones stay in history. |
| RES-003 | **CSV import.** "Import CSV" accepts the export of Meta Ads Manager, TikTok Ads Manager or Dynamisia's own template (downloadable). Rows are matched to publications by ad or post ID, then by link. A preview shows matched, unmatched and invalid rows before anything is saved; nothing is saved until the brand confirms. An optional screenshot can be attached as proof to any result. |
| RES-004 | **Checkpoints.** Results are requested 7 days and 30 days after the published date: a "Results to add" task on the brand dashboard and N-BRD-20 to Owners and Managers in scope. A checkpoint counts as done when a result with an "as of" date on or after it exists. Pilot: Dynamisia follows up when a checkpoint is 3 days late (Back Office B.6.4). Missing results never block anything. |
| RES-005 | **Sharing with the creator.** Per publication the brand chooses what the creator sees: "Organic results" (views, engagement, watch time, completion) are shared by default; "Ad results" (spend, CTR, CPM, cost per click, conversions, CPA, ROAS) are shared only when the brand switches them on. The creator gets N-CRT-28 and sees the shared numbers in My stats (16.7). The brand's identity is shown to the creator only as it already is on the job. |
| RES-006 | **Calculated rates** (never typed): engagement rate = (likes + comments + shares + saves) ÷ views; hook rate = 3-second views ÷ views (paid: 3-second plays ÷ impressions); completion rate = complete views ÷ views (or plays); CTR = clicks ÷ impressions; CPM = spend ÷ impressions × 1,000; cost per click = spend ÷ clicks; CPA = spend ÷ conversions; ROAS = conversion value ÷ spend. Shown as "-" when the denominator is 0. Definitions match the metric catalogue (27.4). |
| RES-007 | **Where results show.** Asset card chip ("12.4k views · 4.1% engagement · as of 3 Mar"); campaign Results tab (BRD-31); Insights content results block (6.5); Goals KPIs "From your content results" (6.3.3). Comparisons group by format, hook variant, creator, objective, platform and placement; any group with fewer than 5 publications shows "small sample". |
| RES-008 | **Validation.** Values that can't be true are refused with the field named (for example likes, comments or complete views above views; clicks above impressions; a rate above 100%). A result dated before the published date is refused. |
| RES-009 | **Privacy and access.** Results belong to the workspace (Owners and Managers edit; Reviewers and Viewers read). Other brands never see them. Dynamisia staff see them per the roles table and use them only in aggregate for the founders' daily pilot review and learning records; benchmarks shown to brands come later, only when a segment has at least 5 brands, and never name a brand. |
| RES-010 | **Copy on every results view:** "Results are the numbers your team adds. Dynamisia doesn't promise views, engagement, sales or ad performance, and payment never depends on them." |

---

## 13. Messaging, contact masking and reporting

### 13.1 Threads

| ID | Requirement |
|---|---|
| MSG-001 | One thread per **job** (brand side and the creator). In the pilot (BR-18) the thread is **locked** until the brand has selected the creator and the creator has confirmed; before that, either side can use "Ask Dynamisia", a thread relayed by Dynamisia staff (Back Office BKO-067, OPEN-BKO-13). After confirmation it is unlimited. |
| MSG-009 | **"Ask Dynamisia" before confirmation** (v1.9, pilot, BR-18): creators see an "Ask Dynamisia" button on the opportunity detail (CRT-03) and on their application and invitation (CRT-07); brands see it on each applicant card, the managed shortlist and the campaign Creators tab (BRD-07, BRD-16). It opens a thread in Messages titled "Dynamisia · [campaign] · [creator short name]" with a "Dynamisia" badge, so it's never confused with the job thread. Dynamisia staff answer and pass questions and answers between the two sides in their own words; contact masking applies; first reply within 24 hours. After the creator confirms, the thread becomes read-only and links to the unlocked job thread. **(v2.1, D-13)** "Ask Dynamisia" is reached inside **Ask Dyna** as "Ask the Dynamisia team"; replies are labelled "Dyna (AI)" or "Dynamisia team". The Dynamisia Guide stays a separate entry. |
| MSG-002 | Participants: the creator; brand Owners and Managers with the campaign in scope; assigned Reviewers (read and reply on their assigned job); staff when they join (shown as "Dynamisia team joined the conversation"). Agency members appear with their name and "[Agency] for [Brand]". |
| MSG-003 | Message types: text (up to 4,000 characters), attachments (images, PDF, video up to 500 MB; scanned for malware), system events (selected, funded, submitted, approved, released) shown as small centred lines. |
| MSG-004 | Read receipts per participant ("Seen by Ana at 14:02"), typing indicator optional, unread counts per thread and globally. |
| MSG-005 | Messages page layout: thread list (search, filter: unread, campaign), conversation, and a side panel with job facts (status, deadline, milestones, next action) and "Ask Dyna" (draft a reply; 15.6). Mobile: list then conversation screens. |
| MSG-006 | Email notification for a new message only if the recipient hasn't read it within 15 minutes, batched (max one email per thread per hour). |
| MSG-007 | Messages are never deleted by users; a sender can edit within 5 minutes ("Edited" label). Staff can hide a message for policy reasons (the content is kept for audit, shown as "Hidden by Dynamisia"). |
| MSG-008 | Exports: staff can export a thread as PDF for disputes. |

### 13.2 Contact masking

| ID | Requirement |
|---|---|
| MSK-001 | Applies to messages, proposals, application notes, delivery notes, invitation messages, community posts and replies, Shop listings and Studio notes. Detects and replaces with "[contact hidden]": email addresses; phone numbers (9 or more digits, with + or 00 prefixes and separators); messaging and social links (WhatsApp, Telegram, Instagram, TikTok, LinkedIn, Facebook, Messenger, Snapchat, X/Twitter, YouTube, Calendly, Discord); social handles (@name). |
| MSK-002 | The sender sees a note before sending if something will be hidden: "We hid an email address. Keep conversations on Dynamisia so your work and payment stay protected." The message is still sent with the masked text. |
| MSK-003 | Each masking event is logged (sender, kinds, thread) for Trust and safety. Three masking events within 7 days create a Trust and safety flag (configurable). |
| MSK-004 | Staff messages and the brand profile website field are not masked. Website URLs of the brand's own domain are allowed in briefs. |

### 13.3 Reporting

| ID | Requirement |
|---|---|
| RPT-001 | "Report" is available on messages, profiles, community posts and replies, Shop products. Reasons: spam, harassment, asking to work off-platform, inappropriate content, scam or fraud, intellectual property, other; plus optional details. |
| RPT-002 | Reports go to the Trust and safety queue (STF-11) with priority: harassment and fraud = high. The reporter receives an acknowledgement (N-TS-01) and an outcome notice without details of action taken against the other person (N-TS-02). |
| RPT-003 | Users can block another user in Community (hides their posts). Blocking is not available inside an active job (use Report and Support instead). |

---

## 14. Support, help widget and the Dynamisia Guide

> **v2.1 (D-13, D-49):** Ask Dyna combines Dyna (AI) and "Ask the Dynamisia team"; the Guide is separate. Support page lists requests (ticket, topic, campaign, sent, status) with the 24-hour first-reply promise and its explanation. Articles say "15% commission on production fees only, 0% on usage rights".

### 14.1 Support promise

A first reply from a person within **24 hours, every day of the week** (BR-13). The help widget, the ticket form and confirmation emails show: "A person from the Dynamisia team replies within 24 hours, every day."

### 14.2 Contacting support

| ID | Requirement |
|---|---|
| SUP-001 | Entry points: "Get help from Dynamisia" in the top bar, the help widget (bottom right on every logged-in page), "Ask the team" at the end of every help article, the job and campaign pages ("Get help with this campaign", prefilled), and from a message thread ("Ask Dynamisia to join"). Logged-out visitors see help articles and an email address. |
| SUP-002 | Ticket form: topic (Campaign, Payment, Deliverable dispute, Account, Other), related campaign or job (optional, list of the user's own), message (required, 10–4,000 characters), attachments (optional, up to 5 files, 50 MB each), preferred contact (In-platform chat, Phone call, Video call, Email), preferred time window in the user's time zone (Morning, Afternoon, Evening, Any time), phone number only if Phone call chosen (private, visible to Support only). |
| SUP-003 | On submit: ticket number DYN-#### (sequential), status Received, confirmation on screen and by email (N-SUP-01) with the 24-hour promise and the due time in the user's time zone. |
| SUP-004 | Ticket statuses: Received → In progress → Waiting for you → Resolved → Closed (auto 7 days after Resolved if the user doesn't reopen). Reopening a resolved ticket within 7 days moves it to In progress. |
| SUP-005 | My support requests (BRD-29 / creator equivalent): list with number, topic, status, last update; detail with conversation, attachments, status timeline, "Add a reply", "Mark as resolved". |
| SUP-006 | Users can reply from the ticket page or by replying to the support email (replies threaded into the ticket). |
| SUP-007 | Priority (staff-set or rule-based): Urgent (payment failed with production blocked, safety, account takeover), High (disputes, deadlines within 48 h), Normal, Low. Urgent tickets alert the Support person immediately (N-STF-08). |

### 14.3 Staff side

| ID | Requirement |
|---|---|
| SUP-010 | Queue (STF-12): filters by status, topic, priority, assignee, SLA state (on time, due in under 4 h, overdue); sorted by first-reply due time. Columns: number, requester (name, role, workspace or "Creator"), topic, priority, created, due, assignee, status. |
| SUP-011 | Ticket detail: requester context (role, workspace, campaigns, recent payments; never passwords or card data), linked campaign/job/thread, conversation, internal notes (staff-only), canned replies (managed by Support leads), assign, change status, change priority, merge duplicate tickets, "Join thread" (adds staff to the job thread). |
| SUP-012 | First-reply SLA timer: starts at creation, stops at the first public staff reply (not internal notes, not automatic emails). Shown as countdown; overdue tickets turn red and alert Support leads hourly. |
| SUP-013 | Coverage (v1.7): no hourly rota in the pilot. Every ticket gets a first reply from a person within 24 hours, every day; both founders get a daily open-ticket digest and an alert 4 hours before a breach. Dyna-assisted draft replies may come after the pilot (`feature_dyna_support`), always sent by a person. |
| SUP-014 | Satisfaction: after resolution the user can rate "Did we solve it?" Yes/No plus comment (N-SUP-03). |
| SUP-015 | Reports: first reply time (median, 90th percentile), % within 24 h, tickets by topic, reopen rate, satisfaction. |

### 14.4 Help widget

Button "Help" bottom right. Opens a panel with: search box (help articles), top 3 articles for the current page (by context mapping: page → article slugs), "Ask Dyna" (answers from help articles only, 15.7), "Get help from Dynamisia" (ticket form), and "My support requests". On mobile it opens full screen and sits above the dock.

### 14.5 Dynamisia Guide (help center)

| ID | Requirement |
|---|---|
| HLP-001 | Categories: Brands, Agencies, Creators, Payments, Account and privacy. Search across titles, summaries and bodies with highlights. |
| HLP-002 | Article: title, category, summary, body (headings, lists, images, short videos), "Was this helpful?" Yes/No with optional comment, related articles, last updated date, "Ask the team". |
| HLP-003 | Launch article set (minimum, adapted from the 19 demo articles): How Dynamisia works for brands; Creating your first campaign; Writing a good brief with Dyna; The Brief Qualifier; Choosing creators and fit labels (pilot: "Matched by Dynamisia" on staff-approved matches; the match score section is published when matching opens, BR-18); Protected milestone funding explained; Fees: the brand fee and the 15% commission; Reviewing deliverables and requesting revisions; Usage rights explained; Inviting your team and roles; Working with an agency; Getting started as a creator; How to win your first brief; Getting paid and setting up payouts; Deadlines, revisions and late delivery; Disputes and cancellations; Creator Academy, challenges and Dyna Stars; Your data and privacy; Contacting the team. |
| HLP-004 | Articles are written and published by Support and Operations staff in the Help article editor (STF-17): draft, review, publish, unpublish, version history, audience (public, brands, creators, staff-only). |
| HLP-005 | Help content follows the copy rules (Part 25): no "escrow", no em dashes, never the word "simple". |

---

## 15. Dyna (AI) functional specification

### 15.1 General rules for every Dyna feature

| ID | Requirement |
|---|---|
| AI-001 | Provider: **Anthropic Claude API** (Messages API). The model is configurable by staff per feature (a capable model for brief drafting and the Qualifier; a faster, cheaper model for short assists such as captions, hooks, reply drafts and help answers). Model names are configuration, never hard-coded in product copy. |
| AI-002 | Every Dyna output is labelled with the Dyna badge and "AI suggestion, you decide" (or "Drafted by Dyna" in briefs). Nothing Dyna writes is published, sent or saved as final without a person pressing a button. |
| AI-003 | Structured outputs: features that fill fields request JSON matching a defined schema (15.2 to 15.9); invalid responses are retried once, then the user sees "Dyna couldn't draft this right now. Try again or write it yourself." |
| AI-004 | Context minimization: only the fields listed per feature are sent. Never sent: payment data, emails, phone numbers, addresses, legal names, private creator fields, admin notes, other workspaces' data. |
| AI-005 | Guardrails in every system prompt: use only product claims the brand provided; no performance, health, financial or legal claims; no guarantees of views, sales or results; plain, conversational English; respect the "Do not say" list; never mention competitors by name unless the brand did; no em dashes; never use the word "simple"; never call payments "escrow". |
| AI-006 | Regulated categories (health, supplements, finance, alcohol, gambling, kids, cosmetics claims): if the industry or text matches, Dyna adds a compliance note section and the UI shows an amber notice "This category has advertising rules. Check claims before publishing." |
| AI-007 | Limits: brands 60 brief drafts or section redrafts per workspace per day; Qualifier 30 suggestions per workspace per day; creators 20 Creator Studio assists per month (resets on the 1st, UTC), 30 Ask Dyna messages per day; help answers 30 per user per day. Limits configurable; reaching one shows a clear message and the manual path still works. |
| AI-008 | Logging: each call stores feature, user, workspace or creator, model, input token count, output token count, latency, success/failure, and a hash of the prompt template version. Full prompts and outputs are stored for 30 days for quality review (staff with AI review permission only), then deleted, except outputs the user saved into a record (those live in the record). |
| AI-009 | Feedback: thumbs up/down on every output with optional reason; feeds the AI quality report in Analytics. |
| AI-010 | **AI data-use statement** (privacy notice section "How Dyna uses your information", plus a one-line link under every Dyna button: "How Dyna uses your information"). Draft wording, pending legal check (**OPEN-13**): "Dyna is Dynamisia's AI assistant. When you ask Dyna for a suggestion, we send the information needed for that task (for example your brief, brand profile or the text you typed) to our AI provider, Anthropic, which generates the suggestion and sends it back. We don't send payment details, contact details, addresses or private creator information. Our AI provider processes this information on our behalf to provide the service and does not use it to train its models. We keep a copy of AI requests and suggestions for up to 30 days to check quality and prevent misuse, then delete them, unless you saved the suggestion into your brief or files. Dyna's suggestions can be wrong: you decide what to use." Legal confirms: the provider's current commercial terms on training and retention, the international transfer basis (Anthropic processes data in the US), listing Anthropic as a sub-processor, and whether creators and brands need any additional notice in specific countries. |
| AI-011 | Outage: if the API is unavailable, every Dyna button shows a disabled state with "Dyna is unavailable right now", and all manual paths keep working. |
| AI-012 | Prompt templates are versioned files managed by staff (not editable by users); changes are logged. |

### 15.2 Brief drafting (wizard step 6)

Inputs: campaign title, company, product, website, industry, objective, audience, rough idea, claims/avoid list, formats, platforms, video length, delivery format, assets per creator, social mode, tone (from brand profile), value proposition, positioning statement, linked SMART objective summary, brand guidelines text (first 2,000 characters).

Output schema: `angle` (string), `audience_summary`, `pain_point`, `value_prop`, `recommended_format`, `tone`, `hooks` (array 3–5 strings, each up to 20 words), `concept`, `script` (with timing marks, sized to the video length: about 2.5 words per second), `shot_list` (array of {shot, description, duration}), `broll` (array), `on_screen_text` (array), `ctas` (array 2–3), `checklist` (array, includes technical specs: orientation, resolution, length, audio), `do_not_say` (array, includes the brand's avoid list and generic rules).

"Redraft this section" sends the same inputs plus the current brief and the section name, returning only that section.

### 15.3 Brief Qualifier

Chat: Dyna asks the next missing question in the fixed order (QLF-002) with a short friendly lead-in; it never invents answers. Paste text: extraction schema {website, budget_range, timeline, sentences[], tone_words[]}. Suggest: schema {audience, objective (one of the 12 options), tone, key_message, format (one of the format list)} each with a short "why" sentence.

### 15.4 Pricing and rights explainer (wizard step 5)

Input: budget, creators, rights, term, revisions, fee and commission numbers already computed. Output: 3–5 plain sentences. Numbers are inserted by the product, not generated (Dyna receives the computed numbers and must repeat them exactly; the UI validates that every number in the output matches an input number, otherwise falls back to a fixed template).

### 15.5 Ask Dyna for creators (CRT-10)

Answers questions about briefs, the platform and craft. Context: the creator's public profile fields, their current jobs' briefs (only jobs they're on), help articles. Cannot see other creators, brand private data or payments beyond the creator's own wallet totals. Suggested prompts: "Explain this brief in plain words", "Give me 3 hook ideas for [campaign]", "How do I light a desk shot with a phone?", "When do I get paid?".

### 15.6 Reply drafts in messages

Button "Draft a reply with Dyna" in a thread. Input: last 10 messages of the thread (masked), job facts. Output: one reply draft placed in the composer for editing. Never sends.

### 15.7 Help answers

Answers only from published help articles (retrieval over article text), cites the articles used as links, and says "I'm not sure. Want to ask the team?" with the ticket button when the answer isn't in the articles. Never answers account-specific questions about payments or disputes; routes to a ticket.

### 15.8 Creator Studio assists

Tools: Captions (from the script or transcript), Hook options, CTA options, Tighten the script, Shot directions, Alternative treatment, Timestamped feedback (on the creator's own draft notes and transcript; not a video analysis). Each use consumes one assist (AI-007).

### 15.9 For you recommendations

Rules-first: the candidate list is built by rules (16.5); Dyna only writes the three short sentences "What Dyna noticed", "Try this", "Why it helps" from the rule's data. Rules decide; Dyna phrases.

### 15.10 Daily tip

Picked from a staff-curated list by creator level and recent activity; no generation needed at launch.

---

## 16. Creator growth: Academy, levels, challenges, goals, For you, Dyna Stars

Grow (creator navigation) has tabs: Academy, Challenges, Goals and KPIs, Creator Studio. Everything here is optional. It never affects whether a creator can apply to campaigns, and nothing in Grow is shown to brands except the skill level and earned badges.

### 16.1 Creator Academy (CRT-11, CRT-12)

> **v2.1 (D-61):** the Academy is not live at launch. Creators see the tracks below as a preview with the "Coming soon" badge and disabled buttons (`feature_academy_lessons` = false). Everything in this section applies when it opens.

| ID | Requirement |
|---|---|
| ACD-001 | Launch tracks: Hooks that stop the scroll (about 35 min); Lighting with a phone (25 min); SaaS demo videos (40 min); Raw footage editors love (30 min); Pitching to brands (20 min). Each track has 4–6 lessons (text, images, short video), one badge, and a learning check. |
| ACD-002 | Lesson player: lesson list with ticks, content, "Mark as done", next/previous, progress bar. Progress saves per lesson. |
| ACD-003 | Learning check: 3–5 multiple-choice questions; all must be correct to pass; unlimited retries; correct answers explained after each attempt. |
| ACD-004 | A track is complete when every lesson is marked done and the learning check is passed. Completion awards the badge and **30 Dyna Stars** (once per track). |
| ACD-005 | Tracks and lessons are managed by staff (STF-16): create, edit, reorder, publish/unpublish, set badge name and estimated minutes. |

### 16.2 Skill levels

| Level | Rule (all conditions) |
|---|---|
| Starter | Default |
| Rising | At least 2 Academy tracks complete and at least 3 paid jobs completed |
| Pro | At least 4 tracks complete, at least 8 paid jobs completed, revision rate 25% or lower |

Levels are recalculated after every job completion, track completion and revision request. Levels only go up automatically; a staff member can lower a level with a reason (shown to the creator). Shown to brands as a badge on profiles and as a filter. The Grow page shows "Next level" progress with each condition and its current value.

### 16.3 Challenges (CRT-13, CRT-14)

| ID | Requirement |
|---|---|
| CHL-001 | Short optional practice briefs (Skill, Creativity, Format types; weekly or monthly), each with title, description, rules list, linked Academy skill, example, end date. Practice only: never brand content, never used commercially. |
| CHL-002 | Submission: one video (max 200 MB) and an optional note (masked). One submission per challenge, editable until reviewed. Submitting awards **10 Dyna Stars**. |
| CHL-003 | Staff review (STF-13) with written feedback and status: Submitted → Reviewed (+10 Stars) → Featured (+25 Stars, shown in a "Featured" strip on the Challenges page to other creators, with the creator's consent checkbox at submission). |
| CHL-004 | Staff create and schedule challenges; the creator dashboard shows two current challenges. |

### 16.4 Creator goals and KPIs (CRT-15)

| ID | Requirement |
|---|---|
| CGL-001 | Goal fields: name, KPI (Jobs completed, Approval rate, Revision rate, Average turnaround, Earnings, Median views per video, Engagement rate, Academy lessons completed, Challenges completed, New formats or niches tried, Custom KPI with unit), target, deadline (optional), current value (only for Custom; other KPIs are calculated from platform data). |
| CGL-002 | Progress ring; for "lower is better" KPIs (revision rate, turnaround) progress = target ÷ current, capped at 100%. |
| CGL-003 | "Share my goals with Dynamisia" switch, off by default. When on, staff can see goals (STF-13) and use them for guidance and For you; brands never see them. |

### 16.5 For you (creator dashboard)

Up to 4 dismissible cards. Each: "What Dyna noticed", "Try this", "Why it helps", one action button. Rules (in priority order, max one per rule):

| Rule | Condition | Suggestion |
|---|---|---|
| Shared goal | Sharing on and a goal exists | Related challenge, track or briefs |
| Revision rate | Revision rate above 30% over the last 5 jobs | "Read the brief checklist twice" lesson, Raw footage track |
| Format gap | Profile lacks a format that 3+ open briefs need | Add a sample in that format; related challenge |
| No samples | Fewer than 3 portfolio samples | Upload samples |
| Track next | Started track not finished | Continue track |
| Opportunity | Open brief with match score 80+ not yet applied (pilot: a brief the creator is eligible for under the hard filters, BR-18) | Open the brief |

Dismissed cards don't return for 30 days.

### 16.6 Dyna Stars

| ID | Requirement |
|---|---|
| STR-001 | Non-cash recognition points (BR-10). Shown in the dashboard KPI row, the Grow header and a Stars history list (date, reason, amount). |
| STR-002 | Earning table: complete an Academy track 30; submit a challenge 10; challenge reviewed +10; challenge featured +25; a "Helpful" mark on your Community reply 5 (max 5 helpful awards per rolling 7 days). Staff can add or remove Stars with a reason (logged). |
| STR-003 | Stars can't be spent, transferred, redeemed or converted, and there is no leaderboard. Copy: "Dyna Stars are recognition points. They have no cash value." |

### 16.7 My stats (CRT-33; DEC-38)

A creator's own performance page, under Home. Mobile first. Period filter: last 30 days, 90 days, 12 months, all time. Every number uses the same definition as the metric catalogue (27.4) and only the creator's own work.

| ID | Requirement |
|---|---|
| STA-001 | **Work record cards:** jobs completed; approval rate and revision rate (as in 16.2); first-version approval rate; on-time rate (first submissions on or before the deadline); average turnaround (production start to first submission); applications sent and selection rate (selected ÷ applications); invitation acceptance rate; profile views by brands (last 30 days); times shortlisted. |
| STA-002 | **Earnings:** released, on the way (approved, transfer pending), by currency, with usage-rights fees shown separately; link to Wallet. |
| STA-003 | **Content results:** each of the creator's approved videos with results the brand shared (RES-005): platform, placement, latest views, engagement rate, hook rate, completion rate, average watch time, "as of" date, and ad results only when shared. Best video by the metric the creator picks; medians across their videos; trend against their own earlier videos, never against other creators. |
| STA-004 | Creator goals (16.4) can use these KPIs, including "Median views per video" and "Engagement rate" from shared results. |
| STA-005 | Copy: "These results are shared by the brands you worked with. They help you see what works; they don't change what you were paid." |
| STA-006 | Nothing on this page is shown to brands, except what is already on the brand-facing profile (CRP-005). |

---

## 17. Community (CRT-17 to CRT-19)

| ID | Requirement |
|---|---|
| COM-001 | Creator-only forum. Brands never see it. Categories: General; Tech and SaaS; Beauty and skincare; Travel; Food; Fitness; Lifestyle; regional categories (configurable list, launch: Portugal, Spain, Germany and the Netherlands, Remote, plus additional regions added by staff as the global creator base grows). |
| COM-002 | Posts: title (5–120 characters), body (8–5,000 characters, masked), category, tags (up to 5), optional image or video attachment. Replies: text (masked) with optional attachment. Edit within 30 minutes; delete own post (replies remain as "Post removed by author"). |
| COM-003 | Reactions: "Helpful" on replies (one per creator per reply; awards Stars per STR-002 to the reply author, not for own replies). Post author can mark one reply as "Answer". |
| COM-004 | Groups: public (anyone can join) or invite-only (members invite others; staff can create). Group name, description, members list, posts visible only to members for invite-only groups. Creators can create public groups after reaching Rising (configurable). |
| COM-005 | Search by text and tags, filter by category, sort by latest activity, newest, most helpful. |
| COM-006 | Moderation: Report (13.3); Trust and safety staff (STF-14) can hide, restore, pin, lock, move category, warn, and suspend from Community (time-limited). Hidden content stays visible to its author with "Hidden by Dynamisia: [reason]". |
| COM-007 | Community guidelines page (CRT-19): be kind; no selling outside the Shop; no sharing contact details or moving work off-platform; no brand-confidential content (briefs are confidential); no hate, harassment or adult content; credit others' work. Creators accept the guidelines on first post. |
| COM-008 | Notifications: replies to my post, mentions, Answer marked, moderation actions (N-COM-01..04), with digest options. |
| COM-009 | Official Dynamisia posts appear with the team badge; staff can pin announcements. |

---

## 18. Creator Studio (CRT-16)

| ID | Requirement |
|---|---|
| STU-001 | A workspace for creators to prepare deliverables: projects linked to a job (or "Practice"), each with drafts and versions. |
| STU-002 | A draft holds: uploaded clips (video files, kept private to the creator), script text, captions, on-screen text lines, shot list, notes, and a version history (v1, v2 ... with timestamp and note). |
| STU-003 | Actions: upload, rename, reorder clips, duplicate a draft, compare two versions side by side (text diff for script and captions), restore a version, move a draft to another job. |
| STU-004 | Dyna assists (15.8): 20 per month per creator; meter "x of 20 assists left this month"; outputs can be applied as captions, as on-screen text, or copied to the delivery note. When used up, everything except Dyna still works. |
| STU-005 | "Attach to delivery" sends chosen files and text to the job's upload page as a pre-filled submission (the creator still reviews and submits). |
| STU-006 | Studio files are private: never visible to brands or staff unless attached to a submission, except Trust and safety for policy investigations with an audit entry. Storage limit 20 GB per creator; drafts unused for 180 days are deleted after a 30-day warning (N-CRT-20). |
| STU-007 | Studio is not a video editor at launch (no timeline editing, no rendering). |

---

## 19. Creator Shop (CRT-20 to CRT-24)

> **v2.1 (D-45, DEC-47):** the Creator Shop moves to after the pilot. Its screens are shown as a preview with "Coming soon", buying and selling disabled (flag `feature_shop_selling` = false); the Wallet "Shop sales" tab and creator-made courses get the same badge.

| ID | Requirement |
|---|---|
| SHP-001 | Marketplace where creators sell learning products to other creators. Only creators can browse and buy (BR-09). Product types: Course, Lesson, Template, Preset pack, Guide. |
| SHP-002 | Product fields: title (5–90), type, description (40–3,000, masked), price (0 or 3 to 500 in the seller's payout currency, shown to buyers in their currency approximately), cover image, files (PDF, video, ZIP, preset files; up to 2 GB total), what's included list, level (Beginner, Intermediate, Advanced), tags. |
| SHP-003 | Seller requirements: Approved creator profile; payout status Active for paid products (PAY-051); accept the Shop seller terms (original work, no brand-confidential material, no client footage). |
| SHP-004 | Product statuses: Draft → Waiting for approval → Approved (live) / Changes requested / Rejected → Unlisted (seller) / Removed (staff). Staff approval (STF-16) checks originality, quality, policy. |
| SHP-005 | Listing: filters by type, level, price range; sort by newest, popular, price. Product page: cover, title, seller short name and level, description, included items, price, Buy button, "x creators bought this" (shown after 5 sales), price breakdown visible to the seller only. |
| SHP-006 | Purchase: card checkout; access to files immediately in "Your purchases"; receipt (N-SHP-01); seller notified (N-SHP-02). Files are downloadable by the buyer only (signed links). |
| SHP-007 | Refunds within 14 days (PAY-052). Seller balance for a sale is Pending during the 14 days, then Available and transferred (PAY-050). |
| SHP-008 | Wallet tab "Shop sales": pending, available, sales count, list (date, product, buyer short name, price, commission, net, status). |
| SHP-009 | Reviews and ratings for Shop products: out of scope at launch. |

---

## 20. Staff console

### 20.1 Staff roles (summary; full matrix in Part 3)

| Role | Purpose |
|---|---|
| Super admin | Everything, plus staff accounts, configuration, audit export |
| Operations | Campaign quality, creator approval, matching, deliverable moderation, disputes (non-money parts), Qualifier review, challenges, Academy |
| Finance | Payments, refunds, chargebacks, payouts, invoices, money parts of disputes, configuration of fees |
| Support | Tickets, help articles, account assistance, "View as" (read-only) |
| Trust and safety | Community, Shop product review, reports, Trust and safety queue, under-18 blocklist, "View as" (read-only) |
| Account manager | Assigned workspaces and agencies: strategy, campaign follow-up, managed-fund allocations |

### 20.2 Overview (STF-01)

KPI cards (Part 27 definitions): Registered brands; Approved creators; Active campaigns; Creator-match rate; Average time to match; Average turnaround; First-version approval rate; Revision rate; Total campaign value; Estimated Dynamisia commission (plus brand fees); Open disputes; Repeat-brand rate. Plus work queues with counts and links: creators waiting for review, managed matches due, campaigns missing information, delivery risks, reviews overdue, funding overdue, tickets near SLA, reports, products waiting for approval, Qualifier briefs waiting.

### 20.3 Campaigns (STF-02, STF-03)

| ID | Requirement |
|---|---|
| ADM-001 | List of all campaigns with filters: status, risk flag, brand, payer type, currency, date, visibility, managed. Risk flags: Missing information (missingDetails not empty after publish), Funding overdue, No applicants after 5 days, Deadline in 48 h with no submission, Overdue delivery, Review overdue, Final 1/3 overdue, Dispute open. |
| ADM-002 | Campaign management page: everything the brand sees, plus applicants and all creators considered, internal notes (staff-only, with author and time), timeline of all events including staff actions, payments with Stripe IDs, and actions: change status (with reason; only allowed transitions in Part 23 unless Super admin overrides with a reason), invite creators on behalf of the brand, manually match (create a job for a creator who agreed), extend deadlines, join thread, pause campaign, cancel campaign (Finance confirms money outcomes). |
| ADM-003 | Every staff action that the brand or creator would notice appears in their Activity as "Dynamisia team: [action]" (internal notes never do). |

### 20.4 Creators (STF-04)

Approval queue (CRA-002) with portfolio, onboarding assignment, private socials, masking flags; list of all creators with filters (status, country, level, niche, payout status, flags); creator detail with jobs, private feedback received, Stars history, Community standing, actions: approve, request changes, reject, flag, suspend, reinstate, set portfolio quality tier, adjust level (with reason), adjust Stars (with reason), add internal note.

### 20.5 Brands (STF-05) and Accounts (STF-10)

Brands: workspaces with Owners, members, agencies, campaigns, spend, flags, notes; actions: flag, suspend workspace, add note, view Qualifier briefs. Accounts: search any user, organizations and delegations, sessions, two-step status, lock/unlock, force password reset, resend verification, "View as" (Super admin, Operations, Support and Trust and safety; read-only, banner and logging as in ACL-007).

### 20.6 Payments (STF-06)

Tables: payments (filter by status, currency, payer, date), milestones on hold, final thirds waiting, blocked releases, refunds, chargebacks with deadlines, transfers and payout failures, reconciliation mismatches, webhook log with replay, **Manual payouts** tab (11.5a: bank details to verify, payouts ready, sent, returned). Actions (Finance): verify bank details, record manual payouts (admin only, with proof; second admin above threshold), create refund, mark on hold/remove hold (with reason), retry transfer, upload chargeback evidence, export.

### 20.7 Deliverables moderation (STF-07)

Queue of submissions for campaigns with "Dynamisia pre-check" and any submission flagged (malware, policy, reports). Actions: Pass to brand, Return to creator with notes, Block (policy), add note. Preview and download for moderation only, logged.

### 20.8 Disputes (STF-08)

Per 10.8: queue, case page with evidence, both parties' timelines, proposed resolution builder, money outcome requiring Finance confirmation, second-review flow, templates for messages.

### 20.9 Trust and safety (STF-11)

Reports queue, masking flags, suspicious signals (several accounts on one payment method, many applications in minutes, repeated off-platform attempts, mismatched countries), actions: warn, restrict messaging, suspend, ban (Super admin), with templates; the affected person receives N-TS-03.

### 20.10 Creator growth (STF-13) and Community (STF-14)

Challenge submissions review; challenge scheduling; shared creator goals (read-only); Academy content editor (STF-16); Community moderation per COM-006.

### 20.11 Brief Qualifier (STF-15)

Tabs: **Review** (queue of briefs Ready for manual review; full answers with labels, brand objectives and positioning, completeness, a review form: notes, suggested next step (Proceed to brief / Request info / Book a call), save marks Reviewed and notifies the brand N-BRD-13); **Rules** (field weights; editable by Operations; changes versioned); **Records** (learning records list); **Insights** (counts by objective, budget band, most common missing fields, suggestion acceptance rate); **Data protection** (retention settings and deletion of a brand's Qualifier data on request).

### 20.12 Staff accounts (STF-18), Configuration (STF-21), Audit log (STF-19)

Staff accounts: Super admin invites staff by email, assigns one or more staff roles, enforces two-step verification, can disable accounts. The founding Super admin account (hello@dynamisia.com) is provisioned through a trusted backend process with only a securely generated password hash stored and a forced password change at first login; credentials never appear in frontend code, repository files, local storage or frontend environment variables. Configuration: currencies, fees, commission, budget limits, option lists (objectives, formats, industries, niches, languages, dialects, capabilities, equipment, styles, regions), timers, AI limits and models, match weights, Qualifier weights, notification templates. Audit log: every sensitive action (Part 26), filter and export (Super admin).

### 20.13 Learning records

Structured records created by the Qualifier (suggestion shown, accepted, edited, rejected; handoff), managed match reasons and staff reviews. Fields in Part 22. Used for internal insight only; never used to score brands.

---

## 21. Notifications and emails

### 21.1 Channels and rules

| ID | Requirement |
|---|---|
| NTF-001 | **(v2.1, D-24)** Channels: **In-app** (bell list with unread count, plus page banners where stated), **Email** and **browser push** (opt-in, plain wording, web push tokens). SMS and mobile-app push stay out of scope at launch. |
| NTF-002 | Every notification has: ID (event type), recipient, channel(s), title, body, deep link, created time, read time, related records (campaign, job, ticket...). In-app notifications stay 90 days. |
| NTF-003 | Preferences (BRD-28 / CRT-28): per category, in-app on/off and email Instant / Daily digest / Off. **Mandatory** notifications (marked M below) can't be switched off: security, money, legal, deadlines that block payment, dispute changes, support replies. |
| NTF-004 | Daily digest: sent at 08:00 in the recipient's time zone, only if there's something unread. |
| NTF-005 | Email sending through a transactional provider (for example Resend or Postmark): SPF, DKIM and DMARC on the sending domain; from "Dynamisia <notifications@dynamisia.com>"; reply-to set to a per-thread or per-ticket address where replies are supported (messages and tickets). Bounces and complaints are recorded and stop further non-mandatory emails to that address. |
| NTF-006 | Every email has: plain-text version, the brand header (Bridge logo), one primary button, the reason line ("You're getting this because you're the payer for Spring hooks"), and a footer link to preferences (except security emails). Language: English (OPEN-02). |
| NTF-007 | Quiet consolidation: several events of the same type for the same recipient within 10 minutes are merged into one email ("3 new applications for Spring hooks"). |
| NTF-008 | Recipients are resolved at send time with current roles and scopes (a removed member receives nothing). Agency-paid money notifications go to agency payers; brand-paid to brand Owners (and Finance members for receipts and invoices). |
| NTF-009 | Timing column below uses: "Instant" (within 1 minute), or a delay/reminder schedule. All times respect the campaign deadline time zone for deadlines and the recipient's time zone for display. |

### 21.2 Notification catalogue

**Accounts and workspaces**

| ID | Event | Recipient | Channel | Timing | M |
|---|---|---|---|---|---|
| N-ACC-01 | Sign-up: verify your email | New user | Email | Instant; resend on request | M |
| N-ACC-02 | Email verified | User | In-app | Instant | |
| N-ACC-03 | Password reset link | User | Email | Instant | M |
| N-ACC-04 | Account locked after failed logins | User | Email | Instant | M |
| N-ACC-05 | Password, email or two-step settings changed | User (old email) | Email | Instant | M |
| N-ACC-06 | Welcome (brand) with three next steps | Owner | Email + in-app | Instant after onboarding | |
| N-ACC-07 | New sign-in from a new device | User | Email | Instant | M |
| N-ACC-08 | Data export ready | User | Email | When ready | M |
| N-ACC-09 | Account deletion scheduled / completed | User | Email | Instant | M |
| N-WSP-01 | Invitation to join a workspace | Invitee | Email | Instant; reminder after 3 days if pending | |
| N-WSP-02 | Invitation accepted | Inviter | In-app | Instant | |
| N-WSP-03 | Your role or access changed | Member | Email + in-app | Instant | M |
| N-WSP-04 | You were removed from a workspace | Member | Email | Instant | M |
| N-WSP-05 | Agency proposes a team member | Owners | Email + in-app | Instant; reminder after 3 days | |
| N-WSP-06 | Workspace ownership transferred by Dynamisia (how to contest within 30 days) | Former Owners | Email | Instant | M |
| N-AGY-01 | Brand wants to connect your agency | Agency admins | Email + in-app | Instant | |
| N-AGY-03 | Welcome (agency) with next steps: add client brands, invite your team | Agency admin | Email + in-app | Instant after onboarding | |
| N-AGY-04 | Invitation from an agency to join or take ownership of a client workspace | Brand person invited | Email | Instant; reminder after 3 days | |
| N-AGY-05 | Brand accepted ownership or joined a client workspace | Agency admins | Email + in-app | Instant | |
| N-AGY-06 | Agency requests to connect to your workspace | Brand Owners | Email + in-app | Instant; reminder after 3 days | |
| N-AGY-07 | Connection accepted, declined or ended | Agency admins and the other side | Email + in-app | Instant | M |
| N-AGY-02 | Brand revoked or changed agency access | Agency admins and affected members | Email + in-app | Instant | M |

**Brand side**

| ID | Event | Recipient | Channel | Timing | M |
|---|---|---|---|---|---|
| N-BRD-01 | New application | Owners, Managers in scope | In-app; email per preference (digest default) | Instant / consolidated | |
| N-BRD-02 | Invitation accepted or declined by creator | Inviter, Managers in scope | In-app | Instant | |
| N-BRD-03 | Creator declined selection or didn't confirm in 72 h | Owners, Managers in scope | Email + in-app | Instant | |
| N-BRD-04 | Submission ready for review | Assigned reviewers or Owners/Managers in scope | Email + in-app | Instant | M |
| N-BRD-05 | Review window ending | Same as N-BRD-04 | Email + in-app | 48 h and 24 h before end | M |
| N-BRD-06 | Creator submitted a new version after revision | Same as N-BRD-04 | Email + in-app | Instant | M |
| N-BRD-07 | Managed shortlist ready | Owners, Managers in scope | Email + in-app | Instant | |
| N-BRD-08 | New message from creator | Thread participants (brand side) | In-app; email if unread after 15 min | Batched hourly | |
| N-BRD-09 | Usage rights end soon | Owners, Managers | Email + in-app | 30 days before end | |
| N-BRD-10 | Campaign has no applicants after 5 days | Owners, Managers in scope | Email + in-app | Day 5 after publish | |
| N-BRD-11 | Brief updated and acknowledged by creator | Owners, Managers in scope | In-app | Instant | |
| N-BRD-12 | Update your objective numbers | Objective owner or Owners | Email + in-app | 30 days after last update, then monthly | |
| N-BRD-13 | Qualifier brief reviewed by Dynamisia | Requester and Owners | Email + in-app | Instant | |
| N-BRD-14 | Shipping: creator marked product received | Owners, Managers in scope | In-app | Instant | |
| N-BRD-16 | Replacement window started: select a replacement within 48 hours (countdown) | Owners, Managers in scope | Email + in-app + banner | Instant; reminder at 24 h | M |
| N-BRD-17 | Dynamisia changed a deadline or campaign setting (extension, pause, slot closed by staff, production clock moved after delivery) | Owners, Managers in scope | Email + in-app | Instant | M |
| N-BRD-18 | Invitation not sent after Dynamisia review (neutral reason category, link to managed match) | Inviter, Managers in scope | In-app; email digest | Instant | |
| N-BRD-19 | Shipping update: shipped (carrier and tracking link), delivered, or incident; never an address | Owners, Managers in scope | Email + in-app | Instant | |
| N-BRD-20 | Add results for a published video (7-day and 30-day checkpoints, RES-004) | Owners, Managers in scope | Email + in-app | At checkpoint, 09:00 workspace time | |
| N-BRD-15 | Post link added (social post campaigns) | Owners, Managers in scope | In-app | Instant | |

**Payments**

| ID | Event | Recipient | Channel | Timing | M |
|---|---|---|---|---|---|
| N-PAY-01 | Funding requested (1/3, 2/3, 3/3 or cycle) | Payer(s) | Email + in-app + dashboard banner | Instant; reminder after 48 h | M |
| N-PAY-02 | Creator confirmed: add 2/3 funding (for shipping campaigns, sent once Dynamisia's shipping quote exists, with shipping as a separate line) | Payer(s) | Email + in-app | Instant | M |
| N-PAY-03 | 2/3 funding reminder | Payer(s) | Email + in-app | 24 h and 48 h after confirmation | M |
| N-PAY-04 | Content submitted: add the final 1/3 (and any add-on usage-rights fee) so it can be approved; approval releases the payment | Payer(s) | Email + in-app | Instant | M |
| N-PAY-05 | Final 1/3 reminder | Payer(s) | Email + in-app | 24 h and 48 h after submission | M |
| N-PAY-06 | Next recurring cycle needs funding | Payer(s) | Email + in-app | 3 days before cycle start | M |
| N-PAY-07 | Payment failed | Payer(s) | Email + in-app | Instant | M |
| N-PAY-08 | Refund issued | Payer(s), Finance members | Email | Instant | M |
| N-PAY-09 | Receipt and invoice available | Payer(s), Finance members | Email | Instant after success | M |
| N-PAY-10 | Milestones put on hold / hold removed | Payer(s), creator | Email + in-app | Instant | M |

**Creator side**

| ID | Event | Recipient | Channel | Timing | M |
|---|---|---|---|---|---|
| N-CRT-01 | Welcome and onboarding assignment | Creator | Email + in-app | Instant | |
| N-CRT-02 | Profile approved | Creator | Email + in-app | Instant | |
| N-CRT-03 | Profile changes requested | Creator | Email + in-app | Instant | M |
| N-CRT-04 | Profile rejected or suspended | Creator | Email | Instant | M |
| N-CRT-05 | Invitation to a campaign | Creator | Email + in-app | Instant; reminder at day 3 | |
| N-CRT-06 | You were selected: confirm within 72 h | Creator | Email + in-app | Instant | M |
| N-CRT-06R | Confirmation reminder | Creator | Email + in-app | 48 h after selection | M |
| N-CRT-07 | Funding added: you're cleared to start | Creator | Email + in-app | Instant | M |
| N-CRT-08 | Application not selected (campaign staffed) | Applicant | In-app; email digest | Instant | |
| N-CRT-09 | Deadline reminder | Creator | Email + in-app | 3 days and 1 day before | M |
| N-CRT-10 | Brief updated: please review | Selected creators | Email + in-app | Instant | M |
| N-CRT-11 | Content approved | Creator | Email + in-app | Instant | M |
| N-CRT-12 | Revision requested / revision due tomorrow | Creator | Email + in-app | Instant; 1 day before revision due | M |
| N-CRT-13 | Payment released | Creator | Email + in-app | Instant | M |
| N-CRT-14 | Payout account needs attention | Creator | Email + in-app | Instant; weekly until fixed | M |
| N-CRT-15 | Payout sent to your bank | Creator | In-app; email per preference | On Stripe event | |
| N-CRT-16 | Payout failed | Creator | Email + in-app | On Stripe event | M |
| N-CRT-17 | New message from brand | Creator | In-app; email if unread after 15 min | Batched hourly | |
| N-CRT-18 | New opportunities that fit (match 70+) | Creator | Email digest (weekly default) | Weekly Monday 09:00 local | |
| N-CRT-19 | Onboarding assignment reviewed / challenge reviewed | Creator | In-app; email | Instant | |
| N-CRT-20 | Studio drafts will be deleted | Creator | Email | 30 days before | M |
| N-CRT-21 | Product shipped (tracking added) | Creator | Email + in-app | Instant | |
| N-CRT-22 | Level up / badge earned | Creator | In-app | Instant | |
| N-CRT-23 | Manual bank payout ready, sent or returned | Creator | Email + in-app | Instant | M |
| N-CRT-24 | Bank details verified, changes needed or rejected | Creator | Email + in-app | Instant | M |
| N-CRT-25 | Application not progressed after Dynamisia review (neutral copy) | Applicant | In-app; email digest | Instant | |
| N-CRT-26 | Shipping update: delivery confirmed, or incident with replacement and deadline pause | Creator | Email + in-app | Instant | M |
| N-CRT-27 | Dynamisia changed your job deadline (extension, pause, delivery-based start) | Creator | Email + in-app | Instant | M |
| N-CRT-28 | New results shared on your video (RES-005) | Creator | In-app; email digest | Batched daily | |

**Disputes, support, trust and safety, community, shop**

| ID | Event | Recipient | Channel | Timing | M |
|---|---|---|---|---|---|
| N-DSP-01 | Dispute or cancellation request opened | Other party, payer, Operations | Email + in-app | Instant | M |
| N-DSP-02 | Dispute needs your response | Party asked | Email + in-app | Instant; reminder after 48 h | M |
| N-DSP-03 | Proposed resolution | Both parties | Email + in-app | Instant | M |
| N-DSP-04 | Dispute resolved or closed | Both parties | Email + in-app | Instant | M |
| N-SUP-01 | Ticket received (with 24 h promise and due time) | Requester | Email + in-app | Instant | M |
| N-SUP-02 | Support replied | Requester | Email + in-app | Instant | M |
| N-SUP-03 | Ticket resolved: did we solve it? | Requester | Email | Instant | |
| N-TS-01 | Report received | Reporter | In-app | Instant | |
| N-TS-02 | Report outcome | Reporter | In-app | When closed | |
| N-TS-03 | Warning, restriction or suspension | Affected user | Email + in-app | Instant | M |
| N-COM-01 | Reply to your post | Post author | In-app; email digest | Instant | |
| N-COM-02 | Mention | Mentioned creator | In-app | Instant | |
| N-COM-03 | Your reply was marked Answer or Helpful | Reply author | In-app | Instant | |
| N-COM-04 | Your post was hidden | Author | In-app + email | Instant | M |
| N-SHP-01 | Purchase receipt | Buyer | Email + in-app | Instant | M |
| N-SHP-02 | You made a sale | Seller | In-app; email per preference | Instant | |
| N-SHP-03 | Refund requested / decided | Seller and buyer | Email + in-app | Instant | M |
| N-SHP-04 | Product approved / changes requested / rejected | Seller | Email + in-app | Instant | |

**Staff (internal)**

| ID | Event | Recipient | Channel | Timing |
|---|---|---|---|---|
| N-STF-01 | New creator waiting for review | Operations | In-app queue | Instant; daily summary email |
| N-STF-02 | Managed match requested (48 h SLA) | Operations | In-app + email | Instant; alert at 36 h |
| N-STF-03 | Qualifier brief sent for review | Operations | In-app | Instant |
| N-STF-04 | 2/3 funding overdue 72 h | Operations | In-app | At 72 h |
| N-STF-05 | Brand review window ended without decision | Operations | In-app + email | At end |
| N-STF-06 | Delivery overdue (deadline + 1 day) | Operations | In-app | At deadline + 1 day |
| N-STF-07 | Chargeback opened (response deadline) | Finance | Email + in-app | Instant |
| N-STF-08 | Urgent ticket / SLA near breach (4 h before) and breached | Support role (both founders in the pilot) | In-app + email | Instant; hourly while overdue |
| N-STF-09 | Final 1/3 not funded 48 h after submission | Operations, Finance | In-app | At 48 h |
| N-STF-10 | Reconciliation mismatch or webhook failure | Finance, Super admin | Email | Instant |
| N-STF-11 | Product or report waiting | Trust and safety | In-app | Instant |
| N-STF-12 | Manual payout ready / bank details to verify | Finance | In-app + daily email | Instant; alert when over 5 working days |
| N-STF-13 | A brand selected a creator still pending review: review within 48 h | Operations | In-app + email | Instant |
| N-STF-15 | Replacement needed within 48 h (only creator left before production) | Operations | In-app + email | Instant |
| N-STF-14 | New self-serve agency signed up | Operations | In-app | Instant |
| N-STF-16 | Shipping task created: quote needed | Operations | In-app + email | Instant |
| N-STF-17 | Money action waiting for second approval (every 24 h; final notice at 14 days) | Finance, Super admin (not the creator of the request) | In-app + email | Instant; every 24 h |
| N-STF-18 | Trust and safety case high or critical | Trust and safety, Super admin | In-app + email | Instant |
| N-STF-19 | Configuration, feature flag or product text changed | Super admins | Email | Instant |
| N-STF-20 | Matching queue item waiting more than 24 h | Operations | In-app | Once, then daily |
| N-STF-21 | Managed-fund allocation insufficient for the next milestone or cycle | Account manager, Finance | In-app + email | Instant |
| N-STF-22 | Staff security event: lockout, new device, role change, 2FA reset, break-glass access | Super admins | Email | Instant |
| N-STF-23 | Under-18 blocklist hit at sign-up or profile change | Trust and safety | In-app | Instant |
| N-STF-24 | Shipping quote missing 24 h after confirmation, or not shipped 2 days after 2/3 funding | Operations | In-app + email | At threshold |
| N-STF-25 | Daily pilot review ready: red and amber metrics, stuck items, actions due today (Back Office B.6.4) | Super admins; other staff who opt in | Email + in-app | Daily 07:30 Europe/Lisbon during the pilot |
| N-BRC-01 | Announcement from Dynamisia (broadcast; never mandatory) | Selected audience | In-app + email per preference | On send |

---

## 22. Data structure: every entity and field

### 22.0 Conventions (apply to every table)

| Rule | Detail |
|---|---|
| Keys and time | Every table has `id` (UUID) unless a composite key is stated, plus `created_at` and `updated_at` (UTC). Soft delete uses `deleted_at`. "FK" means a foreign key to the named table. |
| Money | Integer minor units (`*_minor`) plus `currency` (ISO 4217). Never floats. |
| Tenant | **The tenant is the brand workspace (3.10).** Every workspace-owned table carries a non-null `workspace_id` FK, written on the row itself, including tables reached through a job or a campaign, so Row-Level Security never has to resolve the tenant through joins. Agency-owned rows carry `agency_id`; creator-owned rows carry `creator_id`. |
| Lists | A list of foreign keys or a list of structured items is **always a join table** with its own FKs and indexes (22.11). A PostgreSQL `text[]` is allowed only for (a) option codes from a fixed list in Appendix A or configuration (for example `formats`, `languages`), with a GIN index where filtered, and (b) short plain-text lists never referenced elsewhere (for example a challenge's rules). |
| JSON | `jsonb` only for immutable snapshots (a brief version, an outcome snapshot, a config value) or raw provider payloads. Anything filtered, joined or updated on its own is a column or a table. |
| Identity | Credentials, passwords, password hashes, TOTP secrets and sign-in sessions live in **Firebase Identity Platform**, never in PostgreSQL. PostgreSQL keeps the link (`firebase_uid`) and the flags the app needs (22.1). |
| Classification | Every column has a data class: **public** (shown to anyone allowed to see the screen, for example a creator's display name on a public profile), **internal** (operational data, default), **personal** (identifies or relates to a person: GDPR personal data), **sensitive** (personal data needing extra protection: exact address, phone, bank details, demographic opt-ins, private feedback, original unmasked messages), **secret** (tokens, hashes, provider secrets; never shown, never logged, never exported). Each table below states its **default class**; only columns of a different class are tagged inline as `[public]`, `[personal]`, `[sensitive]` or `[secret]`. Sensitive and secret columns are encrypted at the column level; all data is encrypted at rest and in transit (26.3). |
| Access codes | Each table states who can reach its rows (3.10): **M** brand members of that workspace by role and scope (ACL-009); **G** agency members through an active delegation within the ceiling (ACL-010); **K** the creator linked by application, invitation or job (ACL-011), only the columns listed for creators; **O** the owning creator, user or agency only; **S** staff by staff role (ACL-012); **Y** the system identity only (ACL-013). Anything not listed is refused by RLS. |

Table headers read: **Entity** `table_name` · owner · access · default class.

### 22.1 Identity and access

**User** `users` · platform · O, S · personal
firebase_uid (unique) [secret], email (unique), email_verified_at, full_name, account_type (brand_user | creator | staff), country, time_zone, locale (honoured for all customer text, LNG-001), display_currency (CUR-004), status (active | disabled | deactivated | deleted), tokens_valid_after (all Firebase ID tokens issued before this time are refused: used for sign-out everywhere, role changes and lockouts), must_change_password (bool; true for the provisioned admin and after a staff reset, ACC-017), mfa_enrolled (bool, mirrored from Firebase), mfa_reenroll_required (bool; set when two-step verification must be set up again, for example after a recovery or a role that requires it, ACC-013), last_login_at [internal], terms_accepted_at [internal], terms_version [internal], marketing_opt_in [internal]. No password, password hash, TOTP secret or lockout counter is stored here: Firebase enforces passwords, TOTP and the lockout rule (ACC-011), and the app reacts through `status` and `tokens_valid_after`.

**UserSession** `user_sessions` · user · O, S · personal
A record of sign-ins for the "Sessions and devices" list in Account settings (ACC-01), not a credential: user FK, firebase_auth_time, device_label, ip [personal], user_agent, created_at, last_seen_at, revoked_at. Revoking a session sets `users.tokens_valid_after`.

**StaffRoleAssignment** `staff_role_assignments` · platform · S (Super admin) · internal
user FK, role (super_admin | operations | finance | support | trust_safety | account_manager), extra_permissions text[] (dispute_lead | ai_review), granted_by FK users, granted_at, revoked_at.

**Workspace** `workspaces` · workspace (its own row) · M, G, S · internal
name [public on agency-run and creator-facing screens], slug, industry, company_stage, company_size, country, time_zone, billing_currency, monthly_content_budget_minor, typical_budget_band, primary_objective, status (active | archived | suspended | deletion_requested), archived_at, ownership_status (brand_owned | agency_managed | claim_pending), managed_by_agency_id FK agencies (nullable), created_by FK users, created_by_agency (bool).

**Membership** `memberships` · workspace · M (Owner), S · internal
workspace_id, user FK, role (owner | campaign_manager | content_reviewer | finance | viewer), scope_type (all | campaigns | assignments | shared_items), via (direct | agency), agency_id FK (nullable), status (active | proposal | no_access), invited_by FK users. Scopes are rows in `membership_campaign_scopes` and `membership_review_assignments` (22.11).

**WorkspaceInvitation** `workspace_invitations` · workspace · M (Owner), S · personal
workspace_id, email, role, scope_type, token_hash [secret], status (pending | accepted | expired | revoked), expires_at [internal], sent_by FK users, accepted_by FK users. Campaign scopes in `workspace_invitation_campaigns`.

**Agency** `agencies` · agency · O (agency members), linked workspaces' Owners see name and status, S · internal
name [public], website, country, time_zone, billing_currency, team_size, services text[], contact_name [personal], contact_email [personal], typical_clients_band, status (active | suspended), verified_at, verified_by FK users, created_via (self_serve | staff | brand_user), created_by FK users.

**AgencyMember** `agency_members` · agency · O (agency admins), S · internal
agency_id, user FK, agency_role (admin | payer | member), status (active | removed).

**AgencyInvitation** `agency_invitations` · agency · O (agency admins), S · personal
agency_id, email, agency_role, token_hash [secret], status (pending | accepted | expired | revoked), expires_at [internal], sent_by FK users, accepted_by FK users.

**Delegation** `delegations` · workspace + agency · M (Owner), O (agency admins), S · internal
workspace_id, agency_id, role_ceiling, approval_required (bool), status (pending | active | declined | withdrawn | revoked), requested_by_side (brand | agency), granted_by FK users, revoked_at.

### 22.2 Brand profile and strategy (all workspace-owned: carry `workspace_id`; access M, G, S)

**BrandProfile** `brand_profiles` (1:1 workspace) · internal
workspace_id (unique), website [public], description [public], product_or_service, target_audience, value_proposition, tone_of_voice, claims_and_avoid, guidelines_text, logo_file_id FK files, contact_name [personal], contact_email [personal], legal_name, billing_address [personal], tax_id [personal], billing_contact_email [personal], default_objective, default_product, default_audience, default_usage_term, approval_workflow (single | two_step | precheck), default_revision_rounds. Billing columns: Owner and Finance only.

**BrandSocialLink** `brand_social_links` · internal: workspace_id, platform (instagram | tiktok | linkedin | youtube | other), url.

**BrandFile** `brand_files` · internal: workspace_id, file_id FK files, kind (logo | guidelines | product_image | past_ad | other), added_by FK users.

**Positioning** `positionings` (1:1 workspace) · internal: workspace_id (unique), audience, need, category, benefit, alternative, difference, statement, updated_by FK users.

**Objective** `objectives` · internal: workspace_id, specific, kpi_name, baseline (numeric), target (numeric), unit, current (numeric, nullable), current_updated_at, achievable, relevant, deadline (date), owner_name [personal], smart_s, smart_m, smart_a, smart_r, smart_t (bool), created_by FK users.

**Kpi** `kpis` · internal: workspace_id, name, unit, source_text, frequency (weekly | monthly | quarterly), current (numeric), automatic (null | approved_assets_31d | approval_rate).

**Initiative** `initiatives` · internal: workspace_id, name, content_needed, objective_id FK (nullable), when_text, status (planned | in_progress | done), campaign_id FK (nullable).

**QualifierSession** `qualifier_sessions` · internal: workspace_id, user FK, mode_last (chat | quiz | paste), answers jsonb (snapshot: website, socials, who, tone, difference, goal, kpis, budget_band, timeline), labels jsonb (per field: provided | suggested | confirmed), paste_text, completeness (0–100), status (needs_input | ready_for_review | reviewed), sent_at, handoff_campaign_id FK campaigns. Uploaded files in `qualifier_session_files`.

**QualifierReview** `qualifier_reviews` · access M, S · internal: workspace_id, session_id FK, staff_id FK users, notes [staff-only], next_step (proceed | request_info | book_call), reviewed_at.

**LearningRecord** `learning_records` · access S, Y · internal: workspace_id (nullable), campaign_id (nullable), source (qualifier | matching | review), field, suggested_value, final_value, outcome (accepted | edited | rejected | handoff | reason), actor_id FK users, rule_version.

**QualifierRuleSet** `qualifier_rule_sets` · platform · S · internal: version, weights jsonb, active (bool), changed_by FK users.

### 22.3 Creators (creator-owned: carry `creator_id`; access O, S, and only the brand-facing columns of CRP-005 to M, G and K)

**CreatorProfile** `creator_profiles` · personal
user FK (unique), display_name [public], legal_first_name, legal_surname, photo_file_id FK files [public], bio [public], country [public], city [public], region [public], latitude, longitude (rounded to about 1 km), languages text[] [public], dialects text[] [public], age_range [sensitive], gender_identity [sensitive], demographic_opt_in (bool), niches text[] [public], formats text[] [public], capabilities text[] [public], capability_other [public], equipment text[] [public], styles text[] [public], raw_footage, saas_demo, physical_product (bool) [public], turnaround_days [public], starting_fee_minor [public], fee_currency [public], availability (available | limited | unavailable) [public], portfolio_use (flexible | required) [internal], profile_status (incomplete | pending_review | approved | changes_requested | rejected | suspended) [internal], status_reason [internal], approved_at [internal], approved_by FK users [internal], level (starter | rising | pro) [public], level_override_reason [internal], portfolio_quality (standard | strong | outstanding) [internal, staff-only], completed_jobs_count [public], on_time_rate [public], revision_rate [internal], approval_rate [internal], stars_balance [internal], phone [sensitive], shipping_address [sensitive], payout_status [internal], stripe_account_id [secret], payout_country, payout_currency. Social profile links in `creator_social_profiles`.

**CreatorSocialProfile** `creator_social_profiles` · access O, S · sensitive: creator_id, platform, url, follower_count (staff-recorded), verified_by_staff (bool), verified_by FK users, verified_at. Never shown to brands.

**PortfolioItem** `portfolio_items` · public (when the profile is approved): creator_id, file_id FK files, title, format, niche, description, featured (bool), sort_order.

**OnboardingAssignment** `onboarding_assignments` · access O, S · internal: creator_id, topic, started_at, due_at, restarts_used, submission_file_id FK files, note, status (not_started | in_progress | submitted | reviewed), feedback, tags text[], reviewed_by FK users.

### 22.4 Campaigns and briefs (workspace-owned: `workspace_id` on every row; access M, G, S, and K for creator-facing columns)

**Campaign** `campaigns` · internal
workspace_id, created_by FK users, payer_type (brand | agency), payer_agency_id FK agencies, title [public on opportunity listings], company [public], product [public], website [public], industry [public], target_niche [public] (BR-18), objective [public], audience, idea, claims_avoid, linked_objective_id FK objectives, formats text[], platforms text[], assets_per_creator, video_length, delivery_format (raw | light | full | both), deadline (date), deadline_tz, schedule_type (one_time | recurring), recurrence_frequency (weekly | biweekly | monthly | every_n_days), recurrence_every_n_days, first_delivery_date, recurrence_end_mode (cycles | end_date), cycles_planned, recurrence_end_date, review_days, revision_days, shipping_required, shipping_notes, deadline_from_receipt (bool), creators_needed, visibility (public | invite | managed), languages text[], dialects text[], countries text[], city_location_id FK city_locations (nullable), radius_km, capabilities text[], capability_other, social_mode (asset | profile | post), social_platforms text[], posts_per_creator, posting_expectations, equipment text[], demographic_text, budget_per_creator_minor, currency, revision_rounds, usage_rights text[], usage_term (3m | 6m | 12m | perpetual), portfolio_use (allowed | not_allowed_required), instructions, value_split jsonb (snapshot), commission_rate_snapshot, brand_fee_snapshot_minor, status (Part 23), published_at, cancelled_at, cancel_reason, initiative_id FK initiatives, current_brief_version.

**Brief** `briefs` · internal: workspace_id, campaign_id FK, version, state (draft | shared | approved), sections jsonb (immutable snapshot per version: text and origin drafted | edited | written), change_summary, created_by FK users, approved_at. Unique (campaign_id, version).

**CampaignSlot** `campaign_slots` · internal: workspace_id, campaign_id FK, number, status (open | filled | completed | closed), current_job_id FK jobs (nullable), closed_at, closed_by FK users (null = system), refund_id FK refunds, replacement_window_ends_at.

**CampaignCycle** `campaign_cycles` · internal: workspace_id, campaign_id FK, number, start_date, deadline, status (scheduled | awaiting_funding | active | skipped | paused | completed | cancelled).

**CampaignAttachment** `campaign_attachments` · access M, G, S, K (selected creators) · internal: workspace_id, campaign_id FK, brand_file_id FK brand_files.

### 22.5 Matching and applications

**SavedCreator** `saved_creators` · workspace · M, G · internal: workspace_id, creator_id FK, notes, tags text[], saved_by FK users.

**Application** `applications` · workspace · M, G, K, S · internal: workspace_id, campaign_id FK, creator_id FK, origin (applied | invited | managed), proposal (masked), available_confirmed (bool), proposed_date, match_score, match_breakdown jsonb (snapshot; hidden in the pilot), fit_label (snapshot), usage_rights_fee_minor, usage_rights_fee_currency, usage_rights_mode (included | add_on), usage_rights_fee_locked_at, status (pending_staff_review | staff_declined | new | shortlisted | selected | declined | withdrawn | closed), decline_reason, decided_by FK users. Samples in `application_samples`.

**CampaignInvitation** `campaign_invitations` · workspace · M, G, K, S · internal: workspace_id, campaign_id FK, creator_id FK, invited_by FK users, by_staff (bool), message (masked), status (pending_staff_review | staff_declined | pending | accepted | declined | expired | withdrawn), staff_decision_id FK, expires_at, decline_reason.

**ManagedShortlist** `managed_shortlists` · workspace · M, G, S · internal: workspace_id, campaign_id FK, staff_id FK users, due_at, status (open | delivered). Creators in `managed_shortlist_items`.

**SavedOpportunity** `saved_opportunities` · creator · O · internal: creator_id, campaign_id FK. Unique (creator_id, campaign_id).

### 22.6 Jobs, delivery and review (workspace-owned: `workspace_id` on every row; access M, G, K, S)

**Job** `jobs` · internal
workspace_id, campaign_id FK, slot_id FK, cycle_id FK (nullable), creator_id FK, application_id FK, status (Part 23), creator_stage, selected_by FK users, selected_at, confirm_due_at, confirmed_at, production_started_at, deadline, net_amount_minor, revision_rounds_included, revision_rounds_used, shipping_carrier, shipping_tracking, shipped_at, received_at, brand_feedback [sensitive; brand side and staff only, shown to the creator as private feedback], creator_feedback [sensitive; creator and staff only], completed_at, cancelled_at. Deadline changes in `job_deadline_extensions`, post links in `job_post_links`, pending-review acknowledgement in `pending_selection_acks`.

**JobDeadlineExtension** `job_deadline_extensions` · internal: workspace_id, job_id FK, days, reason, created_by FK users (null = system).

**JobPostLink** `job_post_links` · internal: workspace_id, job_id FK, platform, url, added_at, confirmed_at.

**PendingSelectionAck** `pending_selection_acks` · access M, G, S · internal: workspace_id, job_id FK (unique), user FK, wording_version, acknowledged_at.

**Submission** `submissions` · internal: workspace_id, job_id FK, version, note (masked), confirmed_brief_at, confirmed_ownership_at, confirmed_rights_at, status (submitted | in_precheck | in_review | approved | partly_approved | revision_requested | rejected), submitted_at, opened_at, decided_at, review_due_at. Files in `submission_files`. Unique (job_id, version).

**ReviewComment** `review_comments` · internal: workspace_id, submission_id FK, author FK users, timestamp_ms (null = general), checklist_item, category, text, requested_change, outside_scope_flag (bool), state (draft | sent). Drafts are visible to the brand side only.

**ReviewDecision** `review_decisions` · internal: workspace_id, submission_id FK, step (reviewer_recommendation | precheck | decision), decision (approve | approve_assets | revision | reject | ready | needs_changes | pass | return | block), reason_code, reason_text, extra_round_option (ask | paid | help), extra_amount_minor, actor FK users. Assets covered in `review_decision_assets`.

**UsageRightsAgreement** `usage_rights_agreements` · internal: workspace_id, job_id FK (unique), rights text[], term, portfolio_use (allowed | not_allowed), start_date, end_date, exclusivity_text, summary_text, brand_ack_at, brand_ack_by FK users, creator_ack_at.

**Asset** `assets` · access M, G, S (creator sees own approved work) · internal: workspace_id, job_id FK, submission_id FK, file_id FK files, asset_number, approved_at, rights_end_date, tags text[].

**RightsExtension** `rights_extensions` · internal: workspace_id, job_id FK, amount_minor, new_term, new_end_date, offered_by FK users, status (offered | accepted | declined | funded | released), release_id FK releases. Assets in `rights_extension_assets`.

**UsageRightsAmendment** `usage_rights_amendments` · internal: workspace_id, agreement_id FK, extension_id FK, old_end_date, new_end_date, summary_text.

**ExtraRoundOffer** `extra_round_offers` · internal: workspace_id, job_id FK, submission_id FK, proposed_by FK users, amount_minor, status (offered | accepted | declined | funded | released), milestone_id FK milestones.

**BriefAcknowledgement** `brief_acknowledgements` · internal: workspace_id, brief_id FK, creator_id FK, response (read | scope_change), reason, responded_at. Unique (brief_id, creator_id).

**CancellationRequest** `cancellation_requests` · internal: workspace_id, job_id FK, requested_by FK users, side (brand | creator), reason, details, status (open | agreed | escalated | closed), outcome jsonb (snapshot).

**Dispute** `disputes` · internal: workspace_id, job_id FK, opened_by FK users, reason, description, status, assignee FK users, proposed_resolution jsonb (snapshot), finance_confirmed_by FK users, second_reviewer FK users, resolved_at, outcome_code. Evidence in `dispute_evidence`.

### 22.7 Money (workspace-owned unless stated; access: payer side by role (Owner or agency payer), Finance members for receipts and invoices, K for states and amounts of their own job, S (Finance) and Y)

**Milestone** `milestones` · internal: workspace_id, campaign_id FK, slot_id FK (Milestone 1 before selection), job_id FK (after selection), kind (m1 | m2 | m3 | brand_fee | extra_round | rights_extension | cycle | usage_rights | shipping_adjustment; `usage_rights` only for a fee added on top, funded with m3; `shipping_adjustment` for a separate shipping adjustment request, Back Office B.9.1), amount_minor, currency, commission_rate_snapshot, state (11.3), state_before_hold, funded_at, released_at, refunded_amount_minor, settled_amount_minor, hold_reason, refund_reason (cancelled_before_selection | replacement_window_expired | all_slots_closed | other). Payments that funded it in `payment_milestones`.

**Payment** `payments` · internal: workspace_id, payer_type (brand | agency), agency_id FK (nullable), initiated_by FK users, amount_minor, tax_amount_minor, currency, method_type, stripe_payment_intent_id [secret], stripe_charge_id [secret], status (requires_action | processing | succeeded | failed | refunded | partially_refunded | disputed), failure_reason, receipt_url.

**Release** `releases` · internal: workspace_id, job_id FK, type (job | settlement | extra_round | rights_extension), released_by FK users, gross_minor, commission_minor, net_minor, currency, stripe_transfer_id [secret], status (pending | succeeded | failed | reversed), released_at.

**Refund** `refunds` · internal: workspace_id, payment_id FK, amount_minor, reason, created_by FK users (null = automatic rule), finance_confirmed_by FK users, stripe_refund_id [secret], status (pending | succeeded | failed).

**Chargeback** `chargebacks` · access S (Finance) · internal: workspace_id, payment_id FK, stripe_dispute_id [secret], amount_minor, reason, evidence_due_at, status, outcome.

**Payout** `payouts` · creator · O, S · internal: creator_id, stripe_payout_id [secret], amount_minor, currency, arrival_date, status.

**Invoice** `invoices` · internal: workspace_id (null only for agency-level statements), agency_id FK (nullable), number (from `invoice_sequences`), entity, type (platform | creator_fee_via_stripe), issued_on_behalf_of_creator_id FK (nullable), totals_minor, tax_total_minor, currency, issued_at, pdf_file_id FK files, stripe_invoice_id [secret]. Lines in `invoice_lines`.

**ManualPayoutAccount** `manual_payout_accounts` · creator · O (masked), S (Finance, Super admin) · sensitive: creator_id (unique), holder_name, holder_address, bank_name, bank_country, currency, iban_or_account, swift_bic, routing_code, intermediary jsonb, proof_file_id FK files, status (not_set_up | waiting | verified | changes_needed | rejected) [internal], verified_by FK users [internal], verified_at [internal], last4 [internal].

**ManualPayout** `manual_payouts` · access O (own), S (Finance, Super admin) · internal: workspace_id, job_id FK, creator_id FK, release_id FK, net_amount_minor, campaign_currency, status (waiting_release | ready | sent | confirmed | returned), sent_at, amount_sent_minor, currency_sent, fx_rate, fees_minor, fees_paid_by (platform | creator), bank_reference, proof_file_id FK files, recorded_by FK users, confirmed_by FK users (a different admin), creator_confirmed_at.

**PaymentMethod** `payment_methods` · owner (workspace, agency or creator) · O, S · internal: owner_type (workspace | agency | creator), owner_id, stripe_payment_method_id [secret], card_brand, last4, expiry_month, expiry_year, is_default (bool). No card numbers are stored.

**WebhookEvent** `webhook_events` · system · Y, S (Finance) · internal: provider, event_id (unique), type, received_at, processed_at, status, error, payload_ref [secret].

**ConfigVersion** `config_versions` · platform · S · internal: key, value jsonb, changed_by FK users, reason, effective_at.

### 22.8 Communication

**Thread** `threads` · workspace · M, G, K (own job or application), S (when joined) · internal: workspace_id, job_id FK or application_id FK (exactly one), kind (job | support_join), staff_joined (bool).

**ThreadParticipant** `thread_participants` · internal: workspace_id, thread_id FK, user FK, last_read_at. Primary key (thread_id, user_id).

**Message** `messages` · personal: workspace_id, thread_id FK, author FK users, kind (text | system | file) [internal], body (masked text), original_body [sensitive; staff-only, safety review], mask_kinds text[] [internal], edited_at, hidden_by FK users, hidden_reason. Files in `message_attachments`.

**Notification** `notifications` · user · O, Y · internal: recipient FK users, workspace_id (nullable), type (N-*), title, body, link, channels text[] (in_app | email | push), read_at, email_status.

**NotificationPreference** `notification_preferences` · user · O · internal: user FK, category, in_app (bool), email (instant | digest | off). Primary key (user_id, category).

**Ticket** `tickets` · requester + staff · O, S · personal: number (unique), requester FK users, role_label [internal], workspace_id (nullable), campaign_id FK, job_id FK, thread_id FK, topic [internal], message, contact_pref, time_window, phone [sensitive], priority [internal], status [internal], assignee FK users, first_reply_due_at, first_replied_at, resolved_at, satisfaction (yes | no), satisfaction_comment. Files in `ticket_attachments`.

**TicketReply** `ticket_replies` · personal: ticket_id FK, author FK users, public (bool; false = internal note, staff only), body. Files in `ticket_reply_attachments`.

**HelpArticle** `help_articles` · platform · public (audience = public), otherwise by audience: slug (unique), title, category, summary, body, audience (public | brands | creators | staff), status, version, updated_by FK users [internal].

**ArticleFeedback** `article_feedback` · S · internal: article_id FK, user FK (nullable), helpful (bool), comment [personal].

**Report** `reports` · S (Trust and safety), reporter sees own · personal: reporter FK users, target_type, target_id, reason, details, priority [internal], status [internal], handled_by FK users, outcome [internal].

**ModerationAction** `moderation_actions` · S · internal: target_type, target_id, action, reason, actor FK users, expires_at.

**CannedReply** `canned_replies` · S · internal: title, body, topic, created_by FK users, active (bool).

**SupportShift** `support_shifts` · S · personal: staff_id FK users, starts_at, ends_at.

**HelpContextMap** `help_context_maps` · platform · internal: screen_id (unique). Articles in `help_context_articles`.

### 22.9 Growth, community, studio and shop (creator-owned or platform; access O and S unless stated)

**Track** `tracks`, **Lesson** `lessons`, **LearningCheckQuestion** `learning_check_questions` · platform · readable by creators, edited by S · internal.
**LessonProgress** `lesson_progress`: creator_id, lesson_id FK, done_at. **TrackCompletion** `track_completions`: creator_id, track_id FK, completed_at, badge [public]. **CheckAttempt** `check_attempts`: creator_id, track_id FK, score, passed.

**Challenge** `challenges` · platform · internal: title, type, cadence, description, rules text[], skill, example, starts_at, ends_at, status.
**ChallengeSubmission** `challenge_submissions` · internal: challenge_id FK, creator_id, file_id FK files, note, feature_consent (bool), status (submitted | reviewed | featured), feedback, reviewed_by FK users. Featured ones are readable by all creators.

**CreatorGoal** `creator_goals`: creator_id, name, kpi, unit, target, current, deadline. **CreatorGoalSettings** `creator_goal_settings`: creator_id (unique), share (bool); staff read goals only when share is true.

**StarEntry** `star_entries`: creator_id, amount, reason, source (track | challenge | helpful | staff), source_id, actor FK users.

**Recommendation** `recommendations`: creator_id, rule, data jsonb, text_noticed, text_try, text_why, action_link, dismissed_at.

**ForumCategory** `forum_categories` · platform: name, region, sort_order. **ForumGroup** `forum_groups`: name, description, type (public | invite), created_by FK users. **GroupMember** `group_members`: group_id FK, user FK, role (member | owner), joined_at.
**Post** `posts` · readable by creators (invite-only groups: members) · personal: author FK users, category_id FK, group_id FK (nullable), title, body (masked), tags text[] [internal], pinned, locked, hidden (bool) [internal], answer_reply_id FK replies. Files in `post_attachments`.
**Reply** `replies` · personal: post_id FK, author FK users, body (masked), hidden (bool) [internal]. Files in `reply_attachments`.
**HelpfulMark** `helpful_marks`: reply_id FK, creator_id. Primary key (reply_id, creator_id).

**StudioProject** `studio_projects`: creator_id, job_id FK (nullable), name. **StudioDraft** `studio_drafts`: project_id FK, name, script, captions, overlay_lines text[], shot_list, notes. **StudioVersion** `studio_versions`: draft_id FK, number, snapshot jsonb, note. **StudioFile** `studio_files`: draft_id FK, file_id FK files, sort. **StudioUsage** `studio_usage`: creator_id, month, assists_used. Primary key (creator_id, month).

**Product** `products` · readable by creators when approved: seller_creator_id FK, type, title [public], description [public], price_minor [public], currency, level, tags text[], cover_file_id FK files, included_items text[] [public], status, review_notes [internal, staff]. Files in `product_files`.
**Sale** `sales` · buyer and seller see their own: product_id FK, buyer_creator_id FK, price_minor, currency, commission_minor, net_minor, payment_id FK, status (pending | available | refund_requested | refunded), available_at, release_id FK releases.

### 22.10 Files, audit, staff operations and AI

**File** `files` · follows its owner: owner_type (workspace | creator | agency | platform), owner_id, workspace_id (when owner_type is workspace), storage_key [secret], original_name [personal], mime_type, declared_size (bytes the client announced before upload), size_bytes (measured after upload), upload_status (pending | uploaded | scanning | ready | rejected), upload_expires_at (the signed upload URL stops working at this time; pending rows past it are deleted), checksum_sha256, malware_status (pending | clean | infected), preview_storage_key [secret] (watermarked preview, REV-002), poster_storage_key [secret] (still image for video players), duration_ms, width, height, orientation, visibility (private | workspace | job | public_profile), uploaded_by FK users. Downloads use short-lived signed URLs only. SVG is never accepted (DEC-13).

**AdminNote** `admin_notes` · S only · internal: target_type (campaign | job | creator | workspace | agency | dispute | qualifier), target_id, workspace_id (nullable), author FK users, body.

**StaffTask** `staff_tasks` · S, Y · internal: type (funding_overdue | review_overdue | delivery_overdue | final_third_overdue | shipping_quote | shipping_overdue | managed_match | creator_review | deletion_request | payment_failed | cycle_skipped | other), target_type, target_id, workspace_id (nullable), assignee_role, assignee FK users, due_at, status (open | done | dismissed), resolved_by FK users.

**Flag** `flags` · S · internal: target_type (creator | workspace | agency | user), target_id, reason, raised_by FK users (null = system), status (open | cleared), cleared_by FK users.

**MaskingEvent** `masking_events` · S (Trust and safety), Y · personal: user FK, workspace_id (nullable), surface (message | proposal | application | delivery_note | invitation | post | reply | listing | studio_note) [internal], source_id [internal], kinds text[] [internal].

**DailyTip** `daily_tips` · platform · internal: text, level (starter | rising | pro | all), active (bool).

**AuditEvent** `audit_events` · S (read), Y (write) · internal, append-only: actor FK users (null = system), actor_role, process_name (system actions), action, target_type, target_id, workspace_id (nullable), before jsonb, after jsonb, reason. Request details in `audit_request_meta` (22.12) so they can be deleted after 12 months while the event stays.

**AIRequest** `ai_requests` · S (AI review permission), Y · internal: feature, user FK, workspace_id (nullable), creator_id (nullable), model, template_version, input_tokens, output_tokens, latency_ms, status, prompt_ref [secret] (30-day retention), output_ref [secret], feedback (up | down), feedback_reason.

### 22.11 Join tables (replace every list of foreign keys or structured items)

All join tables inherit the owner, access and default class of their parent and carry the parent's `workspace_id` or `creator_id`. Each has a primary key on its two FKs (or `id` plus a unique constraint where extra columns exist) and an index on each FK.

| Table | Columns | Replaces |
|---|---|---|
| `membership_campaign_scopes` | workspace_id, membership_id FK, campaign_id FK | Membership.scope_campaign_ids[] |
| `membership_review_assignments` | workspace_id, membership_id FK, submission_id FK | Reviewer assignments (MEM-002) |
| `workspace_invitation_campaigns` | workspace_id, invitation_id FK, campaign_id FK | Invitation "scope fields" |
| `qualifier_session_files` | workspace_id, session_id FK, file_id FK | QualifierSession answers.uploads[] |
| `application_samples` | workspace_id, application_id FK, portfolio_item_id FK, position | Application.sample_items[] |
| `managed_shortlist_items` | workspace_id, shortlist_id FK, creator_id FK, reason, position | ManagedShortlist.items |
| `submission_files` | workspace_id, submission_id FK, file_id FK, slot (final \| raw \| clip \| thumb \| support), asset_number | Submission.files |
| `review_decision_assets` | workspace_id, decision_id FK, asset_number | ReviewDecision.asset_numbers[] |
| `rights_extension_assets` | workspace_id, extension_id FK, asset_id FK | RightsExtension.assets[] |
| `dispute_evidence` | workspace_id, dispute_id FK, file_id FK, added_by FK users | Dispute evidence files[] |
| `payment_milestones` | workspace_id, payment_id FK, milestone_id FK, amount_minor | Payment.milestones[] |
| `invoice_lines` | workspace_id, invoice_id FK, line_no, description, kind (creator_fee \| brand_fee \| commission \| extra_round \| rights_extension \| refund_adjustment), amount_minor, tax_rate, tax_amount_minor, milestone_id FK (nullable) | Invoice.lines |
| `message_attachments` | workspace_id, message_id FK, file_id FK | Message.files[] |
| `ticket_attachments` | ticket_id FK, file_id FK | Ticket.attachments[] |
| `ticket_reply_attachments` | ticket_reply_id FK, file_id FK | TicketReply.files[] |
| `post_attachments` | post_id FK, file_id FK | Post.attachments[] |
| `reply_attachments` | reply_id FK, file_id FK | Reply.attachments[] |
| `product_files` | product_id FK, file_id FK, position | Product.files[] |
| `help_context_articles` | help_context_map_id FK, article_id FK, position | HelpContextMap.article slugs[] |
| `feature_flag_targets` | flag_key FK, target_type (workspace \| agency \| user), target_id | FeatureFlag targeting (22.12) |

### 22.12 Technical and infrastructure tables

These support reliability, security and reporting. None is shown to brands or creators. Owner: system; access **Y** and **S** as stated.

**OutboxMessage** `outbox_messages` · Y · internal: topic (email | push | webhook_out | search_index | analytics), aggregate_type, aggregate_id, workspace_id (nullable), dedupe_key (unique), payload jsonb [personal when it contains a recipient], status (pending | sending | sent | failed | dead), attempts, next_attempt_at, last_error, sent_at. Written in the same transaction as the change it announces; a worker sends it (ACL-013).

**ScheduledJob** `scheduled_jobs` · Y, S (Operations read) · internal: job_type (reminder | confirmation_timeout | funding_timeout | review_window | revision_window | replacement_window | cycle_request | digest | reconciliation | retention_cleanup | other), target_type, target_id, workspace_id (nullable), run_at, status (scheduled | running | done | cancelled | failed), attempts, locked_by, locked_until, last_error, payload jsonb. Powers every timer in 10.5.

**IdempotencyKey** `idempotency_keys` · Y · internal: scope (actor_id + route), key, request_hash, response_status, response_ref, expires_at. Unique (scope, key). Money actions and uploads require one (PAY-017).

**LedgerEntry** `ledger_entries` · Y (write), S (Finance read) · internal, append-only: entry_group_id (all entries of one money movement), workspace_id (nullable), account (payer_funds_held | creator_payable | creator_paid | platform_fee_revenue | platform_commission_revenue | refunds_payable | processor_fees | fx_difference | manual_payout_clearing), direction (debit | credit), amount_minor, currency, milestone_id, payment_id, release_id, refund_id, manual_payout_id, sale_id (all nullable FKs), description, occurred_at. Every entry group balances to zero per currency; daily reconciliation compares it with Stripe (11.7).

**InvoiceSequence** `invoice_sequences` · Y, S (Finance) · internal: entity, year, prefix, next_number. Primary key (entity, year). Incremented inside the invoice transaction with a row lock, so numbers have no gaps (TAX-001).

**FxRate** `fx_rates` · Y, S · internal: base_currency, quote_currency, rate (numeric 18,8), as_of_date, source. Unique (base, quote, as_of_date). Used for displayed conversions, GMV totals and manual payouts; Stripe's own rate applies to Stripe conversions (CUR-005).

**CityLocation** `city_locations` · platform · public: country_code, city_name, admin_area, latitude, longitude, population, source. Used for city and radius search (FND-002, 7.1 step 4).

**UserProviderLink** `user_provider_links` · O, S · personal: user FK, provider (password | google | linkedin), provider_uid [secret], linked_at. Ready for social login (ACC-006); "password", "google" and "linkedin" at launch (v2.1, ACC-006).

**UserRecoveryCode** `user_recovery_codes` · O (generate), Y (verify) · secret: user FK, batch_id, code_hash, used_at. Used to recover two-step verification; recovery sets `users.mfa_reenroll_required`.

**AuthActionToken** `auth_action_tokens` · Y · secret: user FK (nullable), email [personal], purpose (verify_email | change_email | first_login | admin_provisioning | invitation_accept), token_hash, expires_at [internal], used_at [internal], created_ip [personal]. Firebase sends its own reset and verification links where it can; this table holds the app's own one-time links.

**PushToken** `push_tokens` · O, Y · secret: user FK, platform (ios | android | web) [internal], token, device_label [personal], last_seen_at [internal], revoked_at [internal]. Ready for a later mobile app: push is not used at launch (NTF-001).

**PushDeliveryAttempt** `push_delivery_attempts` · Y · internal: notification_id FK, push_token_id FK, status (sent | failed | invalid_token), provider_message_id, error, attempted_at. Used for browser push at launch (v2.1, NTF-001).

**EmailSuppression** `email_suppressions` · Y, S (Support) · personal: email (stored as a normalised lowercase value and a hash for lookups), reason (bounce | complaint | unsubscribed | manual) [internal], source [internal], lifted_at [internal]. Mandatory notifications to a suppressed address appear in-app and create a Support task (NTF-005).

**AuditRequestMeta** `audit_request_meta` · S (read), Y (write) · personal: audit_event_id FK (unique), request_id [internal], ip, user_agent, geo_country [internal], auth_method [internal], user_session_id FK. Deleted after 12 months (26.2); the audit event stays.

**FeatureFlag** `feature_flags` · S (Super admin) · internal: key (unique), description, enabled (bool), rollout_percentage, updated_by FK users. Targets in `feature_flag_targets` (22.11).

**ProductEvent** `product_events` · Y (write), S (Analytics read) · internal: event_name (27.2), occurred_at, actor_pseudo_id (pseudonymised, no email or name), role, workspace_pseudo_id (nullable), campaign_id (nullable), device_type, properties jsonb (no personal content, no free text). Retained 25 months, then aggregated.

### 22.13 Classification and RLS summary

| Owner | Tables | RLS key and paths (3.10) | Default class |
|---|---|---|---|
| Workspace | workspaces, memberships, workspace_invitations, delegations, all of 22.2, campaigns and everything in 22.4 to 22.7 except creator-owned rows, threads, thread_participants, messages, their join tables | `workspace_id`; M by role and scope, G through delegation and ceiling, K only through the linked application, invitation or job and only creator-facing columns, S by staff role, Y | internal |
| Agency | agencies, agency_members, agency_invitations, payments with payer_type agency (also carry workspace_id) | `agency_id`; agency members by agency role; linked workspace Owners see name and status | internal |
| Creator | creator_profiles, creator_social_profiles, portfolio_items, onboarding_assignments, saved_opportunities, payouts, manual_payout_accounts, all of 22.9 owned by a creator | `creator_id`; O, S; brands, agencies and other creators only see the [public] columns of creator_profiles, portfolio_items and approved products | personal (profile), internal (others), sensitive (bank details) |
| User | users, user_sessions, notifications, notification_preferences, user_provider_links, user_recovery_codes, push_tokens | `user_id`; O, S, Y | personal or secret as tagged |
| Platform | staff_role_assignments, config_versions, help_articles, help_context_maps, tracks, lessons, challenges, forum_categories, daily_tips, city_locations, qualifier_rule_sets, canned_replies, feature_flags | readable as each table states; written by S | internal or public as tagged |
| System | outbox_messages, scheduled_jobs, idempotency_keys, ledger_entries, invoice_sequences, fx_rates, webhook_events, auth_action_tokens, push_delivery_attempts, email_suppressions, audit_events, audit_request_meta, ai_requests, product_events, masking_events, staff_tasks, flags, admin_notes, support_shifts | no user-facing access; Y writes, S reads by staff role | internal, with personal and secret columns as tagged |

---

### 22.14 Additions in v1.7 and v1.8

| Area | Change |
|---|---|
| Creator usage rights (BR-15) | `creator_usage_rights_rates` (creator_id, right, term, amount_minor, currency; unique per creator, right, term); `creator_profiles.usage_rights_mode` (included \| add_on); fee snapshot columns on `applications`, `managed_shortlist_items` and `jobs` (amount, currency, mode, locked_at, brand_accepted_at, creator_confirmed_at); copied to `usage_rights_agreements`. |
| Shipping (BR-16) | `shipping_tasks`, `shipping_lines`, `creator_private_addresses` as in Back Office B.9.2 (statuses quote_needed, quote_ready, ready_to_ship, shipped, delivered, incident, cancelled). The job no longer holds shipping columns visible to brands. |
| Matching (BR-18) | `matching_decisions`; `recommendations` gains campaign_id, cross_niche, shown_at, acted_at, acted_via; `campaigns.target_niche`. |
| Messaging | `threads.kind` adds `staff_relay`, `workspace`; `threads.is_locked`; `messages.is_internal_note`. |
| Money | `ledger_entries.account` gains the accounts in Back Office B.4.3 (processor_clearing, bank_operating, brand_fee_deferred, shipping_prepaid, managed_fund_unallocated, managed_fund_allocated, shipping_cost_absorbed, manual_payout_clearing, ...); `releases.released_by` is the approving brand user (BR-06); managed-fund tables (B.9.2). |
| Language and currency | `users.display_currency`; notification templates, help articles and broadcasts carry a `locale`. |
| Product text (v1.8) | `content_strings`, `content_string_versions`, `content_releases`, `glossary_terms`, `translation_jobs` (Back Office B.9.2); `creator_usage_rights_rates` gains `offered` (bool) and `max_term` per right; `fx_rates` stores live rates with a timestamp. |
| Staff | `staff_role_assignments.role` as in 22.1; staff-only tables (audit extensions, approval requests, reveals, safety cases, under-18 blocklist, config releases, impersonation sessions, metric definitions, reconciliation runs, data subject requests) are defined in Back Office B.9. |

### 22.15 Additions in v2.0

| Area | Change |
|---|---|
| Content results (DEC-38) | **`asset_publications`**: id, workspace_id, asset_id FK assets, platform (`tiktok` \| `instagram` \| `facebook` \| `youtube` \| `linkedin` \| `x` \| `pinterest` \| `snapchat` \| `website` \| `email` \| `other`), placement (`organic` \| `paid` \| `website` \| `email`), url (null allowed only for paid), external_id (null), published_at date, notes (null), created_by FK users, created_at, updated_at, version; index (workspace_id, asset_id). **`asset_results`** (a new row per save; the latest per publication is current): id, workspace_id, publication_id FK, as_of_date (not before published_at), views, reach, likes, comments, shares, saves, three_second_views, complete_views, avg_watch_seconds numeric(8,2), follows_gained, link_clicks, impressions, video_plays_3s, clicks, spend_minor, conversions, conversion_name, conversion_value_minor, currency (required when spend or value is set), source (`manual` \| `csv_import` \| `integration`), import_id FK results_imports (null), proof_file_id FK files (null), shared_organic bool default true, shared_ads bool default false, created_by FK users, created_at; all counts are bigint, 0 or more, null when not reported; organic rows require views, paid rows require impressions and spend_minor (RES-002); check constraints for RES-008; index (publication_id, as_of_date desc). **`results_imports`**: id, workspace_id, file_id FK files, template (`meta` \| `tiktok` \| `dynamisia`), rows_matched, rows_unmatched, rows_invalid, created_by FK users, created_at, confirmed_at (null until confirmed). Access: workspace (O; Owners and Managers write), creator reads the shared fields of their own assets (K), staff per Back Office (S). |
| Founders' daily pilot review | `pilot_daily_snapshots` and `pilot_review_entries`, staff-only (Back Office B.9.2). |
| Metric catalogue | `metric_definitions` seeded from `dynamisia_metric_catalogue_510.xlsx` (27.4), with `daily_review_group`, `target`, `amber_threshold`, `red_threshold`, `direction`, `customer_audience`. |

---

## 23. Status machines and transitions

Rules for every machine: only listed transitions are allowed; each transition records actor, time and reason (where stated) in the audit log and the record's Activity; Super admin can force any transition with a mandatory reason (shown as "Changed by Dynamisia").

### 23.1 Campaign

| From | To | Trigger | Who |
|---|---|---|---|
| (new) | Draft | Wizard started or duplicated | Owner, Manager |
| Draft | Pending Dynamisia review | **(v2.1, D-63, pilot)** Publish with 1/3 funded while `feature_campaign_review` is on | Payer |
| Pending Dynamisia review | Open for applications / Matching in progress | Staff accept | Operations |
| Pending Dynamisia review | Draft | Staff return with notes (1/3 stays held) | Operations |
| Pending Dynamisia review | Cancelled | Staff reject (full refund including the brand fee) | Operations |
| Draft | Open for applications | Publish, visibility public or invite, 1/3 funded | Payer (when campaign review is off) |
| Draft | Awaiting payment | Publish by a non-payer, or payer's payment pending | Owner, Manager |
| Awaiting payment | Open for applications / Matching in progress | 1/3 funding succeeded | System (Stripe) |
| Draft | Matching in progress | Publish with visibility managed, 1/3 funded | Payer |
| Open for applications | Matching in progress | Brand requests a managed match | Owner, Manager |
| Open / Matching | Creator shortlisted | At least one application shortlisted, or managed shortlist delivered | System |
| Open / Matching / Shortlisted | Creator selected | Every active slot (not Closed) has a confirmed job | System |
| Later statuses | (derived) | From here the campaign status is the stage of its **least advanced active job** (cancelled jobs and closed slots excluded): In production → Submitted for review → Revision requested → Approved → Payment released. The campaign page and list show badges for jobs that are further ahead or need action ("1 submitted", "1 needs funding"), so nothing waits unseen. | System |
| Payment released | Completed | All active jobs Paid (and, for social post campaigns, post links confirmed or 7 days passed since release) | System |
| Any before Completed | Disputed | A dispute opened on any job (campaign badge; jobs carry their own status) | System |
| Disputed | Previous status | All disputes resolved | System |
| Draft, Open, Matching, Shortlisted, Awaiting payment | Cancelled | Cancel with no selected creator, or every slot closed with no job ever in production (SLT-004) | Owner, Manager or system (automatic refund, PAY-040) |
| Any later status | Cancelled | Staff completes cancellation | Operations + Finance |

For multi-creator campaigns, the campaign status is derived from its jobs as above, and the campaign page always shows a per-creator row so a brand can see one creator approved while another is in revision.

### 23.2 Job

| From | To | Trigger |
|---|---|---|
| (new) | Awaiting confirmation | Brand selects creator |
| Awaiting confirmation | Awaiting funding | Creator confirms |
| Awaiting confirmation | Declined / Expired | Creator declines or 72 h pass |
| Awaiting funding | In production | 2/3 funded |
| In production | Submitted | Creator submits |
| Submitted | In pre-check | Workspace uses Dynamisia pre-check |
| In pre-check | Submitted (to brand) / In production (returned) / Blocked | Staff decision |
| Submitted | Revision requested | Brand requests revision |
| Revision requested | Submitted | New version |
| Submitted | Approved and released | An allowed brand role approves all assets with 3/3 (and any add-on) funded; the release is created in the same action (BR-06) |
| Submitted | Under resolution | Brand rejects with reason |
| Approved and released | Ready for release ("Approved, payment on its way") | Only when the release can't complete at once: a hold, the reconciliation block or a failed transfer |
| Approved and released / Ready for release | Paid | The release created at approval succeeds (Stripe transfer); for manual-payout creators, when the admin records the payout as Sent (MPO-008a) |
| Any active | Cancelled (no fault) | Brand uses No-fault cancellation (CAN-004) |
| Any active | Cancellation requested | Either party |
| Cancellation requested | Cancelled / (previous) / Disputed | Agreement, withdrawal, or 72 h without agreement |
| Any active | Disputed | Dispute opened |
| Disputed / Under resolution | (outcome status) | Staff resolution |

### 23.3 Milestone (see 11.3)

not_funded → requested → authorizing; not_funded → authorizing (payer funds without a request); authorizing → funded; authorizing → failed → authorizing (retry); funded → ready → released; funded/ready → refunded (fully or partly); any state except released and refunded → on_hold, and on_hold → the exact state it had before the hold (stored as state_before_hold); funded/ready/released → disputed (card chargeback) → previous state or refunded (released stays released if Dynamisia absorbs a lost chargeback, PAY-042); funded → released (settled) through a settlement (SLT-005).

Slot: open → filled → completed; open → closed; filled → open (job ended).

### 23.4 Submission

submitted → (in_precheck) → in_review → approved | partly_approved | revision_requested | rejected. Partly approved → approved when the rest is approved. Each new version is a new submission record.

### 23.5 Application and invitation

Application: new → shortlisted → selected; new/shortlisted → declined | withdrawn | closed (campaign staffed). Campaign invitation: pending → accepted (creates application) | declined | expired.

### 23.6 Creator profile

incomplete → pending_review (required fields, a photo and one sample present) → approved | changes_requested | rejected; changes_requested → pending_review; approved → suspended → approved (reinstated); approved → pending_review (identity change, CRP-003).

### 23.7 Other machines

Brief: draft → approved (publish) → shared (edited) → approved (all selected creators acknowledged, BRF-002) or back to the previous approved version (reverted, BRF-003). Ticket: received → in_progress → waiting_for_you → in_progress → resolved → closed / reopened (in_progress). Dispute: open → waiting_for_brand / waiting_for_creator → proposed → resolved / closed; proposed → contested → second_review → resolved. Product: draft → waiting → approved / changes_requested / rejected; approved → unlisted / removed. Sale: pending → available → (transferred); pending → refund_requested → refunded / pending. Qualifier: needs_input → ready_for_review → reviewed. Workspace: active → archived → active (90 days) / deletion_requested → deleted. Membership invitation: pending → accepted / expired / revoked. Delegation: pending → active → revoked; pending → declined; pending → withdrawn (by the side that asked). Workspace ownership: agency_managed → claim_pending (Owner invited) → brand_owned (accepted) or back to agency_managed (expired or revoked).

---

## 24. Screen specifications, user journeys and screen flows

This part describes each screen's layout, content, actions and states. Field-level rules live in the referenced sections. Every screen MUST implement: loading skeletons, empty state (one sentence + one action), error state with retry, access denied state (ACL-002 wording and button), and responsive behaviour (Part 25).

### 24.1 Public

| Screen | Layout and content | Actions |
|---|---|---|
| PUB-01 Home | Hero: "Create authentic UGC your audience actually believes." Sub: "Match with vetted creators, generate clearer briefs with Dyna, and pay through protected milestones, not 100% upfront." Two CTAs. Sections: how it works (3 steps per side), protected milestone funding diagram (1/3, 2/3, 3/3), example campaign cards, creator examples (first name + initial), pricing summary (brand fee + 15% example), FAQ, footer. | Create a campaign → sign-up (brand); Join as a creator → sign-up (creator) |
| PUB-02 For brands | "Get the content. Keep control." Benefits list, Dyna brief preview, match score explanation (pilot: "Matched by Dynamisia" explanation), pricing with the 300 → 320 example, what you pay for (assets, not views), CTA | Create a campaign |
| PUB-03 For creators | "Create content. Get paid fairly." No follower minimum, clear briefs, payment after approval (net after 15%: 300 → 255), Academy and Community, CTA | Join as a creator |
| PUB-04 How it works | Two lanes (brand cool blue, creator warm peach) joined by the milestone bridge; statuses; FAQ | None |
| PUB-05 Terms | Tabs: Terms of service, Usage rights explained, Creator terms, Brand terms, Payments and fees, Anti-circumvention, Community guidelines, Privacy (link) | None |
| PUB-08/09 Login, Sign-up | Centred card, role toggle on sign-up, inline errors, password strength meter | Log in, Sign up, Forgot password |

### 24.2 Brand

| Screen | Layout | Key states and actions |
|---|---|---|
| BRD-01 Overview | Header, profile card, goals card, 4 KPI tiles, Needs you list, This week, Messages, Suggested creators, Notifications (6.1). Two columns on desktop (8/4), one column on mobile. | New workspace: profile and goals cards prominent, "Launch your first campaign" |
| BRD-02 Campaigns | Filter bar, table (desktop) / cards (mobile) (7.4) | Empty: "No campaigns yet." + Launch a campaign |
| BRD-03 Wizard | Step bar top; form left (8 cols); right rail: Missing details, tip, Dyna card; sticky footer: Back, Save draft, Next / Publish | Autosave indicator "Saved 12:04" |
| BRD-04 Qualifier | Tabs Chat / Quick quiz / Paste text; right rail: completeness ring, still missing, status, buttons "Suggest with Dyna", "Continue in the brief assistant", "Send for manual review" | Labels per answer |
| BRD-05..10 Campaign detail | Header block (title, status, deadline, payment, next action), tab bar, tab content (7.5) | Commitment banner when 1/3 unfunded |
| BRD-11 Review | Player 8 cols with timeline comment markers; right rail 4 cols: versions, brief checklist, comments list, revision counter, workflow status; sticky action bar | Read-only for Viewer; Reviewer decides in Single approver mode and only recommends in Two-step mode (REV-003) |
| BRD-12 Find creators | Filter sidebar (collapsible drawer on mobile), "Match for" campaign selector, results grid 3/2/1 columns, sort | Empty: "No creators match these filters." + Clear filters |
| BRD-13/14 Creator profile, portfolio | Header (photo, name, badges, Select/Invite/Save), facts grid, match breakdown (when campaign context), featured samples, full portfolio grid with player modal | Pending creators: amber "Pending review" badge; Select opens the dialog with the required acknowledgement (JOB-001a) |
| BRD-15 Saved creators | Grid with notes and tags, filter by tag | |
| BRD-16 Applications | Grouped by campaign (8.7) | |
| BRD-17 Messages | Three panes (list, conversation, job facts) (13.1) | |
| BRD-18 Calendar | Month and agenda views: deadlines, review due dates, funding due, cycle dates, rights end dates; filter by campaign; export .ics | |
| BRD-19 Assets | Grid/list toggle, filters, bulk download (12.1) | |
| BRD-20 Shipping status | Table of shipping jobs: creator short name, status (quote pending, paid, shipped, delivered, incident), carrier, tracking link, shipped and received dates. No addresses (BR-16) | Owner, Manager |
| BRD-21/22 Budget and payments, Billing | KPI tiles, tables, invoices, exports (6.6) | Agency-paid note |
| BRD-23 Insights | 6.5 | |
| BRD-31 Results | 12.3: publications table, results form, CSV import preview | |
| BRD-24 People and access | Members table, invitations table, agencies (delegations) panel, audit log (5.6, 5.7) | Last Owner protections |
| BRD-25 Settings | Tabs (4.2), sections (6.4) | |
| BRD-26 Brand profile | 6.2 | |
| BRD-27 Goals and KPIs | Disclaimer, positioning card with live statement, objectives grid + form, KPIs table, initiatives table (6.3) | |
| BRD-28 Notifications | List with filters (unread, type) and Preferences tab | |
| AGY-01..03 Agency | Portfolio: client cards (workspace, role, active campaigns, needs-you count, open); Team: members and client assignments; Billing: agency-paid campaigns, milestones, invoices, methods | |

### 24.3 Creator (mobile-first)

| Screen | Layout | Notes |
|---|---|---|
| CRT-01 Dashboard | Single column on mobile in this order: header, KPI scroller, next deadline, invitations, For you, my campaigns, opportunities, level, challenges, tip | Bottom dock |
| CRT-02 Opportunities | Search, filter chips row (scrollable), cards list; desktop 2-column grid | Card tap → detail |
| CRT-03 Opportunity detail | Sticky bottom bar on mobile with net amount and Apply; sections stacked (8.5) | Apply opens a full-screen sheet on mobile |
| CRT-04 My campaigns | Tabs: Active, Completed, Cancelled; cards with stage, deadline, next action | |
| CRT-05 Job detail | 10.2 | |
| CRT-06 Upload | Slot cards with large tap targets, camera roll access, per-file progress, warnings, confirmations, Submit sticky | Works with screen lock and resumes |
| CRT-07 Applications | Tabs Applications / Invitations | |
| CRT-08 Messages | List → conversation on mobile | |
| CRT-09 Calendar | Agenda view default on mobile | |
| CRT-10 Ask Dyna | Chat with suggested prompts chips | |
| CRT-33 My stats | 16.7: period filter, work record cards, content results list; mobile first | |
| CRT-11..16 Grow | Tab bar: Academy, Challenges, Goals and KPIs, Creator Studio | |
| CRT-17..19 Community | Category nav (horizontal scroll on mobile), composer, posts; post page with replies | |
| CRT-20..22 Shop | Type chips, product grid, product page, sell form | |
| CRT-23/24 Wallet | KPI tiles, payout status card, transactions, Shop tab | |
| CRT-25..27 Profile, portfolio, onboarding assignment | Editors (8.2, 8.4) | |

### 24.4 Staff (desktop-first)

Every staff page has a left navigation, a page header with title, one-line purpose and primary action, filters row, data table with column chooser and CSV export, and a detail drawer or page. Destructive or money actions need a reason field and confirmation. Screens STF-01 to STF-21 follow Part 20.

### 24.5 User journeys and screen flows

This section walks through every main journey screen by screen. Each step shows: the **screen** (ID from Part 4), what the person **does**, what the **system** does, and what they **see next**, with notifications sent (Part 21) and the error or alternative paths. The rules behind each step are in the sections referenced; if a journey and a rule ever disagree, the rule wins.

#### 24.5.1 Flow conventions (apply to every journey)

| ID | Convention |
|---|---|
| FLW-001 | **Deep links:** every notification and email button opens the exact screen and item (for example the review screen of v2 of Ana R.'s submission). If the person isn't logged in, they log in and return there (ACC-017). If they've lost access, they see the access-denied state with a link to their home. |
| FLW-002 | **After an action**, the person stays on the same screen, which updates in place, and a toast confirms ("Published. 1/3 funded"). The person is moved to another screen only where a step below says "goes to". |
| FLW-003 | **Back:** the browser Back button and the in-page breadcrumb always work. Multi-step flows (wizard, onboarding, Qualifier) keep entered data when going back. Leaving with unsaved changes asks "Leave without saving?" (UI-008). |
| FLW-004 | **Money dialogs** always show the summary first (UI-007), then Stripe's payment step (card form, 3-D Secure, bank debit), then return to the screen they started from with the new state. Closing or failing the payment returns to the same screen with "Payment not completed. Nothing was charged." and a "Try again" button. |
| FLW-005 | **Blocked actions** show the button disabled with the reason underneath (for example "Verify your email to publish", "Add your payout details to accept paid work"), and a link that fixes it. They're never hidden without explanation from people who are allowed to do the action. |
| FLW-006 | **Next action button:** every campaign and job page shows one primary "next action" button in its header; it always leads to the next step of the journey for that viewer's role. |
| FLW-008 | **Where things live:** main sections and their tabs are in the top bar (dock on mobile); Brand profile, Goals and KPIs, People and access, Company and billing and Budget and payments are behind the **gear**; Notifications, Account settings, Profile, Portfolio, Wallet and support requests are in the **avatar menu** (4.2, 4.4). When a journey says "BRD-24", the person gets there through gear → People and access. |
| FLW-007 | **Mobile:** on creator screens, primary actions sit in a sticky bottom bar above the dock; forms open as full-screen sheets. |

#### 24.5.2 Shared: access journeys

**J-X01 Sign up and verify**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | PUB-01 Home | Clicks "Create a campaign" (brand), "Join as a creator", or "For agencies" link | Opens sign-up with the role preselected | PUB-09 |
| 2 | PUB-09 Sign up | Chooses role (brand / agency / creator), enters name, email, password, ticks terms, submits | Validates (ACC-001), creates unverified account, sends N-ACC-01 | Onboarding for the role (5.3, 5.4, 5.7a) with banner "Check your inbox to verify your email" |
| 3 | Email | Clicks "Verify email" | Marks verified, N-ACC-02 | PUB-11 "Email verified" then the page they were on |
| Alt | PUB-11 | Link expired | Shows "This link expired" | "Send a new link" → new N-ACC-01 |
| Alt | PUB-09 | Email already used | Neutral message (ACC-002) | Links to Log in and Reset password |

**J-X02 Log in, two-step verification, lockout, reset**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | PUB-08 | Enters email and password | Checks credentials | If two-step is on: code screen; otherwise home for role (ACC-017) |
| 2 | Code screen | Enters 6-digit code (or a recovery code) | Verifies | Home for role; new device → N-ACC-07 |
| Alt | PUB-08 | 5 wrong attempts in 15 min | Locks 15 min, N-ACC-04 | "Too many attempts. Try again in 15 minutes or reset your password." |
| Alt | PUB-08 → PUB-10 | Clicks "Forgot password", enters email | Sends N-ACC-03 (if account exists); same message either way | Email link → set new password → PUB-08 with "Password updated", N-ACC-05 |
| Alt | Any | Role requires two-step and it isn't set up (staff, Owners, payers) | Forces setup after login | Setup screen (QR, code, recovery codes download) → home |

#### 24.5.3 Brand journeys

**J-B01 First visit to ready dashboard**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | 5.3 Brand onboarding | Fills company, industry, stage, contact, country, time zone, currency, objective, budget band, optional socials; clicks "Save and open my dashboard" | Creates workspace, makes them Owner (ONB-001), N-ACC-06 | BRD-01 Overview, toast "Welcome to Dynamisia. Your dashboard is ready" |
| 2 | BRD-01 | Sees "Complete your brand profile" (0 of 7 or more done) and "Set your goals and KPIs" cards | | Buttons: "Open brand profile", "Set goals", "Launch your first campaign", "Not sure where to start?" (Qualifier) |
| Alt | 5.3 | Leaves before finishing | Saves the form as a draft | Next login returns to onboarding |

**J-B02 Complete brand profile and goals**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | BRD-01 | "Open brand profile" | | BRD-26 Brand profile |
| 2 | BRD-26 | Fills identity, social links, positioning and voice; uploads logo and guidelines (each file saves on upload) ; "Save brand profile" | Validates URLs, saves, audit event | Same screen, header "7 of 7 complete", toast |
| 3 | BRD-01 | Profile card is gone | | Goals card "Set your goals and KPIs" → BRD-27 |
| 4 | BRD-27 | Fills positioning fields | Builds the live statement | "Save positioning" → toast |
| 5 | BRD-27 | Adds an objective (S, M, A, R, T fields) | SMART badges light up (GOL-001) | Card appears with ring "No data yet" or progress |
| 6 | BRD-27 | Adds KPIs and initiatives | Saves; automatic KPIs fill themselves | Initiative row shows "Create campaign" |
| 7 | BRD-01 | Returns | Goals card shows top three objectives with status | |

**J-B03 Brief Qualifier to campaign**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | BRD-01 / BRD-03 step 1 / BRD-02 empty state | "Not sure where to start?" / "Start the Qualifier" | Opens a session prefilled from profile and goals (QLF-004) | BRD-04, tab Chat with Dyna |
| 2 | BRD-04 Chat | Answers questions one by one (known answers skipped) | Labels answers "You provided"; completeness ring updates | Next question |
| 2a | BRD-04 Quick quiz | Fills the numbered form instead | Same answers, same labels | |
| 2b | BRD-04 Paste text | Pastes a brief or email; "Extract" | Dyna extracts website, budget, timeline, key sentences, tone words (15.3) | Fields filled, labelled "Suggested by Dyna" |
| 3 | BRD-04 | "Suggest with Dyna" | Proposes audience, objective, tone, message, format with a "why" each | Each shows Confirm / Edit |
| 4 | BRD-04 | Confirms or edits | Labels become "Confirmed"; learning records written | |
| 5a | BRD-04 | "Send for manual review" (when required fields are filled) | Status Ready for manual review, N-STF-03; profile and goals filled where empty (QLF-010) | Same screen, status chip; nothing blocked |
| 5b | BRD-04 | "Continue in the brief assistant" | Creates a wizard draft from the answers (QLF-008) | Goes to BRD-03 step 2, prefilled |
| 6 | Later | Staff review saved | N-BRD-13 | Email → BRD-04 with the review notes |

**J-B04 Create and publish a campaign (the person is the payer)**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | BRD-01 / BRD-02 / initiative | "Launch a campaign" / "New campaign" / "Create campaign" | Creates Draft (prefilled from defaults, profile or initiative) | BRD-03 step 1 (or step 2 when prefilled) |
| 2 | Step 1 Basics | Title, product, website, industry | Autosaves every 10 s | "Next" → step 2 |
| 3 | Step 2 Objective and audience | Objective, audience, rough idea, claims, linked objective | Missing-details card updates | Step 3 |
| 4 | Step 3 Content | Adds suggested formats or picks formats, platforms, assets, length, delivery format, deadline, schedule (one-time or recurring), shipping | Validates deadline ≥ 3 days | Step 4 |
| 5 | Step 4 Creators | Number of creators, visibility (open / invite / managed), languages, dialects, location, capabilities, social mode, equipment, demographics | | Step 5 |
| 6 | Step 5 Budget and rights | Budget per creator, revision rounds, rights, term, portfolio use (allowed, or "No portfolio use (required)"), instructions | Fee breakdown, value split, funding explainer update live; Dyna explainer on request | Step 6 |
| 7 | Step 6 Brief | "Draft with Dyna" (or "Skip and write it myself") | Generates all 15 sections (15.2), labels "Drafted by Dyna" | Sections editable; "Redraft this section" per section; Copy; Download PDF |
| 8 | Step 6 | Edits sections | Labels change to "Edited by you" | Step 7 |
| 9 | Step 7 Review and publish | Checks summary (Edit links jump to steps); missing-details list must be empty | Publish button shows "Publish and fund 1/3 ([amount])" | Money dialog |
| 10 | Money dialog | Confirms workspace, campaign, amount (1/3 per slot + brand fee) | Stripe payment (FLW-004) | On success: goes to BRD-05 campaign page; status Open for applications (or Matching in progress); brief Approved v1; N-PAY-09 receipt |
| Alt | Step 9 | Email not verified / no payment method | Button disabled with reason (FLW-005) | Fix link |
| Alt | Money dialog | Bank debit chosen | Payment processing | Campaign status Awaiting payment; becomes Open when Stripe confirms; creators see "Funding pending" meanwhile |
| Alt | Money dialog | Payment fails | N-PAY-07 | Step 7 with "Payment not completed" and retry |

**J-B05 Publish as a non-payer, then the payer funds**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | BRD-03 step 7 | Campaign Manager clicks "Publish and request 1/3 funding" | Status Awaiting payment; N-PAY-01 to payer(s) | BRD-05 with banner "Waiting for [payer] to add 1/3 funding" |
| 2 | Email / BRD-01 banner (payer) | Payer clicks "Add 1/3 funding" | | BRD-09 Payments tab, money dialog open |
| 3 | Money dialog | Payer confirms and pays | Funded; status Open for applications | Manager sees banner gone; toast for payer |
| Alt | Agency-paid | Agency payer receives N-PAY-01 | Same flow from AGY-03 Agency billing | |

**J-B06 Find, shortlist and invite creators**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | BRD-05 / nav | "Find creators" (or Creators tab → Recommended) | | BRD-12 with "Match for: [campaign]" preselected when opened from a campaign |
| 2 | BRD-12 | Filters, sorts by match | Cards show match score (pilot: no number, BR-18); pending creators badged (not listed in the pilot); "Reviewed by Dynamisia only" filter on for new workspaces | |
| 3 | BRD-12 | Opens a card | | BRD-13 profile with match breakdown (hidden in the pilot); "View portfolio" → BRD-14 player |
| 4 | BRD-13 | "Save" | Adds to Saved creators | Toast; BRD-15 lists it with notes and tags |
| 5 | BRD-13 | "Invite to apply" → optional message (masked) → Send | Creates invitation, N-CRT-05 | Toast; Creators tab → Invited shows "Pending" |
| 6 | BRD-07 Creators tab | Applicants arrive (N-BRD-01) | | Applicant rows: proposal, availability, samples, score; actions Shortlist, Select, Decline |
| 7 | BRD-07 | "Shortlist" | Status Shortlisted; campaign may become Creator shortlisted | Row moves to Shortlisted |
| Alt | BRD-07 | "Decline" (optional reason) | Neutral message to creator | Row moves to Declined |

**J-B07 Request a managed match**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | BRD-07 or wizard step 4 | "Request a managed match from Dynamisia" | Status Matching in progress; N-STF-02 (48 h) | Banner "Dynamisia is shortlisting creators for you, by [date and time]" |
| 2 | Staff (J-S03) | Shortlists with reasons | N-BRD-07 | |
| 3 | BRD-07 | Opens shortlist | Each creator shows the staff reason | Select as in J-B08 |

**J-B08 Select a creator and start production**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | BRD-07 / BRD-13 | "Select for [campaign]" | Checks JOB-001 | Selection dialog: deliverables, deadline, net, rights, the creator's usage-rights fee to accept (BR-15), "Next: 2/3 funding is added when [creator] confirms" |
| 1a | Dialog | (Creator pending review) Reads the amber warning and ticks the acknowledgement | Confirm activates only after the tick; acknowledgement stored (JOB-001a); N-STF-13 | |
| 2 | Dialog | Confirm | Job Awaiting confirmation; N-CRT-06 | Overview tab shows the creator panel "Waiting for [creator] to confirm (72 h)" |
| 3 | Creator confirms (J-C05) | | N-PAY-02 to payer (shipping campaigns: after Dynamisia's shipping quote) | Payer: banner and button "Add 2/3 funding ([amount])" |
| 4 | BRD-09 / money dialog | Payer pays 2/3 | Job In production; N-CRT-07 | Creator panel shows "In production, due [date]" |
| Alt | | Creator declines or 72 h pass | Slot freed, N-BRD-03 | Creators tab with "Select another creator" |
| Alt | | That was the only creator and no work has started | 48-hour replacement window (CAN-005): banner with countdown (N-BRD-16), Operations alerted (N-STF-15) | Replacement selected in time: brand fee kept. Otherwise the brand fee is refunded automatically at 48 h (N-PAY-08) and the slot stays open |
| Alt | | Payer late 72 h | Reminders N-PAY-03; N-STF-04; deadline extended | Activity note "Deadline moved by [n] days" |
| Alt | | All slots filled | Campaign Creator selected; open applications closed (N-CRT-08) | |

**J-B09 Product shipping (handled by Dynamisia)**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | BRD-09 Payments | Creator confirms; Dynamisia quotes shipping | N-PAY-02 with a "Product shipping by Dynamisia" line | 2/3 request with the shipping line |
| 2 | Payment dialog | Payer funds 2/3 including shipping | Dynamisia's shipping task becomes ready to ship | Job In production |
| 3 | BRD-20 | Sees carrier and tracking once Dynamisia ships | N-BRD-19, N-CRT-21 | Row "Shipped"; no address shown |
| 4 | BRD-20 | Creator or Dynamisia marks received | N-BRD-19 (delivered), N-CRT-26 | Row "Received"; deadline from receipt if that setting is on |

**J-B10 Review a submission**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | Email N-BRD-04 / BRD-01 "Review now" / BRD-08 | Opens submission | Marks opened (files can't be replaced any more) | BRD-11 with player, versions, brief panel, revision counter |
| 2 | BRD-11 | Watches; clicks the timeline at 0:03 to comment; picks category and checklist item | Comment saved as draft | Marker on timeline |
| 3a | BRD-11 | "Approve" (all or selected assets) → dialog "Approving releases [net] to [creator] now" → Confirm (enabled only when 3/3 is funded) | Job Approved and released; assets added to Assets; N-CRT-11 + N-CRT-13 | Payments shows Released; campaign moves to Payment released, then Completed |
| 3b | BRD-11 | "Request revision" with at least one comment | If rounds remain: sends; N-CRT-12; counter +1. If none remain: must choose ask / paid extra round / Dynamisia help | Status Revision requested; due date shown |
| 3c | BRD-11 | "Reject with reason" (reason + details) | Milestones On hold (N-PAY-10); Operations case (J-S04) | Banner "Dynamisia is reviewing this" |
| Alt | Two-step workflow | Reviewer clicks "Ready to approve" or "Needs changes" | Owner/Manager notified | Decision buttons for Owner/Manager |
| Alt | Pre-check workflow | Staff pass the submission first (J-S07) | Then N-BRD-04 | |
| Alt | No decision in 72 hours | N-BRD-05 at 48 h and 24 h; N-STF-05 at end | Operations follows up (no auto-approval) | |
| 4 | BRD-11 (after approval) | Optional private feedback (REV-011) | Saved, visible to creator and staff only | |

**J-B11 Fund the final 1/3 (before approval)**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | Email N-PAY-04 / BRD-09 | Payer clicks "Add the final 1/3" | | Dialog "Add the final 1/3 ([amount])", with any add-on usage-rights fee and shipping adjustment lines |
| 2 | Dialog / Stripe | Pays 3/3 | Milestone 3 funded | Approve button unlocked for reviewers |
| 3 | BRD-11 | An allowed brand role approves | Release created at once: Stripe transfer or manual payout queue (11.5a); job Paid when the transfer succeeds; N-CRT-11 + N-CRT-13; invoices N-PAY-09 | BRD-09 shows Released; campaign moves to Payment released, then Completed |
| Alt | | Reminders day 3 and 6 (N-PAY-05); day 7 N-STF-09 | | |
| Alt | | Job on hold or disputed | Funding and approval disabled "Payment is on hold while Dynamisia reviews this" | |

**J-B12 Invite the team and set roles**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | BRD-24 People and access | "Invite someone" → email, role, scope | Invitation (7 days), N-WSP-01 | Invitations table "Pending" |
| 2 | Invitee (PUB-12) | Accepts (existing account or sign-up with locked email) | Membership active; N-WSP-02 to inviter | Invitee lands on their role's home (BRD-01 variant) |
| 3 | BRD-24 | Changes a role / removes a person | Immediate; N-WSP-03 / N-WSP-04; audit | Table updates |
| Alt | | Last Owner protections (MEM-005) | Action blocked with reason | |
| 4 | BRD-24 Agencies panel | "Connect an agency" → admin email, ceiling, approval setting | N-AGY-01 | Delegation Pending → Active on acceptance |
| 5 | BRD-24 | Agency proposal arrives (N-WSP-05) → Approve / Decline | Membership active or declined | |

**J-B13 Cancel**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | BRD-05 | "Cancel campaign" (no creator selected) → reason → confirm | Cancelled; full refund including brand fee (CMP-007); N-PAY-08 | Campaign page read-only with "Cancelled" |
| 2 | Job panel | "Request cancellation" (creator selected) → reason | N-DSP-01 to the creator; milestones On hold | Banner "Cancellation requested, waiting for [creator]" |
| 3 | | Creator agrees within 72 h | Finance applies CAN-003 outcome | Job Cancelled; refund N-PAY-08 |
| Alt | | No agreement in 72 h | Becomes a dispute (J-S04) | |

**J-B14 Extend usage rights**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | N-BRD-09 email / BRD-19 | "Ask the creator to extend" → new term, amount | Extension offer in the thread | Asset shows "Extension offered" |
| 2 | Creator accepts | | Payer prompted to fund and release in one step | Money dialog → asset rights end date updated |

#### 24.5.4 Agency journeys

**J-A01 Agency sign-up and first client**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | PUB-09 | Chooses "I'm an agency", signs up | Account created | AGY-04 Agency onboarding |
| 2 | AGY-04 | Fills agency details; "Save and open my agency dashboard" | Agency created; user = Agency admin + payer; N-AGY-03; N-STF-14 | AGY-01 Clients, empty state "Add your first client brand" |
| 3 | AGY-01 | "Add a client brand" | | AGY-06 with two choices |
| 4a | AGY-06 | "Create a client workspace" → brand onboarding fields for the client | Workspace created, "Managed by [Agency]", payer default agency | Goes to the client's BRD-01 (agency context bar "Northbeam · Brightjar") |
| 4b | AGY-06 | "Connect an existing workspace" → brand Owner's email | Connection request N-AGY-06 | AGY-01 card "Connection pending" |
| 5 | Brand Owner (BRD-24) | Accepts, sets ceiling and approval | Delegation Active; N-AGY-07 | Agency card becomes "Brand-owned" |
| Alt | | Owner declines | N-AGY-07 | Card removed with toast |

**J-A02 Staff roles per client, and handing ownership to the brand**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | AGY-02 Agency team | "Invite team member" → email, agency role | Invitation (7 days) | Member appears Pending → Active |
| 2 | AGY-05 Client page | "Assign team member" → person, role, scope | Brand-owned with approval: becomes Agency proposal (N-WSP-05); otherwise active at once | Team list for that client |
| 3 | Agency member | Logs in | | AGY-01 shows only assigned clients; opening one shows that role's navigation |
| 4 | AGY-05 | "Invite brand people" → email, role Owner | N-AGY-04 | Ownership status "Claim pending" |
| 5 | Brand person accepts | | Workspace "Brand-owned, connected to [Agency]"; Owner sets ceiling; N-AGY-05 | Agency team keeps roles within the ceiling |
| Alt | AGY-05 | "Disconnect" (brand-owned) or "Archive" (agency-managed) | Rules AGS-009 | Card removed or archived |

**J-A03 Agency payer funds**: same as J-B04 step 10, J-B08 step 4 and J-B11, started from AGY-03 Agency billing ("Needs funding" and "Final 1/3 needed" lists) or from the email; the money dialog names the agency as payer.

#### 24.5.5 Creator journeys

**J-C01 Sign-up to approved profile**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | CRT-29 Creator onboarding | Fills sections (mobile-first) incl. 18+ confirmation; "Save my profile" | Profile Pending review once one sample and photo exist (else Incomplete); N-CRT-01 | CRT-01 with status line and onboarding assignment card |
| 2 | CRT-01 | "Start onboarding assignment" | | CRT-27: three topics |
| 3 | CRT-27 | Picks a topic, "Start" | 48 h timer | Countdown; upload area |
| 4 | CRT-27 | Uploads video + note; Submit | Status Submitted; N-STF-01 | "Under review" |
| 5 | Staff (J-S02) | Reviews | N-CRT-19 (feedback), then N-CRT-02 / N-CRT-03 / N-CRT-04 | CRT-01 status line updates; "Changes requested" shows the message and an "Edit profile" button |
| Alt | | Timer runs out | One restart allowed | |

**J-C02 Set up payouts**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | CRT-23 Wallet / blocked Confirm button | "Set up payouts" | Detects whether the country is Stripe-supported | Supported: Stripe path. Not supported: Bank transfer path |
| 2a | Stripe path | Completes Stripe's hosted onboarding | Returns to Wallet; status from Stripe (PAY-031) | Wallet card "Payouts active" or "Action needed" with "Continue setup" |
| 2b | Bank path | Fills bank details form (MPO-002) | Status Waiting for verification; N-STF-12 | Wallet card "Waiting for verification" |
| 3b | Finance verifies | | N-CRT-24 | "Verified" (or "Changes needed" with message and Edit) |

**J-C03 Find and apply**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | CRT-01 / dock | "Browse opportunities" | | CRT-02 list sorted by best match |
| 2 | CRT-02 | Filters, opens a card (campaigns that conflict with a "Portfolio use required" setting are never listed, RGT-005) | | CRT-03 detail with sticky bar "You receive [net] · Apply"; a "No portfolio use" badge when the brand requires it |
| 3 | CRT-03 | "Apply" | | Full-screen sheet: proposal, availability tick, optional date and samples |
| 4 | Sheet | Submits | Masking check (MSK-002 warning if needed); application New; thread created; N-BRD-01 | CRT-03 shows "Applied"; CRT-07 lists it |
| Alt | | Not verified / profile incomplete | Disabled with reason (FLW-005) | Fix link |
| Alt | CRT-07 | "Edit application" or "Withdraw" (before the brand acts) | | |

**J-C04 Invitation**: N-CRT-05 → CRT-07 Invitations tab or CRT-03 with banner "[Brand] invited you" → "Accept" (opens the apply sheet, proposal optional) or "Decline" (optional reason) → brand gets N-BRD-02.

**J-C05 Confirm a selection and start**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | Email N-CRT-06 / CRT-01 | "Review and confirm" | | CRT-05 confirm view: full brief, deliverables, deadline, rounds, rights, net, funding steps, shipping address if needed |
| 2 | CRT-05 | Ticks the two confirmations; Confirm | Job Awaiting funding; N-PAY-02 to payer | "Waiting for the brand to add 2/3 funding. Don't start production yet." |
| 3 | | Payer funds 2/3 | N-CRT-07 | CRT-05 header "In production · due [date]", next action "Upload delivery" |
| Alt | CRT-05 | Decline (optional reason) | Slot freed; N-BRD-03 | Job Declined |
| Alt | | No payout method | Confirm disabled "Add your payout details to accept paid work" → J-C02 | |
| Alt | | Shipping campaign, no address | Address form inline before Confirm | |

**J-C06 Prepare and submit a delivery**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | CRT-16 Studio (optional) | Creates a draft for the job; uploads clips, writes script and captions; uses Dyna assists | Versions saved; assists counter | "Attach to delivery" → CRT-06 prefilled |
| 2 | CRT-05 / CRT-06 | "Upload delivery" | | CRT-06 slots required by the delivery format |
| 3 | CRT-06 | Adds files (resumable), maps assets, writes note, ticks three confirmations | File checks with warnings (DLV-003) | Submit active when required slots are filled |
| 4 | CRT-06 | Submit | Submission v1; job Submitted; N-BRD-04 | CRT-05 "Submitted, waiting for review" |
| Alt | | Deadline passed | Warning banner (DLV-007) | |
| Alt | | Brand hasn't opened it yet | "Replace files" available | |

**J-C07 Handle a revision**: N-CRT-12 → CRT-05 with comments listed by timestamp (tap to jump to that moment) → optionally mark a comment "Outside the brief" (notifies Operations) → "Upload new version" → CRT-06 → Submit v2 → N-BRD-06. Reminder 1 day before the revision due date.

**J-C08 Approval to money in the bank**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | | Brand approves (3/3 already funded) | N-CRT-11 + N-CRT-13 | CRT-05 "Approved and paid". Milestones ribbon shows Released (PAY-036) |
| 2 | | Transfer or manual payout | N-CRT-15 / N-CRT-23 | Wallet: Stripe path "Released, on its way" then N-CRT-15 "Paid out" with bank date; Bank path "Ready for manual payout" then N-CRT-23 "Sent" with reference |
| 3 | CRT-23 (bank path) | "I received it" | Payout Confirmed received | |
| 4 | CRT-05 | Optional private feedback about the brand | | Job Paid |

**J-C09 Grow**: CRT-11 Academy → track → lessons ("Mark as done") → learning check → pass → badge + 30 Stars, N-CRT-22 → back to CRT-11. CRT-13 Challenges → challenge → submit video (+10) → staff review (+10, N-CRT-19) → featured (+25). CRT-15 Goals → add goal → share switch. CRT-01 For you cards → action button or dismiss.

**J-C10 Community**: CRT-17 → (first post: accept guidelines CRT-19) → post (masking warning if needed) → replies (N-COM-01) → mark Answer / Helpful (N-COM-03, Stars) → Report (J-S06) where needed. Groups: join public, accept invite-only invitations.

**J-C11 Shop**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | CRT-20 | "Sell a product" | Checks approved profile and payout method for paid products | CRT-22 form |
| 2 | CRT-22 | Fills, uploads files, sets price (net shown), accepts seller terms, "Send for approval" | Waiting for approval; N-STF-11 | Product page with "Waiting for Dynamisia approval" |
| 3 | Staff approves | N-SHP-04 | Product live | |
| 4 | Buyer: CRT-21 | "Buy for [price]" → card checkout | Sale Pending; N-SHP-01, N-SHP-02 | "Your purchases" → files |
| 5 | Buyer (within 14 days) | "Request a refund" with reason | N-SHP-03; seller approves or Support decides | Refunded or kept |
| 6 | | 14 days pass | Sale Available; transfer to seller | Wallet Shop tab |

#### 24.5.6 Shared: support and messages

**J-S01 Get help**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | Any page | Help widget → search / Ask Dyna / "Get help from Dynamisia" | Context articles for the page | Ticket form (prefilled campaign or job when opened from one) |
| 2 | Form | Submits | DYN-#### created; N-SUP-01 with due time | BRD-29 / creator support page with the ticket |
| 3 | Staff replies (J-S05) | N-SUP-02 | Ticket "Waiting for you" | Reply in page or by email |
| 4 | | "Mark as resolved" or staff resolves | N-SUP-03 satisfaction | Closed after 7 days |

**J-S02 Messages**: BRD-17 / CRT-08 → thread → write (masking warning before sending if needed) → send → other side sees unread count; email only if unread after 15 min (N-BRD-08 / N-CRT-17) → "Draft a reply with Dyna" fills the composer → "Ask Dynamisia to join" creates a ticket and adds staff to the thread.

#### 24.5.7 Staff journeys

**J-S03 Approve a creator**: STF-01 queue "Creators waiting" → STF-04 creator → watch portfolio and onboarding assignment, view private socials → Approve / Request changes (message) / Reject (reason) / Flag → creator notified → next in queue. Pending creators already selected by a brand (N-STF-13) appear at the top with a "Selected by a brand, 48 h" tag.

**J-S04 Deliver a managed shortlist**: N-STF-02 → STF-03 campaign → "Find creators" (same filters as brands plus internal tiers) → add at least 3 with a reason each → "Invite on behalf of the brand" → "Deliver shortlist" → N-BRD-07. Alert at 36 h if not delivered.

**J-S05 Handle a dispute or rejection case**: N-DSP-01 → STF-08 case → read brief, versions, comments, messages, payments → message parties ("Waiting for brand/creator") → build proposed resolution → if money moves, Finance confirms (second admin above threshold) → N-DSP-03 → parties accept or contest within 72 h → contested goes to second reviewer → resolved; holds lifted; money moved; N-DSP-04.

**J-S06 Answer a ticket**: STF-12 queue sorted by due time → open → read context → public reply (stops the SLA timer) or internal note → change status / priority / assignee → "Join thread" when needed → resolve.

**J-S07 Pre-check a deliverable**: STF-07 queue → open submission → Pass to brand (N-BRD-04) / Return to creator with notes / Block for policy.

**J-S08 Pay a manual payout**: N-STF-12 → STF-06 "Manual payouts" → verify bank details (first time) → after release, open payout "Ready" → make the bank transfer outside the platform → "Record payout": date, amount, currency, rate, fees, reference, proof → second admin confirms above threshold → Sent; N-CRT-23.

**J-S09 Watch delivery risks**: STF-01 risk queues → STF-02 filtered by flag (Funding overdue, Review overdue, Overdue delivery, Final 1/3 overdue, No applicants) → open campaign → message, extend deadline, nudge payer, or internal note → flag clears when the condition ends.

**J-S10 Moderate**: STF-11 / STF-14 report → view content in context → hide / restore / warn / restrict / suspend with template → reporter gets N-TS-02; affected person N-TS-03 or N-COM-04.

---

## 25. Design system, copy rules and accessibility

### 25.1 Visual direction ("Canopy")

A calm, premium B2B SaaS look with creator warmth: light glassy surfaces on a soft gradient ground, **cool blue for the brand side**, **warm peach and pink for the creator side**, joined by the "Bridge" (the brand mark and the milestone bridge motif). Staff console uses the neutral mist ground with blue accents.

### 25.2 Tokens

> **v2.1 (D-25, D-30, D-56):** Plus Jakarta Sans 400–800 MUST be loaded (self-hosted) and used in the app, staff console, public pages, emails, PDFs and charts. Creator side uses peach and pink (ground-peach #FDE6D6, ground-blush #FDD2D8, pop-apricot #FEB28E, pop-peach #FDC4A7) for highlights, active tab, stat bubbles, progress and fit bars and creator message bubbles; brand side stays cool blue; titles 600.

| Token | Value | Use |
|---|---|---|
| ink | #01090F | Main text |
| ink-navy | #172A34 | Secondary text |
| ink-deep-blue | #203251 | Headings on light, links |
| ground-mist | #EAF3F5 | Page background |
| ground-sky | #C6EBFE | Brand-side tinted panels |
| ground-periwinkle | #C4DBFC | Brand accents |
| ground-peach | #FDE6D6 | Creator-side tinted panels |
| ground-blush | #FDD2D8 | Creator accents |
| pop-sky | #72C0F1 | Brand primary accent |
| pop-periwinkle | #A3C2FC | Secondary accent |
| pop-apricot | #FEB28E | Creator primary accent |
| pop-peach | #FDC4A7 | Creator secondary |
| gold | #D7A546 (soft #FEEFA1) | Dyna Stars, awaiting states |
| gradient-ambient | 120°: #C6EBFE → #EAF3F5 → #FDE6D6 → #FDD2D8 | Hero and ground |
| gradient-bridge | 90°: #A3C2FC → #AAE1FF → #FDC4A7 | Milestone bridge, progress |
| surface | white 58% (glass) with 1px white edge and shadow 0 16 48 rgba(23,42,52,.08) | Cards |
| radius | 22 / 16 / 10 px | Large cards / cards / inputs and chips |
| font | Plus Jakarta Sans 400/500/600/700/800 | All text |
| type scale | 40/32/24/20/16/14/12 px, line-height 1.5 body, 1.2 headings | |
| spacing | 4-point scale: 4, 8, 12, 16, 24, 32, 48, 64 | |

Text on tinted or glass surfaces MUST meet 4.5:1 contrast (3:1 for large text and UI outlines). Accent colours (sky, apricot) are used for fills and borders, never for small text on white.

### 25.3 Components

> **v2.1 (D-26, D-29, D-43, D-44, D-45):** test's icon set everywhere; wallet chip and Ask Dyna spark button as in the mockup; **microphone** "Speak instead of typing" on every free-text box (speech becomes editable text, nothing sent until Send or Save, audio not stored, masking runs on the text, hidden where the browser can't record, not on short fields); **show/hide** eye on every password field (off by default, hidden again after submit); **"Coming soon"** pill with tooltip "We're working on this. Available after the pilot." on post-pilot previews, buttons disabled, no fake data. Every list has an empty state with icon, one line and a next step.

Top bar with grouped sections, section tabs, gear and avatar menus, Wallet chip (Part 4 NAV rules); buttons (primary, secondary, ghost, danger; sizes md and sm; loading state; disabled with tooltip reason), inputs (label always visible, hint, error), selects, chips (filter and choice), switches, tabs, step bar, cards, KPI tile, status pill, progress bar and ring, milestone ribbon (three linked segments with 1/3, 2/3, 3/3 labels and states), timeline (Activity), table (sortable headers, sticky header, responsive card mode), modal, drawer, toast, banner (info, success, warning, danger), avatar (initials on gradient when no photo), badge (Approved, Pending review, levels, Dyna), empty state, skeleton, file uploader (drag and drop + tap), video player with comment markers, calendar, chat bubbles, Dyna card (spark icon, "AI suggestion, you decide").

### 25.4 Status colour families

> **v2.1 (D-28):** blue in progress, gold waiting, peach needs your attention, green done, red problem, grey draft or closed; always with words, never raw codes or ISO dates.

| Family | Statuses |
|---|---|
| Neutral grey | Draft, Not funded, Cancelled, Closed, Expired |
| Blue (in progress) | Open for applications, Matching in progress, Creator shortlisted, Creator selected, In production, In progress |
| Gold (waiting) | Awaiting payment, Awaiting confirmation, Funding requested, Submitted for review, Pending review, Pending Dynamisia review, Approved, payment on its way |
| Peach (attention) | Revision requested, Changes requested, Action needed, On hold |
| Green (done) | Approved, Payment released, Released, Completed, Paid, Resolved |
| Red (problem) | Disputed, Payment failed, Rejected, Suspended, Overdue |

### 25.5 Responsive

Breakpoints: 320–479 (phone), 480–759 (large phone), 760–1023 (tablet), 1024–1439 (desktop), 1440+ (wide). No horizontal page scroll at any width from 320 px. Tables switch to stacked cards below 760 px. Touch targets at least 44 × 44 px. Creator flows are designed mobile-first; brand and staff dashboards desktop-first but fully usable on tablets and phones.

### 25.6 Copy rules (all product text, emails, help content, AI output)

| Rule | Detail |
|---|---|
| CPY-001 | Plain, confident, helpful language (English source text; translations follow the same rules, LNG-001). Short sentences. Second person ("you"). |
| CPY-002 | Never use em dashes. Use commas, colons, full stops or parentheses. |
| CPY-003 | Never use the word "simple" (or "simply"). |
| CPY-004 | Never say escrow; use "protected milestone funding", "payment held pending approval", "released on approval". Show funding as cumulative 1/3, 2/3, 3/3. |
| CPY-005 | Brands pay for agreed creative deliverables, not views, reach, sales or performance. Never promise outcomes. |
| CPY-006 | "AI assists, people decide." Dyna output is always labelled. |
| CPY-007 | Brands see creators as first name + surname initial ("Ana R."). |
| CPY-008 | Dyna Stars are "recognition points" with "no cash value". |
| CPY-009 | Buttons start with a verb and name the result ("Publish and fund 1/3 (EUR 120)"). |
| CPY-010 | Errors say what happened and what to do ("That file is over 4 GB. Compress it or split it into clips."). |
| CPY-011 | Dates: "19 Nov 2026"; relative times for deadlines ("in 3 days", "2 days late"); times in 24-hour format with time zone where it matters. |

### 25.7 Accessibility (WCAG 2.1 AA)

Semantic landmarks and headings; every control keyboard-reachable with a visible focus ring; skip link; labels for all inputs; error messages linked to fields; live regions for toasts and async results; modals trap focus and restore it; no information by colour alone; captions or transcripts for help videos; video player controls keyboard-accessible; reduced motion respected; zoom to 200% without loss; automated checks (axe) with zero serious violations on every screen, plus a manual screen-reader pass on the core flows before launch.


### 25.8 Editable product text (v1.8)

Every word in the product can be changed by Dynamisia without a developer.

| ID | Requirement |
|---|---|
| CPY-020 | **No hard-coded text.** Every piece of customer-facing text (screens, buttons, labels, hints, empty states, errors, emails, in-app notifications, Dyna system messages, status names, option lists, help article titles) is stored as a **text key** with one value per language, for example `wizard.step5.budget.hint`. The app reads the published value at runtime. Legal pages (terms, privacy) are versioned documents with acceptance tracking and are edited the same way, with a stricter publish step. |
| CPY-021 | **Content editor** (staff console, Back Office B.3.23): search by text, key or screen; see where a text appears (screen preview); edit; preview in context on desktop and mobile; save as draft; publish. Every publish creates a version that can be rolled back in one click. |
| CPY-022 | **Keywords and glossary**: product terms (for example "Dyna", "Dyna Stars", "protected milestone funding", "Matched by Dynamisia", "Dynamisia Guide") are glossary entries. Renaming a term previews every text that uses it, in every language, and replaces them in one release after confirmation (Super admin). Forbidden words (escrow, simple) and em dashes are blocked by the editor (CPY-002 to CPY-004). |
| CPY-023 | **Placeholders are protected**: values such as `{creator_short_name}` or `{amount}` can't be deleted or renamed in a translation; the editor refuses to publish a text with missing or unknown placeholders, or one longer than the space its screen allows. |
| CPY-024 | **Languages**: each text shows its status per language (missing, AI draft, checked). "Draft with Dyna" fills missing languages from the English source (LNG-005); staff check and publish. |
| CPY-025 | **Who can change text**: Operations and Super admin edit and publish; Support can suggest changes; glossary renames and legal pages: Super admin only. Every change is in the audit log and Super admins are notified (N-STF-19). |
| CPY-026 | **Safe changes**: texts that state money, rights or legal terms (fee breakdowns, rights summaries, funding explainers, terms) are marked "sensitive" and need a second staff member to approve before publishing. Published changes reach users within 5 minutes; emails already sent are not changed. |

---

## 26. Privacy, security behaviour, audit and compliance (functional)

### 26.1 Privacy by design

| ID | Requirement |
|---|---|
| PRV-001 | GDPR (EU/UK) baseline applied globally; CCPA/CPRA notices for California users; other local laws reviewed before marketing in a country (priority markets set by the build and legal team). |
| PRV-002 | Lawful bases documented: contract (accounts, campaigns, payments), legitimate interest (fraud prevention, product analytics with minimization), consent (marketing emails, optional demographic fields, non-essential cookies). |
| PRV-003 | Cookie banner with Accept, Reject and Settings; only essential cookies before consent. |
| PRV-004 | Data subject rights: access/export (ACC-030), correction (profile editing), deletion (ACC-031), objection and restriction (Support handles via ticket topic "Account"), all within 30 days. |
| PRV-005 | Sub-processors listed in the privacy notice: hosting/database provider, file storage/CDN, Stripe, Anthropic, email provider, error monitoring, analytics. |
| PRV-006 | Private creator data (P fields) visible only to the creator and staff with need; shipping addresses only to Dynamisia staff during fulfilment, by logged reveal (BR-16, JOB-008). Brands never see creator contact details, legal surnames, socials or demographic data (except filter matches the creator opted into, without showing the values). |
| PRV-007 | Admin internal notes are never visible to brands or creators. |

### 26.2 Retention

| Data | Retention |
|---|---|
| Campaigns, jobs, payments, invoices, audit events | 10 years (tax and legal; the build team confirms per entity) |
| Messages and submissions | Life of the account + 3 years, then deleted unless under dispute |
| Studio drafts | 180 days unused (STU-006) |
| AI prompts and outputs logs | 30 days |
| Qualifier sessions not handed off | 24 months, then anonymized |
| Unverified accounts | Deleted after 30 days |
| Notifications | 90 days |
| Session and IP logs | 12 months |

### 26.3 Security behaviour users experience

Two-step verification rules (ACC-013); lockouts (ACC-011); new-device emails (N-ACC-07); signed, expiring download links; malware scanning on every upload; role checks enforced on the server for every read and write (the interface hiding a button is never the protection); rate limits on sign-up, login, messaging, applications, AI; encryption in transit (TLS) and at rest; column-level encryption for every column classed sensitive or secret in Part 22 (addresses, phone numbers, bank details, original message bodies, tokens); passwords and two-step secrets are held by Firebase Identity Platform, never in the Dynamisia database; no card data stored (Stripe only). Staff access follows least privilege and every staff read of private data is logged.

### 26.4 Audit log events (minimum)

Login, logout, failed login, lockout, 2FA change, password/email change; workspace created/archived/deleted; member invited/accepted/role changed/removed; delegation granted/changed/revoked; agency assignment approved/declined; campaign published/edited/cancelled; brief version changed; creator selected/confirmed; every funding, release, refund, hold, chargeback action; submission decisions; dispute steps; staff status changes and overrides; "View as" sessions; private data reveals (addresses, phone); downloads of assets; configuration changes; AI review access; data exports and deletions.

### 26.5 Policies required before launch

Terms of service, creator terms, brand terms, usage rights terms, payments and fees terms (including anti-circumvention BR-14), privacy notice, cookie policy, community guidelines, Shop seller terms, acceptable use policy. All need legal review.

---

## 27. Analytics and marketplace KPIs

### 27.1 KPI definitions

| KPI | Definition |
|---|---|
| Registered brands | Workspaces created (not deleted), with a filter for "active in last 90 days" |
| Approved creators | Creator profiles with status approved |
| Active campaigns | Campaigns in Awaiting payment, Open for applications, Matching in progress, Creator shortlisted, Creator selected, In production, Submitted for review, Revision requested or Approved |
| Creator-match rate | Published campaigns with all slots filled ÷ published campaigns (period cohort) |
| Average time to match | Mean time from publish (1/3 funded) to the last slot's creator confirmation |
| Average turnaround | Mean time from production start (2/3 funded) to first submission |
| First-version approval rate | Submissions approved at their first version ÷ first-version submissions decided |
| Creator approval rate (per creator, 16.2) | Jobs approved without a rejection case ÷ jobs with a final decision, last 12 months |
| Creator revision rate (per creator, 16.2) | Jobs with at least one revision request ÷ jobs with a decision, last 12 months |
| Revision rate | Jobs with at least one revision request ÷ jobs with a decision |
| Total campaign value (GMV) | Sum of budgets of jobs that reached In production, by currency (converted to EUR for totals at the daily rate) |
| Estimated Dynamisia commission | Commission on released jobs + brand fees on published campaigns (and a forecast on in-flight jobs) |
| Open disputes | Disputes not resolved/closed |
| Repeat-brand rate | Workspaces with 2+ published campaigns ÷ workspaces with 1+ published campaign |
| Brand signup-to-campaign rate | Workspaces that published within 30 days ÷ workspaces created |
| Creator application rate | Applications ÷ creator views of opportunity details |
| Creator acceptance rate | Confirmed selections ÷ selections |
| On-time delivery | First submissions on or before the deadline ÷ first submissions |
| Dispute rate | Jobs with a dispute ÷ jobs started |
| Support first reply within 24 h | Tickets first-replied within 24 h ÷ tickets |
| AI usage and acceptance | Dyna drafts per campaign; share of brief sections kept as drafted vs edited; thumbs up rate |

### 27.2 Product event tracking (minimum events)

sign_up_started, sign_up_completed, email_verified, onboarding_completed (brand, creator), qualifier_started, qualifier_suggest, qualifier_handoff, wizard_step_viewed (step), dyna_brief_drafted, dyna_section_redrafted, campaign_published, funding_started, funding_succeeded, opportunity_viewed, application_submitted, invitation_sent, creator_selected, creator_confirmed, submission_uploaded, revision_requested, content_approved, payment_released, dispute_opened, ticket_created, help_article_viewed, academy_lesson_done, challenge_submitted, community_post_created, shop_purchase, asset_publication_added, results_added, results_imported, results_shared, stats_viewed. Each event carries role, workspace or creator ID (pseudonymized in the analytics tool), campaign ID where relevant, device type. No personal content in events.

### 27.3 Dashboards

Staff Analytics (STF-09): funnel brand (sign-up → onboarding → first campaign → first approval → repeat), funnel creator (sign-up → approved → first application → first selection → first payout), liquidity (applications per campaign, time to first application), quality (approval, revision, on-time, disputes), money (GMV, revenue, refunds, chargebacks), support SLA, AI usage. Filters: period, country, currency, objective, workspace size.

### 27.4 Metric catalogue

The staff Analytics explorer (Back Office B.6.3) reads 510 metric definitions in 11 domains, loaded as data from the seed file `dynamisia_metric_catalogue_510.xlsx` (DEC-37). Every KPI in 27.1 is in the catalogue with the same definition, and each metric has one database view. 382 metrics are live in the pilot, 108 after the pilot and 20 when their feature exists.

| Domain | Metrics | Live in the pilot |
|---|---|---|
| Liquidity | 48 | 39 |
| Creative results | 46 | 28 |
| Retention and economics | 46 | 19 |
| Matching | 48 | 30 |
| Brands | 48 | 32 |
| Creators | 50 | 45 |
| Production and review SLA | 48 | 44 |
| Money | 56 | 52 |
| Content performance | 36 | 29 |
| Funnel drop-offs | 42 | 36 |
| Community, AI, Safety and Support | 42 | 28 |
| **Total** | **510** | **382** |

Content performance uses the results brands add (12.3): no metric is measured by Dynamisia on social platforms, and none is promised to a brand (PRN-02).

### 27.5 Metrics brands and creators see

The catalogue is for Dynamisia staff. Brands and creators see their own version of these metrics, computed with the same definitions and limited to their own data (DEC-38):

| Who | Where | Metrics |
|---|---|---|
| Brand (Owners, Managers; Reviewers and Viewers read) | Insights (6.5), campaign Results tab (BRD-31), Assets chips, Goals (6.3.3) | 27 metrics: approved assets, content ready to use, assets awaiting review, brief completion rate, first-version approval rate, revision rate, on-time delivery, average turnaround, invitation acceptance, assets downloaded, rights ending and expired; content results: published assets, publications, views, hook rate, completion rate, watch time, engagement rate, shares and saves per 1,000 views, paid CTR, CPM, cost per click, CPA, ROAS; GMV of their own campaigns |
| Creator | My stats (16.7) | 21 metrics: jobs completed, approval, first-version approval, revision and on-time rates, real average turnaround, applications and selection rate, invitation acceptance, profile views by brands, times shortlisted, earnings released and on the way, usage-rights fees; content results the brand shares: views, hook rate, completion rate, watch time, engagement, shares and saves per 1,000 views (ad results only when shared) |

The catalogue column "Also shown to customers" marks these metrics.

### 27.6 Founders' daily pilot review

During the pilot the founders review 50 catalogue metrics every day, in 8 groups (brands, creators, matching, production, quality, content performance, money, trust and support), on the staff Overview "Today" tab, with a daily review log and a 07:30 digest (N-STF-25). Details: Back Office B.6.4.

---

## 28. End-to-end acceptance scenarios

Each scenario MUST pass on staging with Stripe test mode before launch. "Then" lines are the acceptance criteria.

**E2E-01 Brand happy path (one creator, EUR 300)**
1. Laura signs up as a brand, verifies email, completes onboarding (Loopwise, SaaS, EUR). Then she lands on the dashboard with the profile and goals cards; welcome email received.
2. She completes the brand profile (website, LinkedIn, description, difference, tone, guidelines, logo). Then the profile card disappears (7 of 7).
3. She adds a SMART objective "Grow trial sign-ups from paid social" (KPI trial sign-ups, 400 → 800, deadline in 90 days) and an initiative "Hook-testing pack". Then the objective shows 5 SMART badges and "No data yet".
4. She clicks "Create campaign" on the initiative. Then the wizard opens on step 2 prefilled with objective "Hook variations for paid ads".
5. She completes steps, drafts the brief with Dyna, edits two hooks, sets budget 300, 1 creator, paid social 12 months, 1 revision. Then step 5 shows You pay EUR 320, creator receives EUR 255.
6. She publishes and pays 1/3. Then she pays EUR 120 (100 + 20 fee); campaign Open for applications; receipt email; Activity shows "Published" and "1/3 funded".
7. Creator Ana (approved, payouts active, Portuguese and English) sees the opportunity with "You receive EUR 255 after the 15% commission", applies with a proposal. Then Laura gets N-BRD-01.
8. Laura selects Ana. Ana confirms within 72 h. Then Laura is asked to fund 2/3, pays EUR 100, Ana sees "You're cleared to start", status In production.
9. Ana uploads two final videos and raw clips, maps assets, ticks confirmations, submits. Then Laura gets N-BRD-04 and, as payer, N-PAY-04 (add the final 1/3); status Submitted for review.
10. Laura comments at 0:03 "Hook too slow" and requests a revision. Then the counter shows 1 of 1 used; Ana gets N-CRT-12 with the timestamped comment.
11. Ana submits v2. Laura funds the final 1/3 (EUR 100). Then the Approve button unlocks.
12. Laura approves; the dialog states approving releases EUR 255 to Ana now. Then Ana gets "Approved and paid" (N-CRT-11 + N-CRT-13); Ana's wallet shows EUR 255 released; Stripe transfer created; invoice available; campaign Payment released then Completed; assets appear in Assets with "Paid social · 12 months".

**E2E-02 Non-payer publishing**: a Campaign Manager publishes. Then the campaign is Awaiting payment, the Owner gets N-PAY-01, creators see "Funding pending" and can apply, the Manager cannot select until the Owner funds 1/3.

**E2E-03 Agency-paid campaign**: an agency member creates a campaign in a client workspace. Then payer = agency; only the agency payer can fund; the brand's Billing excludes it with a note; revoking the agency later leaves the campaign and amounts owed intact.

**E2E-04 Revision beyond included rounds**: with 1 round used, the reviewer requests another. Then they must choose ask / paid extra / Dynamisia help before sending; a paid extra round creates a milestone funded on creator acceptance.

**E2E-05 Rejection and dispute**: the brand rejects with reason "Doesn't follow the brief". Then milestones go On hold, Operations gets a case, both parties are notified, staff propose a partial release, Finance confirms, both accept, money moves as decided and statuses update.

**E2E-06 Creator doesn't confirm**: 72 h pass. Then the slot frees, the brand is notified, the 1/3 commitment stays, the brand selects another creator.

**E2E-07 Late 2/3 funding**: the payer funds 2/3 four days after confirmation. Then reminders went at 24 h and 48 h, a staff task at 72 h, and the deadline extended by the delay with an Activity note.

**E2E-08 Payment failure**: card declined at 1/3. Then campaign stays Awaiting payment, N-PAY-07 sent, retry succeeds and the campaign opens.

**E2E-09 Chargeback after release**: Then milestones show disputed, Finance gets the deadline task, uploads evidence; if lost, the creator keeps the payout and the workspace is flagged.

**E2E-10 Manual bank payout**: a creator in a country Stripe doesn't support saves bank details; Finance verifies them; the creator is selected, confirms, delivers; the brand funds 3/3 and approves (which releases it). Then the job appears in the Manual payouts queue; an admin records the transfer with reference and proof (a second admin confirms above 1,000); the creator sees "Sent", then presses "I received it". Before release, no manual payout can be created; Operations and Support can't see the bank details.

**E2E-11 Managed match**: brand chooses Managed. Then Operations has 48 h, delivers 3 creators with reasons, the brand selects from the shortlist, learning records are stored.

**E2E-12 Recurring campaign**: monthly, 3 cycles. Then cycle 1 follows the normal flow (1/3 at publishing, 2/3 once the creator confirms, 3/3 when the creator submits, before approval); for cycles 2 and 3 the payer is asked 3 days before each cycle starts (N-PAY-06) to fund 2/3 in one payment, and the final 1/3 when that cycle's creator submits, before approval (CYC-004); the brand fee is charged once; an unfunded cycle is skipped after its start date + 3 days (CYC-006); approving cycle 1 doesn't approve cycle 2; nothing is charged automatically.

**E2E-13 Qualifier to campaign**: a new brand uses Paste text, then Suggest with Dyna, confirms 4 suggestions, sends for review, continues to the brief assistant. Then the wizard is prefilled, empty brand profile fields are filled, a first objective exists, staff see the brief in Review, and learning records exist for each suggestion.

**E2E-14 Permissions**: a Content Reviewer opens a campaign URL they aren't assigned to. Then they see the access denied state and the server returns no data. A Viewer tries to download an unshared asset: denied. A Manager tries to fund a milestone: the action isn't available and the server rejects a crafted request. A Reviewer tries to approve before 3/3 is funded: the button is locked and the server rejects it.

**E2E-15 Contact masking**: a creator writes "WhatsApp me +351 912 345 678 or ana@mail.com". Then the brand sees "[contact hidden]" twice, the creator saw the warning, Trust and safety logged the event.

**E2E-16 Support SLA**: a creator opens a Payment ticket on a Sunday at 23:00. Then the confirmation shows a due time 24 h later in their time zone, the Support team sees it, and the first public reply stops the timer.

**E2E-17 Creator growth**: a creator completes a track (lessons + check). Then badge and 30 Stars appear; a challenge submission gives 10, reviewed +10; Stars can't be spent anywhere; after 2 tracks and 3 jobs the level becomes Rising and brands see the badge.

**E2E-18 Shop**: creator A (payouts active) lists a EUR 19 template, staff approve, creator B buys, requests a refund on day 5, A approves. Then B is refunded, A's pending sale disappears; another sale passes 14 days and becomes Available and transferred net of 15%.

**E2E-19 Rights expiry**: a 3-month asset reaches 30 days before end. Then Owners get N-BRD-09; on the end date the asset shows "Expired rights"; an extension offer accepted by the creator is funded and released as one payment.

**E2E-21 Self-serve agency with two client brands**: Marta signs up as an agency (Northbeam), lands on Clients, creates an agency-managed workspace for Brightjar and requests a connection to Loopwise's existing workspace. Then Loopwise's Owner gets N-AGY-06, accepts with ceiling Campaign Manager; Marta assigns Pedro as Manager at Loopwise and Reviewer at Brightjar; Pedro sees only those two clients with those roles; Brightjar's data never appears in Loopwise views or totals. Marta invites Brightjar's founder as Owner; after acceptance the workspace shows "Brand-owned, connected to Northbeam" and the founder sets the ceiling; the agency-paid campaign in progress keeps the agency as payer.

**E2E-22 Selecting a pending creator**: the brand selects a creator with "Pending review". Then the dialog shows the amber warning and the Confirm button stays disabled until the acknowledgement is ticked; the acknowledgement appears in Activity; Operations gets N-STF-13 and reviews within 48 h.

**E2E-23 Portfolio use both ways**: Brightjar publishes a campaign with "No portfolio use (required)". Then Ana (Flexible) sees it with the "No portfolio use" badge, applies and must accept the condition at confirmation; Rui (Portfolio use required) never sees the campaign, can't be invited, and doesn't appear in Recommended creators or the managed shortlist for it; opening Rui's profile from that campaign shows "Not available for this campaign" with Select disabled.

**E2E-20 Account deletion blockers**: the last Owner tries to delete their account. Then it's blocked with "Add another Owner first"; a creator with an unpaid job is blocked until it's paid or cancelled.

**E2E-24 Content results and daily review**: Loopwise publishes Ana's approved video as a TikTok organic post and as a Meta paid ad. Then: a Meta paid ad on a video whose rights are organic only is refused with the extension link (RES-001); with paid social rights it saves. At day 7 Laura gets N-BRD-20, adds organic results (views 12,400; likes 410; comments 38; shares 55; saves 21; 3-second views 7,800) and imports the Meta CSV (impressions 20,000; clicks 300; spend EUR 150.00; conversions 12). Then the Results tab shows engagement rate 4.2%, hook rate 62.9%, CTR 1.5%, CPM EUR 7.50, cost per click EUR 0.50, CPA EUR 12.50; Ana gets N-CRT-28 and sees the organic results only in My stats; the next morning the founders' Today tab shows the publication in "Results reporting rate (7 days)" and both medians, and the 07:30 digest arrives (N-STF-25).

---

## 29. Decisions and open items

### 29.1 Founder decisions (confirmed 19 November 2026)

| ID | Was | Decision |
|---|---|---|
| DEC-01 | OPEN-01 | The brand fee is 20 in every campaign currency: EUR 20, USD 20, GBP 20. |
| DEC-02 | OPEN-02 | Superseded in v1.7 (DEC-24): the interface follows each user's language; English live at launch, other languages per OPEN-BKO-18. Campaign content can be in any language. |
| DEC-03 | OPEN-06 | If a campaign is cancelled before any creator is selected, the payer gets everything back, including the brand fee. Finance can change this rule later in configuration. |
| DEC-04 | OPEN-08 | No auto-approval. When the brand review window ends, Operations follows up with the brand until a decision is made. |
| DEC-05 | OPEN-09, OPEN-11 | Payments are built on Stripe Payments and Stripe Connect. Stripe invoices the creator's fee on the creator's behalf; Dynamisia invoices the brand fee and commission. A payments lawyer reviews the structure as soon as the company is registered and before live payments start. |
| DEC-06 | OPEN-10 | Nothing is released to the creator before the deliverables are approved; approval itself releases the payment (DEC-16). Creators can see the state of each milestone at every step. |
| DEC-07 | OPEN-03 | Creators in countries Stripe doesn't support can be paid manually by bank transfer, only after the job is done (approved with 3/3 funded, which releases it), and only by an admin staff member (Finance or Super admin), with proof recorded (11.5a). |
| DEC-08 | OPEN-04 | One login can't be both a creator and a brand. Separate accounts. |
| DEC-09 | OPEN-07 | Brands can select a creator still pending review, but only after a clear warning and a required acknowledgement (JOB-001a). |
| DEC-13 | Technical review | SVG files aren't accepted anywhere (brand files, portfolio, deliverables, messages), matching the technical spec's upload rules. Logos are PNG or WebP. |
| DEC-14 | Technical review | No third-party form embeds or scripts (such as HubSpot) in the app's public pages. Before launch, PUB-02 and PUB-03 use Dynamisia's own interest form; leads can be forwarded to HubSpot server-side after consent. |
| DEC-15 | Technical review | The tenant is the brand workspace. Brand members, agency members (through delegations), creators (through their applications, invitations and jobs), staff and system processes reach workspace records by different paths, all decided on the server (3.10). |
| DEC-16 | Founder, 21 Nov 2026 | The brand's approval is the last step and releases the payment at that moment; the final 1/3 must be funded first; a timeout never approves (BR-06). |
| DEC-17 | Founder, 21 Nov 2026 | Disputes happen before any money action (before approval) and are run by Dynamisia; opening one freezes all money (BR-17). |
| DEC-18 | Founder, 21 Nov 2026 | Shipping always goes through Dynamisia; brands never see addresses (BR-16). |
| DEC-19 | Founder, 21 Nov 2026 | Dynamisia ships only after 2/3 is funded; the shipping cost is paid with the 2/3 payment (BR-16, JOB-008). |
| DEC-20 | Founder, 21 Nov 2026 | Staff roles table and staff API must match exactly; Support can read safety cases with masked text (3.8; Back Office Appendix F). |
| DEC-21 | Founder, 21 Nov 2026 | Niche rule: same niche, a Super-admin-listed equivalent, or a Dyna recommendation the creator acted on (BR-18). |
| DEC-22 | Founder, 21 Nov 2026 | Support: a 24-hour first reply is enough for the pilot; no hourly rota; automated help later (SUP-013). |
| DEC-23 | Founder, 21 Nov 2026 | Each creator has a usage-rights fee, included in the budget or added on top, locked at the match (BR-15). |
| DEC-24 | Founder, 21 Nov 2026 | Language and display currency follow each user's preferences; payments stay in EUR, USD or GBP (LNG-001, CUR-004). |
| DEC-25 | Founder, 21 Nov 2026 | Brand review window: 72 hours (REV-009). |
| DEC-26 | Founder, 21 Nov 2026 | Database: Cloud SQL for PostgreSQL with Firebase (Identity Platform). |
| DEC-27 | Founder, 21 Nov 2026 | Managed funds stay off until the payments lawyer checks them; deposits will be held in Stripe and not used for anything else (11.12). |
| DEC-28 | Founder, 21 Nov 2026 | Dynamisia absorbs Stripe processing fees (BR-19). |
| DEC-29 | Founder, 21 Nov 2026 | Pilot matching is manual: staff approve every application and invitation; matches show "Matched by Dynamisia" (BR-18). **(v2.1, DEC-39, D-59)** No fit score or label; brands see "Matched by Dynamisia" on staff-approved creators. |
| DEC-30 | Founder, 22 Nov 2026 | Users choose their interface language from the live languages; Dyna drafts translations; English is the pilot language; "Translate" buttons let brands and creators work across languages (LNG-001, LNG-004, LNG-005). |
| DEC-31 | Founder, 22 Nov 2026 | Usage rights are the creator's own terms (rights offered, longest term, fee); shown in full at the match; no commission on the usage-rights fee (BR-15). |
| DEC-32 | Founder, 22 Nov 2026 | The brand always pays the real shipping cost (BR-16). |
| DEC-33 | Founder, 22 Nov 2026 | Exchange rates for display are live market rates (CUR-004). |
| DEC-34 | Founder, 22 Nov 2026 | The payments lawyer is brought in once the pilot has produced more data; managed funds stay off until then (OPEN-09, 11.12). |
| DEC-35 | Founder, 22 Nov 2026 | All product text is editable by Dynamisia from the staff console, per language, with versions and a keyword glossary (25.8). |
| DEC-36 | Founder, 22 Nov 2026 | The staff defaults are confirmed (Back Office FD-21): only a Super admin can ban (Trust and Safety proposes); Support never sees creators' private socials; staff approve a pending creator's profile before their application (CRA-004); pay-per-campaign recurring delivery is capped at 10 cycles (CYC-001, MGF-003); staff sessions last 8 hours with 45 minutes idle; both founders are Super admins; creators see when the Dynamisia team accessed their private details (Account and data export, PRV-004); suspected-minor block entries are kept until 18 plus 1 year, or 5 years if unknown. Privacy-notice wording goes to the lawyer with OPEN-09. |
| DEC-37 | Founder, 22 Nov 2026 | The 510-metric catalogue is built and loaded now (P1, with the staff Analytics explorer), not later (27.4; Back Office FD-22, seed file `dynamisia_metric_catalogue_510.xlsx`). |
| DEC-38 | Founder, 22 Nov 2026 | Metrics for everyone: brands record where approved videos are published and add their social and ad results (typed or CSV; platform connections later), with checkpoints at 7 and 30 days, required by the pilot terms but never a payment condition (12.3); creators see their own work record and the results brands share (16.7); the founders review 50 pilot metrics daily in the staff console until the pilot ends (27.6, Back Office FD-23). |
| DEC-12 | OPEN-12 | Portfolio use is a two-sided requirement. Brands choose per campaign whether creators may show the work; "No portfolio use" is then mandatory and creators can't refuse it. Creators can set "Portfolio use required" on their profile; they are then never matched to no-portfolio campaigns (RGT-003 to RGT-007). |
| DEC-11 | OPEN-22 | If the only creator leaves before work starts, the brand has 48 hours to select a replacement (with Operations helping). If no replacement is selected in 48 hours, the brand fee is refunded automatically (CAN-005). |
| DEC-10 | OPEN-05 | Agencies sign up on their own, add their client brands as separate workspaces inside the agency dashboard (created by the agency or connected to existing brand workspaces), and set roles for their team per client (5.7a). |
| DEC-39 | Founder, 2 Dec 2026 | No fit score or fit label anywhere for brands or creators (D-59). Dynamisia staff choose every match by hand against the campaign requirements; a staff-approved creator carries the small badge "Matched by Dynamisia" on the brand side; creators see "Requirements you meet" (ticks for language, format, location, niche) instead of a number. (D-59 replaces D-05 and D-34.) |
| DEC-40 | Founder, 1 Dec 2026 | Ask Dyna = Dyna (AI) + "Ask the Dynamisia team"; the Dynamisia Guide is separate (D-13). |
| DEC-41 | Founder, 1 Dec 2026 | Microphone (speech to text) on every free-text box (D-43). |
| DEC-42 | Founder, 1 Dec 2026 | Show/hide on every password field (D-44). |
| DEC-43 | Founder, 1 Dec 2026 | Post-pilot features shown as a preview with a small "Coming soon" badge (D-45). |
| DEC-44 | Founder, 2 Dec 2026 | Google and LinkedIn sign-in at launch (D-53). |
| DEC-45 | Founder, 1 Dec 2026 | Automatic payouts plus optional "Pay out now" (D-19). |
| DEC-46 | Founder, 1 Dec 2026 | Browser push notifications at launch (D-24). |
| DEC-47 | Founder, 1 Dec 2026 | Creator Shop moves to after the pilot (D-45). |
| DEC-48 | Founder, 2 Dec 2026 | For brands and How it works live on dynamisia.com only (D-51). |
| DEC-49 | Founder, 2 Dec 2026 | Plus Jakarta Sans everywhere, actually loaded (D-25, D-56). |

### 29.2 Still open (product decisions)

| ID | Question | Default used in this spec |
|---|---|---|
| OPEN-09 | Payments lawyer review (who legally sells to the brand, how long funds can be held, licences, wording of invoices issued on creators' behalf, manual bank payouts) | After company registration, before live payments |
| OPEN-13 | Wording of the AI data-use statement | Draft wording in 15.1 (AI-010), pending legal check |

**Added in v2.1 (still open):** Q-01 date format on cards (default "Fri 5 Dec"); Q-04 fading past deadlines (default: only completed items fade, overdue stays red); Q-07 landing page buttons; Q-08 who pays the "Pay out now" fee (default Dynamisia, BR-19); Q-09 one-click Accept still through the staff gate (default yes).

### 29.3 Handled by the build team

Former OPEN-14 to OPEN-21 (priority markets for legal review, retention periods, review and confirmation windows, Stripe account type, bank transfer threshold, email provider, hosting region) are handled by the development team. The functional values already written in this spec (for example a 5-day review window, a 72-hour confirmation window, the 2,000 bank transfer threshold) are the product defaults; the team may adjust them in configuration.


---

## 30. Appendices

### A.1 Campaign objectives

UGC Ad Creative; Product awareness; Product demonstration; SaaS or app demo; User testimonial; Founder-style testimonial; TikTok or Reels organic content; Raw footage for in-house editing; Hook variations for paid ads; Website or landing-page content; Local retail or venue content; Reusable raw-footage library.

### A.2 Content formats (grouped)

| Group | Formats |
|---|---|
| Core UGC | Talking-head UGC ad; Problem/solution video; Creator testimonial; Product review; Direct-response UGC ad; Voiceover with B-roll |
| SaaS and technology | Screen-recording walkthrough; App demo; Feature explainer; Before/after workflow video; Founder-style testimonial; Product onboarding video |
| Physical products | Unboxing; First impressions; Product demonstration; Routine/use-case content; Product close-ups; Lifestyle B-roll |
| Raw asset packs | Raw footage; Raw hook variations; Raw talking-head clips; Raw B-roll bundle; Voiceover takes; Screen recordings |
| Paid social | UGC Ad Creative; Edited vertical video; Meta ad variations; TikTok-style ad variations; Spark Ads-ready content; CTA variations; Hook-testing pack |
| Local retail | In-store visit; Venue walkthrough; Restaurant/food experience; Service experience; Event recap; Local testimonial |

Legacy names map to the current list (for data imported from the prototype): Talking-head video → Talking-head UGC ad; Testimonial → Creator testimonial; Product demo → Product demonstration; SaaS walkthrough → Screen-recording walkthrough; App screen recording with voiceover → App demo; Problem-solution format → Problem/solution video; Voiceover with b-roll → Voiceover with B-roll; Raw b-roll footage → Raw B-roll bundle; Lifestyle content → Lifestyle B-roll; Day in the life → Routine/use-case content.

### A.3 Industries

SaaS / B2B software; Consumer app; Ecommerce; Physical product; Health & fitness; Fintech; Education; Travel & hospitality; Local retail; Food & drink venue; Agency; Accelerator / startup program; Other.

### A.4 Company stages

Startup; SaaS company; Growth team; Accelerator brand; Agency; Physical-product brand; Local retail business; Other.

### A.5 Video lengths and platforms

Lengths: Up to 15 seconds; 15–30 seconds; 20–40 seconds; 30–60 seconds; 60–90 seconds; Longer than 90 seconds. Platforms: TikTok; Instagram Reels; Meta ads; YouTube Shorts; Website; LinkedIn.

### A.6 Languages (launch list, extendable by staff)

English; Portuguese; Spanish; French; Italian; German; Dutch; Arabic. For a global launch, staff SHOULD extend this list (for example Polish, Swedish, Japanese, Hindi, Turkish) through configuration.

### A.7 Dialects and accents

Portuguese, Portugal; Portuguese, Brazil; Spanish, Spain; Spanish, Latin America; Spanish, Catalonia accent; English, United Kingdom; English, Ireland; English, International; French, France; German, Germany; Italian, Northern Italy; Dutch, Netherlands; Arabic, Egyptian dialect; Arabic, Levantine dialect.

### A.8 Usage rights and terms

Organic social only; Organic + paid social ads; Website / landing pages; Email marketing; Raw footage rights included; Exclusivity requested. Terms: 3 months; 6 months; 12 months; Perpetual. Value-split percentages: paid 15%, website 5%, email 3%, raw 5%, multiplied by term factor (0.6 / 0.8 / 1.0 / 1.5); exclusivity 10%.

### A.9 Creator niches

SaaS & productivity; Tech & apps; Fitness; Beauty & skincare; Food & drink; Travel; Home & living; Fashion; Student life; Finance & money; Parenting; Outdoors; Local business.

### A.10 Capabilities

On-camera confidence; Voiceover; Own editing; Screen recording; Product handling; Natural testimonial delivery; Humour; Multiple hook takes; Other (requires a description).

### A.11 Equipment

Smartphone (4K); Ring light; Lavalier mic; Tripod; Editing software; Softbox lighting; Gimbal; Screen-recording setup.

### A.12 Creator styles

Calm explainer; Energetic; Comedic; Cinematic; Honest reviewer; Founder-to-founder.

### A.13 Suggested formats per objective

| Objective | Suggested formats |
|---|---|
| UGC Ad Creative | Talking-head UGC ad; Hook-testing pack; Raw hook variations |
| Product awareness | Creator testimonial; Lifestyle B-roll |
| Product demonstration | Product demonstration; Product close-ups; Unboxing |
| SaaS or app demo | Screen-recording walkthrough; App demo; Feature explainer |
| User testimonial | Creator testimonial; Talking-head UGC ad |
| Founder-style testimonial | Founder-style testimonial; Raw talking-head clips |
| TikTok or Reels organic content | Routine/use-case content; Edited vertical video |
| Raw footage for in-house editing | Raw footage; Raw B-roll bundle; Voiceover takes |
| Hook variations for paid ads | Hook-testing pack; Raw hook variations; CTA variations |
| Website or landing-page content | Feature explainer; Creator testimonial; Product close-ups |
| Local retail or venue content | Venue walkthrough; In-store visit; Local testimonial |
| Reusable raw-footage library | Raw footage; Raw B-roll bundle; Screen recordings |

### B.1 Campaign statuses (display order)

Draft; Awaiting payment; Open for applications; Matching in progress; Creator shortlisted; Creator selected; In production; Submitted for review; Revision requested; Approved; Payment released; Completed; Cancelled; Disputed.

### B.2 Creator job stages

Invited; Applied; Selected; Awaiting confirmation; Brief received; In production; Submitted; Revision requested; Approved; Payout pending; Paid; Cancelled.

### C. Sample data for staging

Staging MUST be seeded so no screen is empty: 6 brand workspaces (for example a productivity SaaS, a fintech app, a skincare brand, a coffee venue, an agency with 2 clients, an accelerator brand), 24 creators across at least 8 countries and all three levels (with portfolio samples, varied languages and payout statuses including one unsupported country), 15 campaigns across every status, 30 applications, 10 jobs at different stages, 2 disputes, 8 tickets, 19 help articles, 5 Academy tracks, 6 challenges, 20 community posts, 6 Shop products with sales and one refund request. All sample people are fictional; brands see them as first name + initial.

### D. Prototype map

The interactive prototype (latest version: https://claude.ai/artifact/YHpxQBYyHwgA1ZZ8BUyoHq) demonstrates the flows in this spec with mock data and simulated payments. Use it as the visual and behavioural reference; where the prototype and this spec differ, **this spec wins**. Notable prototype simplifications that the real product must replace: browser-only storage (use the server database), simulated role switching and "View as" demo accounts (use real authentication and server-side permission checks), simulated payments (use Stripe test mode, then live), simulated AI suggestions (use the Claude API per Part 15), demo upload names (use real file storage with malware scanning), Lisbon-only support time windows (use the user's time zone and 24-hour coverage).

| Prototype route | Spec screen |
|---|---|
| #/ , #/brands, #/for-creators, #/how, #/terms | PUB-01 to PUB-05 |
| #/login, #/signup, #/onboard/brand, #/onboard/creator | PUB-08, PUB-09, 5.3, CRT-29 |
| #/b/dash, #/b/campaigns, #/b/new, #/b/qualify | BRD-01 to BRD-04 |
| #/b/c/:id (tabs) | BRD-05 to BRD-10, BRD-31 |
| #/b/review/:id | BRD-11 |
| #/b/find, #/creator/:id, #/b/saved | BRD-12 to BRD-15 |
| #/b/messages, #/b/calendar, #/b/assets, #/b/shipping | BRD-17 to BRD-20 |
| #/b/payments, #/b/billing, #/b/insights, #/b/people, #/b/settings, #/b/workspace, #/b/goals | BRD-21 to BRD-27 |
| #/g/portfolio, #/g/team, #/g/billing | AGY-01 to AGY-03 (AGY-04 to AGY-06 are new and not in the prototype) |
| #/c/dash, #/c/opps, #/c/jobs, #/c/upload/:id, #/c/wallet, #/c/profile | CRT-01 to CRT-06, CRT-23, CRT-25 |
| #/c/grow/*, #/c/community, #/c/shop | CRT-11 to CRT-22 |
| #/help, #/support | PUB-06/07, BRD-29 |
| #/admin/* | STF-01 to STF-21 and the other Back Office views (Back Office B.2.2) |

*End of specification.*
