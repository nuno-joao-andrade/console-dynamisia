# Dynamisia Back Office (`/admin/*`): End-to-End Product & Engineering Specification

**Version:** 2.7 (review of dev against the approved mockup, 1–2 December 2026: founder decisions FD-24 to FD-30 applied; main spec v2.1; supersedes v2.6)  
**Date:** 2 December 2026 (v2.6: 22 November 2026; v2.0: 21 November 2026)  
**Owner:** Laura Andrade, Dynamisia  
**Target audience:** Full-stack, frontend, backend, DevOps, security, data/BI and QA  
**Status:** Approved production scope for the pilot (`feature_manual_matching_only = true`). Only one item remains open in Part A.4 (OPEN-BKO-12, archive old files); it doesn't block any build step.  
**Parent document:** `dynamisia-product-spec` **v2.1** (project file `claude/dynamisia-product-spec_v2.1.md`, 2 December 2026; v2.0 was `claude/dynamisia-product-spec.md`), which now includes every amendment listed in A.5. Earlier versions of this document were checked against v1.6. v2.0 of this document cited a parent "v2.0", which does not exist in the project (see XC-01).  
**Pilot context used for this version:** two-person founding team (CEO and CFO) covering all staff roles; pilot of up to 5 brands and up to 50 creators; worldwide brands and creators; Stripe Payments and Stripe Connect under the US company; Firebase and Google Cloud only (Cloud SQL for PostgreSQL confirmed).

**How this document is organised**

- **Part A.0** lists the founder decisions applied in v2.2 (they override everything else).
- **Part A** is the cross-check report: every inconsistency found in v2.0, against the parent spec v1.6, against founder decisions recorded in the project, and inside v2.0 itself, with the resolution applied in this version.
- **Part B** is the complete, rewritten specification. Where Part B differs from the parent spec, the parent spec must be amended (list in A.5) so the two documents never disagree.

**Precedence when documents disagree:** (1) founder decisions confirmed after 19 November 2026; (2) this document for anything under `/admin/*`, staff roles and back-office data; (3) parent spec v2.0 for everything customer-facing; (4) the Canopy prototype for visual behaviour only.

---

# PART A: CROSS-CHECK REPORT

## A.0 Founder decisions (FD-01 to FD-14: 21 November 2026 evening, applied in v2.2; FD-15 to FD-20: 22 November 2026, applied in v2.4; FD-21 to FD-23: 22 November 2026, applied in v2.6)

These decisions were given in reply to v2.1. They override v2.1, the parent spec v1.6 and any earlier default where they differ. Each one is written into Part B; the "Where" column points to it.

| ID | Decision | Effect in v2.2 | Where |
|---|---|---|---|
| FD-01 | **The brand's approval is the last step and releases the money at that moment.** | Approve = release. The final third (plus the usage-rights add-on, if any) must be funded before the Approve button works, so approval can pay out instantly through Stripe. A review window that runs out still never approves anything on its own: it escalates to Dynamisia. Replaces parent BR-06, REV-004 and PAY-012 (approval and release used to be separate). | B.3.8, B.4, B.5.11, B.8 |
| FD-02 | **Disputes happen before any money action and are handled by Dynamisia.** | A dispute can be opened only before approval (before release). Opening one freezes every milestone on the job; neither party can act on money; Dynamisia staff run the case to the end. After approval the money has been released and is final on the platform (card chargebacks are still handled by Finance). | B.3.9 |
| FD-03 | **Shipping always goes through Dynamisia.** | Confirms XC-42: brands never see creator addresses; Dynamisia ships. | B.3.10 |
| FD-04 | **Dynamisia ships only after 2/3 is funded, and the shipping cost is paid with the 2/3 payment.** | Operations quotes the shipping cost when the creator confirms; the 2/3 payment request includes that quote; "Mark shipped" is impossible before 2/3 (and shipping) is funded. No override. | B.3.10, B.4 |
| FD-05 | **The roles table must be exact, and the API must match it.** | Support can read safety cases (masked text). Every endpoint was re-checked against the roles table with a script: Appendix F lists each endpoint, its roles-table row and the result. | B.1.3, B.7.2, Appendix F |
| FD-06 | **Re-check every notification code.** | Every code in this document was compared with the parent catalogue by script: Appendix G lists each code, its meaning and whether it is a parent code, an amended parent code or a new code. | B.10, Appendix G |
| FD-07 | **Niche rule with two ways through.** | A creator is matched only to campaigns in their niche, or a niche a Super admin lists as equivalent in settings, or **when Dyna has already recommended the campaign to the creator** based on the creator's own inputs (portfolio, capabilities, experience) and the creator acted on that recommendation. Staff still make the decision; Dyna only suggests. | B.3.2 |
| FD-08 | **Support: a 24-hour first reply is enough for the pilot.** | No hourly duty rota. The team must give every ticket a first reply within 24 hours, every day. A more automated support layer (Dyna-assisted first replies) comes after the pilot, behind a feature flag. | B.3.15, B.8 |
| FD-09 | **Language and currency follow each user's preferences.** | The customer interface, emails and notifications use the language the user chose. Money is charged and paid in the campaign currency (EUR, USD or GBP), and each user can also see amounts in their own local currency (approximate, with the rate date). The staff console stays in English and shows each user's language and display currency. Replaces parent DEC-02 (English only). | B.3.22 |
| FD-10 | **Each creator has a usage-rights fee.** | The creator sets their fee in their profile and chooses whether it is **included in the budget** or **added on top**. The exact amount for a campaign is calculated from the campaign's rights, shown at the match, locked when staff approve the match, and accepted by the brand at selection. Add-on fees are paid by the brand on top of the budget. Closes OPEN-BKO-01. | B.3.2, B.4 |
| FD-11 | **Brand review window: 72 hours.** | Closes OPEN-BKO-02. | B.3.8, B.3.18 |
| FD-12 | **Database: Cloud SQL for PostgreSQL, with Firebase.** | Closes OPEN-BKO-11. | B.11.1 |
| FD-13 | **Managed funds stay off until the payments lawyer checks them; the money will be held (frozen) in Stripe so it can't be used.** | Feature flag stays off; when switched on, deposits are held in Stripe and earmarked per workspace, never used for anything else. | B.3.4, B.4 |
| FD-14 | **Dynamisia absorbs Stripe fees.** | Closes OPEN-BKO-05. | B.4 |
| FD-15 | **Users choose their language; AI creates the other language views; English for the pilot.** (22 Nov) | Users pick from the live languages; Dyna drafts every product text in a new language and staff check it before switching it live; English is the only live language at the start of the pilot. Briefs, scripts and messages get a "Translate to my language" button, so a brand can work with, for example, Japanese creators; the original always stays the official version. Closes OPEN-BKO-18. | B.3.22, B.3.23 |
| FD-16 | **Usage rights are the creator's own terms, with no commission.** (22 Nov) | The creator sets which rights they offer, the longest term for each and the fee per term, plus included or added on top. Matching only proposes campaigns within those terms. The full breakdown is shown while the match is made and brands can see the terms. No commission on the usage-rights fee, in either mode. Closes OPEN-BKO-19. | B.3.2, B.4.1 |
| FD-17 | **The brand always pays the real shipping cost.** (22 Nov) | Quote paid with 2/3; any difference charged or credited with the final third; replacement shipments charged to the brand unless Dynamisia caused the problem. Closes OPEN-BKO-20. | B.3.10, B.4 |
| FD-18 | **Exchange rates are live market rates.** (22 Nov) | Display conversions use the market rate at that moment (refreshed at least hourly), with the time shown. Closes OPEN-BKO-21. | B.3.22 |
| FD-19 | **The payments lawyer comes in once the pilot has more data.** (22 Nov) | OPEN-09 stays open; managed funds stay off until then. | B.3.4 |
| FD-20 | **All product text must be editable.** (22 Nov) | Every word customers see is a text key that Dynamisia can change from the staff console, per language, with versions, rollback and a keyword glossary. | B.3.23 |
| FD-21 | **The built defaults are confirmed.** (22 Nov) | Closes OPEN-BKO-07 (Super admin bans, Trust and Safety proposes), 08 (Support never sees creators' private socials), 10 (staff approve a pending creator's profile before their application), 15 (pay-per-campaign recurring capped at 10 cycles; more needs a managed fund), 16 (staff sessions 8 h, 45 min idle), 17 (both founders hold `super_admin`), 22 (creators see when the Dynamisia team accessed their private details, in Account and in their data export) and 23 (suspected-minor block entries kept until the date-of-birth range reaches 18 plus 1 year, or 5 years if unknown, then deleted). The privacy-notice wording for 22 and 23 goes to the lawyer with OPEN-09; the behaviour doesn't change. | B.1.3, BKO-003, BKO-019, BKO-026, BKO-064, BKO-129, B.3.18 |
| FD-22 | **Load the 510-metric catalogue now, not in P2.** (22 Nov) | The original catalogue was never in a project document (XC-55), so it was built from this spec and the main spec: 510 metrics, 11 domains, each with key, definition, unit, grain, phase, owner, visibility, filters, SQL view and source. 382 are live in the pilot, 108 after the pilot, 20 when their feature exists. Seed file `dynamisia_metric_catalogue_510.xlsx`. Closes OPEN-BKO-14. | B.6.3, BKO-250, B.13 |
| FD-23 | **Metrics for everyone, and a daily pilot review for the founders.** (22 Nov) | Brands add where approved videos are published and their social and ad results (main 12.3), creators see their own stats and shared results (main 16.7), and the founders review the pilot metrics every day in the staff console until the pilot ends (B.6.4). The catalogue marks 50 daily metrics with targets and which metrics customers also see. | B.6.4, B.8, B.9.2, B.10, B.13 |
| FD-24 | **Metric groups with charts.** (2 Dec, review D-55) | The 510 metrics are shown in 10 colour-coded groups, each answering one question, with charts. Staff only. | B.6.5, B.6.3, B.6.4 |
| FD-25 | **Same design system as the customer app.** (2 Dec, D-56, D-57) | Plus Jakarta Sans (loaded, self-hosted), Canopy cards, status colour families and icons in every staff view, export and PDF. | B.2.6 (BKO-032a) |
| FD-26 | **Social login at launch for customers.** (2 Dec, D-53) | New flag `feature_social_login` = true (Google, LinkedIn). BKO-001 unchanged: staff can never use social login. | B.3.18 |
| FD-27 | **Coming soon instead of hidden.** (1 Dec, D-45) | When a flag is off, the customer screen shows a preview with a "Coming soon" badge (managed funds, Academy lessons, Shop selling, Studio, Dyna support replies, ad-account connections, benchmarks). | B.3.18 |
| FD-28 | **"Pay out now".** (1 Dec, D-19) | Creators can request an instant payout; requests and status appear in Payouts and approvals. Fee owner OPEN (main Q-08); default Dynamisia (FD-14). | B.3.13 E |
| FD-29 | **Per-creator performance lives in the staff console.** (1 Dec, D-21) | Selection rate, on-time, first-version approval and real turnaround per creator are on the creator detail page; creators see only their own record. | B.3.3 (BKO-074) |
| FD-30 | **Ask for access.** (1 Dec, D-50) | The access-denied state has "Ask for access"; for staff views the request goes to Super admins. | B.1.4 (BKO-011) |
| FD-31 | **No fit label; a Matching board for manual matching.** (2 Dec, review D-59, D-60) | No fit score or "80%+ Fit" label is shown to anyone; staff-approved creators carry "Matched by Dynamisia" on the brand side. Staff get a Matching board with all campaigns and all creators, and match by hand against each campaign's requirements; a creator must meet every must-have requirement to be approvable. | B.3.2a, BKO-063, BKO-300 to BKO-311 |
| FD-32 | **The Dynamisia team can manage everything.** (2 Dec, D-62) | One capability map lists every action staff can take on campaigns, creators, brands, agencies, money, messages, reviews, support and content, with the role allowed and the reason rule. | B.3.0 |
| FD-33 | **Staff accept every campaign before it goes live (pilot).** (2 Dec, D-63) | After publish and 1/3 funding, a campaign is "Pending Dynamisia review"; staff Accept, Return to the brand with notes, or Reject (full refund including the brand fee). First decision within 24 h. Flag `feature_campaign_review` = true. | B.3.7a |
| FD-34 | **Usage and engagement.** (2 Dec, D-64) | New view and new metric group 11 (Usage and engagement, slate colour): how much each brand, agency and creator uses the platform and how brands engage with creators. | B.3.24, B.6.5 group 11 |
| FD-35 | **Insights and help for customers.** (2 Dec, D-65) | Staff can send insights and tips to a brand or creator (shown in their Insights or Home as "From the Dynamisia team"), share a campaign report, nudge people who are stuck, and help them through support, threads and read-only "View as". | B.3.25 |
| FD-36 | **Creator Academy stays "Coming soon".** (2 Dec, D-61) | `feature_academy_lessons` = false: creators see the Academy tracks as a preview with the "Coming soon" badge; staff can prepare tracks in the editor (BKO-192). | B.3.16, FD-27 |

## A.1 Sources checked

| Source | What was used |
|---|---|
| Back Office spec v2.0 (uploaded) | Every requirement, table, endpoint, job, schema and scenario |
| Parent spec v1.6 (`claude/dynamisia-product-spec.md`) | Business rules BR-01 to BR-14, roles (3.5, 3.8), access rules (3.9, 3.10), staff console (4.5, 20), jobs, timers, cancellation, disputes (10), payments (11), usage rights (12), masking (13), support (14), notifications (21), data model (22), state machines (23), privacy (26), KPIs (27), E2E (28), decisions DEC-01 to DEC-15 (29) |
| Founder decisions recorded in the Dynamisia project (November 2026) | Manual matching in pilot, 80%+ fit label, niche must match, brands never see creator contact data or socials, no auto-approval, nothing released before approval, brand fee 20 per currency, 15% commission, Firebase and Google Cloud only, two-person team, recurring campaigns and managed funds with an account manager, Dyna live, Academy lessons and Studio closed, community live, shop "coming soon" |

Not available for checking: the "21 November 2026 product audit" that defines the bracketed tags (`[D14]`, `[BR1]`, `[K1]`...). Tags are kept, but where a tag's behaviour contradicts the parent spec, it is listed below; items still needing a founder or legal check are tracked in A.4.

## A.2 Summary

| Category | Findings |
|---|---|
| Document control and navigation | 5 |
| Roles, RBAC and access | 9 |
| Audit and security | 4 |
| Technology alignment | 2 |
| Matching | 9 |
| Approvals and money | 12 |
| Shipping | 5 |
| Trust and safety | 4 |
| Notifications | 1 (11 wrong or undefined codes) |
| Verification and profiles | 3 |
| Analytics | 2 |
| API, data model, copy and miscellaneous | 10 |
| **Total** | **66** |

Highest-impact findings from v2.1 (several are now settled by A.0): XC-30 (auto-approve releasing money breaks DEC-04 and BR-06), XC-32 (dispute "release" ignores funding state and payer rules), XC-42 (shipping model contradicts parent), XC-07 (RBAC matrix and API roles disagree in 9 places), XC-51 (11 notification codes point to the wrong events), XC-35 (usage-rights fee is a new money rule not in the parent), XC-23 (niche override contradicts the niche rule).

## A.3 Findings and resolutions

Legend for the last column: **Y** = founder confirmation needed (also listed in A.4); **P** = parent spec must be amended (also listed in A.5); **-** = fixed in this version, no decision needed.

### Document control and navigation

| ID | Finding | Resolution in v2.1 | Action |
|---|---|---|---|
| XC-01 | v2.0 cites parent "v2.0". The project holds v1.6 (latest) plus three other files with the same name `dynamisia-product-spec.md`, at least one at v1.4. Developers can open the wrong file. | Parent reference set to v1.6. Recommend archiving the three duplicate files so one canonical parent remains. | Y |
| XC-02 | Bracketed audit tags cannot be traced to a project document. | Tags kept for traceability; contradictions flagged individually. Upload the audit to the project. | Y |
| XC-03 | Nav claims "7 domains, 21 views" but lists 24; and it omits parent screens Accounts (STF-10), Deliverables moderation (STF-07), Brief Qualifier (STF-15), Academy (STF-16), Policies. | Navigation rebuilt: 7 domains, 30 views, every parent STF screen mapped (B.2.2). | - (v2.4: 31 views, with view 31 Content and translations, B.2.2.) |
| XC-04 | Routes `/admin/*` (v2.0) vs `/a/*` (parent 4.5). | `/admin/*` adopted; permanent redirects from `/a/*`; mapping table in B.2.3. | P |
| XC-05 | Left rail (v2.0, `[D44]`) vs section pill tabs (parent 4.5, UI-011). | Left rail adopted for `/admin/*` only; customer apps keep pill tabs. | P |

### Roles, RBAC and access

| ID | Finding | Resolution in v2.1 | Action |
|---|---|---|---|
| XC-06 | Role sets differ. Parent: Super admin, Operations, Finance, Support, **Moderator**, plus extra permissions `dispute_lead` and `ai_review`. v2.0: adds `trust_safety` and `account_manager`, drops Moderator and the extra permissions. | Six roles: `super_admin`, `operations`, `finance`, `support`, `trust_safety` (absorbs every Moderator duty: community, Shop product approval, challenge reviews, reports), `account_manager`. Extra permissions `dispute_lead` and `ai_review` kept. | P |
| XC-07 | The permission matrix and the API role lists disagree in 9 places: matching queue read (Support, T&S, AM have R; API allows only SA/Ops); shipping read (Finance costs, Support, AM); safety flags masked read (Ops, Support) while BKO-E2E-01 expects Support to read flags; creator verification (T&S has Y); config (Finance fees-only); dispute propose (Ops) and safety actions (T&S); thread posting (T&S missing); North-Star scoping for AM; audit log read (Ops, Finance, T&S). | Every matrix cell now maps to one or more endpoints, with field-level redaction rules (B.1.6) and scope rules for AM (B.1.5). API catalogue rebuilt (B.7). **v2.2:** Parity re-verified endpoint by endpoint with a script (FD-05, Appendix F). | - |
| XC-08 | BKO-E2E-01 calls `POST /admin/api/config`; the API defines `PUT`. | Scenario corrected to `PUT`. Also asserts Finance can change fee keys only. | - |
| XC-09 | Permanent ban: parent 20.9 says Super admin only; v2.0 gives it to T&S. | T&S proposes a ban; a Super admin executes it. | Y |
| XC-10 | "View as": parent excludes Moderator; v2.0 adds T&S. Banner wording differs from ACL-007. | T&S may use "View as" (needed to investigate reports). Banner uses the parent ACL-007 wording exactly. | P |
| XC-11 | v2.0 gives Support read access to creators' private socials and follower counts. No support task needs them. | Support: no access (least privilege). Operations, T&S and Super admin only, via logged reveal. | Y |
| XC-12 | Manual-payout bank details are not in the v2.0 matrix. Parent MPO-003: Finance and Super admin only, every view logged. | Row added. | - |
| XC-13 | Staff session 8 h absolute, 45 min idle (v2.0) vs 12 h (parent ACC-012). | Stricter v2.0 values kept. | P |
| XC-14 | The two-person rule (payouts, refunds, settlements) and the dispute second review need two distinct, qualified people. With a two-person team, one absence blocks money. v2.0 is silent. | Coverage rule (B.1.7): both founders hold `super_admin`; the system never lets one person satisfy both approvals; items waiting more than 24 h for a second approver alert both; developers never hold staff roles in production. | Y |

### Audit and security

| ID | Finding | Resolution in v2.1 | Action |
|---|---|---|---|
| XC-15 | v2.0 creates `admin_audit_logs` with IP and user agent on the row. Parent has one `audit_events` table plus `audit_request_meta` (IP data deleted after 12 months, the event kept 10 years). Two audit tables would split the trail and break the retention rule. | One table, `audit_events`, extended with `actor_roles_snapshot`, `reason_code`, `reason`, `impersonation_session_id`; request data stays in `audit_request_meta`. | - |
| XC-16 | Sensitive reads (addresses, unmasked text, bank details, private socials, phone) are GET requests and escape the `audit_reason` rule; only addresses are logged. | "Reveal" pattern (B.1.8): sensitive values are masked by default; a reveal is a POST with a reason, written to the audit log, returning the value for 5 minutes. | - |
| XC-17 | `DELETE` requests carrying a body `audit_reason` are unreliable through proxies. | `X-Audit-Reason` header accepted on every mutation; body field also accepted. | - |
| XC-18 | "Database permissions revoke UPDATE and DELETE" needs a concrete mechanism on the chosen stack. | Cloud SQL for PostgreSQL: `REVOKE UPDATE, DELETE, TRUNCATE` from the app role, a `BEFORE UPDATE OR DELETE` trigger that raises, and a nightly export to a Cloud Storage bucket with a locked retention policy. | - |

### Technology alignment

| ID | Finding | Resolution in v2.1 | Action |
|---|---|---|---|
| XC-19 | Founder decision: Firebase and Google Cloud only. Parent: Firebase Identity Platform for identity, PostgreSQL for data. v2.0 mentions Redis and JWTs without a platform. | Reference deployment (B.11.1): Identity Platform (TOTP MFA, session cookies), Cloud SQL for PostgreSQL (ledger, audit, all relational data), Cloud Run, Cloud Tasks and Cloud Scheduler, Cloud Storage, Memorystore for Redis (optional cache), Secret Manager, Cloud KMS. Firestore is not used for money or audit data because it cannot give the transactional and append-only guarantees this spec requires. **v2.2:** Confirmed (FD-12). | - |
| XC-20 | "REST/GraphQL" left open. | REST only. | - |

### Matching

| ID | Finding | Resolution in v2.1 | Action |
|---|---|---|---|
| XC-21 | The staff gate on every application and invitation is new compared with the parent (applications go straight to the brand). v2.0 also stores brand invitations as `applications.status = 'pending_staff_review'`, but in the parent an invitation lives in `campaign_invitations` and only becomes an application when accepted. | Gate adopted while `feature_manual_matching_only = true`. Applications gain `pending_staff_review`, `staff_declined`; invitations gain `pending_staff_review`, `staff_declined`. The invitation gate sits on `campaign_invitations` before the creator sees it. | P |
| XC-22 | The approve endpoint hard-codes `fit_badge = 'Matched by Dynamisia'`, while config holds `approved_match_fit_label`. The older 70% rule is superseded for the pilot. | Label read from config at decision time and snapshotted on the record. | - |
| XC-23 | "Override Niche Gate" toggle contradicts the founder rule "niche must match (a SaaS creator is never matched to a restaurant brand)". | Toggle removed. Niche equivalences (for example "SaaS" and "B2B software") live in a Super-admin-edited config map; outside it, a niche mismatch cannot be approved. **v2.2:** Plus a second path: a Dyna recommendation the creator already saw and acted on (FD-07, BKO-056a). | - |
| XC-24 | Hard filter `active_jobs_count <= max_concurrent_jobs` lets a creator at full capacity through. | Corrected to `<`. | - |
| XC-25 | The parent campaign has no `target_niche` field, yet the niche gate depends on it. | `campaigns.target_niche` (single code from Appendix A.9, required at publish) added; wizard step update. | P |
| XC-26 | DEC-09 lets brands select pending-review creators with an acknowledgement. Under the staff gate, staff would be approving applications from creators nobody has reviewed. | In pilot mode, staff cannot approve an application from a Pending-review creator until the profile is approved (inline "Review profile now" shortcut). | Y |
| XC-27 | Parent 9.2 shows a numeric match score to brands and creators; the pilot forbids visible scores. N-CRT-18 sends "match 70+" digests. | While the flag is on: no numeric score on any surface; the rules-based score is still computed and stored (`match_breakdown`) as a baseline to compare with staff decisions; N-CRT-18 uses hard-filter eligibility instead of a score. | P |
| XC-28 | Thread lock until the creator confirms (`[D48]`) contradicts parent MSG-001 (limited thread before selection: proposal plus 3 messages each way). | Lock adopted. Pre-selection questions go through "Ask Dynamisia", relayed by staff in a staff-mediated thread. | Y, P |
| XC-29 | Parent MNG-002 (at least 3 creators within 48 h, a reason per creator) is missing from v2.0. | Added to the managed-match workflow and to the SLA job. | - |

### Approvals and money

| ID | Finding | Resolution in v2.1 | Action |
|---|---|---|---|
| XC-30 | `approval_expiry_action` offers `auto_approve`, and BKO-JOB-001 says auto-approve "triggers atomic Milestone 3/3 release". This breaks DEC-04 (no auto-approval), BR-06 (approval never moves money) and DEC-06 (nothing released before approval by the brand). | `auto_approve` removed from the enum. Allowed values: `escalate_to_admin` (default, locked in pilot) and `send_reminder_only`. Approval never triggers any money movement. **v2.2:** Founder decision FD-01: the brand's own approval releases the payment immediately (final third must be funded first). A timeout still never approves and never moves money. | - |
| XC-31 | Brand review window 72 h (v2.0, `[D50]`) vs 5 days, 3 for recurring cycles (parent REV-009). | 72 h kept as the config default per `[D50]`, recurring cycles also 72 h. **v2.2:** Confirmed 72 h (FD-11). | P |
| XC-32 | Dispute "100% Release to Creator" releases M3 and usage rights regardless of whether 3/3 was funded, and bypasses BR-08 (only the payer funds and releases). v2.0 also says resolution "requires Finance + Operations sign-off" while the API allows Finance alone. | Money outcomes are capped by the amount actually funded. Operations proposes; Finance confirms; a second distinct admin confirms above the threshold; contested outcomes go to a second reviewer (`dispute_lead` or Super admin) per DSP-005. Releasing on the payer's behalf is allowed only as a dispute or cancellation outcome, or on the payer's written instruction (parent 3.5). **v2.2:** FD-02: disputes are opened before approval, freeze all money, and are run by Dynamisia. | - |
| XC-33 | "Milestone 1/3 / 2/3 / 3/3 released" wording suggests partial releases. DEC-06: one whole-job release after approval. | Clarified everywhere: milestones are funded in thirds and released together. Only settlements, paid extra rounds and rights extensions are exceptions (SLT-005 to SLT-007). | - |
| XC-34 | Two-person threshold is a single EUR 1,000. Parent SLT-008: per currency (EUR 1,000, USD 1,100, GBP 900), and it also covers settlements, dispute money outcomes and staff refunds. | Per-currency map; scope extended. | - |
| XC-35 | v2.0 adds a usage-rights fee `R`, paid 100% to the creator with 0% commission (`[BR1]`). The parent has no such fee: its value split is informational and sits inside the budget. This changes payer totals, invoices, the wizard and creator net. | Specified completely behind config `usage_rights_fee_enabled` (default `false` until confirmed): funded with the final third, released with the job, no commission. **v2.2:** Confirmed and extended (FD-10): each creator sets the fee and chooses included or add-on; locked at the match, accepted by the brand at selection (B.4.1). | P (History: v2.1 proposed `false` until confirmed; v2.2 set `usage_rights_fee_enabled = true` per FD-10, see B.3.18.) |
| XC-36 | Brand fee written as "EUR 20" everywhere. DEC-01: 20 units in each campaign currency. | Config map `brand_fee_minor_by_currency` `{EUR: 2000, USD: 2000, GBP: 2000}`. | - |
| XC-37 | The ledger table lists the brand fee among per-job lines; it is charged once per campaign. No chart of accounts, so "double entry" is undefined. | Chart of accounts and journal templates (B.4). The brand fee is held as deferred until the first job reaches In production, because it stays refundable until then (DEC-03, CAN-005, SLT-004). | - |
| XC-38 | Reconciliation sums debits and credits across all currencies (meaningless) and "discrepancy count" is undefined. | Per-currency checks, eight named reconciliation checks, discrepancy count = failed check rows (B.4.7). | - |
| XC-39 | Who bears Stripe processing fees is undefined. | Default: Dynamisia absorbs them (recorded in `processor_fees`). **v2.2:** Confirmed (FD-14). | - |
| XC-40 | Managed funds (prepaid deposits) may be regulated as stored value or e-money depending on jurisdiction; v2.0 also lets funds move to campaigns without the payer acting, against BR-08 and "nothing is charged automatically" (CYC-004). Unused-balance refunds are undefined. | Feature gated behind `feature_managed_funds` (off until the payments lawyer clears it, OPEN-09). Draws from the fund still require the payer's in-app confirmation, unless the payer has recorded a standing instruction. Unused-balance refund flow specified. **v2.2:** FD-13: deposits held in Stripe and kept unusable for operations; still off until the lawyer clears it. | Y (legal) |
| XC-41 | Recurring pre-check sends N-PAY-09 (that is the receipt). | N-PAY-06 (next cycle needs funding). | - |

### Shipping

| ID | Finding | Resolution in v2.1 | Action |
|---|---|---|---|
| XC-42 | v2.0 (`[D34]`): Dynamisia ships and brands never see addresses. Parent JOB-008 and BRD-20: the brand sees the address on a fulfilment page and ships. The founder rule "brands never see creator contact data" supports v2.0. | Dynamisia-managed fulfilment adopted. BRD-20 removed; parent permission row "Reveal shipping address" becomes N for every brand role. | P |
| XC-43 | Task creation trigger is ambiguous ("selected_awaiting_confirmation (or content_in_production)"). Creating at selection exposes an address for a job the creator may decline; shipping before 2/3 is funded risks shipping for a job with no commitment. | Task created at creator confirmation (status `preparing`); "Mark shipped" allowed only once the job is In production (2/3 funded), unless Operations overrides with a reason. **v2.2:** FD-04: confirmed with no override; Operations quotes shipping at confirmation and the quote is paid with the 2/3 payment. | - |
| XC-44 | `production_starts_on_delivery` (v2.0) vs `deadline_from_receipt` (parent). | One field, `deadline_from_receipt`, plus `production_window_days`. | P |
| XC-45 | Parent: creator marks "Received". v2.0: staff mark "Delivered". | Either can confirm delivery; the first confirmation wins; the other is shown as confirming. | - |
| XC-46 | Address visibility end date missing for staff. Parent: hidden 30 days after the job is Paid or Cancelled. | Same window for staff reveals; afterwards only Super admin, with a reason. | - |

### Trust and safety

| ID | Finding | Resolution in v2.1 | Action |
|---|---|---|---|
| XC-47 | v2.0 opens a flag for every masking event; parent MSK-003 logs every event and raises a flag at 3 events in 7 days. One-per-event flooding would bury real cases. | Every event is logged (`masking_events`). The queue shows one **case** per sender, opened at the first event, with events attached; severity rises at the configured threshold (3 in 7 days, configurable). BKO-E2E-05 still passes (the first event opens a case). | - |
| XC-48 | Masked placeholder "[Contact info hidden, keep communication on Dynamisia]" contains an em dash in v2.0 (between "hidden" and "keep") (forbidden by PRN-06) and differs from the parent "[contact hidden]". | Parent text used. | - |
| XC-49 | Formal warning sends N-TS-02 (that is the reporter's outcome notice). | N-TS-03. | - |
| XC-50 | "Suspend places active payouts on_hold": Stripe transfers already made cannot be held. | Suspension puts unreleased milestones On hold (BR-07) and holds manual payouts not yet Sent; completed transfers are untouched. | - |

### Notifications

| ID | Finding | Resolution in v2.1 | Action |
|---|---|---|---|
| XC-51 | 11 wrong or undefined codes: N-STF-02 and N-STF-03 used for support SLA (correct: N-STF-08); N-STF-04 used for review-window escalation (correct: N-STF-05); N-STF-06 used for shipping (it means delivery overdue); N-STF-14 used for broadcasts (it means new agency); N-CRT-19 used for staff decline (it means assignment reviewed); N-BRD-18 and N-BRD-19 undefined; N-AGY-07 used for emergency ownership transfer (it means connection changes); JOB-002 sends N-BRD-16 on every confirmation expiry (correct: N-BRD-03; N-BRD-16 only in the CAN-005 case); recurring pre-check N-PAY-09 (see XC-41). | All corrected. New codes defined in B.10.2: N-BRD-17 to N-BRD-19, N-CRT-25 to N-CRT-27, N-WSP-06, N-STF-16 to N-STF-24, N-BRC-01. **v2.2:** Re-verified against the parent catalogue by script (FD-06, Appendix G); four parent codes are re-scoped by FD-01 and FD-04 (B.10.3). | P |

### Verification and profiles

| ID | Finding | Resolution in v2.1 | Action |
|---|---|---|---|
| XC-52 | v2.0 lists five platforms as "mandatory private social links"; parent says socials are optional; founder decision: a creator lists **all** social accounts they hold, plus a website if any. | At least one social account required; every account the creator holds on supported platforms must be listed (self-declared, checked by staff); website if any. | P |
| XC-53 | v2.0 requires profile completion = 100% for approval, but parent CRP-001 counts payout onboarding and three samples, while parent allows approval without payout and with one sample (ONB-011, 23.6). Requiring 100% would block approvals. | Approval gate = every required profile field, photo, at least 1 sample, 18+ confirmed, socials listed. Payout readiness gates job confirmation, not approval. | - |
| XC-54 | Brand profile completeness "5/5" (`[K6]`) vs parent "7 of 7" (E2E-01). | Shown as a percentage computed from the parent's 7 items until confirmed. | Y **v2.5:** closed, 7 items shown as "[x] of 7". |

### Analytics

| ID | Finding | Resolution in v2.1 | Action |
|---|---|---|---|
| XC-55 | The "510-metric" catalogue is not in any project document; North-Star definitions are loose (time to match measured to staff approval only; first-draft approval rate excludes rejected first versions, which inflates it; repeat-rate denominator unclear). | Metric registry specified (B.6.3); the catalogue must be attached as data. North-Star definitions made exact; first-version approval uses the parent definition; two time-to-match variants. | Y (v2.6: catalogue built and loaded, FD-22.) |
| XC-56 | "Active campaigns" status list not stated. | Parent 27.1 list used as the single canonical definition. | - |

### API, data model, copy and miscellaneous

| ID | Finding | Resolution in v2.1 | Action |
|---|---|---|---|
| XC-57 | Ticket numbers (`DYN-####`) and invoice numbers (`DYN-YYYY-######`) share a prefix in omnibox search. | Pattern rules in B.2.4 (invoice regex checked first). | - |
| XC-58 | No API conventions: errors, pagination, idempotency, concurrent edits by two staff, rate limits. | Conventions in B.7.1. | - |
| XC-59 | Data model gaps: no ledger tables in the v2.0 list (parent has `ledger_entries`), no `workspaces.account_manager_id`, no managed-fund tables, no approval-request table, no reveal log, no safety cases; `config_versions` schema clashes with the parent (key/value rows vs whole snapshot); feature flags belong in the parent `feature_flags` table. | Resolved in B.9. Config: parent per-key rows kept, plus a `config_releases` snapshot for one-click rollback. | - |
| XC-60 | UI strings contain em dashes (PRN-06). | Removed. | - |
| XC-61 | Under-18 blocklist with plain hashes: phone numbers and emails are brute-forceable. | HMAC-SHA-256 with a secret pepper held in Cloud KMS, after normalisation; lawful basis and retention defined. | - |
| XC-62 | "View as" covers Brand and Creator users only; agency users are missing; impersonating staff is not forbidden. | Agency users included; staff accounts can never be impersonated. | - |
| XC-63 | "Adjust Dyna Stars (with ledger entry)" mixes the money ledger with Stars. | Stars use `star_entries` only (BR-10). | - |
| XC-64 | Recurring campaigns with more than 10 cycles require a managed fund (`[D15]`); the parent has no cycle limit for pay-per-campaign. | Pay-per-campaign recurring campaigns capped at 10 cycles; more requires `admin_managed_fund`. | Y, P |
| XC-65 | BKO-JOB-002 merges two rules: confirmation expiry (slot reopens, N-BRD-03) and the replacement window (only when the campaign's last remaining job ends before production, N-BRD-16, fee refund at 48 h). | Split into two jobs with the parent rules. | - |
| XC-66 | Several actions lack confirmation dialogs and concurrency protection (two staff deciding the same application). | UI-007 confirmation on every money and destructive action; `If-Match` version checks on every decision endpoint. | - |

## A.4 Founder decisions: status

| ID | Question | Status (v2.6) |
|---|---|---|
| OPEN-BKO-01 | Usage-rights fee | **Closed by FD-10** (per creator, included or add-on) |
| OPEN-BKO-02 | Brand review window | **Closed by FD-11** (72 h) |
| OPEN-BKO-03 | Niche equivalences | **Closed by FD-07** (Super admin list plus the Dyna recommendation path); the list starts empty |
| OPEN-BKO-04 | When to ship and how shipping is paid | **Closed by FD-04** (after 2/3; cost paid with the 2/3 payment) |
| OPEN-BKO-05 | Stripe fees | **Closed by FD-14** (Dynamisia absorbs) |
| OPEN-BKO-06 | Managed funds | **Partly closed by FD-13**: held in Stripe; still off until the lawyer clears it (OPEN-09) |
| OPEN-BKO-07 | Can T&S ban, or only Super admin? | **Closed by FD-21** (default adopted): Super admin executes, T&S proposes (B.1.3 row 27, BKO-API-011) |
| OPEN-BKO-08 | Can Support see private socials? | **Closed by FD-21** (default adopted): no (B.1.3 row 6) |
| OPEN-BKO-09 | Brand profile gate | **Closed (v2.5):** the 7 items of main spec 6.1, shown as "[x] of 7" in both documents |
| OPEN-BKO-10 | Staff must approve a pending creator's profile before approving their application? | **Closed by FD-21** (default adopted): yes (BKO-064, main CRA-004) |
| OPEN-BKO-11 | Database | **Closed by FD-12** (Cloud SQL for PostgreSQL + Firebase) |
| OPEN-BKO-12 | Canonical parent file and the 21 Nov audit | Open |
| OPEN-BKO-13 | Questions before selection under the thread lock | **Specified (v2.5):** "Ask Dynamisia" thread, main MSG-009 and BKO-067 |
| OPEN-BKO-14 | The 510-metric catalogue | **Closed by FD-22**: 510 metrics in the 11 domains, delivered as the seed file `dynamisia_metric_catalogue_510.xlsx` and loaded into `metric_definitions` with B.6 (BKO-250) |
| OPEN-BKO-15 | Recurring pay-per-campaign capped at 10 cycles? | **Closed by FD-21** (default adopted): yes (config `max_cycles_pay_per_campaign` = 10, main CYC-001) |
| OPEN-BKO-16 | Staff session 8 h / 45 min idle | **Closed by FD-21** (default adopted): yes (BKO-003, config) |
| OPEN-BKO-17 | Which founder holds which roles | **Closed by FD-21** (default adopted): both founders hold `super_admin` (BKO-019); role changes need no rebuild |
| OPEN-BKO-18 | Interface languages | **Closed by FD-15** (users choose; English for the pilot; AI-drafted translations) |
| OPEN-BKO-19 | Commission on the usage-rights fee | **Closed by FD-16** (no commission, either mode) |
| OPEN-BKO-20 | Real shipping cost vs quote | **Closed by FD-17** (the brand always pays the real cost) |
| OPEN-BKO-21 | Exchange-rate source | **Closed by FD-18** (live market rates; provider is a developer choice) |
| OPEN-BKO-22 | Creators see "Dynamisia team accessed your private details" entries (BKO-026) | **Closed by FD-21** (default adopted): the list is shown on the creator's Account page and included in the data export |
| OPEN-BKO-23 | Retention of suspected-minor block entries (BKO-129) | **Closed by FD-21** (default adopted): kept until the stored date-of-birth range reaches 18 plus 1 year, or 5 years if unknown, then deleted automatically |

Still open in the parent: **OPEN-09** (payments lawyer review, once the pilot has more data, FD-19) and **OPEN-13** (AI data-use wording, now also covering Dyna translations).

## A.5 Parent spec amendments required

All amendments below are applied in the main spec v2.0 (with the later changes listed in its 0.6 to 0.9).

**Status (v2.3): every amendment below is applied in parent v1.7** (verified in Appendix H). Original list, kept for traceability:

1. 3.5, 3.8, 20.1, 22.1 `staff_role_assignments.role`: role list becomes super_admin, operations, finance, support, trust_safety, account_manager (XC-06).
2. 3.6: "Reveal shipping address" becomes N for all brand roles; remove BRD-20 (XC-42).
3. 3.9 ACL-007: add T&S to "View as"; include agency users; forbid staff targets (XC-10, XC-62).
4. 4.5: staff console paths `/admin/*`, left rail, 31 views from v2.4 (XC-03 to XC-05).
5. 5.2 ACC-012: staff session 8 h absolute, 45 min idle (XC-13).
6. 5.4: socials rule (XC-52).
7. 7.1 and 22.4: add `target_niche`; replace nothing else; add `production_window_days`; cap recurring pay-per-campaign at 10 cycles (XC-25, XC-44, XC-64).
8. 8.5 to 8.7, 22.5, 23.5: staff gate statuses for applications and invitations (XC-21).
9. 9.2: score hidden while `feature_manual_matching_only` is on (XC-27).
10. 10.1 JOB-008, 10.2, 22.6: Dynamisia-managed shipping (XC-42 to XC-46).
11. 10.4 REV-009, 10.5: review window per OPEN-BKO-02 (XC-31).
12. 13.1 MSG-001: thread lock until the creator confirms (XC-28).
13. 21.2: new notification codes (XC-51).
14. 22.7 and 22.12: chart of accounts additions and new tables in B.9 (XC-37, XC-59).
15. 11.1, 7.1 step 5, 5.4, 8.2, 12.2, 22.3, 22.5: creator usage-rights fee, included or add-on, locked at the match (FD-10).
16. 1.4 BR-06, 10.4 REV-004, 11.3, 11.4 PAY-012, 23.2: approval releases the money; the final third must be funded before approval (FD-01).
17. 10.8 DSP-001: disputes only before approval; opening one freezes all money; Dynamisia runs the case (FD-02).
18. 10.1 JOB-004/JOB-005, 11.4 PAY-011: for shipping campaigns, the 2/3 request waits for Dynamisia's shipping quote and includes it (FD-04).
19. 14.3 SUP-013: no hourly rota in the pilot; 24 h first reply stays (FD-08).
20. 2.2 CUR-004/005, 2.3 LNG-001, 29.1 DEC-02: interface language and display currency per user preference (FD-09).
21. 9.2 and 16.5: Dyna cross-niche recommendations and their effect on matching (FD-07).
22. 21.2: re-scoped N-PAY-02, N-PAY-04, N-PAY-05, N-STF-09 (B.10.3).


## A.6 How the founder decisions appear in the main spec v2.0

| Back Office ID | Main spec v2.0 |
|---|---|
| FD-01 Approval releases | DEC-16, BR-06, BR-08, REV-004, REV-009, PAY-012, 11.3, 23.2 |
| FD-02 Disputes before approval | DEC-17, BR-17, DSP-001, DSP-004 |
| FD-03 Shipping by Dynamisia | DEC-18, BR-16, JOB-008, BRD-20 |
| FD-04 Ship after 2/3, cost with 2/3 | DEC-19, BR-16, JOB-004, JOB-005, 10.5 |
| FD-05 Roles table matches API | DEC-20, 3.5, 3.8 |
| FD-06 Notification codes | 21.2 (new and re-scoped codes) |
| FD-07 Niche rule and Dyna path | DEC-21, BR-18, step 4 target niche, 9.2, MNG-005 |
| FD-08 Support 24 h, no rota | DEC-22, SUP-013, N-STF-08 |
| FD-09 Language and currency | DEC-24, LNG-001, CUR-004, DEC-02 superseded |
| FD-10 Usage-rights fee | DEC-23, BR-15, creator onboarding, step 5, JOB-002, JOB-003, 11.1, RGT-001, TAX-002 |
| FD-11 Review window 72 h | DEC-25, REV-009, 10.5 |
| FD-12 Cloud SQL + Firebase | DEC-26 |
| FD-13 Managed funds in Stripe, off | DEC-27, 11.12 |
| FD-14 Stripe fees absorbed | DEC-28, BR-19 |
| Pilot manual matching | DEC-29, BR-18, MNG-004 |
| FD-15 Languages chosen by users, AI translation | DEC-30, LNG-001, LNG-004, LNG-005 |
| FD-16 Creator's own usage-rights terms, no commission | DEC-31, BR-15, creator onboarding, 9.2 |
| FD-17 Brand pays real shipping cost | DEC-32, BR-16, 11.1 |
| FD-18 Live exchange rates | DEC-33, CUR-004 |
| FD-19 Lawyer after more pilot data | DEC-34 |
| FD-20 Editable product text | DEC-35, 25.8 |
| FD-21 Built defaults confirmed | DEC-36, 3.8, CRA-004, CYC-001, MGF-003 |
| FD-22 Metric catalogue | DEC-37, 27.4 |
| FD-23 Metrics for everyone, daily pilot review | DEC-38, 12.3, 16.7, 27.5, 27.6 |

---

# PART B: SPECIFICATION v2.5

## B.0 Purpose, scope and conventions

### B.0.1 Purpose

The Back Office (`/admin/*`) is the internal console the Dynamisia team uses to run Dynamisia as a **managed, manual-first matching platform**. During the pilot, automated match scoring is hidden (`feature_manual_matching_only = true`), and Dynamisia staff approve every creator-campaign connection, verify creators, fulfil product shipping, review contact-masking cases, reconcile money and handle every SLA escalation. This document specifies every screen, permission, rule, state machine, endpoint, background job, table and acceptance test needed to build `/admin/*` end to end.

### B.0.2 Scope

In scope: staff authentication and provisioning; roles and permissions; audit; every staff screen listed in B.2.2; staff APIs; staff-facing background jobs; data added for staff operations; staff notifications; acceptance tests.

Out of scope here (owned by the parent spec): customer screens, customer APIs, customer notifications except where a staff action triggers them, Dyna prompt design, the public website.

### B.0.3 Requirement language and identifiers

- **MUST / MUST NOT** are mandatory; **SHOULD** is expected unless there is a recorded reason; **MAY** is optional.
- **BKO-###**: functional or engineering requirement. **BKO-API-###**: endpoint. **BKO-JOB-###**: background job. **BKO-E2E-###**: staging acceptance scenario. **XC-##**: cross-check finding (Part A). **OPEN-BKO-##**: founder decision (A.4).
- Parent IDs (BR-, ACL-, PAY-, SLT-, MPO-, CAN-, DSP-, REV-, JOB-, MSK-, N-...) refer to parent spec v2.0. Founder decisions FD-01 to FD-23 appear in the parent as DEC-16 to DEC-38 (A.6).
- Requirement IDs from v2.0 (BKO-001 to BKO-007, BKO-API-001 to 018, BKO-JOB-001 to 006, BKO-E2E-01 to 07) keep their numbers where the meaning is unchanged; renumbered items are listed in Appendix E.

### B.0.4 Money and time conventions

- Money is stored as integer **minor units** with an ISO 4217 currency: columns end in `_minor` (v2.0 used `_cents`; renamed to match the parent). Display uses the currency code and two decimals when not whole ("EUR 320", "USD 4.25").
- Amounts in different currencies are never added together, except in analytics totals converted at the stored daily rate (`fx_rates`) and labelled "converted to EUR".
- All timestamps are stored in UTC. Staff see times in their own time zone with the UTC offset on hover; deadlines are shown as the campaign's date and time zone (parent TIM-002).

### B.0.5 Pilot operating assumptions

| Assumption | Effect on the build |
|---|---|
| Two founders cover every staff role | Both hold `super_admin`; role separation still enforced by the system (no self-approval); see B.1.7 |
| Up to 5 brands and 50 creators | Queues and tables MUST still paginate and be indexed for at least 100x this volume (B.11.2) |
| Manual matching only | Numeric match scores hidden on every surface; every application and invitation passes a staff gate |
| Support with two founders (FD-08) | First reply within 24 h every day; no hourly duty rota; daily digest and 20 h alert instead |
| Stripe test mode on staging, live mode only after OPEN-09 | Every money action works identically in both modes; the console shows a persistent "TEST MODE" ribbon on staging |
| Language and currency per user (FD-09) | Customer text and notifications localised per user; staff console in English; money settled in EUR, USD or GBP with optional local-currency display |

---

## B.1 Security, staff provisioning, RBAC and audit

### B.1.1 Staff accounts and authentication

| ID | Requirement |
|---|---|
| BKO-001 | **No public registration.** Accounts with `users.account_type = 'staff'` MUST NOT be creatable through `/register`, invitation links for workspaces or agencies, or any future social login. Only an active `super_admin` can provision a staff user (`POST /admin/api/staff`). The founding Super admin (hello@dynamisia.com) is provisioned by a trusted backend process with a forced password change at first login (parent 20.12). |
| BKO-001a | **One account, one type** (DEC-08). A staff email cannot also be a brand user or creator. Staff who want to test customer flows use separate test accounts in staging only. |
| BKO-001b | **Provisioning flow.** Super admin enters email, full name and one or more roles, plus optional extra permissions (`dispute_lead`, `ai_review`) and, for `account_manager`, the assigned workspaces. The system sends a one-time activation link (valid 24 h, `auth_action_tokens.purpose = 'admin_provisioning'`). On activation the person sets a password (minimum 14 characters for staff, breached-password check), enrols TOTP and saves 10 recovery codes before reaching any `/admin/*` page. |
| BKO-002 | **Login and mandatory TOTP.** Staff sign in at `/admin/login`; the unified `/login` redirects staff to `/admin`. Authenticator-app TOTP (RFC 6238, 30-second step, 6 digits, accepting one step of clock drift) is mandatory for every staff role before any `/admin/*` page or `/admin/api/*` endpoint returns data. A staff user without enrolled TOTP is sent to enrolment and every API returns `403 mfa_enrollment_required`. |
| BKO-002a | **Step-up verification.** Re-entering a TOTP code (valid 10 minutes per action family) is required before: approving a payout or refund, confirming a second approval, executing a dispute money outcome, changing configuration or feature flags, changing staff roles, revealing bank details, exporting the audit log, and starting "View as". |
| BKO-003 | **Sessions.** Staff sessions use server-side session cookies (`HttpOnly`, `Secure`, `SameSite=Strict`, path `/admin`): 8 hours absolute, 45 minutes idle (FD-21). Idle time is measured from the last authenticated request; a warning modal appears at 40 minutes ("You'll be signed out in 5 minutes. Stay signed in?"). Signing out, a role change, disabling the account or a password reset sets `users.tokens_valid_after`, which ends every session immediately. |
| BKO-003a | **Lockout.** 5 failed password or TOTP attempts within 15 minutes lock the account for 15 minutes, send N-ACC-04, write an audit event and alert every Super admin (N-STF-22). |
| BKO-003b | **New device.** A staff sign-in from a new device sends N-ACC-07 to the staff member and N-STF-22 to the other Super admins. |
| BKO-003c | **Network controls (SHOULD).** `/admin/*` is served on a separate hostname (`admin.dynamisia.com`) behind Cloud Armor with rate limits (B.7.1) and optional IP allowlisting, switchable in config (`admin_ip_allowlist`, empty = off). |
| BKO-004 | **No backdoors.** Hard-coded credentials, fixed 2FA codes, bypass flags and mock toggles MUST NOT exist in staging or production builds. CI fails the build if known bypass patterns are found (`2FA=000000`, `skipMfa`, `DEMO_ADMIN`). |
| BKO-004a | **Deprovisioning.** Super admin can disable a staff account (`POST /admin/api/staff/:id/disable`): sessions end, roles are kept for history but inactive, open tasks assigned to that person return to their role queue, and pending approvals they started remain valid but cannot be confirmed by them. The last active Super admin cannot be disabled or lose the role. |
| BKO-004b | **Recovery.** A staff member who loses their authenticator uses a recovery code; this sets `mfa_reenroll_required` and alerts the other Super admins. If no recovery code is available, another Super admin resets two-step verification after verifying the person by video call; the reset is audit-logged with the reason. |

### B.1.2 Staff roles

A staff user can hold several roles (`staff_role_assignments`); permissions are the union of active roles plus extra permissions.

| Role | Code | Scope |
|---|---|---|
| Super admin | `super_admin` | Every permission below, plus staff accounts, feature flags, permanent bans, audit export, forced status transitions (with reason) |
| Operations | `operations` | Manual matching, creator verification, campaign operations, deliverable moderation, dispute handling (non-money parts and proposals), shipping desk, Brief Qualifier, challenges, Academy content, agency verification, broadcasts |
| Finance | `finance` | Ledger, payments, refunds, holds, settlements, Stripe transfers, manual payouts, two-person approvals, invoices, chargebacks, webhook replay, managed-fund deposits, money configuration keys |
| Support | `support` | Support desk, replies, internal notes, help articles, account assistance (resend verification, unlock, force reset), read-only "View as" |
| Trust and safety | `trust_safety` | Masking cases with unmasked text, user reports, warnings, messaging restrictions, suspensions, ban proposals, under-18 blocklist, community moderation, Shop product approval, challenge reviews, deliverable safety blocks |
| Account manager | `account_manager` | Only the workspaces (and agencies) assigned to them: workspace strategy, campaign follow-up, managed-fund allocations, workspace threads |

| Extra permission | Code | Effect |
|---|---|---|
| Dispute lead | `dispute_lead` | Can act as the second reviewer on contested disputes (DSP-005), never on a case they handled first |
| AI review | `ai_review` | Can read stored Dyna prompts and outputs (`ai_requests`) for quality review |

### B.1.3 Permission matrix

Legend: **Y** read and write · **R** read only · **M** read with sensitive fields masked · **P** propose only (another role confirms) · **A** only assigned workspaces or agencies · **N** forbidden (`403`, hidden in UI) · **SA** Super admin only. A "reveal" means the B.1.8 flow.

| # | Module / action | super_admin | operations | finance | support | trust_safety | account_manager |
|---|---|---|---|---|---|---|---|
| 1 | Overview, North-Star, analytics | Y | Y | Y | R (support metrics, overview) | R (safety metrics, overview) | R (A) |
| 2 | Manual matching queue (view) | Y | Y | N | R | R | R (A) |
| 3 | Matching decisions (approve, decline, managed shortlist) | Y | Y | N | N | N | N |
| 4 | Creator verification decisions (approve, request changes, reject) | Y | Y | N | N | N | N |
| 5 | Creator flag, suspend, reinstate | Y | Y | N | N | Y | N |
| 6 | Creator private socials and follower counts (reveal) | Y | Y | N | N (FD-21) | Y | N |
| 7 | Creator demographics (opt-in age, gender) | Y | Y | N | N | R | N |
| 8 | Creator shipping address and phone (reveal) | Y | Y | N | N | R | N |
| 9 | Manual payout bank details (reveal, verify) | Y | N | Y | N | N | N |
| 10 | Brands and workspaces (view) | Y | Y | R | R | R | R (A) |
| 11 | Workspace actions (flag, suspend, assign AM, budget mode) | Y | Y | N | N | N | N |
| 12 | Workspace strategy notes, campaign follow-up | Y | Y | N | N | N | Y (A) |
| 13 | Agency hierarchy (view) | Y | Y | R | R | R | R (A) |
| 14 | Agency verify, flag, suspend | Y | Y | N | N | N | N |
| 15 | Emergency workspace ownership transfer | SA | P | N | N | N | N |
| 16 | Accounts: unlock, force reset, resend verification, revoke sessions | Y | Y | N | Y | Y | N |
| 17 | Campaign operations (extend deadline, pause, close slots, reassign approver) | Y | Y | R | R | R | Y (A, extend deadline and reassign approver only) |
| 18 | Campaign cancellation (non-money part) | Y | Y | N | N | N | N |
| 19 | Deliverables: pre-check and SLA queues (view); moderation (pass, return, block) | Y | Y | R | R | Y (block for safety only) | R (A) |
| 20 | Review-window escalations (follow up, extend once) | Y | Y | R | R | R | Y (A) |
| 21 | Disputes and cancellation cases (view, handle, propose) | Y | Y (P money) | R | R | R (account actions through row 26) | N |
| 22 | Dispute money outcome (confirm) | Y | N | Y | N | N | N |
| 23 | Dispute second review | Y | Y with `dispute_lead` | N | N | N | N |
| 24 | Shipping desk (tasks, tracking, incidents) | Y | Y | R (costs only) | R (no address) | N | R (A, no address) |
| 25 | Trust and safety cases | Y (unmasked) | M | N | M | Y (unmasked) | N |
| 26 | T&S actions: dismiss, warn, restrict, suspend | Y | N | N | N | Y | N |
| 27 | Permanent ban | SA | N | N | N | P (FD-21) | N |
| 28 | Under-18 blocklist | Y | R (can file "suspected minor") | N | N | Y | N |
| 29 | Ledger, milestones, payments, invoices (view) | Y | R | Y | R (no Stripe IDs) | N | R (A) |
| 30 | Holds, refunds, releases on payer instruction, settlements | Y | N | Y | N | N | N |
| 31 | Two-person second approval | Y | N | Y | N | N | N |
| 32 | Manual payouts (record, mark sent) | Y | N | Y | N | N | N |
| 33 | Managed-fund deposit (record) | Y | N | Y | N | N | N |
| 34 | Managed-fund allocation to campaigns | Y | N | Y | N | N | Y (A) |
| 35 | Chargebacks, webhook log and replay, reconciliation | Y | N | Y | N | N | N |
| 36 | Join a thread as Dynamisia team, post replies | Y | Y | N | Y | Y | Y (A) |
| 37 | Internal whisper notes in threads | Y | Y | Y | Y | Y | Y (A) |
| 38 | Hide a message for policy reasons | Y | Y | N | N | Y | N |
| 39 | Segmented broadcasts: draft and preview | Y | Y | N | Y (draft and preview only) | N | N |
| 40 | Support desk (queue, replies, assignment) | Y | Y | Y | Y | R | R (A) |
| 41 | Help Center CMS | Y | Y | N | Y | R | R |
| 42 | Community moderation | Y | Y | N | R | Y | N |
| 43 | Challenge reviews, Dyna Stars adjustments | Y | Y | N | N | Y | N |
| 44 | Academy and challenge editing | Y | Y | N | N | N | N |
| 45 | Shop product approval | Y | N | N | N | Y | N |
| 46 | Shop refunds | Y | N | Y | Y (when seller declines or is silent) | N | N |
| 47 | Brief Qualifier (review, rules, records) | Y | Y | N | N | N | R (A) |
| 48 | Read-only "View as" | Y | Y | N | Y | Y | N |
| 49 | Configuration | Y | N | Y (money keys only, B.3.18) | N | N | N |
| 50 | Feature flags | SA | N | N | N | N | N |
| 51 | Staff accounts and roles | SA | N | N | N | N | N |
| 52 | Audit log (view) | Y | R | R | N | R | N |
| 53 | Audit log export | SA | N | N | N | N | N |
| 54 | AI request review | Y | Y with `ai_review` | N | N | N | N |
| 55 | Data subject requests (open, view) | Y | N | N | P (open the request) | N | N |
| 56 | Creators directory and profiles (view; private fields per B.1.6) | Y | Y | R | R | R | N |
| 57 | Internal notes on any record | Y | Y | Y | Y | Y | Y (A) |
| 58 | Forced status transitions | SA | N | N | N | N | N |
| 59 | Case export (PDF) | Y | Y | Y | N | N | N |
| 60 | Thread oversight (view threads) | Y | Y | R | Y | Y | R (A) |
| 61 | Broadcast send and withdraw | Y | Y | N | N | N | N |
| 62 | Support rota (kept for later, FD-08) | Y | N | N | Y | N | N |
| 63 | Configuration rollback | SA | N | N | N | N | N |
| 64 | File a suspected-minor review | Y | Y | N | N | Y | N |
| 65 | Execute a data subject request | SA | N | N | N | N | N |
| 66 | Product text and translations: view, draft, draft with Dyna | Y | Y | N | P (suggest changes) | N | N |
| 67 | Glossary rename across all texts; legal page versions | SA | N | N | N | N | N |
| 68 | Product text: publish and roll back (sensitive texts need a second approver) | Y | Y | N | N | N | N |
| 69 | Founders' daily pilot review: write notes, decisions and actions; mark reviewed; pilot report | Y | Y | Y | N | N | N |
| 70 | Daily pilot targets and thresholds (edit) | SA | N | N | N | N | N |

### B.1.4 Universal staff access rules

| ID | Rule |
|---|---|
| BKO-010 | Every endpoint checks role, extra permission, scope and field redaction on the server. Hiding a control is never the protection (parent ACL-001). |
| BKO-011 | A forbidden page renders the parent ACL-002 access-denied state; a forbidden API call returns `403 forbidden` with no record data and without confirming whether the record exists. Every denial is audit-logged. **(v2.7, FD-30)** The page offers "Go home" and "Ask for access" (request to Super admins, audit-logged). |
| BKO-012 | **No self-approval.** The person who created a money action (payout, refund, settlement, dispute money outcome, fund deposit) can never be its second approver, regardless of roles. |
| BKO-013 | **No self-service on own account.** A staff member cannot change their own roles, disable themselves, or approve anything that pays them as a creator (they cannot be creators; DEC-08) or concerns a workspace where they are a member (they cannot be; BKO-001a). |
| BKO-014 | **Separation in disputes.** The dispute second reviewer must differ from the first handler and from the Finance confirmer of the contested outcome. |
| BKO-015 | **System identity.** Background jobs run as the system identity (parent ACL-013); their changes appear in the audit log as actor "System" with `process_name`. |

### B.1.5 Account manager scope

| ID | Rule |
|---|---|
| BKO-016 | An AM's scope = workspaces where `workspaces.account_manager_id` = the AM, plus agencies where `agencies.account_manager_id` = the AM (and the client workspaces of those agencies only where the agency is the payer). |
| BKO-017 | Out-of-scope records are invisible to the AM in navigation, search, omnibox, counts, KPIs, exports and notifications, exactly like ACL-006 for agency members. North-Star cards for an AM are computed only over their scope and labelled "Your accounts". |
| BKO-018 | Reassigning a workspace to another AM takes effect immediately; the previous AM loses access on their next request. |

### B.1.6 Field-level redaction

When a role has **M** or **R** access to a record that holds sensitive fields, the API returns the record with these fields set to `null` and adds `"redacted": ["field", ...]`. The UI shows "Hidden for your role".

| Field group | Who receives the value | Everyone else |
|---|---|---|
| `messages.original_body`, `safety_cases` raw content, `masking_events` matched text | `trust_safety`, `super_admin` (after reveal) | Masked text only |
| Creator address, phone | `operations`, `super_admin` (after reveal); `trust_safety` (after reveal, read only) | `null` |
| Creator legal surname | All staff except `account_manager` | First name plus initial |
| Creator socials, follower counts | `operations`, `trust_safety`, `super_admin` (after reveal) | `null` |
| Bank details | `finance`, `super_admin` (after reveal) | Last 4 characters |
| Stripe object IDs | `finance`, `super_admin` | `null` |
| Ticket phone number | `support`, `super_admin` | `null` |
| Shipping cost | `operations`, `finance`, `super_admin` | `null` for `support`, `account_manager` sees it only for their workspaces |

### B.1.7 Two-person team coverage rules

| ID | Rule |
|---|---|
| BKO-019 | Both founders hold `super_admin`. Additional roles MAY be added for clarity of queues (for example the CFO also holds `finance`). |
| BKO-020 | No configuration can disable the two-person rule, the no-self-approval rule (BKO-012) or the dispute separation rule (BKO-014). If only one qualified person is available, the item waits. |
| BKO-021 | An approval request waiting more than 24 h for its second approver sends N-STF-17 to every qualified approver every 24 h, and appears in red in the top bar. |
| BKO-022 | Developers (including the app builder) MUST NOT hold staff roles in production. Production data access for debugging uses a break-glass procedure: a Super admin grants a time-boxed (max 4 h) read-only database role through Google Cloud IAM, with a reason; Cloud Audit Logs record it and N-STF-22 alerts the other Super admin. |

### B.1.8 Sensitive reveals

| ID | Requirement |
|---|---|
| BKO-023 | Sensitive values (B.1.6) are masked by default in every list and drawer. A "Reveal" button opens a dialog asking for a reason code (`shipping_fulfilment`, `safety_investigation`, `dispute_evidence`, `verification`, `payout_verification`, `legal_request`, `other`) and a free-text reason (8 to 500 characters). |
| BKO-024 | `POST /admin/api/reveals` writes an audit event (`action = 'sensitive.reveal'`, the field group, the target, the reason) and a `sensitive_reveals` row, then returns the values. The UI shows them for 5 minutes, then masks them again. Revealing the same field group on the same target again within 5 minutes reuses the reveal without a new reason. |
| BKO-025 | Values never appear in URLs, logs, error reports, analytics events or exports, except explicit Finance exports of payout data (logged). Copy to clipboard is allowed and logged as part of the reveal. |
| BKO-026 | The creator's own Account page lists "Dynamisia team accessed your private details" entries (date, reason code, field group, not the staff name) for transparency, as part of the data export (parent PRV-004). Decided by FD-21; the privacy-notice wording goes to the lawyer with main OPEN-09. |

### B.1.9 Audit trail

| ID | Requirement |
|---|---|
| BKO-005 | **Mandatory reason on mutations.** Every `POST`, `PUT`, `PATCH` and `DELETE` under `/admin/api/*` MUST carry `audit_reason` (8 to 1,000 characters, trimmed) in the body or in the `X-Audit-Reason` header, plus an optional `reason_code` from the endpoint's list. Missing or too short: `422 audit_reason_required`. Exceptions (reason optional): marking a notification read, saving a draft reply, saving UI preferences. |
| BKO-006 | **Single append-only table.** The mutation and its `audit_events` row are written in the same database transaction. The row records: `actor_user_id`, `actor_roles_snapshot`, `actor_extra_permissions_snapshot`, `action` (dotted code, for example `matching.approve`), `target_type`, `target_id`, `workspace_id`, `before` and `after` (JSON, sensitive fields replaced by `"[redacted]"`), `reason_code`, `reason`, `impersonation_session_id` (nullable), `approval_request_id` (nullable), `created_at`. Request data (request ID, IP, user agent, session) goes to `audit_request_meta`, deleted after 12 months; the event stays for 10 years (parent 26.2). |
| BKO-006a | **Immutability.** On Cloud SQL the application role has `INSERT` and `SELECT` only on `audit_events`; a trigger raises on any `UPDATE` or `DELETE`; a nightly job exports the previous day's events as signed NDJSON to a Cloud Storage bucket with a locked 10-year retention policy, and stores the file's SHA-256 in `audit_export_manifests`. Each event also stores `prev_hash` and `row_hash` (SHA-256 chain per day) so tampering is detectable. |
| BKO-006b | **Coverage.** In addition to staff mutations: every staff login, logout, failed login, lockout, 2FA change, sensitive reveal, export, "View as" start and end, access denial, and every system process change (BKO-015), plus every event in parent 26.4. |
| BKO-006c | **Customer-visible actions.** Staff actions a brand or creator would notice appear in their Activity as "Dynamisia team: [action]" (parent ADM-003); internal notes, reveals and reasons never do. |
| BKO-007 | **Read-only "View as".** Super admin, Operations, Support and Trust and safety can start a preview (`POST /admin/api/impersonations`) for any brand user, agency user or creator; never for a staff account. The session lasts at most 30 minutes, renders exactly what the target sees and shows the parent ACL-007 banner: "Viewing as [name]. Read-only preview: every action is disabled and this session is in the audit log." with an "Exit preview" button. Every non-GET customer endpoint returns `403 impersonation_read_only`; downloads of original files are blocked (watermarked previews only); Dyna calls are disabled; reading messages does not mark them read for the target. Start and end write audit events; every page viewed is recorded in `impersonation_page_views`. |

---

## B.2 Information architecture, navigation and UX standards

### B.2.1 Layout

- **Top utility bar** (sticky, `z-index: 50`): omnibox (`Cmd/Ctrl + K`), live SLA pills (B.2.5), environment ribbon on staging ("TEST MODE"), notifications bell, staff profile with 2FA status and session time left.
- **Left rail** (collapsible to icons at widths under 1280 px): 7 domains, 31 views (B.2.2). Items the user's roles can't use are hidden; a domain with no usable view disappears.
- **Main area**: list views with a filter bar, saved views per staff user, column chooser, bulk actions where stated, and a right-hand **detail drawer** that opens without losing scroll position or filters; every drawer has a "Open full page" link.
- Desktop-first, responsive down to 1024 px; below 1024 px the console shows a read-only layout with a notice "Use a larger screen to take actions" (money and decision actions disabled).

### B.2.2 Navigation (7 domains, 31 views)

| # | Domain | View | Path | Parent screen |
|---|---|---|---|---|
| 1 | Overview | Pilot North-Star | `/admin` | STF-01 |
| 2 | Overview | Analytics explorer | `/admin/analytics` | STF-09 |
| 3 | Matching and ops | Manual matching queue | `/admin/matching` | STF-03 (matches) |
| 4 | Matching and ops | Campaigns | `/admin/campaigns` | STF-02, STF-03 |
| 5 | Matching and ops | Deliverables and review SLA | `/admin/deliverables` | STF-07 |
| 6 | Matching and ops | Disputes and cancellations | `/admin/disputes` | STF-08 |
| 7 | Matching and ops | Shipping desk | `/admin/shipping` | new |
| 8 | Matching and ops | Brief Qualifier | `/admin/qualifier` | STF-15 |
| 9 | Users and safety | Creators | `/admin/creators` | STF-04 |
| 10 | Users and safety | Brands and workspaces | `/admin/brands` | STF-05 |
| 11 | Users and safety | Agencies | `/admin/agencies` | STF-10 (organizations) |
| 12 | Users and safety | Accounts | `/admin/accounts` | STF-10 |
| 13 | Users and safety | Trust and safety | `/admin/safety` | STF-11 |
| 14 | Users and safety | Under-18 blocklist | `/admin/compliance/minors` | new |
| 15 | Money | Ledger and reconciliation | `/admin/finance/ledger` | STF-06 |
| 16 | Money | Payments and milestones | `/admin/finance/payments` | STF-06 |
| 17 | Money | Budgets and managed funds | `/admin/finance/budgets` | new |
| 18 | Money | Invoices | `/admin/finance/invoices` | STF-06 |
| 19 | Money | Payouts and approvals | `/admin/finance/payouts` | STF-06 (manual payouts) |
| 20 | Money | Chargebacks and webhooks | `/admin/finance/stripe` | STF-06 |
| 21 | Comms and support | Messages and broadcasts | `/admin/messages` | STF-20 |
| 22 | Comms and support | Support desk | `/admin/support` | STF-12 |
| 23 | Comms and support | Help Center CMS | `/admin/help-cms` | STF-17 |
| 24 | Community and growth | Community moderation | `/admin/community` | STF-14 |
| 25 | Community and growth | Challenges and Dyna Stars | `/admin/growth` | STF-13 |
| 26 | Community and growth | Academy and Shop | `/admin/shop` | STF-16 |
| 27 | System | Configuration and feature flags | `/admin/config` | STF-21 |
| 28 | System | Staff accounts | `/admin/staff` | STF-18 |
| 29 | System | Audit log | `/admin/audit-log` | STF-19 |
| 30 | System | AI request review | `/admin/ai-review` | 20.13, 22.10 |
| 31 | System | Content and translations | `/admin/content` | new (parent 25.8) |

The avatar menu holds: My account (password, 2FA, recovery codes, sessions), Policies, Keyboard shortcuts, Sign out.

### B.2.3 Route redirects

`/a/overview` → `/admin`; `/a/campaigns` → `/admin/campaigns`; `/a/campaign/:id` → `/admin/campaigns/:id`; `/a/creators` → `/admin/creators`; `/a/brands` → `/admin/brands`; `/a/payments` → `/admin/finance/payments`; `/a/deliverables` → `/admin/deliverables`; `/a/disputes` → `/admin/disputes`; `/a/analytics` → `/admin/analytics`; `/a/accounts` → `/admin/accounts`; `/a/trust` → `/admin/safety`; `/a/support` → `/admin/support`; `/a/growth` → `/admin/growth`; `/a/community` → `/admin/community`; `/a/qualifier` → `/admin/qualifier`; `/a/shop` → `/admin/shop`; `/a/help` → `/admin/help-cms`; `/a/staff` → `/admin/staff`; `/a/audit` → `/admin/audit-log`; `/a/messages` → `/admin/messages`; `/a/config` → `/admin/config`. All `301`.

### B.2.4 Omnibox

Opens with `Cmd/Ctrl + K`, debounced 300 ms, results grouped by type, keyboard navigable, scoped to the user's permissions (AM: own scope only). Recognised patterns are checked in this order:

| Order | Pattern | Type |
|---|---|---|
| 1 | `^DYN-\d{4}-\d{6}$` | Invoice number |
| 2 | `^DYN-\d{4,}$` | Support ticket |
| 3 | UUID | Any record by ID (user, workspace, campaign, job, flag, payout) |
| 4 | Email address | User (exact match on normalised email) |
| 5 | `^(pi\|ch\|re\|tr\|po\|acct\|dp)_[A-Za-z0-9]+$` | Stripe object (Finance and Super admin only) |
| 6 | Carrier tracking number (8 to 40 alphanumerics, no spaces) and a match in `shipping_tasks` | Shipping task |
| 7 | Free text | Display name, legal name (staff with access), workspace name, campaign title, agency name |

Searching never reveals masked fields; matching on a masked field (for example a phone number) returns the record without showing the field.

### B.2.5 Live SLA pills

| Pill | Count shown | Colour rule | Click |
|---|---|---|---|
| Matching | Queue items waiting; red if any item waits more than 24 h, or any managed match is past 36 h | Green 0, gold under threshold, red over | `/admin/matching` |
| Reviews | Submissions past the brand review window | Red if any | `/admin/deliverables?tab=review-sla` |
| Safety | Open T&S cases; red if any CRITICAL | | `/admin/safety` |
| Support | Tickets with under 4 h to first-reply SLA, plus breached | Peach under 4 h, red if breached | `/admin/support` |
| Approvals | Money actions awaiting second approval (Finance and Super admin only) | Red if any older than 24 h | `/admin/finance/payouts?tab=approvals` |
| Ledger | Reconciliation discrepancy count (Finance and Super admin only) | Green 0, red otherwise | `/admin/finance/ledger` |

Counts refresh through a server-sent events stream every 30 seconds and on change.

### B.2.6 Universal UX conventions

| ID | Convention |
|---|---|
| BKO-030 | **Deep links everywhere.** Every user, workspace, agency, campaign, job, invoice, payout, flag, case and ticket reference is a link to its canonical page. |
| BKO-031 | **Full money transparency for staff.** Staff money views show, side by side: payer total, brand fee (campaign-level), budget per creator, commission (rate and amount), usage-rights fee and mode (included or add-on), shipping quote and actual cost, creator net, Stripe fees (Finance), milestone states 1/3, 2/3, 3/3 with amounts and dates, and explicit "per creator" and "total" labels. Customer financial isolation rules (creators never see brand amounts beyond their own job; brands never see creator net) are unaffected. |
| BKO-032 | **Canonical status pills.** Same labels and colour families as the customer app (parent 25.4), always with text. |
| BKO-032a | **(v2.7, FD-25)** The staff console uses the customer design system: Plus Jakarta Sans 400–800 (self-hosted), Canopy glass cards, the same icons and status colour families. Charts use the group colours of B.6.5. |
| BKO-033 | **Confirmation dialogs.** Every money, destructive, enforcement or notification-sending action shows a confirmation dialog stating the target, the amount and currency where relevant, who will be notified, and the reason entered (parent UI-007). |
| BKO-034 | **Concurrency.** Detail views show "Being viewed by [name]" when another staff member has the same record open (presence over SSE). Decisions send `If-Match` with the record version; a stale version returns `409 version_conflict` and the UI reloads with "This changed while you were looking at it." |
| BKO-035 | **Copy rules.** Staff-written text that customers see (messages, templates, broadcasts, help articles) is checked against parent 25.6: no em dashes, no "escrow", never "simple". The editor flags violations before sending. |
| BKO-036 | **Creator names to customers.** Any staff action that generates customer-facing text about a creator uses the short name ("Inês C."), never the surname (parent ACL-003). Templates enforce this with a `{creator_short_name}` variable; `{creator_legal_name}` is not available in customer templates. |
| BKO-037 | **Empty, loading, error states.** Per parent UI-004 to UI-006. |
| BKO-038 | **Accessibility.** WCAG 2.1 AA, full keyboard operation, visible focus, status not by colour alone (parent 25.7). |
| BKO-039 | **Bulk actions** exist only where stated (creator review "request changes" with a template, ticket assignment, flag dismissal of obvious false positives). Money actions and matching decisions are never bulk. |

---

## B.3 Functional modules

### B.3.0 What the Dynamisia team can do: capability map (FD-32, v2.7)

The pilot is run by hand, so staff can see and manage everything below. Every action that changes something asks for a reason, is written to the audit log (BKO-005) and, when customers can see it, writes "Dynamisia team: [action]" into their Activity (BKO-104). SA = Super admin, OPS = Operations, FIN = Finance, SUP = Support, TS = Trust and safety, AM = Account manager (own workspaces).

| Area | What staff can do | Who | Where |
|---|---|---|---|
| **Campaigns** | See every campaign, its brief, applicants, matching decisions, jobs, money and timeline | All roles (AM own) | B.3.7 |
| | **Accept, return or reject a new campaign** before it goes live | SA, OPS | B.3.7a |
| | Edit a campaign or brief on the brand's behalf (with the brand's written OK, recorded) | SA, OPS | B.3.7 BKO-105 |
| | Extend deadlines, pause and resume, close slots, reassign the approver | SA, OPS | BKO-103 |
| | **Remove a campaign**: cancel before selection (full refund), cancel later through the cancellation case, unpublish (hide from creators) while keeping it, delete a draft, archive a completed campaign | SA, OPS (+ FIN for money) | BKO-103, BKO-105, B.3.9 |
| | Force a status change (with reason) | SA | BKO-103 |
| **Matching** | See all campaigns and all creators side by side, check requirements, invite on the brand's behalf, build managed shortlists, approve or decline applications and invitations, undo within 15 min | SA, OPS | B.3.2, B.3.2a |
| **Creators** | See every creator: profile, portfolio, private details (masked, reveal logged), record, earnings, activity | SA, OPS, SUP (no socials), TS | B.3.3 |
| | **Accept or not accept a creator** (approve, request changes, reject), flag, suspend, restrict, ban (SA) | SA, OPS, TS | B.3.3, B.3.11 |
| | Verify bank details, manage under-18 holds | FIN, TS | B.3.13, B.3.12 |
| **Brands and agencies** | See every workspace, team, campaigns, spend, budget mode, account manager; verify agencies; manage client links | SA, OPS, AM, FIN | B.3.4, B.3.5 |
| | Suspend a workspace, transfer ownership (with proof), change account manager | SA, OPS | B.3.4 |
| **Accounts** | Unlock, force password reset, resend verification, revoke sessions, handle data export and deletion requests, read-only "View as" | SA, OPS, SUP | B.3.6, BKO-007 |
| **Reviews and deliveries** | See every submission and its 72 h clock, pre-check (pass, return, block), extend the review window once, reassign the reviewer, **allow an extra revision round** (both sides agree), **reopen a review** after a mistaken decision (before release only), escalate to a resolution case | SA, OPS, TS | B.3.8, BKO-118 |
| **Disputes and cancellations** | Open, investigate, decide outcomes (revision, release, refund, split), two-person approval above the threshold | SA, OPS, FIN | B.3.9 |
| **Shipping** | Quote, ship, track, handle incidents and replacements; only role with addresses | SA, OPS (shipping) | B.3.10 |
| **Money** | Ledger, reconciliation, milestones, refunds, payouts, Pay out now, invoices, chargebacks, managed funds (Coming soon) | FIN, SA | B.3.13 |
| **Messages** | **Read every thread** (job, staff relay, workspace; reading is logged), join and reply as "Dynamisia team", whisper notes, relay questions before confirmation, send broadcasts | SA, OPS, SUP, TS | B.3.14 |
| **Support and help** | Ticket queue with the 24 h promise, canned replies, join threads, "View as", Help Center articles, **send tips and insights**, **nudge people who are stuck**, book a help call | SA, OPS, SUP | B.3.15, B.3.25 |
| **Usage and engagement** | See how each brand, agency and creator uses the platform and how brands work with creators | SA, OPS, AM | B.3.24 |
| **Analytics** | Today review, North-Star, 11 metric groups with charts, exports | All roles by their scope | B.6 |
| **Community and growth** | Moderate posts, pin announcements, run challenges, grant Dyna Stars, prepare Academy tracks (Coming soon), review Shop products (Coming soon) | SA, OPS | B.3.16 |
| **Safety** | Cases, masking events, reports, restrictions, bans, block list | TS, SA | B.3.11 |
| **Content and settings** | Edit every customer text and translation, feature flags, configuration, staff accounts, audit log, AI review | SA (OPS for content) | B.3.18 to B.3.23 |

### B.3.1 Pilot North-Star overview (`/admin`)

| ID | Requirement |
|---|---|
| BKO-040 | Landing page for every staff role. Three bands: (1) **Pilot Success Gate Tracker** (six cards, B.6.1) with value, target, trend over the last 4 weeks and a green/amber/red state; (2) **Work queues** with counts and links: creators waiting for review, applications and invitations waiting for staff, managed matches due (36 h warning), campaigns missing information, unfilled slots under 48 h to deadline, 2/3 funding overdue, delivery overdue, reviews past window, releases overdue (7 days), shipping tasks waiting, T&S cases, under-18 hits, tickets near SLA, approvals waiting, manual payouts waiting, Qualifier briefs waiting, Shop products waiting, chargebacks with deadlines; (3) **Marketplace KPI cards** (parent 20.2 list). |
| BKO-041 | Each card and queue respects role and scope (AM: own accounts only; Support and T&S: overview plus their metrics). A card the role can't read is hidden, not shown empty. |
| BKO-042 | Data freshness: queues are live; KPI cards are recomputed every 15 minutes and show "Updated [time]". |

### B.3.2 Manual matching workspace (`/admin/matching`)

Active while `feature_manual_matching_only = true`. When the flag is off, applications and invitations go straight to the brand (parent 8.5 to 8.7) and this view becomes a read-only monitor.

#### A. Unified priority queue

| ID | Requirement |
|---|---|
| BKO-050 | Four tabs with live counts: **Managed match requests** (campaigns with `visibility = 'managed'`, status Matching in progress, and open slots without a delivered shortlist); **Creator applications** (`applications.status = 'pending_staff_review'`, `origin = 'applied'`); **Brand invitations** (`campaign_invitations.status = 'pending_staff_review'`); **Replacement needed** (open slots whose job ended: declined, confirmation expired, cancelled, creator removed; with a CAN-005 48-hour badge when the replacement window applies). |
| BKO-051 | Default sort: campaign `deadline` ascending, then time waiting in queue descending. Each row shows: campaign title, brand short name, target niche pill, slots filled / needed, deadline (relative and absolute), hours waiting, origin, creator short name and status badge (Approved / Pending review). |
| BKO-052 | Filters: tab, niche, language, country, currency, deadline window, waiting time (over 12 h, over 24 h), AM, shipping required, recurring. Saved views per staff user. |
| BKO-053 | Items waiting more than 24 h (config `matching_queue_alert_hours`) send N-STF-20 to Operations and turn the Matching pill red. Managed matches follow MNG-002: internal alert at 36 h (N-STF-02 timing), breach at 48 h. |

#### B. Campaign context header

| ID | Requirement |
|---|---|
| BKO-054 | Shows: campaign title and ID, brand and agency (payer type), target niche (highlighted, the hard gate), objective, formats, platforms, languages and dialects, countries and city or radius, assets per creator (labelled "per creator"), video length, delivery format (raw, edited, both), budget per creator (labelled "per creator") and total (labelled "total"), usage rights and term, portfolio-use setting, usage-rights terms (each candidate's fee is on their card), shipping required badge, deadline and time zone, recurring schedule ("Cycle 1 of 6"), slots filled / needed, brand profile completeness shown as "[x] of 7" (main spec 6.1), Brief Qualifier result if any, and the full brief (expandable) with a warning badge when unresolved placeholders are found (`[`, `]`, "TBD", "lorem", "XX"; `[BR22]`). |
| BKO-055 | "Campaign not ready" banner when: the brief has placeholders, 1/3 is not funded (status Awaiting payment), or required fields are missing. Approvals stay possible, but the approve dialog repeats the warning and requires ticking "I've checked this campaign is ready". |

#### C. Deterministic candidate discovery (no visible score)

| ID | Requirement |
|---|---|
| BKO-056 | **Hard filters**, prefilled from the campaign and shown as removable chips except the locked ones: `target_niche` match, a listed equivalence, or a Dyna cross-niche recommendation the creator acted on (locked, FD-07, BKO-056a); languages (every required language); countries or city radius; formats (at least one required format); `profile_status` in (`approved`) by default, with a toggle to include `pending_review` (shown, but not approvable, BKO-064); `availability` in (`available`, `limited`); portfolio-use compatibility (RGT-005, locked); usage rights: the creator offers every right the campaign asks for at that term or longer (FD-16, locked); payout readiness (shown as a badge, not a filter, because payout gates confirmation, not approval); capacity `active_jobs_count < max_concurrent_jobs` (config default 3); not suspended, not rejected, not under an active T&S restriction; not on an under-18 hold. |
| BKO-056a | **Dyna cross-niche path (FD-07).** When `feature_dyna_cross_niche` is on, Dyna can recommend an open campaign outside a creator's niche in their "For you" feed, based only on the creator's own inputs (portfolio tags, capabilities, past job formats, stated experience), with a visible "Why you're seeing this" line. Each shown recommendation is stored (`recommendations`: creator, campaign, rule, shown_at, acted_at). If the creator applies from it, the niche filter is lifted for that creator and campaign only (brand and staff invitations stay within the niche rule; recommended campaigns appear in the creator's "For you" card and in Opportunities tagged "Recommended for you by Dyna"): the candidate card shows a purple "Dyna cross-niche" badge with the recommendation reason, and staff can approve with reason code `dyna_cross_niche`. Dyna never approves, never matches and never scores people (PRN-03); staff decide. Without a stored and acted-on recommendation, a niche mismatch can't be approved (`409 hard_filter_failed`). |
| BKO-057 | **No numeric score on any surface** while the flag is on. Cards show facts only: photo, display name and legal name (staff), country and city, approval badge, niches, formats, languages and dialects, turnaround, starting fee converted to campaign currency, **usage-rights terms and the fee for this campaign** (rights offered, longest term per right, fee per right, mode: "EUR 100, added on top" or "included"; FD-10, FD-16), language and display currency, availability, capacity ("1 of 3 active jobs"), payout readiness, skill level, portfolio quality tier (staff-assigned), platform record (completed jobs, first-version approval %, on-time %), private socials summary ("IG 14.2k · TikTok 38.5k · YouTube 4.1k", only for roles with row 6 access, after reveal), safety status (green "No open cases" or red "N open cases"), last active date. |
| BKO-058 | The parent 9.2 score is computed in the background and stored on the decision (`match_breakdown` snapshot) for later comparison with staff choices. It is never displayed while the flag is on. |
| BKO-059 | Sort options: newest approved, on-time %, first-version approval %, turnaround, starting fee, last active. Default: on-time % descending, then completed jobs. |
| BKO-060 | Side-by-side comparison of up to 4 candidates, with the same fields in aligned rows. |
| BKO-061 | Candidates who already applied, were invited, declined this campaign or hold a job on it are labelled and cannot be added twice. |

#### D. Creator inspector drawer

Opens over the queue without losing scroll or filters. Tabs:

1. **Portfolio and onboarding assignment**: video player (watermarked previews), featured samples, all samples with tags, onboarding assignment video, feedback and tags (parent 8.4).
2. **Private socials and demographics**: listed social accounts and website, staff-recorded follower counts with `verified_by_staff` and date, opt-in age range and gender (roles with row 7 access). Reveal required.
3. **Job history and brand feedback**: past jobs with status, revision rounds used, on-time, first-version result, private brand feedback (parent REV-011), disputes.
4. **Trust and safety and staff notes**: open and past cases (masked for non-T&S), reports, restrictions, internal staff notes with author and time, add note.

#### E. Staff decisions

| ID | Requirement |
|---|---|
| BKO-062 | **Approve** (`POST /admin/api/matching/decisions`, `decision = 'approve'`): requires `reason_code` (`niche_portfolio_fit`, `language_market_match`, `strong_delivery_history`, `brand_specific_request`, `format_specialist`, `dyna_cross_niche`, `other`) and `audit_reason`; `other` requires a reason of at least 20 characters. Writes a `matching_decisions` row and a learning record (parent MNG-003, source `matching`), and snapshots the creator's usage-rights fee for this campaign (amount, mode, currency; FD-10) on the application or shortlist item. |
| BKO-063 | Effects by origin. **applied**: application `pending_staff_review` → `new`; `fit_label` set from config `approved_match_fit_label` (default "Matched by Dynamisia", v2.7 FD-31: a badge, not a score) and snapshotted; the brand sees the application with the fit label; N-BRD-01. **invited**: invitation `pending_staff_review` → `pending` (5-day expiry starts now, INV-002); creator receives N-CRT-05. **managed**: Operations adds the creator to the campaign's managed shortlist with the reason text shown to the brand (MNG-002); adding the creator is the staff approval for this origin: BKO-064 checks run and the usage-rights fee is converted and locked on the shortlist item (B.4.1); when at least 3 creators are added (config `managed_shortlist_min`, default 3) staff click "Deliver shortlist": the shortlist becomes visible to the brand as "Recommended by Dynamisia (Matched by Dynamisia)" and N-BRD-07 is sent; staff invitations go to each shortlisted creator on the brand's behalf (N-CRT-05, `by_staff = true`). **replacement**: same as managed, plus the CAN-005 countdown is shown on the item. |
| BKO-064 | Approval is blocked (`409 creator_not_reviewed`) when the creator's profile is `pending_review` (FD-21); the drawer offers "Review profile now" which opens B.3.3 in place. Blocked also when the creator has no usage-rights rate for a right this campaign needs ("Rights fee to agree"), when their fee is included in the budget and is equal to or more than the budget (`409 usage_rights_exceeds_budget`, B.4.1), or is suspended, restricted, rejected, on an under-18 hold, failing a locked hard filter, or at capacity. Consistent with main CRA-004: in the pilot, brands see only Approved creators in Find creators, and "Select for [campaign]" on a profile becomes "Invite" (staff gate), so a brand never selects a pending-review creator. |
| BKO-065 | **Decline**: requires `reason_code` (`niche_mismatch`, `language_mismatch`, `location_mismatch`, `portfolio_quality_gap`, `capacity_full`, `availability`, `brief_requirements_not_met`, `safety_hold`, `duplicate`, `other`) and `audit_reason`. Application → `staff_declined` (creator sees "Not selected" with the neutral copy below, N-CRT-25); invitation → `staff_declined` (brand sees "Not sent after Dynamisia review" with a neutral reason category, N-BRD-18; creator is never told). `safety_hold` shows the creator the same neutral copy as any other reason. |
| BKO-066 | Neutral customer copy (no em dashes, no blame): creator: "Thanks for applying to [campaign]. This brief isn't the right fit this time. Keep an eye on new briefs that match your profile." Brand: "We didn't send this invitation. [Creator short name] isn't the right fit for this brief right now. Our team can suggest other creators." with a "Request a managed match" link. |
| BKO-067 | **Thread lock** (`[D48]`, XC-28): the job thread stays `is_locked = true` until the brand has selected the creator **and** the creator has confirmed (job status Awaiting funding). Before that, the brand and the creator can each use "Ask Dynamisia", which creates a staff-mediated thread (`threads.kind = 'staff_relay'`); staff relay questions and answers manually; the masking service applies to both sides. **Customer screens (v2.5):** buttons on the opportunity detail, the creator's application and invitation, applicant cards, the managed shortlist and the Creators tab; thread title "Dynamisia · [campaign] · [creator short name]" with a Dynamisia badge; first reply within 24 hours; read-only after confirmation (main MSG-009). |
| BKO-068 | Undo: a decision can be reversed by Operations within 15 minutes if the brand or creator hasn't acted on it yet (application not opened, invitation not opened); the reversal is audit-logged and, if a notification was already sent, a correction notification is sent. After 15 minutes or after the other side acted, reversal is not possible; staff contact the party instead. |
| BKO-069 | Every decision shows who decided and when in the campaign timeline (staff only) and feeds the "Median time to staff match" metric. |

### B.3.2a Matching board: all campaigns and all creators (`/admin/matching/board`, FD-31, v2.7)

The pilot is matched by the Dynamisia team, not by a score. The board shows every open campaign and every creator side by side so staff can match by hand. It sits next to the Manual matching queue (B.3.2): the queue handles items that are waiting (applications, invitations, managed requests); the board is where staff look for the right creators for any campaign, or the right campaigns for any creator.

**Layout.** Left: campaigns. Right: creators. Pick a campaign and the creator list re-sorts against that campaign's requirements; pick a creator and the campaign list shows which campaigns that creator qualifies for. Both lists use the status colours and the group colours of the staff console (brands blue, creators pink).

**Campaign requirements (what a creator must meet).** Each campaign carries a requirement list built from the brand's wizard answers and the platform rules. Each requirement is either **Must have** (blocks approval if not met) or **Nice to have** (only used to sort).

| # | Requirement | Comes from | Default | How it is checked |
|---|---|---|---|---|
| R1 | Profile approved by Dynamisia | Platform rule | Must have, locked | `profile_status = approved` (BKO-064) |
| R2 | 18 or older confirmed | Platform rule | Must have, locked | 18+ confirmation on the profile; no under-18 hold |
| R3 | Target niche | Wizard step 2 | Must have, locked | Same niche, a Super-admin equivalence, or a Dyna cross-niche path (BKO-056, FD-07) |
| R4 | Language(s) and level | Wizard (language requirement) | Must have | Creator speaks every required language at the required level; dialect if asked |
| R5 | Location | Wizard (location requirement) | Must have when set | Country, city or radius |
| R6 | Content format(s) | Wizard (content format) | Must have | Creator lists at least one required format; all if the brand ticked "all formats" |
| R7 | Delivery type | Wizard (raw, edited, both) | Must have | Raw footage and/or editing offered |
| R8 | Required creator capabilities | Wizard (required capabilities) | Must have for each ticked item | SaaS or app demo experience, physical product experience, voiceover, talking head, on-camera, equipment level |
| R9 | Product shipping | Wizard (shipping required) | Must have when shipping | Shipping address on file in an allowed country (staff can see it; brands never do) |
| R10 | Usage rights | Wizard (rights and term) | Must have | Creator offers every right asked, at the term asked, with a rate (no "Rights fee to agree") |
| R11 | Budget | Wizard (budget per creator) | Must have | Budget is at or above the creator's starting fee (converted); in included mode the rights fee is below the budget |
| R12 | Turnaround | Wizard (deadline) | Must have | Creator's turnaround fits before the deadline |
| R13 | Availability and capacity | Creator profile | Must have | Available, below capacity, not on hold |
| R14 | Payout ready | Platform rule | Must have | Stripe payouts active or verified bank details |
| R15 | Demographic preference | Wizard (optional demographics) | Nice to have only | Only creators who opted in are counted; values are visible to staff only, never to brands (PRV-006) |
| R16 | Portfolio in the same format or niche | Platform | Nice to have | At least one sample tagged with the format or niche |
| R17 | Delivery record | Platform | Nice to have | On-time %, first-version approval %, completed jobs |

| ID | Requirement |
|---|---|
| BKO-300 | The board lists **all** open campaigns (Open for applications, Matching in progress, Creator shortlisted, plus replacement slots) and **all** creators (any profile status), with search and the filters of BKO-052 plus creator filters: profile status, country, language, niche, format, capability, availability, payout ready. |
| BKO-301 | Selecting a campaign shows its requirement checklist (R1 to R17) at the top, with the brand's answer for each, and marks each as Must have or Nice to have. |
| BKO-302 | For the selected campaign, every creator row shows one tick, cross or "unknown" per requirement, a count "Meets 12 of 12 must-haves", and the missing items in words ("Missing: Portuguese, product shipping address"). Default filter: "Meets every must-have". A second tab shows "Close matches" (missing 1 or 2 must-haves) so staff can ask a creator to complete their profile. |
| BKO-303 | Sort for qualified creators: nice-to-haves met (R15 to R17), then on-time %, then first-version approval %, then last active. No score is calculated for display or shown. |
| BKO-304 | Selecting a creator shows the campaigns they qualify for, with the same tick view per campaign. |
| BKO-305 | From the board staff can: **Invite on the brand's behalf**, **Add to managed shortlist**, **Approve a pending application**, or **Message the creator** (ask to complete a missing item). Every action asks for a reason code and is audit-logged (BKO-062, BKO-005). |
| BKO-306 | A creator who fails a **locked** must-have (R1, R2, R3) cannot be approved by anyone (`409 hard_filter_failed`). A creator who fails another must-have can be approved only if the brand agrees to relax that requirement: staff record "Brand agreed to relax [requirement]" with the brand contact and date; the requirement on the campaign is updated and shown in the campaign timeline. |
| BKO-307 | Requirement checks are computed from live profile and campaign data at the moment of viewing and snapshotted on the decision (`hard_filters_snapshot`, `requirements_snapshot`). |
| BKO-308 | Demographic values (R15) are shown to staff with the label "Opted in by the creator · never shown to brands". |
| BKO-309 | Shipping addresses are never shown on the board; R9 shows only "Address on file · country". Staff with address access open it from the Shipping desk (B.3.10). |
| BKO-310 | After approval the brand sees the creator with the badge "Matched by Dynamisia" (config `approved_match_fit_label`), and the creator sees "Requirements you meet" ticks on the brief. No percentage or score appears anywhere. |
| BKO-311 | The board feeds the metrics of group 3 (Matching and supply): eligible creators per open slot, niches with no eligible creator, language and country coverage gaps, staff decisions per day, time to staff match. |

### B.3.3 Creator verification and directory (`/admin/creators`)

| ID | Requirement |
|---|---|
| BKO-070 | Queues: Pending review (sorted by oldest first; target 7 days from onboarding assignment submission, CRA-003; pending creators selected by a brand under DEC-09 jump to the top with a 48 h target and N-STF-13), Changes requested, Approved, Rejected, Suspended, Missing payout method, Selected while pending. Filters: country, language, niche, format, level, quality tier, payout status, flags, created date, last active. |
| BKO-071 | **Verification checklist** (all must be ticked to approve): (1) required profile fields complete: display name, legal first name and surname, photo, bio of 40+ characters, country and city, languages, 1 to 5 niches, formats, turnaround, starting fee, availability, portfolio-use choice; (2) at least 1 portfolio sample reviewed (3 recommended; CRP-001 completion counts 3); (3) social accounts listed: at least one, every account held on supported platforms (Instagram, TikTok, YouTube, LinkedIn, Snapchat, X, Facebook, Pinterest, other), plus website if any; staff open each link, can record `follower_count` and tick `verified_by_staff`; (4) 18+ confirmation present and no contrary signal (BKO-125); (5) identity plausibility (photo, name and socials consistent; no duplicate account by email, phone or payout details); (6) onboarding assignment reviewed if submitted (optional, `[D24]`). Payout readiness is displayed but is not an approval requirement (GLB-002). |
| BKO-072 | Actions: **Approve** (N-CRT-02), **Request changes** with checklist items and a required message (N-CRT-03), **Reject** with reason (insufficient samples, quality, policy, duplicate, under 18, other) (N-CRT-04), **Flag** (internal), **Suspend** (N-CRT-04; N-TS-03 when the reason is safety) and **Reinstate** (N-CRT-02), set **portfolio quality tier** (standard, strong, outstanding), **adjust level** with reason, **adjust Dyna Stars** with reason (`star_entries`, BR-10), **add note**, **View as**. |
| BKO-073 | Rejecting with reason "under 18" also creates an under-18 blocklist entry (B.3.12) and closes the account per BKO-127. |
| BKO-074 | Creator detail page: profile (with masked private fields), checklist history, status history, jobs, applications, invitations, wallet summary (states and amounts), payout status (Stripe status or manual bank status, masked), private feedback received, Stars history, community standing, reports and T&S cases, notes, audit trail filtered to this creator. **(v2.7, FD-29)** Adds a performance panel: selection rate, on-time rate, first-version approval rate, revision rate, real average turnaround, profile views by brands, times shortlisted (catalogue M-237 to M-241, M-276 to M-278), last 12 months, with "small sample" under 5 jobs. |

### B.3.4 Brands, workspaces and managed funds (`/admin/brands`)

| ID | Requirement |
|---|---|
| BKO-080 | Columns: workspace name, country, billing currency, ownership (brand-owned, agency-managed, claim pending), budget mode (`pay_per_campaign`, `admin_managed_fund`), account manager, brand profile completeness, active campaigns, lifetime spend (per currency), unpaid or in-flight milestones, flags, status. |
| BKO-081 | Detail: profile, members and roles, Owners (1 or 2), agencies and delegations, campaigns, payments, invoices, managed-fund balance, Qualifier briefs, workspace thread, notes, audit trail. Actions: flag, suspend workspace (all campaigns paused, members see a banner, money on hold per BR-07), assign or reassign AM (in-app notice to the new AM), add note, View as (an Owner). |
| BKO-082 | **Budget mode** toggle (`[D38, D52]`), only while `feature_managed_funds = true` (XC-40): deposits are held in Stripe, earmarked per workspace in the ledger and never used for operations (FD-13); switching to `admin_managed_fund` requires an AM assigned and a signed agreement file attached (`managed_fund_agreements`); switching back requires a zero unallocated balance or a refund of it. |
| BKO-083 | **Record a deposit** (Finance, `POST /admin/api/workspaces/:id/fund-deposits`): amount, currency (must equal the workspace billing currency), method (Stripe invoice paid, bank transfer), Stripe invoice or payment ID, or bank reference and proof file (required for bank transfers), received date. Creates the ledger entry group (B.4.4 template T-10) and a receipt (N-PAY-09). Deposits above the two-person threshold need a second approver before the balance becomes available. |
| BKO-084 | **Allocate to a campaign** (Finance or the workspace's AM): amount up to `available_unallocated_minor`; creates an allocation row and ledger template T-11. Required for recurring campaigns with more than 10 cycles (`[D15]`, XC-64). Allocations can be reduced back to unallocated if not yet drawn. |
| BKO-085 | **Drawing from the fund.** Milestone funding for a campaign with an allocation draws from it instead of charging a card, but still needs the payer's confirmation in the app ("Use EUR 100 from your Dynamisia fund"), keeping BR-08. A payer MAY record a **standing instruction** (in the customer app, Owner only) allowing draws for one allocation without a click each time; the instruction is stored with its wording version and can be revoked anytime. Staff can never draw without one of these two. |
| BKO-086 | **Low balance.** When an allocation cannot cover the next due milestone or cycle (checked by BKO-JOB-005), the AM and payer get N-STF-21 and N-PAY-01. |
| BKO-087 | **Refund of unused balance** (Finance): on request or when the workspace leaves managed-fund mode; refund to the original payment method or by bank transfer with proof; two-person rule above threshold; ledger template T-12. |
| BKO-088 | **Emergency ownership transfer** (Super admin, Operations proposes): when every Owner is unreachable for 14 days (documented attempts by email and phone over at least 14 days, attached), a Super admin can make another verified member an Owner. All members get N-WSP-03; former Owners get N-WSP-06 with how to contest within 30 days. |

### B.3.5 Agencies (`/admin/agencies`)

| ID | Requirement |
|---|---|
| BKO-090 | Expandable tree: agency organization → agency members (admin, payer, member) → client workspaces (agency-managed or brand-owned connected), each with role ceiling, delegation status, payer type per campaign. |
| BKO-091 | Shows agency-paid totals per currency, open milestones by client, and verifies `payer_type = 'agency'` campaigns are funded only from agency payments (`[G3]`); a mismatch raises a reconciliation check failure (B.4.7 check R-07). |
| BKO-092 | Actions (Operations, Super admin): verify agency, flag, suspend (agency members lose access to all clients; brand-owned workspaces keep running; agency-paid campaigns go on hold until a payer is resolved), resolve delegation disputes (revoke or restore a delegation with reason; BR-12 applies), assign AM to the agency. |

### B.3.6 Accounts (`/admin/accounts`)

| ID | Requirement |
|---|---|
| BKO-095 | Search any user by email, name or ID. Shows account type, status, verification, 2FA status, sessions and devices, memberships, agency membership, creator profile link, last login, lockouts, email suppression status. |
| BKO-096 | Actions: resend verification, unlock, force password reset (sets `must_change_password`), revoke all sessions, require 2FA re-enrolment, disable or reactivate the account (Super admin), lift an email suppression (Support), start View as. Each sends the matching N-ACC notification. |
| BKO-097 | **Data subject requests** (parent PRV-004): Support opens a request from a ticket (type: access, export, correction, deletion, restriction, objection); a Super admin executes deletion or restriction after checking blockers (unpaid jobs, open disputes, legal holds; parent E2E-20); due date 30 days, tracked in `data_subject_requests` with reminders at 7 and 2 days before due. Deletion pseudonymises the user in audit events (actor shown as "Deleted user [hash]") rather than deleting events. |

### B.3.7 Campaign operations (`/admin/campaigns`)

| ID | Requirement |
|---|---|
| BKO-100 | Columns: campaign ID and title, brand and agency, payer type, target niche, schedule ("One-time" or "Cycle X of Y"), slots filled / total, budget per creator and total (labelled), currency, status, deadline, AM, risk badges. |
| BKO-101 | **Risk badges** (computed every 15 minutes, each with a tooltip and a link to the fix): Missing information; Brief placeholder detected (`[BR22]`); Awaiting payment more than 48 h; No applicants after 5 days; Unfilled slots under 48 h to deadline; 2/3 unfunded more than 24 h after confirmation; Delivery overdue; Review window breached (`[D50]`); Revision overdue; Release overdue (7 days); Shipping quote missing 24 h after confirmation; Not shipped 2 days after 2/3 funded; Final 1/3 not funded 48 h after submission; Media check warning (duration or orientation mismatch, `[BR33]`); Dispute open; Cycle funding due in 3 days with insufficient managed-fund balance. |
| BKO-102 | Campaign page: everything the brand sees (read-only), plus all applicants and candidates considered, matching decisions, per-creator job rows with status and next action, milestones with Stripe IDs (Finance), internal notes, a complete timeline including staff and system actions, workspace thread link. |
| BKO-103 | **Interventions**: extend the deadline of the campaign or of one job (both sides notified: N-BRD-17, N-CRT-27; JOB-005 rules still apply automatically); pause and resume (stops timers; banner to both sides); close open slots (SLT-003, automatic M1 refund, N-PAY-08); reassign the brand-side approver (choose from the workspace's Owners, Managers or Reviewers in scope); invite creators on the brand's behalf (through B.3.2, `POST /matching/decisions` BKO-API-004, SA and OPS); manual match (create a job for a creator who agreed in writing, with the creator's confirmation still required in the app; `POST /jobs/:id/interventions` BKO-API-050 action `manual_match`, SA and OPS only; Account managers can't manual match); join the thread; force a status transition (Super admin only, reason required, parent 23 rule); cancel the campaign before any selection (DEC-03: full refund including the brand fee, automatic) or after selection (Operations starts; Finance confirms money outcomes per CAN-003). |
| BKO-104 | Every intervention visible to customers writes "Dynamisia team: [action]" into their Activity (BKO-006c). |
| BKO-105 | **(v2.7, FD-32) More campaign actions.** *Edit on the brand's behalf*: staff can correct any brief or campaign field before selection with the brand's written agreement recorded (contact and date); after selection only with both sides agreeing (brief update rule N-CRT-10). *Unpublish*: hides an open campaign from creators without cancelling it (applications stay, timers pause, brand notified). *Delete draft*: removes a draft that was never published. *Archive*: moves a completed or cancelled campaign out of default lists; all records stay. Removing a campaign that holds money always goes through cancellation (DEC-03, B.3.9) so refunds are correct. |

### B.3.7a Campaign review before it goes live (FD-33, v2.7)

| ID | Requirement |
|---|---|
| BKO-106 | While `feature_campaign_review` = true (pilot default), a campaign that is published and has its 1/3 funded moves to **Pending Dynamisia review** (gold status) instead of Open for applications or Matching in progress. The brand sees "Dynamisia is checking your campaign. We reply within 24 hours." |
| BKO-107 | Review queue tab "New campaigns" in Campaign operations, sorted by time waiting. The review page shows the brief, requirement checklist (B.3.2a), budget versus creator fees, usage rights, shipping, supply check ("12 creators meet every must-have") and the risk badges. |
| BKO-108 | Decisions, each with a reason code and a message to the brand: **Accept** (goes live: Open for applications or Matching in progress, N-BRD); **Return to the brand with notes** (back to Draft, 1/3 stays held, the brand edits and republishes; reason codes: missing information, unclear brief, unsupported claim, budget below creator fees, no creators for this niche yet, other); **Reject** (Cancelled, full refund of 1/3 and the brand fee, PAY-040; reason codes: not a fit for Dynamisia, policy, safety, other). |
| BKO-109 | SLA: first decision within 24 h (pill "Campaigns" turns gold at 12 h, red at 24 h). The time feeds M-511 and M-512. |


### B.3.8 Deliverables, approval and review SLA (`/admin/deliverables`)

| ID | Requirement |
|---|---|
| BKO-110 | **Tab "Pre-check and flagged"**: submissions in workspaces using Dynamisia pre-check (REV-003), plus any submission flagged by malware scan, media check warnings, reports, or a creator marking a comment "Outside the brief" (REV-007). Actions: Pass to brand, Return to creator with notes, Block (policy; T&S or Operations), add note. Preview and download for moderation only, logged (parent 20.7). |
| BKO-111 | **Tab "Review SLA"**: every submission in review with a live countdown `review_due_at - now()`. Review window **72 h** (`brand_approval_window_hours`, FD-11), counted from submission, for one-time and recurring campaigns. Columns also show whether the final third (and add-on usage-rights fee) is funded, because approval can't happen without it (BKO-115). Reminders to the brand at 48 h and 24 h before the end (N-BRD-05). |
| BKO-112 | When the window ends without a decision, `approval_expiry_action` runs: `escalate_to_admin` (default, locked for the pilot) creates a high-priority staff task and sends N-STF-05; Operations follows up with the brand until a decision is made (DEC-04). `send_reminder_only` sends N-BRD-05 every 24 h and still creates the task after 72 h more. **A timeout never approves and never moves money.** |
| BKO-113 | Staff actions on an expired review: contact the brand (workspace thread template), reassign the reviewer, extend the window once by up to 72 h with reason, or open a resolution case if the brand stays silent 7 days (dispute rules, B.3.9). Staff never approve for the brand, except as a dispute outcome. |
| BKO-114 | **Media checks** (`[BR33]`): every video is probed (FFmpeg on Cloud Run) for duration, resolution, aspect ratio, codec, frame rate and audio; mismatches with the brief (duration off by more than 20%, orientation, no audio for talking-head) warn brand and staff but never block (DLV-003). |
| BKO-115 | **Approval releases the money (FD-01).** (a) When a creator submits, the payer is asked to fund the final third, plus the add-on usage-rights fee and any shipping difference (N-PAY-04, amended). (b) The Approve button is enabled for every brand role allowed to approve (parent 3.6) only when 3/3 (and add-ons) are funded; otherwise it reads "Waiting for the final 1/3" and the payer sees "Add the final 1/3 to approve". (c) A payer who is also the approver gets one combined dialog: "Add the final 1/3 ([amount]) and approve. Approving releases [creator net] to [creator short name] now." (d) Approving the whole job (all assets) creates the release in the same transaction (ledger T-05), starts the Stripe transfer (T-06) or moves a manual-payout creator's payout to "Ready for manual payout", and notifies the creator (N-CRT-11 and N-CRT-13 together). (e) Partial approval (REV-005) makes the approved assets downloadable but releases nothing until every asset is approved. (f) Release is blocked if any milestone is On hold or Disputed (BR-07), and if the reconciliation block is active (BKO-152); then the approval is recorded and the release runs automatically as soon as the block clears, with the creator told "Approved. Payment is on its way." |
| BKO-116 | **Final third not funded during review**: reminders to the payer at 24 h and 48 h after submission (N-PAY-05, amended); at 48 h a staff task for Operations (N-STF-09, amended). The 72 h review clock keeps running; an escalation at 72 h names both causes ("no decision" and "final 1/3 missing"). |
| BKO-118 | **(v2.7, FD-32) Manage whether a review can happen.** Staff can: allow one extra revision round beyond the included rounds when both sides agree (recorded); reopen a review after a mistaken approval or rejection, only before money is released, with both sides told; mark a submission "Not ready for review" (missing files) so the 72 h clock does not start until the creator re-submits. |
| BKO-117 | **Staff view of approval**: the job page shows the approval and the release as one event ("Approved by [name] at [time]. Released [net] at [time], Stripe transfer [id]") and the transfer status afterwards (pending, paid, failed). A failed transfer leaves the job Approved with release "Failed", alerts Finance (N-STF-10) and the creator (N-CRT-14). |

### B.3.9 Disputes, cancellations and rejection cases (`/admin/disputes`)

Disputes are a **pre-release** process handled end to end by Dynamisia (FD-02).

| ID | Requirement |
|---|---|
| BKO-120 | **When a dispute can be opened**: by the brand (Owner, Manager, payer) or the creator, from the job page, at any time **before approval**. After approval the payment has been released and the job can't be disputed on the platform; later problems go to Support (and card chargebacks to Finance, B.3.13 F). Rejection with reason (REV-008) and cancellation requests without agreement within 72 h (CAN-002) open the same kind of case. |
| BKO-120a | **Freeze first**: opening a case puts every milestone of the job On hold (BR-07) in the same transaction, pauses the delivery, revision and review clocks, disables Approve, funding requests and cancellation actions for both sides, and notifies payer and creator (N-PAY-10, N-DSP-01). The job thread stays open; staff join automatically. |
| BKO-121 | **Queue** tabs: Disputes, Rejection cases, Cancellation requests, Contested, Awaiting Finance confirmation, Awaiting second approval. Columns: case ID, job, campaign, brand, creator short name, reason, status, age, assignee, next due (first response 24 h, proposal 5 working days, DSP-003), amount held. |
| BKO-121a | **Evidence inspector** (split screen): locked brief at selection, usage-rights agreement (including the locked usage-rights fee and mode); full job thread (masked for non-T&S, with masking indicators); every submission version with media metadata, timestamped comments and decisions; milestones, payments, holds; full timeline; both parties' statements and evidence; internal notes. PDF export (MSG-008). |
| BKO-122 | **Outcome builder** (Operations proposes): continue with extra time; mandate an extra revision round (new revision deadline); full release (job treated as approved); partial release (settlement); full refund; partial refund; cancel with the CAN-003 table; account action (T&S executes). The builder shows the money effect before sending. |
| BKO-123 | **Money rules**: (a) only money already held for the job can be paid or refunded (`held_minor` = funded, on-hold milestones plus funded add-ons); if a full release needs the final third, the builder asks the payer to fund it first (N-PAY-01) and the case waits; (b) settlement per SLT-005: commission = round half up of the settled production amount × the job's commission snapshot; usage-rights fee (add-on or included part) follows the outcome (paid with a full release, refunded otherwise unless staff set a share with reason); the database enforces `creator_gross + refund = held` exactly; (c) the brand fee is never part of a job outcome (DEC-03, CAN-005, SLT-004); (d) shipping already paid to a carrier is not refundable to the brand unless staff decide otherwise with reason. |
| BKO-124 | **Flow**: proposal → both parties notified (N-DSP-03), each can accept or contest once within 72 h → accepted or no reply: Finance confirms the money part (step-up) → at or above the two-person threshold, a second distinct admin approves → execution (Stripe transfer or refund, ledger T-07 or T-08), holds lifted, N-DSP-04. Contested: second reviewer (`dispute_lead` or Super admin, not the first handler, BKO-014) decides; final within the platform. |

### B.3.10 Shipping and logistics desk (`/admin/shipping`)

Brands never receive creator street addresses or phone numbers (`[D34]`, FD-03). Dynamisia fulfils every physical-product campaign. Dynamisia ships only after 2/3 is funded, and the shipping cost is paid with the 2/3 payment (FD-04).

| ID | Requirement |
|---|---|
| BKO-130 | **Task creation**: when a job on a campaign with `shipping_required = true` reaches Awaiting funding (creator confirmed; shipping address mandatory at confirmation, OPP-006), the system creates a `shipping_tasks` row in `quote_needed` and sends N-STF-16 to Operations. |
| BKO-130a | **Shipping quote before 2/3** (target within 24 h of confirmation, `shipping_quote_hours`): Operations enters carrier, service, estimated cost and currency (converted to the campaign currency at the live rate at quote time, rounded half up to whole minor units, if quoted in another currency), estimated transit days. Saving the quote moves the task to `quote_ready` and **only then** sends the payer the 2/3 request, which shows two lines: "2/3 creator funding [amount]" and "Product shipping by Dynamisia [amount]" (N-PAY-02, amended). Until the quote exists, the payer sees "Dynamisia is preparing your shipping quote" and the 2/3 clock (JOB-005) doesn't start. Quote late: N-STF-24 at 24 h. |
| BKO-131 | **Workspace view**: left pane, brand source: brand contact, pickup address or fulfilment instructions (`campaigns.shipping_notes`), product SKU or description, quantity, declared value, whether it must be returned. Right pane, creator destination (staff only, reveal required): legal first name and surname, phone (E.164), full street address, delivery notes. Every reveal logged (BKO-024). |
| BKO-132 | **Workflow**: (1) **Funded**: when the 2/3 payment (including shipping) succeeds, the task moves to `ready_to_ship`; (2) **Mark shipped** is possible only in `ready_to_ship` (no override): enter carrier, tracking number and URL, estimated delivery date, actual cost, label file (optional); status → `shipped`; N-CRT-21 to the creator; N-BRD-19 (shipped) to the brand with tracking link and no address; (3) **Delivered**: confirmed by staff or by the creator ("Mark as received"), first wins; N-BRD-19 (delivered), N-CRT-26; with `deadline_from_receipt = true`, the job deadline becomes the delivery date + `production_window_days` (N-CRT-27, N-BRD-17); (4) **Incident** (lost, damaged, returned, customs): status `incident`, job deadline paused, N-CRT-26 and N-BRD-19 (incident); a replacement shipment is charged to the brand (BKO-132a) unless Dynamisia caused the problem; the pause ends when the replacement ships and the deadline moves by the paused whole days, rounded up. |
| BKO-132a | **Actual cost vs quote** (FD-17): the brand always pays the real shipping cost. When the carrier's actual cost is known, the difference from the quote is added to the final-third payment as "Shipping adjustment" (or credited on it when lower), with a note to the brand. Replacement shipments (lost, damaged, returned) are quoted and charged to the brand the same way, unless Dynamisia caused the problem (then `shipping_cost_absorbed`). Ledger T-03, T-08, T-13, T-18. **Timing (v2.5):** Operations records the actual cost when the label is bought. Known before the final 1/3 is requested: an adjustment line on that payment (charge, or credit lowering it; a credit larger than the payment is refunded, T-08). Known after the final 1/3 is paid (late carrier invoice, replacement shipment): a separate "Shipping adjustment" payment request for a shortfall (N-PAY-01, milestone kind `shipping_adjustment`, ledger T-18) or an automatic refund for an overpayment (N-PAY-08, T-08). Shipping adjustments never block approval or the creator's release; an adjustment unpaid after 7 days creates a Finance task and flags the workspace. |
| BKO-133 | **Return shipments** (product must come back): a second task of type `return`, quoted and paid the same way with the final third; job completion isn't blocked by returns. |
| BKO-134 | **SLA**: a task still `ready_to_ship` 2 days after funding raises the campaign risk badge and N-STF-24. |
| BKO-135 | **Address visibility end**: reveals possible while the task is open and until 30 days after the job is Paid or Cancelled; afterwards Super admin only, with reason `legal_request` or `dispute_evidence`. |
| BKO-136 | Brand-facing API responses for jobs, shipping and creators MUST NOT contain address or phone keys at all for brand and agency principals. |

### B.3.11 Trust and safety (`/admin/safety`)

| ID | Requirement |
|---|---|
| BKO-140 | **Ingestion.** Every time the contact-masking service hides something (messages, proposals, application notes, delivery notes, invitation messages, staff-relay threads, community posts and replies, Shop listings, Studio notes, Dyna prompts; parent MSK-001), a `masking_events` row is written. User reports (RPT-001) and suspicious signals (parent 20.9: several accounts on one payment method or payout account, many applications in minutes, repeated off-platform attempts, country mismatch between IP, profile and payout) also create events. |
| BKO-141 | **Cases.** Events are grouped into one open `safety_cases` row per subject user (the sender, or the reported user). The first event opens the case; later events attach to it. A case links the subject and every counterparty involved (brand workspace and creator for job threads), with each person's active jobs and history. |
| BKO-142 | **Severity.** `low` for a single masking event; `medium` at 2 events in 7 days or any report; `high` at `masking_flag_threshold` events in `masking_flag_window_days` (defaults 3 in 7, MSK-003), or a harassment, fraud or minor report (RPT-002); `critical` when the subject's lifetime confirmed offence count is at least `flag_escalation_threshold` (default 3), or a suspected minor, or fraud with money involved. High and critical send N-STF-18 to T&S. |
| BKO-143 | **Case inspector**: unmasked original text with matched tokens highlighted (T&S and Super admin only, via reveal) beside the masked text the other party saw ("[contact hidden]", parent MSK-001); rule that matched; surface and link to the thread or post; both parties' offence counts, restrictions and open jobs; previous cases; notes. |
| BKO-144 | **Actions** (each logged, each notifies the subject with N-TS-03 except Dismiss): **Dismiss as false positive** (marks the events as not offences; the confirmed offence count is unchanged because only actioned cases count); **Formal warning** (cites the anti-circumvention clause BR-14); **Restrict messaging for 7 days** (configurable 1 to 30): no new threads, proposals, applications or community posts; active job threads stay open read-and-reply so work can finish; **Suspend** (account can sign in read-only; open applications closed; unreleased milestones on their jobs go On hold per BR-07 with N-PAY-10; manual payouts not yet Sent are held; Finance notified); **Propose permanent ban** (Super admin executes: login disabled, open applications and invitations cancelled, active jobs handed to Operations for cancellation or settlement under CAN-003/CAN-004, Finance notified). Reporters receive N-TS-01 on receipt and N-TS-02 on closure, without details of actions against the other person. |
| BKO-145 | **Offence count**: `confirmed_offence_count` on the user increments only when a case closes with Warning or stronger. It never decrements automatically; a Super admin can correct it with reason. |
| BKO-146 | **Hide content**: T&S or Operations can hide a message or post for policy reasons; content is kept for audit and shown as "Hidden by Dynamisia" (MSG-007, N-COM-04 for community). |

### B.3.12 Under-18 compliance blocklist (`/admin/compliance/minors`)

| ID | Requirement |
|---|---|
| BKO-125 | **Signals** that create a "suspected minor" review for T&S: a report with reason "minor"; a staff note from verification; an age statement in messages or applications detected by keyword rules (config); a rejected creator with reason "under 18". Operations can file a suspected-minor review from any creator page. |
| BKO-126 | During review the account is on **under-18 hold**: hidden from matching and opportunities, cannot apply, confirm, upload or message; active jobs paused; payer and brand see "This job is paused by Dynamisia" without the reason. |
| BKO-127 | **Confirmed minor**: account closed (not deleted while money or legal holds exist), active jobs cancelled with CAN-004 no-fault rules, funded money refunded to payers, any earned but unpaid amounts handled by Finance with the legal guardian route documented, and an under-18 blocklist entry created. |
| BKO-128 | **Blocklist entries** store only keyed hashes: `HMAC-SHA-256(pepper, normalised_value)` of email (lowercased, Gmail dots and plus-tags removed), phone (E.164), and each social handle (platform + lowercased handle without `@`). The pepper lives in Cloud KMS / Secret Manager and is never exported. Plain values are not stored in the blocklist. |
| BKO-129 | **Enforcement**: sign-up, email change, phone entry and social-account entry check the hashes. A hit returns the neutral sign-up refusal (no reason shown; `403` at the API), logs the attempt and sends N-STF-23 to T&S. Entries are retained until the stored date of birth range would make the person 18 plus 1 year, or 5 years if unknown, then deleted automatically (decided by FD-21; privacy-notice wording with main OPEN-09; lawful basis: legal obligation and legitimate interest in child protection). |

### B.3.13 Finance (`/admin/finance/*`)

#### A. Ledger and reconciliation (`/admin/finance/ledger`)

| ID | Requirement |
|---|---|
| BKO-150 | **Job ledger view**: per job, the decomposed amounts in minor units with labels: M1 1/3, M2 2/3, M3 3/3, usage-rights fee and mode, shipping lines, commission (rate snapshot and amount), creator net, states and dates; per campaign the brand fee line (once per campaign) and its state (deferred, recognised, refunded). Formulas in B.4.1. |
| BKO-151 | **Journal view**: every `ledger_entries` group with its lines, linked payment, milestone, release, refund, payout, deposit or shipping line, and the Stripe object (Finance). Filters: currency, account, date, workspace, job, template. Export CSV (logged). |
| BKO-152 | **Reconciliation banner** (top of every Finance page): runs the eight checks in B.4.7. When every check passes: "Reconciled: 0 discrepancies · all currencies balanced" in green, with the last run time. Otherwise red with the count and a link to the failing rows. Any failure sends N-STF-10 immediately (P0) and blocks Stripe transfers, manual payout recording and refunds until a Finance user marks each failing row resolved with a reason (resolution does not change the ledger; corrections are new entry groups). |
| BKO-153 | **Corrections**: the ledger is append-only. Corrections are reversing entry groups (template T-99) created by Finance with reason, linked to the original group, two-person approval above threshold. |

#### B. Payments and milestones (`/admin/finance/payments`)

| ID | Requirement |
|---|---|
| BKO-155 | Tables: payments (status, currency, payer, method, date), milestones by state (including On hold and Failed), final thirds not funded during review (approval waiting), releases blocked or failed (approval recorded, release waiting on a hold, the reconciliation block or a failed transfer), refunds, transfers and payout failures (with Stripe error and creator action), extra rounds and rights extensions (SLT-006, SLT-007). |
| BKO-156 | Actions (Finance): put on hold or remove a hold (reason; N-PAY-10); create a refund (full or partial, linked to the original payment; reason codes from CAN-003 and PAY-040); release on the payer's written instruction (attach the instruction: email or message export; step-up 2FA; two-person above threshold); retry a failed transfer; create a settlement (only from a dispute or cancellation case, B.3.9); mark a failed payment for follow-up. |
| BKO-157 | Automatic refunds (PAY-040: cancelled before selection, closed slots, CAN-003 rule rows, no-fault cancellation, replacement window expiry for the brand fee) appear in the refunds list labelled "Automatic" with the rule. |

#### C. Budgets and managed funds (`/admin/finance/budgets`)

| ID | Requirement |
|---|---|
| BKO-158 | Per managed-fund workspace and per agency master budget: total deposited, allocated, drawn (spent), available unallocated, per currency. Invariants enforced in the database: `allocated_minor <= deposited_minor - refunded_minor`; `drawn_minor <= allocated_minor` per allocation; agency-paid draws only from agency funds (`[G3]`). |
| BKO-159 | Deposit, allocation, reallocation and unused-balance refund actions per B.3.4, with the ledger templates in B.4.4. |

#### D. Invoices (`/admin/finance/invoices`)

| ID | Requirement |
|---|---|
| BKO-160 | Lists Dynamisia invoices (`DYN-YYYY-######`, sequential per legal entity, no gaps, TAX-001) and creator-fee invoices issued through Stripe Invoicing on the creator's behalf (TAX-002), with Stripe IDs, tax treatment (VAT, reverse charge with VAT ID, sales tax), totals, PDF, status. |
| BKO-161 | Actions (Finance): download, regenerate PDF (same number, new file version; the original file is kept), issue a **credit note** (its own sequence `DYN-CN-YYYY-######`, linked to the invoice, reason required), resend to the billing contact. Invoice numbers are never reused or deleted. |

#### E. Payouts and approvals (`/admin/finance/payouts`)

| ID | Requirement |
|---|---|
| BKO-162 | **Tab Stripe Connect transfers**: every release transfer and connected-account payout with status (`pending`, `in_transit`, `paid`, `failed`, `reversed`), arrival date, creator, job; failed items show the Stripe error, creator notification state (N-CRT-14, N-CRT-16) and "Retry" (enabled once the account is fixed). **(v2.7, FD-28)** Instant payouts requested with "Pay out now" are labelled "Instant", with the Stripe fee and who bears it. |
| BKO-163 | **Tab Bank details to verify** (MPO-004): creators in countries Stripe doesn't support who saved bank details. Reveal (Finance, Super admin only), check name match with legal name, IBAN or account format, SWIFT/BIC format, optional document; decide Verified, Changes needed (message), Rejected. Sends N-CRT-24. |
| BKO-164 | **Tab Manual payouts** (MPO-006 to MPO-012): released jobs of manual-payout creators with net amount, currency, release date, days waiting (target 5 working days). Record payout: date sent, amount and currency sent, FX rate, fees and who paid them, bank reference, proof file (required). Above the threshold a different admin confirms before the status becomes Sent. Statuses and notifications per MPO-008 (N-CRT-23). Returned by bank → reopen with creator action. |
| BKO-165 | **Tab Approvals**: every action waiting for a second approver (`approval_requests`): type, amount, currency, created by, created at, reason, linked record, age. "Approve" and "Reject" require step-up 2FA and a reason; the creator of the request sees no approve button (BKO-012). |
| BKO-166 | **Two-person rule** (SLT-008, XC-34): applies to manual payouts, settlements, dispute money outcomes, staff-created refunds, releases on payer instruction, managed-fund deposits and unused-balance refunds, ledger corrections; whenever the action's gross amount is greater than or equal to the threshold for its currency (`two_person_threshold_minor_by_currency`, defaults EUR 100000, USD 110000, GBP 90000). Automatic rule-based refunds (PAY-040) are exempt. The action is stored in `awaiting_second_approval` and executes only after approval by a second, distinct `finance` or `super_admin` user. |

#### F. Chargebacks and webhooks (`/admin/finance/stripe`)

| ID | Requirement |
|---|---|
| BKO-167 | Chargebacks with evidence due dates (countdown), affected milestones (Disputed), evidence builder (brief, approvals, delivery logs, messages, auto-attached), submission to Stripe, outcome. Lost after release: Dynamisia absorbs the loss, the workspace is flagged (PAY-042). |
| BKO-168 | Webhook log: event ID, type, received, processed, status, error; replay (idempotent, PAY rules in 11.7); filters. Failures send N-STF-10. |

### B.3.14 Messages and broadcasts (`/admin/messages`)

| ID | Requirement |
|---|---|
| BKO-170 | **Thread oversight**: search all job threads, staff-relay threads and workspace threads (`[D40]`) by campaign, workspace, creator, keyword (keyword search runs on masked text only; T&S can search original text). |
| BKO-171 | **Join and reply**: joining adds staff to participants with a system line "Dynamisia team joined the conversation" (MSG-002); staff messages render with "[Staff first name] · Dynamisia team" and are not masked (MSK-004). |
| BKO-172 | **Internal whisper notes**: `is_internal_note = true`, yellow background, visible to staff only, never included in customer exports, notifications or Dyna context. |
| BKO-173 | **Segmented broadcasts**: compose title, body (copy-rule checked), channels (in-app, email), audience filters: role (creator, brand Owner, all brand members, agency admin), country, niche, language, profile or verification status, workspace budget mode, last active; required "reason line" for the email footer. "Preview recipients" runs a dry count and shows 10 sample recipients (short names). Sending requires the dry-run count to be at most 5 minutes old; broadcasts above 500 recipients need a second staff confirmation. Delivery as N-BRC-01, respecting preferences (broadcasts are never mandatory) and suppressions. A sent broadcast can't be edited; it can be withdrawn from in-app feeds. |

### B.3.15 Support desk and Help Center CMS

| ID | Requirement |
|---|---|
| BKO-180 | **Queue** (`/admin/support`, parent 14.3): sorted by `first_reply_due_at` ascending (created + 24 h, every day, BR-13). Badges: more than 8 h left green, 2 to 8 h gold, under 2 h peach, breached red. Filters: status, topic, priority, assignee, SLA state, requester type. |
| BKO-181 | **Ticket detail**: requester context (role, workspace, campaigns, recent payments; never passwords or card data), linked records, conversation, internal notes, canned replies, assign, status, priority, merge, "Join thread". The first public staff reply stops the first-reply clock and stores `first_reply_duration_sec`. |
| BKO-182 | **Coverage (FD-08)**: the promise is a first reply from a person within 24 hours, every day (BR-13). The pilot does not need an hourly rota: both founders get the daily open-ticket digest (BKO-JOB-027) and the 20 h alert (BKO-JOB-003); urgent tickets (SUP-007) alert both founders immediately (N-STF-08). `support_shifts` stays available for later. After the pilot, Dyna-assisted first replies (`feature_dyna_support`) may draft answers from help articles for staff to send; they never send on their own. **Pilot UI (v2.5):** the rota tab is hidden in the pilot; the `support_shifts` table and BKO-API-097 exist but no screen uses them until P2. |
| BKO-183 | **Help Center CMS** (`/admin/help-cms`): draft, review, publish, unpublish, version history; mandatory audience (public, brands, agencies, creators, staff-only) so creator articles never show brand funding mechanics (`[H2]`); context mapping (screen → articles); copy-rule check; "Was this helpful" results per article. |

### B.3.16 Community, growth, Dyna Stars, Academy and Shop

| ID | Requirement |
|---|---|
| BKO-190 | **Community moderation** (`/admin/community`): reported posts and replies, hide or restore, lock, pin official announcements, approve or reject group `community_links` (`[D31]`), manage categories and groups (parent COM rules). |
| BKO-191 | **Challenges** (`/admin/growth`): create niche-targeted challenges (`[D42]`) with schedule, rules, example; review submissions: reviewed (+10 Stars) or featured (+25, with the creator's feature consent); STR-002 amounts from config. Manual Star grants or removals with reason (`star_entries`, non-cash, BR-10). Shared creator goals read-only. |
| BKO-192 | **Academy** (`/admin/shop`, tab Academy): track and lesson editor, kept behind `feature_academy_lessons` (off in the pilot). **(v2.7, FD-36)** While off, creators see the Academy as a preview with the "Coming soon" badge; staff can prepare and preview tracks. |
| BKO-193 | **Shop** (`/admin/shop`, tab Shop): review creator products (approve, request changes, reject; N-SHP-04); while `feature_shop_selling = false` the Shop is visible to creators as "Coming soon" and purchases are disabled; Shop refunds per PAY-052. Turning on selling is a feature-flag change (Super admin). |

### B.3.17 Brief Qualifier (`/admin/qualifier`)

As parent 20.11: Review queue (notes, suggested next step, N-BRD-13), Rules (field weights, versioned, Operations), Records (learning records), Insights, Data protection (retention and deletion on request). The Qualifier never scores brands for gating (PRN-03); weights only order the review queue.

### B.3.18 Configuration and feature flags (`/admin/config`)

> **v2.7 (FD-27):** every customer feature behind a flag that is off is shown to customers as a preview with a small "Coming soon" badge and disabled buttons, never as an empty page and never with fake data presented as real.

| ID | Requirement |
|---|---|
| BKO-210 | Every key is a row in `config_versions` (parent 22.7: key, value, changed_by, reason, effective_at) with a version number per key. Saving one or more keys creates a **config release** (`config_releases`: release number, list of key versions, author, reason) so a whole set can be rolled back in one click (the rollback is itself a new release). |
| BKO-211 | Changes take effect at `effective_at` (default now). The config cache (Memorystore, or in-process with 60 s TTL if Redis is not used) is invalidated on publish via Pub/Sub. Rates are copied onto campaigns and milestones at creation (BR-05), so changes never affect in-flight money. |
| BKO-212 | Validation per key (type, range, enum); the UI shows the current value, the new value and the impact ("Applies to campaigns published after [time]"). Every change sends N-STF-19 to all Super admins. |
| BKO-213 | Key-level permissions: **money keys** (editable by Finance and Super admin) and **all other keys** (Super admin only). Feature flags: Super admin only. |

**Configuration keys**

| Key | Type | Default | Owner |
|---|---|---|---|
| `brand_fee_minor_by_currency` | map | `{EUR: 2000, USD: 2000, GBP: 2000}` (DEC-01) | Money |
| `creator_commission_bps` | int | `1500` | Money |
| `shop_commission_bps` | int | `1500` | Money |
| `usage_rights_fee_enabled` | bool | `true` (FD-10) | Money |
| `settlement_currencies` | list | `[EUR, USD, GBP]` | Money |
| `display_currencies` | list | every currency from the rate source (FD-09) | Other |
| `fx_rate_source` | enum | `live_market` (FD-18; provider chosen by developers) | Money |
| `fx_refresh_minutes` / `fx_max_age_hours` | int | `60` / `24` | Money |
| `supported_ui_languages` | list | `[en]` for the pilot; any language can be added (FD-15, BKO-266) | Other |
| `shipping_quote_hours` | int | `24` | Other |
| `budget_min_minor_by_currency` / `budget_max_minor_by_currency` | map | 5000 / 1000000 per currency (CUR-007) | Money |
| `bank_transfer_threshold_minor_by_currency` | map | 200000 per currency | Money |
| `two_person_threshold_minor_by_currency` | map | `{EUR: 100000, USD: 110000, GBP: 90000}` | Money |
| `country_payout_rails` | map | ISO country → `stripe_connect` \| `manual_bank` \| `blocked` | Money |
| `refund_outcome_table` | json | CAN-003 defaults | Money |
| `value_split_percentages` | json | paid 15, website 5, email 3, raw 5, exclusivity 10, term factors 0.6/0.8/1.0/1.5 | Money |
| `manual_payout_target_working_days` | int | `5` | Money |
| `manual_payout_fees_paid_by_country` | map | default `platform` | Money |
| `processor_fees_borne_by` | enum | `platform` (FD-14) | Money |
| `brand_approval_window_hours` | int | `72` (FD-11) | Other |
| `approval_expiry_action` | enum | `escalate_to_admin` (allowed: `escalate_to_admin`, `send_reminder_only`; no auto-approve) | Other |
| `creator_confirmation_window_hours` | int | `72` | Other |
| `payer_funding_window_hours` | int | `72` | Other |
| `revision_window_days` | int | `3` | Other |
| `final_third_reminder_hours` | list | `[24, 48]` after submission; staff task at 48 h (FD-01) | Other |
| `replacement_window_hours` | int | `48` | Other |
| `managed_shortlist_hours` / `managed_shortlist_min` | int | `48` / `3` | Other |
| `matching_queue_alert_hours` | int | `24` | Other |
| `approved_match_fit_label` | string | `"Matched by Dynamisia"` | Other |
| `niche_equivalences` | map | `{}`, edited by Super admin (FD-07) | Other |
| `max_concurrent_jobs_default` | int | `3` | Other |
| `max_cycles_pay_per_campaign` | int | `10` (FD-21) | Other |
| `pilot_start_date`, `pilot_end_date` | date | set before the first brand (FD-23) | Other |
| `pilot_results_reporting_required` | bool | `true` (main DEC-38) | Other |
| `match_score_weights` | json | language 30, format 25, location 20, budget 15, turnaround 10 | Other |
| `masking_rules` | json array | parent MSK-001 patterns (emails, phones of 9+ digits with +/00 and separators, messaging and social links, handles) | Other |
| `masking_flag_threshold` / `masking_flag_window_days` | int | `3` / `7` | Other |
| `flag_escalation_threshold` | int | `3` | Other |
| `restriction_default_days` | int | `7` | Other |
| `support_first_reply_hours` | int | `24` | Other |
| `support_alert_before_breach_hours` | int | `4` | Other |
| `creator_review_target_days` | int | `7` | Other |
| `reveal_display_seconds` | int | `300` | Other |
| `staff_session_absolute_hours` / `staff_session_idle_minutes` | int | `8` / `45` | Other |
| `impersonation_max_minutes` | int | `30` | Other |
| `admin_ip_allowlist` | list | `[]` | Other |
| `re_review_on_identity_change` | bool | `true` | Other |
| `option_lists` | json | Appendix A lists (objectives, formats, industries, niches, languages, dialects, capabilities, equipment, styles, regions) | Other |
| `ai_limits` / `ai_models` | json | per parent 15 | Other |
| `star_amounts` | json | track 30, challenge 10, reviewed +10, featured +25, helpful 5 (max 5 per 7 days) | Other |

**Feature flags** (`feature_flags` table, parent 22.12; Super admin only; every change audited and announced with N-STF-19)

| Flag | Pilot value | Effect |
|---|---|---|
| `feature_manual_matching_only` | `true` | Staff gate on applications and invitations; numeric match scores hidden; fit label shown |
| `feature_managed_funds` | `false` until OPEN-09 (FD-13) | Budget mode toggle, deposits held in Stripe, allocations |
| `feature_dyna_cross_niche` | `true` | Dyna may recommend campaigns outside a creator's niche from their own inputs; staff can approve those matches (FD-07) |
| `feature_dyna_support` | `false` | Post-pilot automated first replies in support (FD-08) |
| `feature_ai_translation` | `true` | "Translate to my language" on briefs, scripts and messages; Dyna drafts for product text (FD-15) |
| `feature_dyna` | `true` | Dyna assistance live |
| `feature_brief_qualifier` | `true` | Qualifier available to brands |
| `feature_community` | `true` | Creator community |
| `feature_challenges` | `true` | Challenges live |
| `feature_creator_goals` | `true` | Creator goals and KPIs |
| `feature_academy_lessons` | `false` | Academy lessons closed |
| `feature_studio` | `false` | Creator Studio closed |
| `feature_live_qa` | `false` | Post-pilot |
| `feature_shop_visible` | `true` | Shop visible as "Coming soon" |
| `feature_shop_selling` | `false` | Purchases disabled |
| `feature_social_login` | `true` (FD-26) | Google and LinkedIn sign-in for brand, agency and creator accounts; never for staff |
| `feature_campaign_review` | `true` (FD-33) | New campaigns wait for staff acceptance before going live |
| `feature_simplified_brand_roles` | `false` | Per v2.0 |
| `feature_allow_draft_invitations` | `false` | Per v2.0 |

### B.3.19 Staff accounts (`/admin/staff`)

| ID | Requirement |
|---|---|
| BKO-220 | List: name, email, roles, extra permissions, AM assignments, 2FA status, last login, active sessions, status. |
| BKO-221 | Actions (Super admin, step-up 2FA): invite staff (BKO-001b), add or remove roles and extra permissions, assign AM workspaces and agencies, reset 2FA (BKO-004b), revoke sessions, disable or reactivate (BKO-004a). Role changes end the person's sessions so new permissions apply at next sign-in, and send the person a security email plus N-STF-22 to the other Super admins. |

### B.3.20 Audit log (`/admin/audit-log`)

| ID | Requirement |
|---|---|
| BKO-230 | Filters: actor, role, action family (matching, verification, money, safety, config, access, reveal, impersonation, system), target type and ID, workspace, date range, has reason code, impersonation session. Each row expands to before/after JSON (sensitive values shown as "[redacted]"), reason, request meta (Super admin, within 12 months). |
| BKO-231 | Export (Super admin, step-up 2FA): CSV or NDJSON for a date range up to 12 months per export; the export itself is audit-logged and the file is watermarked with the exporter and time. |
| BKO-232 | Integrity panel: last export manifest, hash-chain verification result for the selected day ("Chain verified" or the first broken row). |

### B.3.21 AI request review (`/admin/ai-review`)

Staff with `ai_review` (and Super admin) can browse `ai_requests` within the 30-day retention: feature, model, template version, tokens, latency, status, feedback, and open prompt and output (each open is logged as a reveal). Used for quality review only; never for scoring users (PRN-03).

### B.3.22 Language and display currency (FD-09, FD-15, FD-18)

| ID | Requirement |
|---|---|
| BKO-260 | **User preferences.** Every brand user and creator chooses `locale` (interface language) from the live languages, and `display_currency` (any ISO 4217 code in `display_currencies`), in Account settings. Defaults at sign-up: the browser language if live, else English; display currency from the user's country. **English is the pilot language** (FD-15). |
| BKO-261 | **What follows the language**: customer screens, emails and in-app notifications (text keys per locale, B.3.23, falling back to English when a text has no translation), help articles (per-locale versions), the masking notice. |
| BKO-261a | **Translate on request** (FD-15): briefs, scripts, messages, proposals and revision comments have a "Translate to [my language]" button. Dyna translates for that reader only, after contact masking; the original remains the official version, shown with "Show original"; the translation is labelled "Translated by Dyna" and is never stored as the original. Staff see original and translation side by side in disputes and T&S cases. Each translation is an `ai_requests` row (30-day retention). Flag: `feature_ai_translation`. |
| BKO-262 | **What follows the display currency**: amounts are charged, held, released and invoiced in the campaign currency (EUR, USD or GBP). Beside each amount the user can see the approximate value in their display currency at the **live market rate** (FD-18): "EUR 255 (about JPY 41,300, rate at 14:05)". Payouts arrive in the creator's payout currency at Stripe's rate (CUR-005); the Wallet shows the real received amount after payout. |
| BKO-263 | **Rates**: live market rates fetched into `fx_rates` with a timestamp at least every `fx_refresh_minutes` (default 60) by BKO-JOB-029, from a market-rate provider chosen by the developers (a technical choice, no founder decision needed). If no rate newer than `fx_max_age_hours` (default 24) exists, the local amount is hidden and only the campaign amount is shown. Analytics totals "converted to EUR" use the rate stored for each day. |
| BKO-264 | **Staff console**: stays in English. Staff see each user's `locale` and `display_currency` on account, creator and workspace pages, in the ticket header and in the matching inspector. Staff replies can use "Translate my reply to [user's language]" (Dyna draft, staff check before sending). Money in the console is always in the campaign currency. |
| BKO-265 | **Staff-written customer text**: canned replies, decline messages, notification templates and broadcasts are text keys (B.3.23) with one value per locale; recipients get their language, else English. Copy rules (parent 25.6) apply in every language. |
| BKO-266 | **Switching a language live** (FD-15): (1) Dyna drafts every missing text in that language (B.3.23 "Draft with Dyna"); (2) a staff member checks the key screens (sign-up, onboarding, opportunity, confirm, upload, wallet, payment dialogs) and the money and rights texts (sensitive, second approver); (3) masking rules for that language are added and tested (spelled-out numbers, words for "WhatsApp", "email", "phone"); (4) Super admin adds the language to `supported_ui_languages`. Texts not yet checked can stay as "AI draft" and are improved later. |
| BKO-267 | **Config**: `supported_ui_languages` (`[en]` for the pilot), `display_currencies` (every currency the rate provider covers), `settlement_currencies` (EUR, USD, GBP), `fx_refresh_minutes`, `fx_max_age_hours`. |

### B.3.23 Content and copy management (`/admin/content`) (FD-20)

Every customer-facing word is editable by Dynamisia without a developer (parent 25.8).

| ID | Requirement |
|---|---|
| BKO-270 | **Text keys.** All customer-facing text is stored as keys (`content_strings`: key, screen or template, description, max length, placeholders, sensitive flag, glossary terms used) with one value per locale (`content_string_versions`). The code never contains display text; a build check fails if a hard-coded string is found in customer UI code. Emails, notification templates, status names, option lists (Appendix A of the parent), Dyna fixed messages and legal pages are included. |
| BKO-271 | **Editor**: search by text, key, screen or glossary term; filter by locale status (missing, AI draft, checked), sensitive, recently changed. Each text shows where it appears with a screenshot preview, its value in every language, its history and who changed it. Edit inline; preview in context (desktop and mobile, light and dark); save as draft. |
| BKO-272 | **Publishing**: drafts are published in a **content release** (`content_releases`: number, list of string versions, author, reason, approver for sensitive texts). Published values reach users within 5 minutes (cache invalidated through Pub/Sub). Any release can be rolled back in one click (the rollback is a new release). Emails already sent are not changed. |
| BKO-273 | **Validation before publish**: copy rules (no em dashes, no "escrow", never "simple"); placeholders identical to the key's definition (`{amount}`, `{creator_short_name}`); length within the key's limit; no HTML except allowed tags; sensitive texts (money, rights, legal, payment dialogs) need a second staff member's approval. |
| BKO-274 | **Glossary and keyword rename** (`glossary_terms`: term, locale, approved translation, notes, do-not-translate flag). Renaming a term (for example "Dyna Stars" to another name) shows a preview of every text in every language that contains it, lets staff exclude individual texts, and publishes all changes in one release after Super admin confirmation. Brand names and product terms marked do-not-translate stay identical in every language. |
| BKO-275 | **Translations**: "Draft with Dyna" fills missing locales (one text, one screen, or a whole language) from the English source, using the glossary; results are saved as drafts marked "AI draft" (`translation_jobs` records model, template version, counts). Staff check and publish. |
| BKO-276 | **Legal pages** (terms, privacy, creator terms, usage-rights explanations): edited here as versioned documents; publishing a new version can require users to accept it again at next sign-in (choice made when publishing); acceptances are stored per user and version. Super admin only. |
| BKO-277 | **Audit and alerts**: every draft, publish and rollback writes audit events; publishes send N-STF-19 to Super admins. |

---

### B.3.24 Usage and engagement (`/admin/usage`, FD-34, v2.7)

| ID | Requirement |
|---|---|
| BKO-312 | **Platform usage**: daily, weekly and monthly active users by role (brand members, agency members, creators), sessions, time in app, desktop vs mobile, top screens and features used (wizard, Dyna brief, Find creators, messages, review, Wallet, Community), with charts in the group 11 colour. |
| BKO-313 | **Brand engagement**: one row per brand workspace: last active, active members, logins in 30 days, campaigns created and published, Dyna use, creators viewed and shortlisted, messages sent to creators, median reply time to creators, median review time, reviews inside 72 h, results logged, help articles read, tickets. Sortable; "Needs attention" filter (no login in 14 days, draft never published, slow replies, review breaches). |
| BKO-314 | **Brand ↔ creator engagement**: per campaign and per brand: messages each way, reply times both ways, revision requests and how specific they were (timestamped), approvals, rehires of the same creator. |
| BKO-315 | **Creator engagement**: one row per creator: last active, briefs viewed, applications, invitations answered, reply time to brands, on-time delivery, Community and Grow activity. |
| BKO-316 | Clicking any row opens that brand's or creator's activity timeline (logins, key actions, messages count; never message text here, which stays in B.3.14). Account managers see only their workspaces. |
| BKO-317 | Usage data comes from the analytics events (parent 27.2); personal data follows the privacy rules (DEC-14); no individual tracking outside the platform. |

### B.3.25 Insights and help for customers (FD-35, v2.7)

| ID | Requirement |
|---|---|
| BKO-318 | **Send an insight**: staff write a short insight or tip for a brand workspace or a creator (for example "Hooks that name the problem in the first line were approved 80% of the time in your niche"), optionally linked to a campaign or a metric; it appears in the brand's Insights or the creator's Home as a card "From the Dynamisia team", with a "Thanks" and "Ask a question" button. Copy-rule checked; no promises about results. |
| BKO-319 | **Campaign report**: one click builds a short report for a completed campaign (deliverables, turnaround, revisions, approval, results logged) that staff can review, edit and share with the brand (PDF and in-app). |
| BKO-320 | **Nudges**: staff can send a one-off nudge to anyone who is stuck (profile incomplete, draft not published, payout not set up, review waiting, results not logged) from the Usage view or Today; templates per situation; at most one nudge per topic per person per week. |
| BKO-321 | **Help a person**: from any brand, creator or campaign page staff can open the person's tickets, start a support reply, join their thread, start read-only "View as", or book a help call (link to the founders' calendar). |

## B.4 Money model and double-entry ledger

### B.4.1 Formulas per job (minor units)

For one creator slot with budget `B`, commission rate `c_bps` (snapshot, default 1500), brand fee `F` (snapshot per campaign currency, default 2000), creator usage-rights fee `R` (locked at the match, FD-10) with mode `included` or `add_on`, and shipping quote `S` (0 when no shipping):

| Item | Formula | Notes |
|---|---|---|
| M1 (1/3, commitment) | `floor(B / 3)` | Funded at publishing for every slot (PAY-010) |
| M2 (2/3, both sides agreed) | `floor(B / 3)` | Requested after the creator confirms and, for shipping campaigns, after the quote exists; the same payment carries `S` (FD-04) |
| M3 (3/3) | `B - M1 - M2` | Requested when the creator submits; must be funded before approval (FD-01) |
| Usage-rights fee, `add_on` | `R` on top of B | Funded with M3; no commission (FD-16) |
| Usage-rights fee, `included` | `R` inside B | No extra charge; the production part is `P = B - R`; no commission on R (FD-16) |
| Production part `P` | `B` (add-on) or `B - R` (included) | Commission base |
| Commission | `(P × c_bps + 5000) div 10000` | Round half up, never on R, F or S |
| Creator net | `P - commission + R` | One transfer at approval (FD-01, DEC-06) |
| Brand fee | `F` once per campaign | With the first commitment payment; deferred until the first job reaches In production |
| Payer total per job | `B + R(add_on) + S` (+ shipping difference, always paid by the brand, BKO-132a) | Plus `F` once per campaign and tax on Dynamisia's fees |
| Dynamisia revenue | `F + Σ commission` | Stripe fees absorbed (FD-14) |

**Usage-rights fee lifecycle (FD-10):**

| Step | Rule |
|---|---|
| Creator sets it | Profile section "Usage rights" (FD-16): for each right, whether they offer it, the longest term they accept, and the fee per term (`creator_usage_rights_rates`: right, offered, max_term, term, amount, currency); plus one mode for all jobs: "Included in my fee" or "Added on top of the budget". Campaigns asking for a right they don't offer, or a longer term, are never matched to them. |
| Calculated per campaign | `R` = sum of the creator's rates for every right the campaign selected, at the campaign's term, converted to the campaign currency at the live rate (FD-18) at the moment staff approve the match, rounded half up to whole minor units (cents), then locked. **Moment of approval by origin:** applied and invited: the staff approval in the matching queue (BKO-063); managed and replacement: when Operations adds the creator to the managed shortlist (the same BKO-064 checks run then), so the brand sees a locked fee on the delivered shortlist. Exclusivity adds the creator's exclusivity rate. A creator with no rate for a selected right shows "Rights fee to agree" and can't be approved until they add it. |
| Shown at the match | Staff candidate cards, the application, the managed shortlist, the creator's profile seen by the brand and the selection dialog show the same breakdown: each right and term asked for, the fee per right, the total `R`, the mode and the payer impact ("Adds EUR 100 to your total" or "Included in the budget"). |
| Included-mode limit | In `included` mode `R` must be lower than `B`, so the production part `P = B - R` is above zero. When the converted `R` is equal to or higher than `B`, staff can't approve (`409 usage_rights_exceeds_budget`, BKO-064); the candidate card shows "Usage-rights fee is more than the budget" and staff can ask the brand to raise the budget, or choose another creator. A creator's mode is set in their profile, so staff never switch it to add-on for them. |
| Locked | Staff approval snapshots `R`, mode and currency on the application or the managed shortlist item (`usage_rights_fee_snapshot`); the brand accepts it in the selection dialog; the creator re-confirms it at confirmation. It is copied to the usage-rights agreement (RGT-001). |
| Changes | If the campaign's rights change before selection, `R` is recalculated and both sides re-accept. After confirmation it changes only through a rights extension (SLT-007). |
| Paid | With the job's release at approval. Included mode: inside the thirds. Add-on mode: funded with M3. |

### B.4.2 Rounding reference (verified)

| B (minor) | M1 | M2 | M3 | Commission (15%) | Creator net (R = 0) |
|---|---|---|---|---|---|
| 30000 (EUR 300.00) | 10000 | 10000 | 10000 | 4500 | 25500 |
| 10001 (EUR 100.01) | 3333 | 3333 | 3335 | 1500 | 8501 |
| 10010 (EUR 100.10) | 3336 | 3336 | 3338 | 1502 (1501.5 rounds up) | 8508 |
| 5000 (EUR 50.00, minimum) | 1666 | 1666 | 1668 | 750 | 4250 |
| 33333 (EUR 333.33) | 11111 | 11111 | 11111 | 5000 (4999.95 rounds up) | 28333 |
| 12345 (EUR 123.45) | 4115 | 4115 | 4115 | 1852 (1851.75 rounds up) | 10493 |
| 1000000 (EUR 10,000, maximum) | 333333 | 333333 | 333334 | 150000 | 850000 |

Usage-rights cases (B = 30000, R = 10000): add-on: commission 4500, creator net 35500, payer pays 40000 + F; included: P = 20000, commission 3000, creator net 27000, payer pays 30000 + F. Integer arithmetic only; all rows are unit-test fixtures.

### B.4.3 Chart of accounts

Extends the parent `ledger_entries.account` list (22.12). Every account is per currency.

| Account | Type | Normal balance | Meaning |
|---|---|---|---|
| `processor_clearing` | Asset | Debit | Funds held in Dynamisia's Stripe balance |
| `bank_operating` | Asset | Debit | Dynamisia's bank account (manual payouts, carriers, bank deposits) |
| `payer_funds_held` | Liability | Credit | Milestone and add-on money funded, not yet released or refunded |
| `managed_fund_unallocated` | Liability | Credit | Managed-fund deposits held in Stripe, not allocated (FD-13) |
| `managed_fund_allocated` | Liability | Credit | Allocated to a campaign, not yet drawn |
| `brand_fee_deferred` | Liability | Credit | Brand fees collected but still refundable |
| `creator_payable` | Liability | Credit | Creator net released, transfer or manual payout not yet made |
| `refunds_payable` | Liability | Credit | Refunds decided, not yet settled |
| `shipping_prepaid` | Liability | Credit | Shipping collected from the brand with 2/3, carrier not yet paid |
| `platform_fee_revenue` | Revenue | Credit | Recognised brand fees |
| `platform_commission_revenue` | Revenue | Credit | Commission on releases, settlements, extra rounds, rights extensions, Shop |
| `processor_fees` | Expense | Debit | Stripe fees and bank transfer fees (borne by Dynamisia, FD-14) |
| `shipping_cost_absorbed` | Expense | Debit | Shipping costs Dynamisia pays only when it caused the problem (FD-17) |
| `chargeback_losses` | Expense | Debit | Lost chargebacks absorbed after release (PAY-042) |
| `fx_difference` | Expense or revenue | Either | Conversion differences on manual payouts and shipping quotes |
| `manual_payout_clearing` | Liability | Credit | Manual payouts recorded as sent, awaiting bank confirmation |

### B.4.4 Journal templates

Each template is one entry group summing to zero per currency.

| Template | Event | Lines |
|---|---|---|
| T-01 | 1/3 and brand fee paid at publishing | Dr `processor_clearing` (Σ M1 + F); Cr `payer_funds_held` Σ M1; Cr `brand_fee_deferred` F |
| T-02 | 2/3 funded (with shipping quote) | Dr `processor_clearing` M2 + S; Cr `payer_funds_held` M2; Cr `shipping_prepaid` S |
| T-03 | Final third funded (with add-on R and any shipping adjustment) | Dr `processor_clearing` M3 + R(add_on) + adj; Cr `payer_funds_held` M3 + R(add_on); Cr `shipping_prepaid` adj |
| T-04 | Brand fee recognised (first job of the campaign reaches In production) | Dr `brand_fee_deferred` F; Cr `platform_fee_revenue` F |
| T-05 | **Approval = release** (whole job, FD-01) | Dr `payer_funds_held` B + R(add_on); Cr `creator_payable` net; Cr `platform_commission_revenue` commission |
| T-06 | Stripe transfer to the connected account | Dr `creator_payable` net; Cr `processor_clearing` net |
| T-07 | Settlement (dispute or cancellation outcome) | Dr `payer_funds_held` held; Cr `creator_payable` gross − commission; Cr `platform_commission_revenue` commission; Cr `refunds_payable` held − gross |
| T-08 | Refund decided / settled | Decided: Dr `payer_funds_held` (or `brand_fee_deferred`, `shipping_prepaid`) amount; Cr `refunds_payable`. Settled: Dr `refunds_payable`; Cr `processor_clearing` |
| T-09 | Stripe fee | Dr `processor_fees`; Cr `processor_clearing` |
| T-10 | Managed-fund deposit (held in Stripe, FD-13) | Dr `processor_clearing`; Cr `managed_fund_unallocated` |
| T-11 / T-11b | Allocation / draw into a milestone | Dr `managed_fund_unallocated`; Cr `managed_fund_allocated` / Dr `managed_fund_allocated`; Cr `payer_funds_held` (or `brand_fee_deferred`, `shipping_prepaid`) |
| T-12 | Unused-balance refund | Dr `managed_fund_unallocated`; Cr `refunds_payable`, then T-08 settled |
| T-13 | Carrier paid | Dr `shipping_prepaid` actual cost (the difference from the quote is collected or credited with the final third, T-03 / T-08); Dr `shipping_cost_absorbed` only when Dynamisia caused the extra cost; Cr `bank_operating` actual cost |
| T-14 | Manual payout sent and confirmed | Dr `creator_payable`; Cr `manual_payout_clearing`. Then Dr `manual_payout_clearing`, Dr `processor_fees` (bank fees); Cr `bank_operating`; differences to `fx_difference` |
| T-15 | Stripe balance moved to the bank | Dr `bank_operating`; Cr `processor_clearing` |
| T-16 | Chargeback lost after release | Dr `chargeback_losses`; Cr `processor_clearing` |
| T-17 | Shop sale (when enabled) | Paid: Dr `processor_clearing`; Cr `payer_funds_held`. After 14 days: Dr `payer_funds_held`; Cr `creator_payable` net; Cr `platform_commission_revenue` commission |
| T-18 | Separate shipping adjustment collected (shortfall known after the final 1/3 was paid, BKO-132a) | Dr `processor_clearing` adj; Cr `shipping_prepaid` adj (then T-13 pays the carrier). An overpayment known after the final 1/3 uses T-08 (Dr `shipping_prepaid`; Cr `refunds_payable`) |
| T-99 | Correction | Exact reversal of a referenced group, then the corrected group |

### B.4.5 Worked examples (verified in code)

**Example 1: add-on rights fee and shipping.** EUR budget 300 (B = 30000), add-on usage-rights fee EUR 100 (R = 10000), shipping quote EUR 12.90 (S = 1290, actual equal), Stripe fee EUR 3.80.

| Step | Group | Lines (minor units) |
|---|---|---|
| 1 | T-01 publish | Dr processor_clearing 12000 · Cr payer_funds_held 10000 · Cr brand_fee_deferred 2000 |
| 2 | T-09 Stripe fee | Dr processor_fees 380 · Cr processor_clearing 380 |
| 3 | T-02 creator confirmed, quote saved, 2/3 + shipping paid | Dr processor_clearing 11290 · Cr payer_funds_held 10000 · Cr shipping_prepaid 1290 |
| 4 | T-04 job In production | Dr brand_fee_deferred 2000 · Cr platform_fee_revenue 2000 |
| 5 | T-15 move to bank, T-13 carrier paid | Dr bank_operating 1290 · Cr processor_clearing 1290; Dr shipping_prepaid 1290 · Cr bank_operating 1290 |
| 6 | T-03 creator submitted, final third + R paid | Dr processor_clearing 20000 · Cr payer_funds_held 20000 |
| 7 | T-05 brand approves (release) | Dr payer_funds_held 40000 · Cr creator_payable 35500 · Cr platform_commission_revenue 4500 |
| 8 | T-06 transfer | Dr creator_payable 35500 · Cr processor_clearing 35500 |

Closing: processor_clearing +6120; every liability 0; revenue 6500; fees 380. Sum = 0. Payer paid 12000 + 11290 + 20000 = 43290 (fee 20, budget 300, rights 100, shipping 12.90); creator received 355.

**Example 2: rights fee included.** Same budget, R = 10000 included, no shipping: thirds 10000 each; at approval T-05 Dr payer_funds_held 30000 · Cr creator_payable 27000 · Cr platform_commission_revenue 3000. Payer paid 32000; creator received 270; Dynamisia kept 50 before fees.

**Example 3: settlement.** Job with 2/3 held (20000, add-on R not yet funded), dispute outcome settlement of 10000: commission 1500, creator net 8500, refund 10000 (T-07). The brand fee stays recognised (the job had reached In production).

### B.4.6 Brand fee lifecycle

`deferred` at T-01 → `recognised` (T-04) when the first job reaches In production → never refundable afterwards. While deferred, refunded automatically when the campaign is cancelled before any selection (DEC-03), every slot closes with no job ever In production (SLT-004), or the CAN-005 48-hour replacement window ends without a replacement. Filling a slot later never charges it again.

### B.4.7 Reconciliation checks

Hourly (BKO-JOB-004) and on demand (`GET /admin/api/finance/reconciliation`). Each failing row is one discrepancy. All checks are per currency.

| ID | Check | Passes when |
|---|---|---|
| R-01 | Entry-group balance | Every `entry_group_id` sums to 0 per currency |
| R-02 | Milestone liability | `payer_funds_held` per job = Σ funded, on-hold and not-yet-released milestones and add-ons of that job |
| R-03 | Creator payable | `creator_payable` = releases without a succeeded transfer + manual payouts in `ready` |
| R-04 | Stripe balance | `processor_clearing` = Stripe balance transactions at the same cut-off (daily full run; hourly runs use webhook totals) |
| R-05 | Revenue and invoices | Fee and commission revenue for a period = Σ invoice lines of those kinds, net of credit notes |
| R-06 | Wallet parity | Each creator's Wallet totals = ledger-derived totals |
| R-07 | Payer integrity | Agency-paid milestones funded only by agency payments; workspace-paid only by that workspace or its managed fund |
| R-08 | Managed funds and shipping | Managed-fund balances = deposits − draws − refunds; `shipping_prepaid` per task = collected − carrier payments, never negative |
| R-09 | Approval-release parity | Every job Approved (all assets) has exactly one release; no release exists without an approval or a dispute outcome |

Result: `{ "balanced": bool, "discrepancy_count": int, "by_currency": {...}, "failures": [{"check": "R-02", "currency": "EUR", "ref_type": "job", "ref_id": "...", "expected_minor": 20000, "actual_minor": 10000}], "ran_at": "..." }`.

---

## B.5 State machines used by the Back Office

Rules: only listed transitions are allowed; each records actor, time and reason where stated; Super admin can force a transition with reason ("Changed by Dynamisia", parent 23). Customer machines (campaign, job, milestone, submission, ticket, dispute) are in parent 23; staff-specific additions:

### B.5.1 Application (pilot gate)

`pending_staff_review` → `new` (staff approve) | `staff_declined` (staff decline) | `withdrawn` (creator) | `closed` (campaign staffed or cancelled). From `new` the parent machine applies (`shortlisted`, `selected`, `declined`, `withdrawn`, `closed`). Creator-facing labels: `pending_staff_review` and `new` and `shortlisted` = "Applied"; `selected` = "Selected"; `staff_declined` and `declined` and `closed` = "Not selected"; `withdrawn` = "Withdrawn". Brands never see `pending_staff_review` or `staff_declined` items.

### B.5.2 Campaign invitation (pilot gate)

`pending_staff_review` → `pending` (staff approve; creator notified; 5-day expiry starts) | `staff_declined` (brand notified N-BRD-18) | `withdrawn` (brand). From `pending`: parent machine (`accepted`, `declined`, `expired`).

### B.5.3 Shipping task

`quote_needed` → `quote_ready` (Operations saves the quote; the 2/3 request is sent) → `ready_to_ship` (2/3 and shipping funded) → `shipped` (no override) → `delivered` (staff or creator); `shipped` → `incident` → `ready_to_ship` (replacement) or `cancelled`; any state before `shipped` → `cancelled` (job cancelled; collected shipping refunded). Return tasks: `requested` → `shipped` → `received` | `incident`.

### B.5.4 Safety case

`open` → `in_review` → `closed_dismissed` | `closed_warned` | `closed_restricted` | `closed_suspended` | `ban_proposed` → `closed_banned` (Super admin) or back to `in_review`. New events attach to an open case; a closed case is never reopened (a new case is opened and linked).

### B.5.5 Approval request (two-person rule)

`awaiting_second_approval` → `approved` → `executed` | `execution_failed` (retry by Finance) ; `awaiting_second_approval` → `rejected` | `cancelled` (by creator of the request) | `expired` (after 14 days, N-STF-17 final notice).

### B.5.6 Managed-fund allocation

`active` → `exhausted` (drawn = allocated) | `reduced` | `closed` (campaign completed, remainder returned to unallocated).

### B.5.7 Impersonation session

`active` → `ended` (exit) | `expired` (30 minutes) | `terminated` (staff session ended or role removed).

### B.5.8 Under-18 review

`suspected` → `on_hold` → `cleared` | `confirmed` (blocklist entry, account closure).

### B.5.9 Staff account

`invited` → `active` → `disabled` → `active`; `invited` → `expired` (24 h link) → re-invite.

### B.5.10 Data subject request

`received` → `in_progress` → `completed` | `refused` (legal reason recorded) ; `in_progress` → `blocked` (unpaid job, dispute, legal hold) → `in_progress`.

### B.5.11 Job: approval and release (FD-01)

Amends parent 23.2: `Submitted` → `Approved and released` when an allowed brand role approves every asset **and** 3/3 (plus add-ons) is funded; the release record is created in the same transaction. `Approved and released` → `Paid` when the Stripe transfer succeeds (or the manual payout is recorded as Sent). If the release is blocked (hold, reconciliation block) or the transfer fails, the job shows `Approved, payment pending` until it succeeds. The parent states `Approved` (waiting for the payer) and `Ready for release` are no longer used. A dispute can't be opened from `Approved and released` or later (FD-02).

---

## B.6 Analytics

### B.6.1 Pilot Success Gate Tracker (exact definitions)

All metrics are computed over a selectable period (default: pilot to date) and per currency where money is involved. "Published" means the campaign reached Open for applications or Matching in progress.

| # | Metric | Definition | Target |
|---|---|---|---|
| 1 | Campaign fill rate | Slots filled (job confirmed at least once) ÷ slots published, excluding slots closed by the brand before the deadline with no applicant | > 80% |
| 2a | Median time to staff match | Median over approved staff decisions of (`matching_decisions.created_at` − `campaigns.published_at`) for the first approval per slot | < 48 h |
| 2b | Median time to confirmed match | Median over slots of (first creator confirmation time − `campaigns.published_at`) (parent 27.1 uses the mean; both shown) | Monitor |
| 3 | First-version approval rate | First-version submissions approved ÷ first-version submissions with a final decision (approved, revision requested or rejected) (parent 27.1) | > 65% |
| 4 | 60-day repeat rate | Workspaces with 2 or more published campaigns within any rolling 60 days ÷ workspaces with at least 1 published campaign, cohort = workspaces whose first campaign was published at least 60 days before the period end | > 40% |
| 5 | Financial reconciliation | Discrepancy count from B.4.7 (latest run) | 0 |
| 6 | Support first reply within 24 h | Tickets first-replied within 24 h ÷ tickets created in the period whose 24 h window has ended | 100% |

### B.6.2 Single source of truth

`Active campaigns` = campaigns in Awaiting payment, Open for applications, Matching in progress, Creator shortlisted, Creator selected, In production, Submitted for review, Revision requested or Approved (parent 27.1). The KPI card, the "Campaigns by status" chart and any export use the same SQL view `v_active_campaigns` (`[BR16]`). Every KPI in this document has one database view (`v_kpi_*`), versioned in migrations.

### B.6.3 Metric registry (Analytics explorer, `/admin/analytics`)

| ID | Requirement |
|---|---|
| BKO-250 | Metrics are rows in `metric_definitions`: key, name, domain (one of 11: Liquidity, Creative results, Retention and economics, Matching, Brands, Creators, Production and review SLA, Money, Content performance, Funnel drop-offs, Community/AI/Safety/Support), description, formula text, SQL view name, unit, grain (live snapshot at query time, day, week, month), phase (pilot, after pilot, when the feature exists), source (North-Star B.6.1, main 27.1 KPI, catalogue), daily review group, target, amber and red thresholds, direction (higher, lower, monitor), customer audience (staff only, brand, creator, both), allowed filters, owner role, visibility roles, version, status (draft, live, retired). The 510-metric catalogue (FD-22, seed file `dynamisia_metric_catalogue_510.xlsx`, IDs M-001 to M-510) is loaded into this table by a migration in P1 with B.6.1 and B.6.2: the 382 pilot metrics as `live`, the others as `draft` until their phase. Visibility follows roles-table row 1: Support sees support metrics, Trust and Safety sees safety metrics, Account managers see their own workspaces only. The code doesn't change when metrics are added. A metric's definition here and its view must match; a change creates a new version. |
| BKO-251 | Sources: Cloud SQL read replica views over operational tables, `ledger_entries`, and `product_events` (pseudonymised, parent 22.12); heavy aggregations MAY be exported nightly to BigQuery (Google Cloud) and queried there. |
| BKO-252 | Global filters: date range, country, currency (or "converted to EUR" with the rate date), niche, objective, campaign type (one-time, recurring), payer type (brand, agency), budget mode, workspace size. Filters a metric doesn't support are disabled with a tooltip. |
| BKO-253 | Exports: CSV and PDF, logged; AM exports contain only their scope; no personal data in exports except Finance payout exports. |
| BKO-254 | Small numbers: any cell computed from fewer than 5 records shows the value with a "small sample" marker. |

### B.6.4 Founders' daily pilot review (`/admin`, tab Today; FD-23)

| ID | Requirement |
|---|---|
| BKO-255 | **Where.** Between `pilot_start_date` and `pilot_end_date` (config), the Overview `/admin` opens on a **Today** tab; the existing KPI cards and queues move to a **Live** tab. Access follows roles-table row 1 (Support sees support metrics, Trust and Safety sees safety metrics, Account managers see their own workspaces); the review log follows row 69. |
| BKO-256 | **Daily snapshot.** BKO-JOB-031 runs at 06:30 Europe/Lisbon and stores yesterday's value of every metric with a `daily_review_group` (50 in the catalogue) in `pilot_daily_snapshots`, with numerator, denominator, sample size and currency. It recomputes the previous 7 days so late data (results, refunds) is counted. A metric that fails to compute shows "Not computed" and alerts Super admins. |
| BKO-257 | **Layout.** Eight groups in this order, each answering one question: 1 Brands (are brands coming and launching?), 2 Creators (are creators joining and ready?), 3 Matching (are we matching fast?), 4 Production (is work on time?), 5 Quality (is the work good?), 6 Content performance (is the content performing for brands?), 7 Money (does the money work and reconcile?), 8 Trust and support. Each metric shows yesterday, last 7 days, pilot to date, target, status (green, amber, red against the thresholds; grey "Monitor" when there is no target), change against the previous 7 days, and a line since the pilot start. Clicking opens the metric in the Analytics explorer with the same filters. |
| BKO-258 | **What's working, what isn't.** Rule-based lists, recomputed with the snapshot: the 3 strongest and 3 weakest groups by first-version approval rate, by median hook rate and by median paid CTR, grouped by format, hook variant, objective, niche, creator skill level, platform and placement (groups under 5 records are left out and counted as "small sample"); every red metric; **Stuck now**: the oldest item in each queue (staff review, creator review, pre-check, review window, final third, releases, shipping, tickets, results checkpoints more than 3 days late). An optional Dyna paragraph summarises the day from these numbers only, labelled "Draft by Dyna: check the numbers" (P1). |
| BKO-259 | **Daily review log.** Notes, decisions and actions (owner, due date, status open or done), each optionally linked to a metric or a record. Open actions carry over day to day until done. "Mark today reviewed" records who reviewed and when; missed days are listed. History by date. Every Monday a weekly summary of the 7 days is added to the log. |
| BKO-278 | **Digest.** BKO-JOB-031 sends N-STF-25 at 07:30 Europe/Lisbon to Super admins (other staff can opt in): red and amber metrics, the "Stuck now" list and actions due today, with a link to the Today tab. |
| BKO-279 | **Targets and thresholds.** Each daily metric has a target, amber and red thresholds and a direction in `metric_definitions`. Defaults: the B.6.1 targets and the rule timers (72 h confirmation, 72 h review window, 48 h managed shortlist, 24 h support reply, 0 reconciliation discrepancies, 0 blocked releases, 100% results reporting in the pilot); the other daily metrics start as "Monitor" until the founders set a target. Super admins edit them (versioned, audited). |
| BKO-280 | **Results follow-up.** Publications whose 7-day or 30-day results are more than 3 days late appear in "Stuck now" and in the account manager's or Operations' task list with the workspace contact, so the founders can follow up (main RES-004). |
| BKO-281 | **Pilot end report.** On `pilot_end_date` (and on demand) a PDF report: every B.6.1 target with its result, the 50 daily metrics from start to end, the strongest and weakest groups, and the full decision log. Logged export (BKO-253). |

---

### B.6.5 Metric groups and dashboards (FD-24, v2.7)

The Analytics explorer opens on **11 group cards** (group 11 added for usage and engagement, FD-34). Each group answers one question, has one colour used on every chart, card border and chip of that group, and opens a group dashboard. Group membership follows the catalogue domain; Liquidity and Matching are merged.

| # | Group | Colour | Question | Catalogue | Metrics | Sub-groups (chips) | Charts on the dashboard |
|---|---|---|---|---|---|---|---|
| 1 | Brands | Blue #2F6FED | Are brands coming and launching? | M-189 to M-236 | 48 | Acquisition · Onboarding and profile · Campaign set-up mix · Payment readiness | New workspaces per week (bars) · stage mix (donut) · objective mix (horizontal bars) · usage rights requested (donut) |
| 2 | Creators | Pink #F27A9B | Are creators joining and ready? | M-237 to M-286 | 50 | Sign-up and review · Supply mix · Payout readiness · Per-creator record | Sign-ups vs approved (lines) · country mix (donut) · format capability (bars) · review outcomes (donut) |
| 3 | Matching and supply | Violet #7C5CE0 | Are we matching fast enough? | M-001 to M-048 and M-141 to M-188 | 96 | Supply and demand by niche · Staff gate queue · Speed to match · Fit and usage-rights fees | Fill rate gauge vs 80% · creators per open slot by niche (bars, red under 1) · hours to staff match (line with 48 h target) · decline reasons (donut) |
| 4 | Production and SLA | Gold #E0A030 | Is work on time? | M-287 to M-334 | 48 | Turnaround and deadlines · Brand review window · Funding timing · Shipping | On-time delivery (area line) · jobs by status (bars) · hours from submission to final 1/3 (bars) · shipping incidents (donut) |
| 5 | Creative quality | Green #1E8E5A | Is the work good? | M-049 to M-094 | 46 | First-version approval · Revisions and rejections · Brief quality · Asset completeness | First-version approval gauge vs 65% · with vs without Dyna brief (bars) · revision reasons (donut) · approval by format (bars) |
| 6 | Content performance | Peach #FEB28E | Is the content working once published? | M-391 to M-426 | 36 | **Video attention** (hook rate = 3-second views ÷ views, completion, average watch time) · **Engagement** (engagement rate, shares and saves per 1,000 views, views) · **Paid ads** (CTR, CPM, cost per click, CPA, ROAS) · **Publishing and rights** (published share, results reported at 7 and 30 days, rights expiring) | Hook rate by format (bars) · engagement per 1,000 views (bars) · paid CTR and CPA (lines) · results reported vs 100% (gauges) |
| 7 | Money | Navy #1D3557 | Is the money right? | M-335 to M-390 | 56 | Collected and held · Revenue · Payouts and transfers · Refunds, chargebacks, reconciliation | GMV by month (bars) · revenue split commission vs brand fees (donut) · funds held by milestone (bars) · funding success (line) |
| 8 | Retention and unit economics | Teal #1BA6A6 | Do brands come back, and does each job pay? | M-095 to M-140 | 46 | Brand repeat and churn · Revenue per brand, campaign, job · Contribution and Stripe fees · Creator repeat work | 60-day repeat (line with 40% target) · revenue per job breakdown (bars) |
| 9 | Funnels | Sky #8EC5FC | Where do people drop off? | M-427 to M-468 | 42 | Brand funnel · Creator funnel · Job funnel · Mobile and upload | Three funnels with step conversion % |
| 10 | Trust, support and AI | Red #C53030 | Are people safe and helped? | M-469 to M-510 | 42 | Support · Safety and masking · Disputes · Dyna adoption and quality | Support 24 h gauge · masking events per week (bars) · ticket topics (donut) · Dyna adoption (area line) |
| 11 | Usage and engagement | Slate #64748B | How much do people use Dynamisia, and how do brands work with creators? | M-511 to M-530 (new in v2.7, FD-33, FD-34, FD-35) | 20 | Campaign review before going live · Platform usage · Brand and creator engagement · Insights and help from the team | Time to campaign decision (line with 24 h target) · active users by role (bars) · feature use (donut) · reply times brand ↔ creator (lines) · brands and creators needing attention (live tiles) |
| | **Total** | | | | **530** | | |

| ID | Requirement |
|---|---|
| BKO-282 | Each group dashboard shows, in order: the question; 4 headline numbers with trend; 2 to 4 charts as listed; the sub-group chips (each filters the metric list); the full metric list of the group (name, value, target, status, small-sample marker, "also shown to customers" tag). |
| BKO-283 | Chart rules: bars for comparisons, lines for time with the target as a dashed red line, donuts only for mixes of up to 6 parts, gauges only for the six B.6.1 targets and 100% reporting targets, funnels for step conversion. Every chart has a text value on or beside it and works without colour (WCAG 2.1 AA). |
| BKO-284 | The Today tab (B.6.4) shows the same groups in the same colours, red and amber groups first, each card linking to its group dashboard. |
| BKO-286 | Every one of the 510 metrics has a fixed group, sub-group and chart type (B.6.6). A metric is never shown outside its group colour. New metrics added to the catalogue must be given a group, sub-group and chart before they go live. |
| BKO-285 | Group colours are fixed tokens; brands blue and creators pink match the customer apps. The groups are staff-only; brands and creators see only their own metrics (main 6.5, 16.7). |

### B.6.6 Every metric in its group, sub-group and chart (FD-24, v2.7)

All 530 catalogue metrics (510 from v2.6 plus M-511 to M-530 added in v2.7 for campaign review, usage and engagement), placed in the 11 groups of B.6.5. Each sub-group is one row of cards on the group dashboard; each metric shows the chart named here, in its group colour. "Today" = also on the founders' daily review (B.6.4). ★ = pilot North-Star target (B.6.1). The same list is in `claude/dynamisia_metric_groups_530.csv`.

#### Group 1 Brands · Blue #2F6FED · 48 metrics (32 live at launch)

Question: **Are brands coming and launching?**

**1A Acquisition and activity** (9)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-190 | Registered brands | count | Bars by week | Live |  |
| M-191 | Brands active in last 90 days | count | Bars by week | Live |  |
| M-192 | New brand workspaces | count | Bars by week | Live | Yes |
| M-193 | Agency workspaces | count | Bars by week | Live |  |
| M-194 | Client workspaces per agency | ratio | Bars by week | After pilot |  |
| M-201 | Brand signup-to-campaign rate | % | Line over time (weekly %) | Live | Yes |
| M-202 | Median days to first published campaign | days | Line over time with target line | Live |  |
| M-207 | Campaigns per active brand | ratio | Bars by week | Live |  |
| M-208 | Brands with 2 or more campaigns | count | Bars by week | Live |  |

**1B Onboarding and profile** (10)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-195 | Brand onboarding completion | % | Line over time (weekly %) | Live | Yes |
| M-196 | Brand profile completion (7 of 7) | % | Line over time (weekly %) | Live |  |
| M-197 | Median profile items done | count | Bars by week | Live |  |
| M-198 | Brands with a SMART objective | % | Line over time (weekly %) | After pilot |  |
| M-199 | Objectives with initiatives | % | Line over time (weekly %) | After pilot |  |
| M-200 | Campaigns created from an initiative | % | Line over time (weekly %) | After pilot |  |
| M-209 | Brand team size median | count | Bars by week | After pilot |  |
| M-210 | Workspaces with more than one member | % | Line over time (weekly %) | After pilot |  |
| M-211 | Invites to teammates accepted | % | Line over time (weekly %) | After pilot |  |
| M-236 | Account-manager coverage | % | Line over time (weekly %) | After pilot |  |

**1C Brief and wizard** (7)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-189 | Brief completion rate | % | Line over time (weekly %) | Live |  |
| M-203 | Brands with a draft never published | count | Bars by week | Live |  |
| M-204 | Draft campaigns open | count | Live number tile (red when above 0) + 4-week bars | Live | Yes |
| M-205 | Draft abandonment rate | % | Line over time (weekly %) | Live |  |
| M-206 | Wizard completion rate | % | Line over time (weekly %) | Live | Yes |
| M-230 | Brands using the Brief Qualifier | % | Line over time (weekly %) | After pilot |  |
| M-231 | Qualifier hand-off rate | % | Line over time (weekly %) | After pilot |  |

**1D What brands ask for (campaign mix)** (18)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-212 | Brand industry mix | % | Donut (share of each part) | Live |  |
| M-213 | Brand company stage mix | % | Donut (share of each part) | Live |  |
| M-214 | Brand country mix | % | Donut (share of each part) | Live |  |
| M-215 | Brand currency mix | % | Donut (share of each part) | Live |  |
| M-216 | Campaign objective mix | % | Donut (share of each part) | Live |  |
| M-217 | Content format mix | % | Donut (share of each part) | Live |  |
| M-218 | Platform format mix | % | Donut (share of each part) | Live |  |
| M-219 | Raw footage requested | % | Line over time (weekly %) | Live |  |
| M-220 | Shipping campaigns share | % | Line over time (weekly %) | Live |  |
| M-221 | Usage-rights selection mix | % | Donut (share of each part) | Live |  |
| M-222 | Paid social rights requested | % | Line over time (weekly %) | Live |  |
| M-223 | Perpetual rights requested | % | Line over time (weekly %) | Live |  |
| M-224 | Exclusivity requested | % | Line over time (weekly %) | After pilot |  |
| M-225 | Revision rounds configured | ratio | Bars by week | Live |  |
| M-226 | Median video length requested | count | Bars by week | After pilot |  |
| M-227 | Assets per creator median | count | Sortable table, one row per creator | Live |  |
| M-228 | Recurring campaigns share | % | Line over time (weekly %) | After pilot |  |
| M-229 | Campaign visibility mix | % | Donut (share of each part) | Live |  |

**1E Payment readiness and risk** (4)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-232 | Brands with a payment method saved | % | Line over time (weekly %) | After pilot |  |
| M-233 | Brands with an unpaid funding request over 7 days | count | Bars by week | Live |  |
| M-234 | Brand NPS (when surveyed) | score | Number tile with trend | After pilot |  |
| M-235 | Brands flagged by staff | count | Bars by week | After pilot |  |

#### Group 2 Creators · Pink #F27A9B · 50 metrics (45 live at launch)

Question: **Are creators joining and ready to work?**

**2A Sign-up and review** (10)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-243 | Creator sign-ups | count | Bars by week | Live | Yes |
| M-244 | Approved creators | count | Bars by week | Live | Yes |
| M-245 | Creators pending review | count | Live number tile (red when above 0) + 4-week bars | Live | Yes |
| M-246 | Median time to creator review | hours | Line over time with target line | Live | Yes |
| M-247 | Creator approval rate at review | % | Line over time (weekly %) | Live |  |
| M-248 | Changes requested at review | % | Line over time (weekly %) | Live |  |
| M-249 | Creator rejection rate at review | % | Line over time (weekly %) | Live |  |
| M-250 | Resubmissions approved | % | Line over time (weekly %) | After pilot |  |
| M-251 | Creator onboarding completion | % | Line over time (weekly %) | Live |  |
| M-252 | Median onboarding duration | hours | Line over time with target line | Live |  |

**2B Supply mix and capabilities** (15)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-253 | Portfolio samples per approved creator | ratio | Bars by week | Live |  |
| M-254 | Creators with 3 or more samples | % | Line over time (weekly %) | Live |  |
| M-255 | Creators offering raw footage | % | Line over time (weekly %) | Live |  |
| M-256 | Creators with SaaS or app demo experience | % | Line over time (weekly %) | Live |  |
| M-257 | Creators with physical product experience | % | Line over time (weekly %) | Live |  |
| M-258 | Creator language mix | % | Donut (share of each part) | Live |  |
| M-259 | Creator country mix | % | Donut (share of each part) | Live |  |
| M-260 | Creator niche mix | % | Donut (share of each part) | Live |  |
| M-261 | Creator format capability mix | % | Donut (share of each part) | Live |  |
| M-262 | Creator skill level mix | % | Donut (share of each part) | After pilot |  |
| M-263 | Median starting fee | money | Bars by month (split by currency) | Live |  |
| M-264 | Median turnaround offered | days | Line over time with target line | Live |  |
| M-265 | Creators offering each usage right | % | Line over time (weekly %) | Live |  |
| M-266 | Creators with fee included in budget | % | Line over time (weekly %) | Live |  |
| M-267 | Creators missing a rights rate | % | Line over time (weekly %) | Live |  |

**2C Activation (first application, selection)** (3)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-271 | Creators with first application | % | Line over time (weekly %) | Live |  |
| M-272 | Median days to first application | days | Line over time with target line | Live |  |
| M-273 | Creators with first selection | % | Line over time (weekly %) | Live |  |

**2D Payouts and earnings** (8)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-242 | Creator earnings on the way | money | Bars by month (split by currency) | Live |  |
| M-268 | Payout-ready creators | % | Line over time (weekly %) | Live | Yes |
| M-269 | Creators on manual bank payouts | % | Line over time (weekly %) | Live |  |
| M-270 | Bank details waiting for verification | count | Live number tile (red when above 0) + 4-week bars | Live |  |
| M-274 | Creators with first payout | % | Line over time (weekly %) | Live |  |
| M-275 | Median days to first payout | days | Line over time with target line | Live |  |
| M-281 | Creator earnings median | money | Bars by month (split by currency) | Live |  |
| M-282 | Creator earnings total | money | Bars by month (split by currency) | Live |  |

**2E Each creator's record** (10)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-237 | Creator first-version approval rate (per creator) | % | Sortable table, one row per creator | Live |  |
| M-238 | Creator selection rate (per creator) | % | Sortable table, one row per creator | Live |  |
| M-239 | Creator average turnaround (per creator) | hours | Sortable table, one row per creator | Live |  |
| M-240 | Profile views by brands (per creator) | count | Sortable table, one row per creator | Live |  |
| M-241 | Times shortlisted (per creator) | count | Sortable table, one row per creator | Live |  |
| M-276 | Creator approval rate (per creator) | % | Sortable table, one row per creator | Live |  |
| M-277 | Creator revision rate (per creator) | % | Sortable table, one row per creator | Live |  |
| M-278 | Creator on-time rate (per creator) | % | Sortable table, one row per creator | Live |  |
| M-279 | Completed jobs per creator | ratio | Sortable table, one row per creator | Live |  |
| M-280 | Top-decile creator share of jobs | % | Line over time (weekly %) | After pilot |  |

**2F Safety and churn** (4)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-283 | Creators suspended or restricted | count | Bars by week | Live |  |
| M-284 | Creators with an under-18 hold | count | Bars by week | Live |  |
| M-285 | Creator churn (90 days) | % | Line over time (weekly %) | After pilot |  |
| M-286 | Creator NPS (when surveyed) | score | Number tile with trend | After pilot |  |

#### Group 3 Matching and supply · Violet #7C5CE0 · 96 metrics (69 live at launch)

Question: **Are we matching creators to campaigns fast enough?**

**3A Demand: campaigns and slots** (14)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-001 | Published campaigns | count | Bars by week | Live | Yes |
| M-002 | Published slots | count | Bars by week | Live |  |
| M-003 | Open slots now | count | Live number tile (red when above 0) + 4-week bars | Live |  |
| M-028 | Brands with an open campaign | count | Live number tile (red when above 0) + 4-week bars | Live |  |
| M-029 | Slots per published campaign | ratio | Bars by week | Live |  |
| M-030 | Average budget per slot | money | Bars by month (split by currency) | Live |  |
| M-031 | Median budget per slot | money | Bars by month (split by currency) | Live |  |
| M-032 | Slots below the creator's starting fee | % | Line over time (weekly %) | After pilot |  |
| M-035 | Slots closed unfilled | % | Line over time (weekly %) | Live |  |
| M-036 | Campaigns cancelled before selection | % | Line over time (weekly %) | Live |  |
| M-037 | Recurring cycles started | count | Bars by week | After pilot |  |
| M-038 | Recurring cycles skipped unfunded | % | Line over time (weekly %) | After pilot |  |
| M-047 | Campaigns published per week | count | Bars by week | Live |  |
| M-048 | Active campaigns | count | Bars by week | Live |  |

**3B Supply coverage** (13)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-018 | Supply-demand ratio by niche | ratio | Horizontal bars by niche | Live |  |
| M-019 | Niches with no eligible creator | count | Bars by week | Live |  |
| M-020 | Eligible creators per open slot | ratio | Bars by week | Live |  |
| M-021 | Language coverage gap | % | Line over time (weekly %) | Live |  |
| M-022 | Country coverage gap | % | Line over time (weekly %) | Live |  |
| M-023 | Approved creators available now | count | Live number tile (red when above 0) + 4-week bars | Live | Yes |
| M-024 | Creators at capacity | % | Line over time (weekly %) | After pilot |  |
| M-025 | Creator utilisation | % | Line over time (weekly %) | Live |  |
| M-026 | Active creators (30 days) | count | Bars by week | Live |  |
| M-027 | Dormant approved creators | % | Line over time (weekly %) | After pilot |  |
| M-039 | Cross-niche recommendations shown | count | Bars by week | After pilot |  |
| M-040 | Cross-niche application rate | % | Line over time (weekly %) | After pilot |  |
| M-041 | Cross-niche staff approval rate | % | Line over time (weekly %) | After pilot |  |

**3C Applications and invitations** (15)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-006 | Campaigns with zero applications after 48 h | % | Line over time (weekly %) | Live |  |
| M-007 | Applications per published campaign | ratio | Bars by week | Live | Yes |
| M-008 | Applications per open slot | ratio | Bars by week | Live |  |
| M-009 | Staff-approved applications per slot | ratio | Bars by week | Live |  |
| M-010 | Median time to first application | hours | Line over time with target line | Live |  |
| M-011 | Median time to third application | hours | Line over time with target line | After pilot |  |
| M-012 | Invitations per published slot | ratio | Bars by week | Live |  |
| M-013 | Invitation acceptance rate | % | Line over time (weekly %) | Live |  |
| M-014 | Invitation expiry rate | % | Line over time (weekly %) | Live |  |
| M-175 | Applications per creator | ratio | Sortable table, one row per creator | Live |  |
| M-176 | Proposal length median | count | Bars by week | After pilot |  |
| M-177 | Applications with portfolio match | % | Line over time (weekly %) | After pilot |  |
| M-178 | Brand invitations sent per campaign | ratio | Bars by week | Live |  |
| M-179 | Brand invitations declined by staff | % | Line over time (weekly %) | Live |  |
| M-180 | Staff invitations on the brand's behalf | count | Bars by week | Live |  |

**3D Staff gate (manual matching)** (12)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-042 | Pending staff review queue size | count | Live number tile (red when above 0) + 4-week bars | Live | Yes |
| M-043 | Oldest item in staff review | hours | Line over time with target line | Live | Yes |
| M-044 | Staff decisions per day | count | Bars by week | Live |  |
| M-045 | Staff decline rate | % | Line over time (weekly %) | Live |  |
| M-046 | Staff decisions undone | % | Line over time (weekly %) | Live |  |
| M-156 | Fit label shown on matches | % | Line over time (weekly %) | Live |  |
| M-157 | Decline reasons distribution | % | Donut (share of each part) | Live |  |
| M-158 | Hard-filter fail rate | % | Line over time (weekly %) | After pilot |  |
| M-159 | Matches blocked: profile not reviewed | % | Line over time (weekly %) | Live |  |
| M-160 | Matches blocked: rights fee to agree | % | Line over time (weekly %) | Live |  |
| M-161 | Matches blocked: rights fee over budget | % | Line over time (weekly %) | Live |  |
| M-181 | Manual matches recorded | count | Bars by week | Live |  |

**3E Speed to match** (15)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-004 | Campaign fill rate ★ > 80% | % | Gauge with target > 80% + 4-week line | Live | Yes |
| M-005 | Creator-match rate | % | Line over time (weekly %) | Live |  |
| M-015 | Managed-match requests | count | Bars by week | Live |  |
| M-016 | Managed shortlists delivered within 48 h | % | Line over time (weekly %) | Live | Yes |
| M-017 | Median creators per managed shortlist | count | Bars by week | Live |  |
| M-033 | Replacement requests | count | Bars by week | Live |  |
| M-034 | Replacement filled within 48 h | % | Line over time (weekly %) | Live |  |
| M-141 | Median time to staff match ★ < 48 h | hours | Gauge with target < 48 h + 4-week line | Live | Yes |
| M-142 | Median time to confirmed match | hours | Line over time with target line | Live | Yes |
| M-143 | Average time to match | hours | Line over time with target line | Live |  |
| M-144 | P90 time to confirmed match | hours | Line over time with target line | After pilot |  |
| M-145 | Time from staff approval to brand selection | hours | Line over time with target line | Live |  |
| M-146 | Time from selection to creator confirmation | hours | Line over time with target line | Live |  |
| M-147 | Confirmation within 72 h | % | Line over time (weekly %) | Live | Yes |
| M-155 | Managed vs open fill time gap | hours | Line over time with target line | After pilot |  |

**3F Selection and match quality** (17)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-148 | Creator acceptance rate | % | Line over time (weekly %) | Live |  |
| M-149 | Selections declined by the creator | % | Line over time (weekly %) | Live |  |
| M-150 | Selections expired | % | Line over time (weekly %) | Live |  |
| M-151 | Brand selection rate of approved applicants | % | Line over time (weekly %) | Live |  |
| M-152 | Approved applications never reviewed by the brand | % | Line over time (weekly %) | After pilot |  |
| M-153 | Managed shortlist conversion | % | Line over time (weekly %) | Live |  |
| M-154 | Managed shortlist picks per shortlist | ratio | Bars by week | Live |  |
| M-172 | First-time creators matched | % | Line over time (weekly %) | Live |  |
| M-173 | Repeat creator-brand pairs | % | Line over time (weekly %) | After pilot |  |
| M-174 | Creators applying to 5 or more campaigns without a selection | count | Bars by week | After pilot |  |
| M-182 | Match quality: approved without revision | % | Line over time (weekly %) | After pilot |  |
| M-183 | Match quality: dispute rate by origin | % | Line over time (weekly %) | After pilot |  |
| M-184 | Matching learning records | count | Bars by week | After pilot |  |
| M-185 | Niche equivalences used | % | Line over time (weekly %) | After pilot |  |
| M-186 | Match score coverage (after pilot) | % | Line over time (weekly %) | After pilot |  |
| M-187 | Match score to selection correlation (after pilot) | ratio | Bars by week | After pilot |  |
| M-188 | Ask Dynamisia threads before confirmation | % | Line over time (weekly %) | Live |  |

**3G Fit and usage-rights fees** (10)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-162 | Matches with a usage-rights fee | % | Line over time (weekly %) | Live |  |
| M-163 | Usage-rights fee added on top share | % | Line over time (weekly %) | Live |  |
| M-164 | Median usage-rights fee per job | money | Bars by month (split by currency) | Live |  |
| M-165 | Usage-rights fee as share of budget | % | Line over time (weekly %) | After pilot |  |
| M-166 | Rights fee re-acceptances | count | Bars by week | After pilot |  |
| M-167 | Language match on confirmed jobs | % | Line over time (weekly %) | Live |  |
| M-168 | Location match on confirmed jobs | % | Line over time (weekly %) | Live |  |
| M-169 | Format capability match | % | Line over time (weekly %) | Live |  |
| M-170 | Turnaround fit | % | Line over time (weekly %) | After pilot |  |
| M-171 | Budget fit | % | Line over time (weekly %) | After pilot |  |

#### Group 4 Production and SLA · Gold #E0A030 · 48 metrics (44 live at launch)

Question: **Is work delivered and reviewed on time?**

**4A Turnaround and deadlines** (16)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-289 | Average turnaround | hours | Line over time with target line | Live |  |
| M-290 | Median turnaround | hours | Line over time with target line | Live |  |
| M-291 | P90 turnaround | hours | Line over time with target line | After pilot |  |
| M-292 | On-time delivery | % | Line over time (weekly %) | Live | Yes |
| M-293 | Late deliveries | count | Bars by week | Live |  |
| M-294 | Median lateness | hours | Line over time with target line | Live |  |
| M-295 | Delivery overdue now | count | Live number tile (red when above 0) + 4-week bars | Live | Yes |
| M-296 | Jobs at deadline risk | count | Live number tile (red when above 0) + 4-week bars | Live | Yes |
| M-297 | Deadline extensions | % | Line over time (weekly %) | Live |  |
| M-298 | Median extension length | days | Line over time with target line | Live |  |
| M-299 | Deadline pauses | count | Bars by week | Live |  |
| M-300 | Production within 48 hours | % | Line over time (weekly %) | Live |  |
| M-301 | Production within 7 days | % | Line over time (weekly %) | Live |  |
| M-330 | Jobs cancelled during production | % | Line over time (weekly %) | Live |  |
| M-331 | Creator no-shows | % | Line over time (weekly %) | Live |  |
| M-332 | Recurring cycle on-time rate | % | Line over time (weekly %) | After pilot |  |

**4B Revision timing** (2)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-302 | Revision turnaround | hours | Line over time with target line | Live |  |
| M-303 | Revision delivered within 72 h | % | Line over time (weekly %) | Live |  |

**4C Brand review window (72 h)** (7)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-287 | Content ready to use | count | Bars by week | Live |  |
| M-288 | Assets awaiting brand review | count | Live number tile (red when above 0) + 4-week bars | Live |  |
| M-304 | Brand review time | hours | Line over time with target line | Live |  |
| M-305 | Brand reviews within 72 h | % | Line over time (weekly %) | Live | Yes |
| M-306 | Review window ended without a decision | % | Line over time (weekly %) | Live |  |
| M-307 | Review escalations open | count | Live number tile (red when above 0) + 4-week bars | Live |  |
| M-308 | Review window extended once | % | Line over time (weekly %) | Live |  |

**4D Funding timing (2/3, final 1/3, release)** (7)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-309 | Final third funding time | hours | Line over time with target line | Live |  |
| M-310 | Final third waiting now | count | Live number tile (red when above 0) + 4-week bars | Live | Yes |
| M-311 | Final third unfunded after 72 h | % | Line over time (weekly %) | Live |  |
| M-312 | Approval to release time | hours | Line over time with target line | Live |  |
| M-313 | Releases blocked | count | Live number tile (red when above 0) + 4-week bars | Live | Yes |
| M-314 | 2/3 funding time after confirmation | hours | Line over time with target line | Live |  |
| M-315 | 2/3 funding overdue | % | Line over time (weekly %) | Live |  |

**4E Cycle time** (3)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-316 | Time from publish to production start | hours | Line over time with target line | Live |  |
| M-317 | End-to-end campaign cycle time | days | Line over time with target line | Live |  |
| M-318 | End-to-end job cycle time | days | Line over time with target line | Live |  |

**4F Shipping** (8)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-319 | Shipping quote time | hours | Line over time with target line | Live |  |
| M-320 | Ship after funding time | hours | Line over time with target line | Live |  |
| M-321 | Transit time | days | Line over time with target line | Live |  |
| M-322 | Shipping incidents | % | Line over time (weekly %) | Live | Yes |
| M-323 | Shipping incident mix | % | Donut (share of each part) | After pilot |  |
| M-324 | Replacement shipments | count | Bars by week | Live |  |
| M-325 | Shipping quote vs actual difference | money | Bars by month (split by currency) | Live |  |
| M-326 | Shipping adjustments unpaid after 7 days | count | Bars by week | Live |  |

**4G Staff pre-check and SLAs** (5)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-327 | Pre-check time | hours | Line over time with target line | Live |  |
| M-328 | Pre-check within 4 working hours | % | Line over time (weekly %) | After pilot |  |
| M-329 | Moderation queue size | count | Live number tile (red when above 0) + 4-week bars | Live |  |
| M-333 | SLA breaches per week | count | Bars by week | Live |  |
| M-334 | Open staff tasks overdue | count | Live number tile (red when above 0) + 4-week bars | Live |  |

#### Group 5 Creative quality · Green #1E8E5A · 46 metrics (28 live at launch)

Question: **Is the work good the first time?**

**5A Approval and rejection** (11)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-049 | First-version approval rate ★ > 65% | % | Gauge with target > 65% + 4-week line | Live | Yes |
| M-057 | Approval at version 2 | % | Line over time (weekly %) | Live |  |
| M-058 | Approval at version 3 or later | % | Line over time (weekly %) | Live |  |
| M-059 | Rejection rate | % | Line over time (weekly %) | Live | Yes |
| M-060 | Rejection reason mix | % | Donut (share of each part) | Live |  |
| M-073 | Brand rating of delivered work (private) | score | Number tile with trend | After pilot |  |
| M-074 | Approval rate by objective | % | Line over time (weekly %) | After pilot |  |
| M-075 | Approval rate by format | % | Line over time (weekly %) | After pilot |  |
| M-076 | Approval rate by creator skill level | % | Line over time (weekly %) | After pilot |  |
| M-091 | Recurring cycle approval rate | % | Line over time (weekly %) | After pilot |  |
| M-092 | Creator quality trend | % | Line over time (weekly %) | After pilot |  |

**5B Revisions** (7)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-050 | Revision rate | % | Line over time (weekly %) | Live | Yes |
| M-051 | Revision rounds per approved job | ratio | Bars by week | Live |  |
| M-052 | Jobs using all included revisions | % | Line over time (weekly %) | Live |  |
| M-053 | Extra revision requests | count | Bars by week | After pilot |  |
| M-054 | Revision requests with a timestamp | % | Line over time (weekly %) | Live |  |
| M-055 | Revision comments per request | ratio | Bars by week | Live |  |
| M-056 | Revision reason mix | % | Donut (share of each part) | After pilot |  |

**5C Brief quality and Dyna** (12)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-069 | Brief confirmations ticked | % | Line over time (weekly %) | Live |  |
| M-070 | Brief acknowledged before production | % | Line over time (weekly %) | Live |  |
| M-071 | Brief updates after selection | % | Line over time (weekly %) | Live |  |
| M-077 | Approval rate with Dyna brief | % | Line over time (weekly %) | Live | Yes |
| M-078 | Approval rate without Dyna brief | % | Line over time (weekly %) | Live |  |
| M-079 | Dyna brief approval lift | % | Line over time (weekly %) | After pilot |  |
| M-080 | Revision rate with Dyna brief | % | Line over time (weekly %) | Live |  |
| M-081 | Briefs with a do-not-say section | % | Line over time (weekly %) | Live |  |
| M-082 | Briefs with a shot list | % | Line over time (weekly %) | Live |  |
| M-083 | Brief placeholder detected | % | Line over time (weekly %) | Live |  |
| M-084 | Brief length median | count | Bars by week | After pilot |  |
| M-085 | Claims flagged in briefs | % | Line over time (weekly %) | After pilot |  |

**5D Delivery completeness and checks** (16)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-061 | Deliverables returned at moderation | % | Line over time (weekly %) | Live | Yes |
| M-062 | Deliverables blocked for safety | % | Line over time (weekly %) | Live |  |
| M-063 | Pre-check reason mix | % | Donut (share of each part) | After pilot |  |
| M-064 | Assets per submission | ratio | Bars by week | Live |  |
| M-065 | Submissions with raw footage | % | Line over time (weekly %) | Live |  |
| M-066 | Submissions with all assets mapped | % | Line over time (weekly %) | Live |  |
| M-067 | Wrong aspect ratio share | % | Line over time (weekly %) | After pilot |  |
| M-068 | Video length within brief | % | Line over time (weekly %) | After pilot |  |
| M-072 | Hooks delivered per job | ratio | Bars by week | After pilot |  |
| M-086 | Claims flagged in deliverables | % | Line over time (weekly %) | After pilot |  |
| M-087 | Disputes about quality | % | Line over time (weekly %) | Live |  |
| M-088 | Approved assets | count | Bars by week | Live |  |
| M-089 | Approved assets per completed campaign | ratio | Bars by week | Live |  |
| M-090 | Asset delivery completeness | % | Line over time (weekly %) | Live |  |
| M-093 | Portfolio permission granted | % | Line over time (weekly %) | After pilot |  |
| M-094 | Assets with captions or on-screen text | % | Line over time (weekly %) | After pilot |  |

#### Group 6 Content performance · Peach #FEB28E · 36 metrics (29 live at launch)

Question: **Is the content working once it is published?**

**6A Video attention (hook rate, completion, watch time)** (3)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-396 | Median 3-second view rate (hook rate) | % | Line over time (weekly %) | Live | Yes |
| M-397 | Median completion rate | % | Line over time (weekly %) | Live |  |
| M-398 | Median average watch time | seconds | Line over time with target line | Live |  |

**6B Organic engagement (views, engagement, shares, saves)** (4)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-395 | Median views per organic post | count | Bars by week | Live |  |
| M-399 | Median engagement rate | % | Line over time (weekly %) | Live | Yes |
| M-400 | Shares per 1,000 views | ratio | Bars by week | Live |  |
| M-401 | Saves per 1,000 views | ratio | Bars by week | Live |  |

**6C Paid ads (CTR, CPM, cost per click, CPA, ROAS)** (6)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-402 | Median paid CTR (click-through rate) | % | Line over time (weekly %) | Live | Yes |
| M-403 | Median CPM | money | Bars by month (split by currency) | Live |  |
| M-404 | Median cost per click | money | Bars by month (split by currency) | Live |  |
| M-405 | Median CPA | money | Bars by month (split by currency) | Live | Yes |
| M-406 | Median ROAS | ratio | Bars by week | After pilot |  |
| M-409 | Paid placements share | % | Line over time (weekly %) | Live |  |

**6D Publishing and results reporting** (8)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-391 | Published assets | % | Line over time (weekly %) | Live | Yes |
| M-392 | Publications logged | count | Bars by week | Live |  |
| M-393 | Results reporting rate (7 days) | % | Line over time (weekly %) | Live | Yes |
| M-394 | Results reporting rate (30 days) | % | Line over time (weekly %) | Live |  |
| M-407 | Results shared with creators | % | Line over time (weekly %) | Live |  |
| M-408 | Results imported by CSV | % | Line over time (weekly %) | After pilot |  |
| M-415 | Brands updating objective KPIs | % | Line over time (weekly %) | After pilot |  |
| M-416 | Objectives with a logged KPI value | % | Line over time (weekly %) | After pilot |  |

**6E Downloads and asset library** (4)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-411 | Approved assets downloaded | % | Line over time (weekly %) | Live |  |
| M-412 | Median time to first download | hours | Line over time with target line | Live |  |
| M-413 | Assets never downloaded after 30 days | % | Line over time (weekly %) | Live |  |
| M-414 | Assets library size per brand | count | Bars by week | Live |  |

**6F Usage rights on assets** (11)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-410 | Placements outside rights blocked | count | Live number tile (red when above 0) + 4-week bars | Live |  |
| M-417 | Rights expiring in 30 days | count | Bars by week | Live |  |
| M-418 | Rights expired | count | Bars by week | Live |  |
| M-419 | Rights extension requests | count | Bars by week | After pilot |  |
| M-420 | Rights extension acceptance | % | Line over time (weekly %) | After pilot |  |
| M-421 | Assets with paid social rights | % | Line over time (weekly %) | Live |  |
| M-422 | Assets with perpetual rights | % | Line over time (weekly %) | Live |  |
| M-423 | Assets with raw footage rights | % | Line over time (weekly %) | Live |  |
| M-424 | Asset formats delivered mix | % | Donut (share of each part) | Live |  |
| M-425 | Usage-rights agreements signed | count | Bars by week | Live |  |
| M-426 | Content takedown requests | count | Bars by week | After pilot |  |

#### Group 7 Money · Navy #1D3557 · 56 metrics (52 live at launch)

Question: **Is the money right?**

**7A GMV and collections** (12)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-335 | Total campaign value (GMV) | money | Bars by month (split by currency) | Live | Yes |
| M-336 | GMV by currency | money | Bars by month (split by currency) | Live |  |
| M-337 | Payer totals collected | money | Bars by month (split by currency) | Live |  |
| M-349 | Milestone 1 funded | money | Bars by month (split by currency) | Live |  |
| M-350 | Milestone 2 funded | money | Bars by month (split by currency) | Live |  |
| M-351 | Milestone 3 funded | money | Bars by month (split by currency) | Live |  |
| M-352 | Add-on usage-rights fees funded | money | Bars by month (split by currency) | Live |  |
| M-353 | Shipping prepaid collected | money | Bars by month (split by currency) | Live |  |
| M-354 | Shipping adjustments collected | money | Bars by month (split by currency) | Live |  |
| M-355 | Shipping adjustments refunded | money | Bars by month (split by currency) | Live |  |
| M-356 | Carrier costs paid | money | Bars by month (split by currency) | Live |  |
| M-357 | Shipping prepaid balance | money | Bars by month (split by currency) | Live |  |

**7B Revenue and fees** (9)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-338 | Brand fees collected | money | Bars by month (split by currency) | Live |  |
| M-339 | Brand fees recognised | money | Bars by month (split by currency) | Live |  |
| M-340 | Brand fees deferred now | money | Bars by month (split by currency) | Live |  |
| M-341 | Brand fees refunded | money | Bars by month (split by currency) | Live |  |
| M-342 | Commission recognised | money | Bars by month (split by currency) | Live |  |
| M-343 | Estimated Dynamisia commission | money | Bars by month (split by currency) | Live |  |
| M-344 | Dynamisia revenue | money | Bars by month (split by currency) | Live | Yes |
| M-345 | Creator net released | money | Bars by month (split by currency) | Live |  |
| M-346 | Usage-rights fees released | money | Bars by month (split by currency) | Live |  |

**7C Funds held and funding requests** (4)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-347 | Payer funds held now | money | Bars by month (split by currency) | Live | Yes |
| M-348 | Funds held per active job | money | Bars by month (split by currency) | Live |  |
| M-362 | Funding requests open | count | Live number tile (red when above 0) + 4-week bars | Live |  |
| M-363 | Median time to pay a funding request | hours | Line over time with target line | Live |  |

**7D Payment success** (4)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-358 | Funding success rate | % | Line over time (weekly %) | Live | Yes |
| M-359 | Funding failure reason mix | % | Donut (share of each part) | Live |  |
| M-360 | Payments needing authentication | % | Line over time (weekly %) | After pilot |  |
| M-361 | Payment method mix | % | Donut (share of each part) | Live |  |

**7E Refunds and dispute settlements** (6)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-364 | Refunds decided | money | Bars by month (split by currency) | Live | Yes |
| M-365 | Refunds settled | money | Bars by month (split by currency) | Live |  |
| M-366 | Refunds pending | money | Bars by month (split by currency) | Live |  |
| M-367 | Median refund settlement time | days | Line over time with target line | Live |  |
| M-368 | Refund count by cause | count | Donut (share of each part) | Live |  |
| M-369 | Settlements from disputes | money | Bars by month (split by currency) | Live |  |

**7F Payouts and transfers** (9)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-370 | Stripe transfers created | count | Bars by week | Live |  |
| M-371 | Stripe transfer failure rate | % | Line over time (weekly %) | Live |  |
| M-372 | Transfers retried | count | Bars by week | Live |  |
| M-373 | Manual payouts pending | count | Live number tile (red when above 0) + 4-week bars | Live |  |
| M-374 | Manual payouts within 5 working days | % | Line over time (weekly %) | Live |  |
| M-375 | Manual payout bank fees | money | Bars by month (split by currency) | Live |  |
| M-376 | FX differences on manual payouts | money | Bars by month (split by currency) | After pilot |  |
| M-377 | Stripe fees absorbed | money | Bars by month (split by currency) | Live |  |
| M-378 | Stripe balance moved to bank | money | Bars by month (split by currency) | Live |  |

**7G Chargebacks and two-person approvals** (5)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-379 | Chargebacks opened | count | Live number tile (red when above 0) + 4-week bars | Live |  |
| M-380 | Chargebacks won | % | Line over time (weekly %) | After pilot |  |
| M-381 | Chargeback losses | money | Bars by month (split by currency) | Live |  |
| M-382 | Two-person approvals pending | count | Live number tile (red when above 0) + 4-week bars | Live |  |
| M-383 | Median second-approval time | hours | Line over time with target line | Live |  |

**7H Reconciliation, ledger, invoices, tax** (7)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-384 | Financial reconciliation ★ 0 | count | Gauge with target 0 + 4-week line | Live | Yes |
| M-385 | Reconciliation failures by check | count | Donut (share of each part) | Live |  |
| M-386 | Ledger groups unbalanced | count | Bars by week | Live |  |
| M-387 | Ledger corrections | count | Bars by week | Live |  |
| M-388 | Invoices issued | count | Bars by week | Live |  |
| M-389 | Credit notes issued | count | Bars by week | Live |  |
| M-390 | Tax on Dynamisia fees | money | Bars by month (split by currency) | After pilot |  |

#### Group 8 Retention and unit economics · Teal #1BA6A6 · 46 metrics (19 live at launch)

Question: **Do brands come back, and does each job make money?**

**8A Brand repeat and churn** (11)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-095 | 60-day repeat rate ★ > 40% | % | Gauge with target > 40% + 4-week line | Live | Yes |
| M-096 | Repeat-brand rate | % | Line over time (weekly %) | Live |  |
| M-097 | Median days between campaigns | days | Line over time with target line | Live |  |
| M-098 | Second campaign within 30 days | % | Line over time (weekly %) | Live |  |
| M-099 | Brand 90-day retention | % | Line over time (weekly %) | After pilot |  |
| M-100 | Brand 180-day retention | % | Line over time (weekly %) | After pilot |  |
| M-101 | Brand churn | % | Line over time (weekly %) | After pilot |  |
| M-102 | Campaigns per brand per quarter | ratio | Bars by week | After pilot |  |
| M-120 | Budget growth for returning brands | % | Line over time (weekly %) | After pilot |  |
| M-121 | Slots growth for returning brands | % | Line over time (weekly %) | After pilot |  |
| M-126 | Brand-creator rehire rate | % | Line over time (weekly %) | After pilot |  |

**8B Revenue per brand, campaign and job** (13)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-103 | Revenue per brand | money | Bars by month (split by currency) | Live |  |
| M-104 | Revenue per campaign | money | Bars by month (split by currency) | Live |  |
| M-105 | Revenue per job | money | Bars by month (split by currency) | Live |  |
| M-106 | GMV per brand | money | Bars by month (split by currency) | Live |  |
| M-107 | Brand lifetime GMV | money | Bars by month (split by currency) | After pilot |  |
| M-108 | Brand lifetime revenue | money | Bars by month (split by currency) | After pilot |  |
| M-119 | Average order value | money | Bars by month (split by currency) | Live |  |
| M-127 | Cohort GMV by signup month | money | Bars by month (split by currency) | After pilot |  |
| M-128 | Cohort revenue by signup month | money | Bars by month (split by currency) | After pilot |  |
| M-137 | Revenue concentration (top 5 brands) | % | Line over time (weekly %) | After pilot |  |
| M-138 | Gross revenue run rate | money | Bars by month (split by currency) | After pilot |  |
| M-139 | Forecast commission on in-flight jobs | money | Bars by month (split by currency) | Live |  |
| M-140 | Pilot exit readiness | count | Bars by week | Live |  |

**8C Margins and costs** (10)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-109 | Take rate | % | Line over time (weekly %) | Live |  |
| M-110 | Commission take rate | % | Line over time (weekly %) | Live |  |
| M-111 | Brand fee share of revenue | % | Line over time (weekly %) | Live |  |
| M-112 | Stripe fees as share of revenue | % | Line over time (weekly %) | Live |  |
| M-113 | Stripe fees per job | money | Bars by month (split by currency) | Live |  |
| M-114 | Contribution per job | money | Bars by month (split by currency) | After pilot |  |
| M-115 | Contribution margin | % | Line over time (weekly %) | After pilot |  |
| M-116 | Shipping cost absorbed by Dynamisia | money | Bars by month (split by currency) | Live |  |
| M-117 | Refunds as share of GMV | % | Line over time (weekly %) | Live |  |
| M-118 | Chargeback losses as share of revenue | % | Line over time (weekly %) | After pilot |  |

**8D Creator retention and earnings** (5)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-122 | Creator 60-day repeat work | % | Line over time (weekly %) | Live |  |
| M-123 | Creator retention 90 days | % | Line over time (weekly %) | After pilot |  |
| M-124 | Creator earnings per active month | money | Bars by month (split by currency) | After pilot |  |
| M-125 | Creator lifetime earnings | money | Bars by month (split by currency) | After pilot |  |
| M-136 | Usage-rights fee share of creator earnings | % | Line over time (weekly %) | After pilot |  |

**8E Acquisition, managed funds, agency and recurring share** (7)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-129 | Payback on acquisition (when tracked) | count | Bars by week | After pilot |  |
| M-130 | Brand acquisition cost (when tracked) | money | Bars by month (split by currency) | After pilot |  |
| M-131 | Creator acquisition cost (when tracked) | money | Bars by month (split by currency) | After pilot |  |
| M-132 | Managed fund balances held | money | Bars by month (split by currency) | After pilot |  |
| M-133 | Managed fund utilisation | % | Line over time (weekly %) | After pilot |  |
| M-134 | Agency share of GMV | % | Line over time (weekly %) | After pilot |  |
| M-135 | Recurring share of GMV | % | Line over time (weekly %) | After pilot |  |

#### Group 9 Funnels · Sky #8EC5FC · 42 metrics (36 live at launch)

Question: **Where do people drop off?**

**9A Sign-up and email verification** (4)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-427 | Sign-up start to completion (brand) | % | Funnel step (bar with step conversion %) | Live |  |
| M-428 | Sign-up start to completion (creator) | % | Funnel step (bar with step conversion %) | Live |  |
| M-429 | Email verification rate (brand) | % | Line over time (weekly %) | Live |  |
| M-430 | Email verification rate (creator) | % | Line over time (weekly %) | Live |  |

**9B Onboarding** (4)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-431 | Brand onboarding drop-off | % | Bars by step (where people leave) | Live |  |
| M-432 | Creator onboarding drop-off | % | Bars by step (where people leave) | Live |  |
| M-433 | Creator onboarding step drop-off | % | Bars by step (where people leave) | Live |  |
| M-434 | Brand onboarding step drop-off | % | Bars by step (where people leave) | Live |  |

**9C Campaign creation and first payment** (10)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-435 | Wizard step drop-off | % | Bars by step (where people leave) | Live |  |
| M-436 | Wizard step 1 to step 2 | % | Funnel step (bar with step conversion %) | Live |  |
| M-437 | Wizard brief step to budget step | % | Funnel step (bar with step conversion %) | Live |  |
| M-438 | Wizard budget step to publish | % | Funnel step (bar with step conversion %) | Live |  |
| M-439 | Publish to 1/3 funding | % | Funnel step (bar with step conversion %) | Live |  |
| M-440 | Funding started to succeeded | % | Funnel step (bar with step conversion %) | Live |  |
| M-441 | Checkout abandonment | % | Line over time (weekly %) | Live |  |
| M-442 | Qualifier start to suggestion | % | Funnel step (bar with step conversion %) | After pilot |  |
| M-443 | Qualifier suggestion to hand-off | % | Funnel step (bar with step conversion %) | After pilot |  |
| M-444 | Qualifier hand-off to publish | % | Funnel step (bar with step conversion %) | After pilot |  |

**9D Brand lifecycle funnel** (3)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-445 | Brand funnel: onboarding to first campaign | % | Funnel step (bar with step conversion %) | Live |  |
| M-446 | Brand funnel: first campaign to first approval | % | Funnel step (bar with step conversion %) | Live |  |
| M-447 | Brand funnel: first approval to repeat | % | Funnel step (bar with step conversion %) | Live |  |

**9E Creator lifecycle funnel** (8)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-448 | Creator funnel: sign-up to approved | % | Funnel step (bar with step conversion %) | Live |  |
| M-449 | Creator funnel: approved to first application | % | Funnel step (bar with step conversion %) | Live |  |
| M-450 | Creator funnel: first application to first selection | % | Funnel step (bar with step conversion %) | Live |  |
| M-451 | Creator funnel: first selection to first payout | % | Funnel step (bar with step conversion %) | Live |  |
| M-452 | Creator application rate | % | Line over time (weekly %) | Live |  |
| M-453 | Opportunity list to detail view | % | Funnel step (bar with step conversion %) | Live |  |
| M-454 | Application started to submitted | % | Funnel step (bar with step conversion %) | Live |  |
| M-455 | Invitation opened to accepted | % | Funnel step (bar with step conversion %) | Live |  |

**9F Job funnel** (7)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-456 | Selection to confirmation drop-off | % | Funnel step (bar with step conversion %) | Live |  |
| M-457 | Confirmation to 2/3 funding | % | Funnel step (bar with step conversion %) | Live |  |
| M-458 | Production start to submission | % | Funnel step (bar with step conversion %) | Live |  |
| M-459 | Submission to final third funding | % | Funnel step (bar with step conversion %) | Live |  |
| M-460 | Final third to approval | % | Funnel step (bar with step conversion %) | Live |  |
| M-461 | Upload started to submitted | % | Funnel step (bar with step conversion %) | Live |  |
| M-462 | Upload failures | % | Line over time (weekly %) | Live |  |

**9G Payout set-up, mobile and help** (6)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-463 | Payout setup started to active | % | Funnel step (bar with step conversion %) | Live |  |
| M-464 | Payout setup drop-off by step | % | Bars by step (where people leave) | After pilot |  |
| M-465 | Mobile share of creator sessions | % | Line over time (weekly %) | Live |  |
| M-466 | Mobile upload completion | % | Line over time (weekly %) | Live |  |
| M-467 | Help article before drop-off | % | Bars by step (where people leave) | After pilot |  |
| M-468 | Language switch before drop-off | % | Bars by step (where people leave) | After pilot |  |

#### Group 10 Trust, support and AI · Red #C53030 · 42 metrics (28 live at launch)

Question: **Are people safe, helped and well served by Dyna?**

**10A Support** (12)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-469 | Support first reply within 24 h ★ 100% | % | Gauge with target 100% + 4-week line | Live | Yes |
| M-470 | Tickets created | count | Bars by week | Live |  |
| M-471 | Tickets per active user | ratio | Bars by week | Live |  |
| M-472 | Median first reply time | hours | Line over time with target line | Live |  |
| M-473 | Median resolution time | hours | Line over time with target line | Live |  |
| M-474 | Tickets reopened | % | Line over time (weekly %) | Live |  |
| M-475 | Ticket category mix | % | Donut (share of each part) | Live |  |
| M-476 | Tickets open now | count | Live number tile (red when above 0) + 4-week bars | Live | Yes |
| M-477 | Support satisfaction | % | Line over time (weekly %) | After pilot |  |
| M-478 | Help article views per ticket | ratio | Bars by week | After pilot |  |
| M-479 | Help article helpful rate | % | Line over time (weekly %) | After pilot |  |
| M-480 | Ask Dynamisia threads | count | Bars by week | Live |  |

**10B Dyna (AI)** (10)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-481 | Dyna drafts per campaign | ratio | Bars by week | Live |  |
| M-482 | Brief sections kept as drafted | % | Line over time (weekly %) | Live |  |
| M-483 | Brief sections redrafted | % | Line over time (weekly %) | Live |  |
| M-484 | Dyna thumbs-up rate | % | Line over time (weekly %) | Live |  |
| M-485 | Dyna adoption | % | Line over time (weekly %) | Live |  |
| M-486 | Dyna translation drafts reviewed | % | Line over time (weekly %) | After pilot |  |
| M-487 | Translate button use | ratio | Bars by week | After pilot |  |
| M-488 | AI requests flagged for review | % | Line over time (weekly %) | After pilot |  |
| M-489 | AI cost per campaign | money | Bars by month (split by currency) | After pilot |  |
| M-490 | AI latency p90 | seconds | Line over time with target line | After pilot |  |

**10C Safety and masking** (10)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-491 | Safety reports received | count | Bars by week | Live |  |
| M-492 | Safety cases open | count | Live number tile (red when above 0) + 4-week bars | Live | Yes |
| M-493 | Median safety case resolution | hours | Line over time with target line | Live |  |
| M-494 | Safety action mix | % | Donut (share of each part) | Live |  |
| M-495 | Message masking events | count | Bars by week | Live |  |
| M-496 | Users with repeated masking | count | Bars by week | Live |  |
| M-497 | Off-platform payment attempts | count | Bars by week | Live | Yes |
| M-498 | Suspected-minor reviews filed | count | Bars by week | Live |  |
| M-499 | Sign-ups blocked by block list | count | Live number tile (red when above 0) + 4-week bars | Live |  |
| M-500 | Bans executed | count | Bars by week | Live |  |

**10D Disputes** (4)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-501 | Open disputes | count | Live number tile (red when above 0) + 4-week bars | Live | Yes |
| M-502 | Dispute rate | % | Line over time (weekly %) | Live |  |
| M-503 | Median dispute resolution time | days | Line over time with target line | Live |  |
| M-504 | Dispute outcome mix | % | Donut (share of each part) | Live |  |

**10E Community and growth** (6)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-505 | Community posts | count | Bars by week | After pilot |  |
| M-506 | Community answered rate | % | Line over time (weekly %) | After pilot |  |
| M-507 | Academy lessons completed | count | Bars by week | After pilot |  |
| M-508 | Challenge submissions | count | Bars by week | After pilot |  |
| M-509 | Shop purchases | count | Bars by week | After pilot |  |
| M-510 | Broadcasts sent | count | Bars by week | After pilot |  |

#### Group 11 Usage and engagement · Slate #64748B · 20 metrics (20 live at launch)

Question: **How much do people use Dynamisia, and how do brands work with creators?**

**11A Campaign review before going live** (4)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-511 | Median time to campaign review decision | hours | Line over time with target line | Live | Yes |
| M-512 | Campaigns accepted at first review | % | Line over time (weekly %) | Live |  |
| M-513 | Campaigns returned to the brand | % | Line over time (weekly %) | Live |  |
| M-514 | Campaigns rejected at review | % | Line over time (weekly %) | Live |  |

**11B Platform usage** (6)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-515 | Daily active users by role | count | Bars by week | Live |  |
| M-516 | Weekly active users by role | count | Bars by week | Live |  |
| M-517 | Monthly active users by role | count | Bars by week | Live |  |
| M-518 | Sessions per active user | ratio | Bars by week | Live |  |
| M-519 | Mobile share of all sessions | % | Line over time (weekly %) | Live |  |
| M-520 | Feature use mix by screen | % | Donut (share of each part) | Live |  |

**11C Brand and creator engagement** (6)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-521 | Brands active in the last 14 days | % | Line over time (weekly %) | Live |  |
| M-522 | Brand median reply time to creators | hours | Line over time with target line | Live |  |
| M-523 | Creator median reply time to brands | hours | Line over time with target line | Live |  |
| M-524 | Messages per job (each way) | ratio | Bars by week | Live |  |
| M-525 | Brands needing attention now | count | Live number tile (red when above 0) + 4-week bars | Live | Yes |
| M-526 | Creators needing attention now | count | Live number tile (red when above 0) + 4-week bars | Live | Yes |

**11D Insights and help from the team** (4)

| ID | Metric | Unit | Chart | At launch | Today |
|---|---|---|---|---|---|
| M-527 | Insights sent by staff | count | Bars by week | Live |  |
| M-528 | Insights marked helpful | % | Line over time (weekly %) | Live |  |
| M-529 | Nudges acted on within 7 days | % | Line over time (weekly %) | Live |  |
| M-530 | Help calls booked | count | Bars by week | Live |  |


## B.7 Back Office API (`/admin/api/*`)

### B.7.1 Conventions

| Topic | Rule |
|---|---|
| Style | REST, JSON, UTF-8. Base `https://admin.dynamisia.com/admin/api`. Versioning by header `Dynamisia-Api-Version: 2026-11-21` (dated); breaking changes get a new date. |
| Authentication | Staff session cookie (B.1.1) with verified TOTP; CSRF token header `X-CSRF-Token` on every mutation (double-submit). Service-to-service calls (jobs) use Google-signed OIDC tokens for the system identity, never staff cookies. |
| Authorisation | Role, extra permission and scope checked per request (B.1.3 to B.1.6). Forbidden: `403`. |
| Audit reason | `audit_reason` in body or `X-Audit-Reason` header on every mutation (BKO-005); `reason_code` where the endpoint lists codes. |
| Step-up | Endpoints marked **SU** require a fresh step-up (`POST /auth/step-up`, valid 10 min per action family); otherwise `401 step_up_required`. |
| Idempotency | Every mutation that moves money, sends notifications or creates records MUST send `Idempotency-Key` (UUID). Same key + same body within 24 h returns the original response; same key + different body returns `422 idempotency_key_reused` (parent `idempotency_keys`). |
| Concurrency | Records carry `version` (integer). Decision and update endpoints require `If-Match: <version>`; stale: `409 version_conflict`. |
| Pagination | Cursor-based: `?limit=25` (max 100) `&cursor=...`; responses include `next_cursor`. Sorting `?sort=field` or `-field` from an allowlist per endpoint. |
| Filtering | Query parameters named after fields; multi-values comma-separated; dates ISO 8601. |
| Errors | `application/problem+json` (RFC 9457): `type`, `title`, `status`, `code`, `detail`, `errors[]` (field-level), `request_id`. |
| Rate limits | Per staff user: 600 reads/min, 60 mutations/min, 10 reveals/min, 5 exports/hour; `429` with `Retry-After`. Cloud Armor per IP on top. |
| Redaction | Fields the caller can't read are `null` and listed in `redacted[]` (B.1.6). Brand-facing APIs never include address or phone keys (BKO-136). |
| Time and money | Timestamps UTC ISO 8601; money as `{ "amount_minor": 30000, "currency": "EUR" }`. |
| Async work | Long operations (exports, reconciliation on demand, broadcasts) return `202` with a `job_id`; poll `GET /jobs/:id` or listen on the SSE stream. |

**Common error codes**: `audit_reason_required`, `step_up_required`, `mfa_enrollment_required`, `forbidden`, `not_found`, `version_conflict`, `idempotency_key_reused`, `invalid_transition`, `creator_not_reviewed`, `hard_filter_failed`, `capacity_full`, `self_approval_forbidden`, `threshold_requires_second_approval`, `amount_exceeds_funded`, `reconciliation_blocked`, `impersonation_read_only`, `feature_disabled`, `rate_limited`.

### B.7.2 Endpoint catalogue

Roles: SA super_admin · OPS operations · FIN finance · SUP support · TS trust_safety · AM account_manager (scoped). "(R)" = read with redaction. **SU** = step-up. **2P** = two-person rule above threshold.

**Session, search, live updates**

| ID | Method and path | Roles | Purpose |
|---|---|---|---|
| BKO-API-019 | `POST /auth/step-up` | All staff | Verify a TOTP code for an action family |
| BKO-API-020 | `GET /me` | All staff | Profile, roles, permissions, scope, session expiry |
| BKO-API-123 | `GET /search?q=` | All staff (scoped) | Omnibox (B.2.4) |
| BKO-API-122 | `GET /stream` | All staff | SSE: SLA pill counts, presence, job progress |
| BKO-API-021 | `POST /reveals` | Per B.1.6 | Body `{target_type, target_id, field_group, reason_code, audit_reason}`; returns values and `expires_at` |

**Overview and analytics**

| ID | Method and path | Roles | Purpose |
|---|---|---|---|
| BKO-API-001 | `GET /overview/north-star` | All staff (scoped) | Gate tracker, queues, KPI cards, reconciliation status |
| BKO-API-117 | `GET /metrics` | SA, OPS, FIN; SUP, TS, AM limited | Metric registry list |
| BKO-API-118 | `GET /metrics/:key/series` | SA, OPS, FIN; SUP, TS, AM limited | Time series with filters |
| BKO-API-119 | `POST /metrics/exports` | SA, OPS, FIN; SUP, TS, AM limited | CSV or PDF export (async, logged) |

**Manual matching**

| ID | Method and path | Roles | Purpose |
|---|---|---|---|
| BKO-API-002 | `GET /matching/queue?tab=managed\|applied\|invited\|replacement` | SA, OPS; SUP, TS (R); AM (R, scoped) | Paginated queue sorted by deadline, then waiting time |
| BKO-API-003 | `GET /matching/campaigns/:id/candidates` | SA, OPS | Hard-filtered candidates with facts, no score; socials `null` until revealed |
| BKO-API-025 | `GET /creators/:id/inspector` | SA, OPS; TS (R) | Inspector tabs data |
| BKO-API-004 | `POST /matching/decisions` | SA, OPS | Approve or decline (contract below). Alias `POST /matching/decide` kept for one release |
| BKO-API-022 | `POST /matching/decisions/:id/undo` | SA, OPS | Within 15 min and before the other side acted (BKO-068) |
| BKO-API-023 | `POST /campaigns/:id/managed-shortlist/items` | SA, OPS | Add a creator with the brand-visible reason |
| BKO-API-024 | `POST /campaigns/:id/managed-shortlist/deliver` | SA, OPS | Requires at least `managed_shortlist_min` items; sends N-BRD-07 and staff invitations |

**Creators**

| ID | Method and path | Roles | Purpose |
|---|---|---|---|
| BKO-API-026 | `GET /creators` | SA, OPS; FIN, SUP, TS (R) | Directory and queues |
| BKO-API-027 | `GET /creators/:id` | SA, OPS; FIN, SUP, TS (R) | Detail with redaction |
| BKO-API-005 | `POST /creators/:id/verification` | SA, OPS | `{decision: approve\|request_changes\|reject, checklist:{...}, items_to_fix[], message, reject_reason, audit_reason}` |
| BKO-API-028 | `POST /creators/:id/flags` | SA, OPS, TS | Internal flag |
| BKO-API-029 | `POST /creators/:id/suspension` / `DELETE /creators/:id/suspension` | SA, OPS, TS | Suspend or reinstate |
| BKO-API-030 | `PATCH /creators/:id/staff-attributes` | SA, OPS | Quality tier, level override, max concurrent jobs |
| BKO-API-031 | `POST /creators/:id/star-adjustments` | SA, OPS, TS | `{amount, reason}`; writes `star_entries` |
| BKO-API-032 | `POST /creators/:id/social-verifications` | SA, OPS | `{platform, follower_count, verified: true}` |

**Brands, workspaces, agencies, accounts**

| ID | Method and path | Roles | Purpose |
|---|---|---|---|
| BKO-API-033 | `GET /workspaces` | All staff (R; AM scoped) | Directory |
| BKO-API-034 | `GET /workspaces/:id` | All staff (R; AM scoped) | Detail |
| BKO-API-035 | `PATCH /workspaces/:id` | SA, OPS | AM assignment, budget mode (flag-gated), flag, suspend |
| BKO-API-036 | `POST /workspaces/:id/ownership-transfers` | SA (SU); OPS proposes | Emergency transfer (BKO-088) |
| BKO-API-006 | `POST /workspaces/:id/fund-deposits` | SA, FIN (SU, 2P) | Record a managed-fund deposit (ledger T-10) |
| BKO-API-007 | `POST /workspaces/:id/allocations` | SA, FIN, AM (scoped) | Allocate to a campaign (T-11) |
| BKO-API-038 | `PATCH /allocations/:id` | SA, FIN, AM (scoped) | Reduce or close an allocation |
| BKO-API-037 | `POST /workspaces/:id/fund-refunds` | SA, FIN (SU, 2P) | Refund unused balance (T-12) |
| BKO-API-039 | `GET /agencies`, `GET /agencies/:id` | All staff (R; AM scoped) | Tree and totals |
| BKO-API-040 | `PATCH /agencies/:id` | SA, OPS | Verify, flag, suspend, assign AM |
| BKO-API-041 | `POST /delegations/:id/actions` | SA, OPS | Revoke or restore with reason (BR-12) |
| BKO-API-042 | `GET /users`, `GET /users/:id` | SA, OPS, SUP, TS | Account search and detail |
| BKO-API-043 | `POST /users/:id/actions` | SA, OPS, SUP, TS; disable or reactivate SA only | `unlock`, `force_password_reset`, `resend_verification`, `revoke_sessions`, `require_mfa_reenrolment`, `lift_email_suppression`, `disable`, `reactivate` |
| BKO-API-044 | `POST /data-subject-requests` | SA, SUP | Open a request from a ticket |
| BKO-API-045 | `POST /data-subject-requests/:id/execute` | SA (SU) | Execute export, deletion or restriction after blocker checks |

**Campaigns, jobs, deliverables, notes**

| ID | Method and path | Roles | Purpose |
|---|---|---|---|
| BKO-API-046 | `GET /campaigns` | All staff (R; AM scoped) | List with risk badges |
| BKO-API-047 | `GET /campaigns/:id` | All staff (R; AM scoped) | Management page data |
| BKO-API-048 | `POST /campaigns/:id/interventions` | SA, OPS; AM (scoped: `extend_deadline`, `reassign_approver`) | `{action: extend_deadline\|pause\|resume\|close_slots\|reassign_approver\|cancel, ...}` |
| BKO-API-049 | `POST /campaigns/:id/status` | SA (SU) | Forced transition with reason |
| BKO-API-050 | `POST /jobs/:id/interventions` | SA, OPS; AM (scoped: `extend_deadline`) | `{action: extend_deadline\|manual_match\|pause\|resume, ...}`; `manual_match` SA, OPS only (BKO-103) |
| BKO-API-051 | `POST /notes` | All staff (scoped) | `{target_type, target_id, body}` internal note |
| BKO-API-052 | `GET /submissions?queue=precheck\|flagged\|review_sla` | SA, OPS, TS; FIN, SUP (R); AM (R, scoped) | Moderation and SLA queues |
| BKO-API-053 | `POST /submissions/:id/moderation` | SA, OPS; TS (`block` only) | `pass`, `return`, `block` |
| BKO-API-054 | `POST /submissions/:id/review-window-extensions` | SA, OPS, AM (scoped) | Once, up to 72 h, with reason |

**Disputes and cases**

| ID | Method and path | Roles | Purpose |
|---|---|---|---|
| BKO-API-055 | `GET /cases?type=dispute\|rejection\|cancellation&status=` | SA, OPS, TS; FIN, SUP (R) | Queue |
| BKO-API-056 | `POST /disputes/:id/proposals` | SA, OPS | Outcome proposal (contract below); notifies parties N-DSP-03 |
| BKO-API-012 | `POST /disputes/:id/confirmations` | SA, FIN (SU, 2P) | Confirm the money part; executes or creates an approval request (replaces v2.0 `/resolve`) |
| BKO-API-057 | (reserved: merged into BKO-API-012, Appendix E) | - | - |
| BKO-API-058 | `POST /disputes/:id/second-review` | SA, OPS with `dispute_lead` | Final decision on contested cases |
| BKO-API-059 | `GET /disputes/:id/export.pdf` | SA, OPS, FIN | Case export (logged) |

**Shipping**

| ID | Method and path | Roles | Purpose |
|---|---|---|---|
| BKO-API-008 | `GET /shipping/tasks` | SA, OPS; FIN (R, costs); SUP (R); AM (R, scoped) | Never returns address or phone; use `POST /reveals` (`field_group = shipping_destination`) |
| BKO-API-009 | `PATCH /shipping/tasks/:id` | SA, OPS | Status `shipped` (only from `ready_to_ship`) \| `delivered` \| `cancelled`, carrier, tracking, ETA, actual cost (contract below) |
| BKO-API-060 | `POST /shipping/tasks/:id/incidents` | SA, OPS | `{type: lost\|damaged\|returned\|customs, notes, pause_deadline: true}` |
| BKO-API-061 | `POST /shipping/tasks` | SA, OPS | Create a return task |
| BKO-API-124 | `POST /shipping/tasks/:id/quote` | SA, OPS | `{carrier, service, amount_minor, currency, transit_days, audit_reason}`; moves `quote_needed` → `quote_ready` and triggers the 2/3 request with the shipping line (FD-04) |

**Trust and safety, minors**

| ID | Method and path | Roles | Purpose |
|---|---|---|---|
| BKO-API-010 | `GET /safety/cases` | SA, TS; OPS, SUP (masked) | Cases with masked text; raw text only via reveal (`field_group = original_text`) |
| BKO-API-011 | `POST /safety/cases/:id/actions` | SA, TS; `ban` SA only (SU) | `{action: dismiss\|warn\|restrict\|suspend\|propose_ban\|ban, days, audit_reason}`. Covers roles-table rows 26 (actions) and 27 (`propose_ban` T&S, `ban` Super admin) |
| BKO-API-062 | `POST /safety/cases/:id/assign` | SA, TS | Assign handler |
| BKO-API-063 | `POST /messages/:id/hide` | SA, OPS, TS | Hide for policy reasons |
| BKO-API-064 | `GET /minors/reviews`, `POST /minors/reviews` | SA, OPS, TS | List and file suspected-minor reviews |
| BKO-API-065 | `POST /minors/reviews/:id/decision` | SA, TS (SU) | `cleared` or `confirmed` (creates blocklist hashes) |

**Finance**

| ID | Method and path | Roles | Purpose |
|---|---|---|---|
| BKO-API-013 | `GET /finance/reconciliation` | SA, FIN | Runs or returns the latest B.4.7 result |
| BKO-API-068 | `POST /finance/reconciliation/failures/:id/resolve` | SA, FIN | Mark a failing row resolved with explanation |
| BKO-API-066 | `GET /finance/jobs/:id/ledger` | SA, FIN; OPS, SUP, AM (R) | Job decomposition |
| BKO-API-067 | `GET /finance/journal` | SA, FIN | Entry groups |
| BKO-API-086 | `POST /finance/corrections` | SA, FIN (SU, 2P) | Reversing group T-99 |
| BKO-API-069 | `GET /finance/payments` | SA, FIN; OPS, SUP (R); AM (R, scoped) | Payments, milestones, final thirds waiting, blocked releases |
| BKO-API-070 | `POST /milestones/:id/hold`, `POST /milestones/:id/release-hold` | SA, FIN | Holds with reason (N-PAY-10) |
| BKO-API-071 | `POST /refunds` | SA, FIN (SU, 2P) | Staff refund linked to payments |
| BKO-API-072 | `POST /jobs/:id/release-on-instruction` | SA, FIN (SU, 2P) | Release with the payer's written instruction attached |
| BKO-API-073 | `POST /transfers/:id/retry` | SA, FIN | Retry a failed Stripe transfer |
| BKO-API-074 | `GET /invoices` | SA, FIN; OPS, SUP, AM (R) | Invoices and creator-fee invoices |
| BKO-API-075 | `POST /invoices/:id/credit-notes` | SA, FIN (SU) | Credit note with its own sequence |
| BKO-API-076 | `POST /invoices/:id/regenerate` | SA, FIN | New PDF version, same number |
| BKO-API-077 | `GET /manual-payout-accounts?status=` | SA, FIN | Bank details queue; numbers always masked in this list; full values only through `POST /reveals` (BKO-API-021, field group "Bank details", last 4 characters until then, B.1.6) |
| BKO-API-078 | `POST /manual-payout-accounts/:id/verification` | SA, FIN (SU) | `verified` \| `changes_needed` \| `rejected` |
| BKO-API-079 | `POST /manual-payouts/:id/record` | SA, FIN (SU, 2P) | Record a bank transfer with proof |
| BKO-API-080 | `GET /approval-requests` | SA, FIN | Approvals queue |
| BKO-API-014 | `POST /approval-requests/:id/approve` | SA, FIN (SU) | Second approval; `403 self_approval_forbidden` for the creator of the request |
| BKO-API-081 | `POST /approval-requests/:id/reject` | SA, FIN (SU) | Reject with reason |
| BKO-API-082 | `GET /chargebacks` | SA, FIN | With deadlines |
| BKO-API-083 | `POST /chargebacks/:id/evidence` | SA, FIN | Submit evidence to Stripe |
| BKO-API-084 | `GET /webhooks` | SA, FIN | Webhook log |
| BKO-API-085 | `POST /webhooks/:id/replay` | SA, FIN | Idempotent replay |

**Messages, broadcasts, support, help**

| ID | Method and path | Roles | Purpose |
|---|---|---|---|
| BKO-API-087 | `GET /threads` | SA, OPS, SUP, TS; FIN (R); AM (scoped) | Thread oversight (masked text; TS original via reveal) |
| BKO-API-088 | `POST /threads/:id/join` | SA, OPS, SUP, TS, AM (scoped) | Join as Dynamisia team (customer-visible). Finance never joins (row 36) |
| BKO-API-015 | `POST /threads/:id/messages` | SA, OPS, SUP, TS, AM (scoped); FIN for `is_internal_note = true` only | `{body, is_internal_note}`. Internal notes need no join: any role with row 37 posts them directly; customer-visible replies need a join first (BKO-API-088) |
| BKO-API-089 | `POST /broadcasts/preview` | SA, OPS, SUP | Draft and dry-run count with samples |
| BKO-API-016 | `POST /broadcasts` | SA, OPS | Send; requires a preview less than 5 min old; above 500 recipients a second staff confirmation |
| BKO-API-090 | `POST /broadcasts/:id/withdraw` | SA, OPS | Remove from in-app feeds |
| BKO-API-091 | `GET /tickets` | SA, OPS, FIN, SUP; TS, AM (R) | Support queue |
| BKO-API-092 | `GET /tickets/:id` | SA, OPS, FIN, SUP; TS, AM (R) | Ticket detail |
| BKO-API-093 | `POST /tickets/:id/replies` | SA, OPS, FIN, SUP | `{body, public}`; first public reply stops the SLA clock |
| BKO-API-094 | `PATCH /tickets/:id` | SA, OPS, FIN, SUP | Status, priority, assignee |
| BKO-API-095 | `POST /tickets/:id/merge` | SA, OPS, FIN, SUP | Merge duplicates |
| BKO-API-096 | `GET/POST/PATCH /help-articles` | SA, OPS, SUP; TS, AM (R) | CMS with versions, audience and locale |
| BKO-API-097 | `GET/PUT /support-shifts` | SA, SUP | Duty rota (built, not shown in the pilot UI; P2) |

**Community, growth, shop, qualifier**

| ID | Method and path | Roles | Purpose |
|---|---|---|---|
| BKO-API-098 | `POST /community/moderation` | SA, OPS, TS | Hide, restore, lock, pin; group link approvals |
| BKO-API-099 | `GET/POST/PATCH /challenges` | SA, OPS | Challenge editor |
| BKO-API-100 | `POST /challenge-submissions/:id/review` | SA, OPS, TS | `reviewed` or `featured` (Stars per config) |
| BKO-API-101 | `POST /products/:id/review` | SA, TS | Shop product approval |
| BKO-API-102 | `POST /shop-refunds/:id/decision` | SA, FIN, SUP | Shop refund decision |
| BKO-API-103 | `GET /qualifier/queue` | SA, OPS; AM (R, scoped) | Qualifier review |
| BKO-API-104 | `POST /qualifier/:id/review` | SA, OPS | Notes and next step (N-BRD-13) |
| BKO-API-105 | `PUT /qualifier/rules` | SA, OPS | Versioned weights |

**System**

| ID | Method and path | Roles | Purpose |
|---|---|---|---|
| BKO-API-106 | `GET /config` | SA, FIN | Current values, versions, releases |
| BKO-API-018 | `PUT /config` | SA; FIN (money keys only) (SU) | `{changes: [{key, value}], effective_at?, audit_reason}` creates a config release; invalidates the cache |
| BKO-API-107 | `POST /config/releases/:id/rollback` | SA (SU) | New release restoring a previous one |
| BKO-API-108 | `GET /feature-flags`, `PUT /feature-flags/:key` | SA (SU) | Flags |
| BKO-API-109 | `GET /staff` | SA | Staff list |
| BKO-API-110 | `POST /staff` | SA (SU) | Provision a staff user (BKO-001b) |
| BKO-API-111 | `PATCH /staff/:id/roles` | SA (SU) | Roles, extra permissions, AM assignments |
| BKO-API-112 | `POST /staff/:id/disable`, `POST /staff/:id/reactivate` | SA (SU) | BKO-004a |
| BKO-API-113 | `POST /staff/:id/mfa-reset` | SA (SU) | BKO-004b |
| BKO-API-114 | `GET /audit-events` | SA; OPS, FIN, TS (R) | Audit search |
| BKO-API-115 | `POST /audit-events/exports` | SA (SU) | Export (async, watermarked) |
| BKO-API-116 | `GET /audit-events/integrity?date=` | SA | Hash-chain verification |
| BKO-API-017 | `POST /impersonations` | SA, OPS, SUP, TS (SU) | `{target_user_id, reason_code, audit_reason}`; returns a 30-minute read-only preview session |
| BKO-API-121 | `DELETE /impersonations/:id` | Session owner, SA | End preview |
| BKO-API-120 | `GET /ai-requests`, `GET /ai-requests/:id` | SA, OPS with `ai_review` | AI review; opening content is a reveal |
| BKO-API-125 | `GET /content/strings` | SA, OPS, SUP | Search text keys by text, key, screen, term, locale status |
| BKO-API-126 | `PATCH /content/strings/:key` | SA, OPS, SUP | Save a draft value for one locale (Support drafts are suggestions; only SA or OPS can publish them) |
| BKO-API-127 | `POST /content/translations/ai-draft` | SA, OPS, SUP | Dyna drafts missing locales for a text, a screen or a language (async) |
| BKO-API-128 | `POST /content/releases` | SA, OPS | Publish drafts as a release; sensitive texts need a second approver; validation per BKO-273 |
| BKO-API-129 | `POST /content/releases/:id/rollback` | SA, OPS | New release restoring a previous one |
| BKO-API-130 | `GET /content/glossary`, `PUT /content/glossary/:term` | SA | Glossary entries and approved translations |
| BKO-API-131 | `POST /content/term-renames` | SA (SU) | Preview, then confirm a keyword rename across all texts and locales (one release) |
| BKO-API-132 | `POST /content/legal-versions` | SA (SU) | Publish a new legal page version, optionally requiring re-acceptance |
| BKO-API-133 | `GET /pilot/daily?date=` | SA, OPS, FIN; SUP, TS (R, own metrics); AM (R, scoped) | Today tab: snapshot values, statuses, working and not-working lists, stuck items |
| BKO-API-134 | `GET/POST/PATCH /pilot/review-entries` | SA, OPS, FIN | Daily review log: notes, decisions, actions, mark reviewed |
| BKO-API-135 | `PUT /pilot/targets/:metric_key` | SA (SU) | Target, thresholds, direction (versioned) |
| BKO-API-136 | `GET /content-results?workspace_id=&campaign_id=` | SA, OPS, FIN (R); SUP, TS (R, aggregated only); AM (R, scoped) | Brand-reported publications and results (main 12.3), read only |
| BKO-API-137 | `GET /pilot/report/export?from=&to=` | SA, OPS, FIN | Pilot report PDF (BKO-281), logged |

### B.7.3 Key contracts

**BKO-API-004 `POST /matching/decisions`**

Request:
```json
{
  "campaign_id": "6c1e...", "creator_id": "a91b...",
  "origin": "applied",
  "application_id": "f02d...", "invitation_id": null, "slot_id": null,
  "decision": "approve",
  "reason_code": "niche_portfolio_fit",
  "audit_reason": "Three SaaS demo samples, Portuguese and English, 3-day turnaround."
}
```
Headers: `Idempotency-Key`, `If-Match: 4` (version of the application or invitation).
Response `200`:
```json
{ "decision_id": "d7aa...", "application": { "id": "f02d...", "status": "new", "fit_label": "Matched by Dynamisia", "version": 5 },
  "notifications": ["N-BRD-01"], "learning_record_id": "lr_..." }
```
Errors: `409 creator_not_reviewed`, `409 hard_filter_failed` (with `failed_filters[]`), `409 capacity_full`, `409 version_conflict`, `422 audit_reason_required`.

**BKO-API-009 `PATCH /shipping/tasks/:id`**

```json
{ "status": "shipped", "carrier": "CTT", "tracking_number": "RR123456789PT",
  "tracking_url": "https://...", "estimated_delivery_date": "2026-11-26",
  "shipping_cost": { "amount_minor": 1290, "currency": "EUR" },
  "audit_reason": "Label bought, parcel handed to courier." }
```
Errors: `409 shipping_not_funded` (2/3 and shipping not yet paid; there is no override), `409 invalid_transition`. Response never includes destination fields.

**BKO-API-056 `POST /disputes/:id/proposals`**

```json
{ "outcome": "settlement",
  "creator_gross": { "amount_minor": 10000, "currency": "EUR" },
  "refund": { "amount_minor": 10000, "currency": "EUR" },
  "usage_rights_fee_to_creator": false,
  "account_actions": [],
  "message_to_parties": "Based on the brief and the two versions, we propose ...",
  "audit_reason": "Creator delivered v1 matching 2 of 3 checklist items; brand changed scope after v1." }
```
Validation: `creator_gross + refund == funded_minor` for the job (`422 amount_exceeds_funded` or `422 amounts_do_not_match_funded`); commission computed server-side and returned in the preview.

**BKO-API-012 `POST /disputes/:id/confirmations`**: `{ "proposal_id": "...", "audit_reason": "..." }`. If gross ≥ threshold: `202` with `approval_request_id` and status `awaiting_second_approval`; else executes and returns ledger group IDs.

**BKO-API-021 `POST /reveals`**: request `{ "target_type": "shipping_task", "target_id": "...", "field_group": "shipping_destination", "reason_code": "shipping_fulfilment", "audit_reason": "Booking courier label." }`; response `{ "values": {...}, "expires_at": "...", "reveal_id": "..." }`.

**BKO-API-018 `PUT /config`**: request `{ "changes": [{ "key": "creator_commission_bps", "value": 1500 }], "effective_at": null, "audit_reason": "..." }`; response `{ "release_number": 12, "versions": [{ "key": "creator_commission_bps", "version": 3 }] }`. Finance sending a non-money key: `403 forbidden`.

---

## B.8 Background jobs and SLA automation

All jobs run on Cloud Scheduler → Cloud Run (or Cloud Tasks for per-record timers backed by `scheduled_jobs`), as the system identity (BKO-015), idempotently (a rerun never duplicates notifications or money movements; dedupe keys in `outbox_messages`), with a lock per job type. Failures retry with exponential backoff (3 attempts) and then alert Super admins (N-STF-10 for money jobs, an ops alert otherwise).

| ID | Schedule | Responsibility |
|---|---|---|
| BKO-JOB-001 | Every 5 min | **Brand review window.** Submissions in review where `review_due_at <= now()` and no decision: run `approval_expiry_action` (`escalate_to_admin`: staff task + N-STF-05; `send_reminder_only`: N-BRD-05 every 24 h, task after 72 h more). Reminders at 48 h and 24 h before the end (N-BRD-05). **Never approves, never moves money** (XC-30). |
| BKO-JOB-002 | Every 15 min | **Creator confirmation.** Reminder at 48 h (N-CRT-06R). At 72 h: job → Expired, slot → Open, N-BRD-03 to the brand, item added to the matching queue tab "Replacement needed". M1 stays on the slot (JOB-006). |
| BKO-JOB-002b | Every 15 min | **Replacement window (CAN-005).** When the campaign's only remaining job ends before any job reached In production: start 48 h window, N-BRD-16 (and reminder at 24 h), N-STF-15. At expiry with no replacement selected: automatic brand-fee refund (T-08 from `brand_fee_deferred`), N-PAY-08. |
| BKO-JOB-003 | Every 5 min | **Support first reply.** At 20 h elapsed (4 h before breach): N-STF-08 to every Support-role user (both founders in the pilot, FD-08). At 24 h breach: N-STF-08 to Support leads and every Super admin, then hourly while overdue (SUP-012). |
| BKO-JOB-004 | Hourly (plus daily full run after Stripe's balance report) | **Reconciliation** (B.4.7). Any failure: N-STF-10 and payout block (BKO-152). |
| BKO-JOB-005 | Daily 06:00 UTC | **Recurring cycles.** 3 days before each cycle: N-PAY-06 to the payer (funding request for 2/3); for managed-fund campaigns, check the allocation covers the cycle, else N-STF-21 to the AM and N-PAY-01 to the payer. Skip unfunded cycles at start + 3 days (CYC-006), notify the creator, staff task; two skips in a row pause the campaign. |
| BKO-JOB-006 | Daily 08:00 UTC | **Usage rights expiry.** 30 days before a time-limited term ends: N-BRD-09; on the end date: "Expired rights" badge (AST-006). |
| BKO-JOB-007 | Every 15 min | **2/3 funding.** After creator confirmation (for shipping campaigns, after the shipping quote is saved, BKO-130a): N-PAY-03 at 24 h and 48 h; at 72 h staff task + N-STF-04. When funded later than 24 h after confirmation, extend the job deadline by the whole days between confirmation and funding, rounded up, with an Activity note (JOB-005). |
| BKO-JOB-008 | Hourly | **Delivery deadline.** N-CRT-09 at 3 days and 1 day before; at deadline + 1 day: risk badge, staff task, N-STF-06. Paused deadlines (shipping incidents) are skipped. |
| BKO-JOB-009 | Hourly | **Revision window.** N-CRT-12 one day before; risk badge when overdue. |
| BKO-JOB-010 | Every 15 min | **Final third during review (FD-01).** After submission, if 3/3 (plus add-ons) isn't funded: N-PAY-05 at 24 h and 48 h; at 48 h staff task + N-STF-09. Also retries releases blocked by holds or the reconciliation block once they clear. |
| BKO-JOB-011 | Every 15 min | **Managed shortlist SLA.** Internal alert at 36 h (N-STF-02 timing), breach at 48 h (red pill, Super admin email). |
| BKO-JOB-012 | Every 15 min | **Matching queue ageing.** Items waiting more than `matching_queue_alert_hours`: N-STF-20 (once per item, then daily). |
| BKO-JOB-013 | Daily 09:00 UTC | **Slots near deadline.** 2 days before the campaign deadline: prompt the brand to keep looking or close open slots (SLT-003). On the deadline: close remaining open slots and refund their M1 automatically (N-PAY-08). |
| BKO-JOB-014 | Every 15 min | **Pending-review selection.** Creators selected while pending review (JOB-001a): N-STF-13 at selection; reminder to Operations at 36 h; red at 48 h. |
| BKO-JOB-015 | Daily 06:30 UTC | **Creator review backlog.** Profiles pending more than `creator_review_target_days`: N-STF-01 daily summary with the overdue list. |
| BKO-JOB-016 | Hourly | **Shipping SLA.** Tasks `ready_to_ship` more than 2 days after 2/3 funding: N-STF-24 and risk badge; tasks `shipped` past the ETA + 5 days without delivery: prompt Operations to check the carrier. |
| BKO-JOB-017 | Every 5 min | **Masking aggregation.** Recompute case severity from events in the rolling window; raise N-STF-18 on high or critical. |
| BKO-JOB-018 | Daily 08:00 UTC | **Manual payouts ageing.** Items ready for more than 5 working days: N-STF-12 alert (MPO-006). |
| BKO-JOB-019 | Hourly | **Chargeback deadlines.** Evidence due within 72 h and 24 h: N-STF-07 reminders. |
| BKO-JOB-020 | Every 1 min | **Sessions.** Expire idle staff sessions (45 min) and impersonation sessions (30 min); write audit events for expiries. |
| BKO-JOB-021 | Every 6 h | **Approval requests.** Waiting more than 24 h: N-STF-17 to every qualified approver; expire after 14 days. |
| BKO-JOB-022 | Daily 02:00 UTC | **Audit export and hash chain.** Export the previous day to the locked bucket, write the manifest, verify the chain (BKO-006a). |
| BKO-JOB-023 | Daily 03:00 UTC | **Retention.** Delete `audit_request_meta` older than 12 months, AI prompt and output refs older than 30 days, unverified accounts older than 30 days, notifications older than 90 days; stop shipping-address reveals 30 days after Paid or Cancelled; delete expired under-18 entries (BKO-129); anonymise Qualifier sessions per parent 26.2. |
| BKO-JOB-024 | Daily 07:30 UTC | **Data subject requests.** Reminders at 7 and 2 days before the 30-day due date. |
| BKO-JOB-025 | Every 15 min | **KPI refresh.** Recompute overview cards and risk badges (BKO-042, BKO-101). |
| BKO-JOB-026 | Continuous | **Outbox dispatcher.** Sends notifications, emails and webhooks written in the same transaction as their change (parent `outbox_messages`). |
| BKO-JOB-027 | Daily 09:00 UTC | **Support daily check (FD-08).** Sends both founders the list of open tickets and their first-reply due times, so every ticket gets a reply within 24 h. |
| BKO-JOB-028 | Every 15 min | **Shipping quote SLA.** Tasks in `quote_needed` for 24 h: N-STF-24; at 36 h, red on the overview. |
| BKO-JOB-030 | Every 5 min | **Content cache.** Publish content releases to the runtime cache (Pub/Sub); verify every published key has an English value. |
| BKO-JOB-031 | Daily 06:30 Europe/Lisbon (pilot only) | **Daily pilot review (FD-23).** Snapshot the daily metrics, recompute the last 7 days, build the working and stuck lists, send N-STF-25 at 07:30; on Mondays add the weekly summary. |
| BKO-JOB-032 | Daily 09:00 workspace time | **Results checkpoints (main RES-004).** Send N-BRD-20 for publications reaching day 7 or day 30 without results; flag those more than 3 days late for follow-up (BKO-280). |
| BKO-JOB-029 | Every 60 min (`fx_refresh_minutes`) | **Exchange rates (FD-18).** Fetch live market rates into `fx_rates` with a timestamp; alert Super admins if two fetches in a row fail. |

---

## B.9 Data model additions and changes

Conventions from parent 22.0 apply: UUID `id`, `created_at`, `updated_at` (UTC), `workspace_id` on every workspace-owned row, `*_minor` integers with `currency`, data class per column, column-level encryption for sensitive and secret classes (Cloud KMS keys), RLS for customer principals. Staff access is enforced in the API layer and additionally by a database role per staff role for defence in depth.

### B.9.1 Changes to parent tables

| Table | Change |
|---|---|
| `users` | Add `confirmed_offence_count` int default 0 [internal]; `under_18_hold` bool default false [internal]; `messaging_restricted_until` timestamptz [internal]. |
| `staff_role_assignments` | `role` enum becomes (`super_admin`, `operations`, `finance`, `support`, `trust_safety`, `account_manager`); keep `extra_permissions` (`dispute_lead`, `ai_review`), `granted_by`, `granted_at`, `revoked_at`. Unique active (user_id, role). |
| `workspaces` | Add `account_manager_id` FK users (nullable, must hold `account_manager` or `super_admin`); `budget_mode` enum (`pay_per_campaign`, `admin_managed_fund`) default `pay_per_campaign`; `flagged` bool. |
| `agencies` | Add `account_manager_id` FK users (nullable). |
| `campaigns` | Add `target_niche` (code from A.9, required at publish); `production_window_days` int (nullable; used with `deadline_from_receipt`); (no campaign-level usage-rights fee: fees are per creator, snapshotted on applications, managed shortlist items and jobs, FD-10, FD-16); `brief_placeholder_detected` bool [internal]; `managed_fund_allocation_id` FK (nullable). |
| `applications` | `status` adds `pending_staff_review`, `staff_declined`; add `fit_label` (snapshot), `staff_decision_id` FK `matching_decisions`; add `version` int. |
| `campaign_invitations` | `status` adds `pending_staff_review`, `staff_declined`, `withdrawn`; add `staff_decision_id`, `version`. |
| `jobs` | Add `deadline_paused_at` timestamptz, `deadline_paused_days_total` int, `under_hold_reason` [internal]; remove brand-facing use of `shipping_*` columns (moved to `shipping_tasks`). |
| `threads` | `kind` adds `staff_relay`, `workspace`; add `is_locked` bool. |
| `messages` | Add `is_internal_note` bool default false. |
| `milestones` | `kind` adds `usage_rights` (FD-10, `usage_rights_fee_enabled = true`). Created only for an **add-on** fee: amount `R`, currency of the campaign, funded in the same Stripe payment as M3 (one payment, separate lines), held in `payer_funds_held`, released with the job at approval (T-03, T-05). An **included** fee creates no milestone (it is inside the thirds). Add `shipping_adjustment` for a separate shipping adjustment request (BKO-132a, T-18). |
| `ledger_entries` | Extend `account` enum with the B.4.3 accounts; add `template` (T-01 to T-18, T-99), `managed_fund_deposit_id`, `allocation_id`, `shipping_line_id`, `approval_request_id`, `correction_of_group_id` (all nullable FKs). |
| `audit_events` | Add `actor_roles_snapshot` text[], `actor_extra_permissions_snapshot` text[], `reason_code`, `impersonation_session_id`, `approval_request_id`, `prev_hash`, `row_hash`. |
| `config_versions` | Add `version` int per key and `release_id` FK `config_releases`; keep key/value rows. |
| `feature_flags` | Seed with the B.3.18 flags. |

### B.9.2 New tables

**MatchingDecision** `matching_decisions` · workspace · S · internal
workspace_id, campaign_id FK, slot_id FK (nullable), creator_id FK, application_id FK (nullable), invitation_id FK (nullable), origin (`applied` | `invited` | `managed` | `replacement`), decision (`approved` | `declined`), reason_code, reason_text, fit_label_snapshot, match_breakdown jsonb (hidden score snapshot), creator_status_snapshot, hard_filters_snapshot jsonb, decided_by FK users, undone_at, undone_by FK users, learning_record_id FK. Index (campaign_id, created_at), (creator_id).

**ShippingTask** `shipping_tasks` · workspace · S (brand principals: status, carrier, tracking only via the brand API) · internal
workspace_id, job_id FK, campaign_id FK, creator_id FK, type (`outbound` | `return`), status (B.5.3), source_notes, product_description, quantity, declared_value_minor, currency, carrier, tracking_number, tracking_url, estimated_delivery_date, label_file_id FK files, quote_carrier, quote_service, quote_minor, quote_currency, quote_fx_rate, quote_transit_days, quoted_by FK users, quoted_at, funded_at, funding_payment_id FK payments, actual_cost_minor, actual_cost_currency, difference_minor, difference_handling (`charged_with_final_third` | `credited` | `separate_request` | `refunded` | `absorbed_dynamisia_error`), adjustment_payment_id FK payments (nullable), shipped_at, delivered_at, delivered_confirmed_by (`staff` | `creator`), incident_type, incident_notes, cancelled_at, updated_by FK users, version. Unique (job_id, type) where status not cancelled.

**ShippingLine** `shipping_lines` · workspace · S, M (Owner, Finance: amount only) · internal: workspace_id, shipping_task_id FK, amount_minor, currency, billed_via (`next_payment` | `managed_fund` | `invoice`), invoice_line_id FK (nullable), status (`pending` | `billed` | `collected` | `waived`).

**CreatorPrivateAddress** `creator_private_addresses` · creator · O, S (reveal) · sensitive: creator_id (unique), line1, line2, city, region, postal_code, country, phone_e164, delivery_notes, updated_at. (Replaces any address columns on the creator profile.)

**SafetyCase** `safety_cases` · S · internal: subject_user_id FK, status (B.5.4), severity (`low` | `medium` | `high` | `critical`), opened_at, last_event_at, events_count, assignee FK users, resolution_action, resolution_reason, restriction_days, resolved_by FK users, resolved_at, linked_case_id FK (nullable). **SafetyCaseEvent** `safety_case_events`: case_id FK, source (`masking` | `report` | `signal`), masking_event_id FK, report_id FK, signal_type, counterparty_user_id FK, workspace_id (nullable), thread_id FK (nullable), occurred_at.

**MaskingEvent** (parent, extended) `masking_events`: add `original_text_encrypted` [sensitive], `masked_text`, `matched_rule_ids` text[], `case_id` FK.

**Under18Review** `under_18_reviews` · S · internal: user_id FK, source, status (B.5.8), opened_by FK users (null = system), decided_by FK users, decided_at, notes [sensitive].
**Under18Blocklist** `under_18_blocklist` · S (T&S, Super admin) · secret: email_hmac, phone_hmac, retain_until, source_review_id FK, blocked_by FK users, created_at. **Under18BlocklistHandle** `under_18_blocklist_handles`: blocklist_id FK, platform, handle_hmac. Indexes on every HMAC column.

**ImpersonationSession** `impersonation_sessions` · S · internal: staff_user_id FK, target_user_id FK, reason_code, reason, status (B.5.7), started_at, ended_at, expires_at. **ImpersonationPageView** `impersonation_page_views`: session_id FK, path, viewed_at.

**SensitiveReveal** `sensitive_reveals` · S (Super admin read) · internal: staff_user_id FK, target_type, target_id, field_group, reason_code, reason, audit_event_id FK, expires_at.

**ApprovalRequest** `approval_requests` · S (Finance, Super admin) · internal: type (`manual_payout` | `settlement` | `dispute_outcome` | `staff_refund` | `release_on_instruction` | `fund_deposit` | `fund_refund` | `ledger_correction`), target_type, target_id, workspace_id (nullable), amount_minor, currency, payload jsonb (immutable snapshot of what will execute), status (B.5.5), created_by FK users, approved_by FK users (CHECK `approved_by <> created_by`), approved_at, rejected_by, rejection_reason, executed_at, execution_error.

**ManagedFundAgreement** `managed_fund_agreements` · workspace · S, M (Owner) · internal: workspace_id, file_id FK files, signed_at, terms_version, recorded_by FK users.
**ManagedFundDeposit** `managed_fund_deposits` · workspace · S, M (Owner, Finance) · internal: workspace_id, amount_minor, currency, method (`stripe_invoice` | `bank_transfer`), stripe_object_id [secret], bank_reference, proof_file_id FK files, received_on, status (`awaiting_second_approval` | `available` | `refunded_partly` | `refunded`), recorded_by FK users, approval_request_id FK.
**ManagedFundAllocation** `managed_fund_allocations` · workspace · S, M · internal: workspace_id, campaign_id FK, allocated_minor, drawn_minor, currency, status (B.5.6), created_by FK users, version. CHECK `drawn_minor <= allocated_minor`.
**StandingInstruction** `standing_instructions` · workspace · M (Owner), S · internal: workspace_id, allocation_id FK, granted_by FK users, wording_version, granted_at, revoked_at.

**StaffRelayThread**: uses `threads` with `kind = 'staff_relay'` and `job_id` or `application_id`; participants are one side plus staff.

**Broadcast** `broadcasts` · S · internal: title, body, channels text[], filter jsonb (snapshot), preview_count, preview_at, recipient_count, sent_by FK users, second_confirmed_by FK users (nullable), sent_at, withdrawn_at. **BroadcastRecipient** `broadcast_recipients`: broadcast_id FK, user_id FK, notification_id FK, email_status.

**ConfigRelease** `config_releases` · S · internal: release_number (unique), created_by FK users, reason, rolled_back_from_release_id FK (nullable), effective_at.

**MetricDefinition** `metric_definitions` · S · internal: per BKO-250, plus `daily_review_group`, `target`, `amber_threshold`, `red_threshold`, `direction`, `customer_audience`.

**PilotDailySnapshot** `pilot_daily_snapshots` · S · internal: snapshot_date, metric_key FK, value numeric, numerator, denominator, sample_size, currency (nullable), status (`green` | `amber` | `red` | `monitor` | `not_computed`), computed_at. `UNIQUE NULLS NOT DISTINCT (snapshot_date, metric_key, currency)` (PostgreSQL 15 or later on Cloud SQL), so a metric without a currency has one row per day and BKO-JOB-031 upserts with `ON CONFLICT ... DO UPDATE`.

**PilotReviewEntry** `pilot_review_entries` · S · internal: entry_date, kind (`note` | `decision` | `action` | `reviewed` | `weekly_summary`), body, metric_key (nullable), linked_record_type, linked_record_id, owner_staff_id FK users, due_date, status (`open` | `done`), created_by, version. Partial unique index on (entry_date, kind) where kind in (`reviewed`, `weekly_summary`): one "reviewed" mark and one weekly summary per day, so retries and double clicks don't duplicate them (the API returns the existing entry).

**AssetPublication**, **AssetResult**, **ResultsImport**: workspace-owned, defined in main 22.15; staff read through BKO-API-136 only.

**ReconciliationRun** `reconciliation_runs` · S (Finance) · internal: started_at, finished_at, scope (`hourly` | `daily_full` | `on_demand`), balanced bool, discrepancy_count. **ReconciliationFailure** `reconciliation_failures`: run_id FK, check_code, currency, ref_type, ref_id, expected_minor, actual_minor, status (`open` | `resolved`), resolved_by FK users, resolution_note.

**AuditExportManifest** `audit_export_manifests` · S · internal: export_date (unique), object_path, sha256, row_count, chain_head_hash, created_at.

**DataSubjectRequest** `data_subject_requests` · S · personal: user_id FK, type, status (B.5.10), opened_by FK users, ticket_id FK, due_at, blockers jsonb, executed_by FK users, executed_at, notes.

**CreatorSocialProfile** (parent, extended) `creator_social_profiles`: add `follower_count` int, `verified_by_staff` bool, `verified_by` FK users, `verified_at`.

**CreatorUsageRightsRate** `creator_usage_rights_rates` · creator · O, S; brands see the creator's offered rights and terms and the computed fee for their campaign · internal: creator_id, right (`organic_social` | `paid_social` | `website` | `email` | `raw_footage` | `exclusivity`), offered (bool), max_term, term (`3m` | `6m` | `12m` | `perpetual`), amount_minor, currency (FD-16). Unique (creator_id, right, term). Plus `creator_profiles.usage_rights_mode` (`included` | `add_on`) (FD-10).

**UsageRightsFeeSnapshot** (columns, not a table): on `applications`, `managed_shortlist_items` and `jobs`: `usage_rights_fee_minor`, `usage_rights_fee_currency`, `usage_rights_mode`, `usage_rights_fee_locked_at`, `usage_rights_fee_brand_accepted_at`, `usage_rights_fee_creator_confirmed_at`; copied to `usage_rights_agreements`.

**Recommendation** (parent 22.9, extended): add `campaign_id` FK (nullable), `cross_niche` bool, `shown_at`, `acted_at`, `acted_via` (`application`). `matching_decisions` adds `cross_niche_recommendation_id` FK (FD-07).

*(v2.6: the FD-04 amendment is merged into the ShippingTask definition above. Status values are those of B.5.3, including `quote_needed`, `quote_ready` and `ready_to_ship`. There is no production-gate override column: shipping never starts before the 2/3 payment, BKO-132.)*

**ContentString** `content_strings` · S · internal: key (unique), surface (screen, email, notification, option list, legal), description, max_length, placeholders text[], sensitive bool, glossary_terms text[], screenshot_file_id FK. **ContentStringVersion** `content_string_versions`: key FK, locale, value, status (`draft` \| `ai_draft` \| `checked` \| `published` \| `retired`), source (`staff` \| `dyna`), author FK users, approved_by FK users, release_id FK, created_at. **ContentRelease** `content_releases`: number (unique), author FK users, reason, approver FK users (sensitive texts), rolled_back_from_id FK, published_at. **GlossaryTerm** `glossary_terms`: term, locale, approved_value, do_not_translate bool, notes. **TranslationJob** `translation_jobs`: scope (key \| screen \| locale), target_locale, model, template_version, keys_total, keys_done, status, created_by FK users. **LegalAcceptance** `legal_acceptances`: user_id FK, document, version, accepted_at (FD-20).

**User preferences** (FD-09): `users.locale` (exists in parent) is now honoured for all customer text; add `users.display_currency` (ISO 4217). Notification templates gain `locale`; `help_articles` gain `locale` and `translation_of_id`; `broadcasts` gain one body per locale (`broadcast_bodies`: broadcast_id, locale, title, body).

### B.9.3 Key constraints and indexes

- `applications`: partial index on (`status`) where `status = 'pending_staff_review'`; same for `campaign_invitations`.
- `shipping_tasks`: index (status, created_at); unique active task per job and type.
- `approval_requests`: CHECK `approved_by IS NULL OR approved_by <> created_by`; index (status, created_at).
- `ledger_entries`: deferred constraint trigger checking each `entry_group_id` sums to zero per currency at commit.
- `audit_events`: append-only (BKO-006a); index (target_type, target_id, created_at), (actor_user_id, created_at), (action, created_at).
- Settlement CHECK on dispute outcome rows: `creator_gross_minor + refund_minor = funded_minor`.
- `pilot_daily_snapshots`: `UNIQUE NULLS NOT DISTINCT (snapshot_date, metric_key, currency)`.
- `pilot_review_entries`: unique (entry_date, kind) where kind in (`reviewed`, `weekly_summary`); index (status, due_date) for open actions.
- `asset_publications`: index (workspace_id, asset_id); `asset_results`: index (publication_id, as_of_date desc) (main 22.15).

---

## B.10 Notifications

### B.10.1 Parent codes triggered by staff actions or staff jobs (corrected mapping)

| Trigger | Code |
|---|---|
| Staff approves an application | N-BRD-01 |
| Staff approves a brand invitation (creator receives it) or invites on the brand's behalf | N-CRT-05 |
| Managed shortlist delivered | N-BRD-07 |
| Results checkpoint reached without results (BKO-JOB-032) | N-BRD-20 |
| Staff manual match fills the last slot, or staff close the open slots (BKO-103): open applications closed with a neutral message | N-CRT-08 |
| Creator approved / changes requested / rejected or suspended | N-CRT-02 / N-CRT-03 / N-CRT-04 |
| Confirmation expired | N-BRD-03 |
| Replacement window (CAN-005) | N-BRD-16 (brand), N-STF-15 (Operations), N-PAY-08 (fee refund at expiry) |
| Review window ended | N-STF-05 |
| Brand review reminders | N-BRD-05 |
| 2/3 funding overdue | N-PAY-03, N-STF-04 |
| Delivery overdue | N-STF-06 |
| Submission received: fund the final 1/3 to approve | N-PAY-04 (amended) |
| Final 1/3 not funded during review | N-PAY-05 (amended), N-STF-09 (amended) |
| Brand approves (release) | N-CRT-11 and N-CRT-13 together |
| 2/3 request with shipping quote | N-PAY-02 (amended) |
| Support near breach and breached | N-STF-08 |
| Managed match requested and 36 h alert | N-STF-02 |
| Pending-review creator selected | N-STF-13 |
| Recurring cycle funding | N-PAY-06 |
| Refund issued | N-PAY-08 |
| Hold placed or removed | N-PAY-10 |
| Product shipped (to creator) | N-CRT-21 |
| Bank details verification result | N-CRT-24 |
| Manual payout ready, sent, returned | N-CRT-23 |
| Payout account needs attention / payout failed | N-CRT-14 / N-CRT-16 |
| T&S warning, restriction, suspension, ban | N-TS-03 |
| Report received / report closed (to reporter) | N-TS-01 / N-TS-02 |
| Dispute opened, response needed, proposal, resolved | N-DSP-01 to N-DSP-04 |
| Reconciliation mismatch or webhook failure | N-STF-10 |
| Chargeback opened and deadlines | N-STF-07 |
| Manual payout ready, bank details to verify, ageing | N-STF-12 |
| Account locked | N-ACC-04 |
| New device sign-in | N-ACC-07 |
| Role or access changed (customer users) | N-WSP-03 |
| Usage rights end soon | N-BRD-09 |
| Qualifier brief reviewed | N-BRD-13 |
| Community post hidden | N-COM-04 |
| Shop product decision / refund | N-SHP-04 / N-SHP-03 |

### B.10.2 New codes (add to parent 21.2)

| ID | Event | Recipient | Channel | Timing | M |
|---|---|---|---|---|---|
| N-BRD-17 | Dynamisia changed a deadline or campaign setting (extension, pause, slot closed by staff, production clock moved after delivery) | Owners, Managers in scope | Email + in-app | Instant | M |
| N-BRD-18 | Invitation not sent after Dynamisia review (neutral reason category, link to managed match) | Inviter, Managers in scope | In-app; email digest | Instant | |
| N-BRD-19 | Shipping update: shipped (carrier and tracking link), delivered, or incident; never an address | Owners, Managers in scope | Email + in-app | Instant | |
| N-CRT-25 | Application not progressed after Dynamisia review (neutral copy, BKO-066) | Applicant | In-app; email digest | Instant | |
| N-CRT-26 | Shipping update: delivery confirmed, or incident with replacement and deadline pause | Creator | Email + in-app | Instant | M |
| N-CRT-27 | Dynamisia changed your job deadline (extension, pause, delivery-based start) | Creator | Email + in-app | Instant | M |
| N-WSP-06 | Workspace ownership transferred by Dynamisia (how to contest within 30 days) | Former Owners | Email | Instant | M |
| N-BRC-01 | Announcement from Dynamisia (broadcast) | Selected audience | In-app + email per preference | On send | |
| N-STF-16 | Shipping task created: quote needed | Operations | In-app + email | Instant | |
| N-STF-17 | Money action waiting for second approval (and every 24 h; final notice at 14 days) | Finance, Super admin (not the creator of the request) | In-app + email | Instant; every 24 h | |
| N-STF-18 | Trust and safety case high or critical | Trust and safety, Super admin | In-app + email | Instant | |
| N-STF-19 | Configuration, feature flag or product text changed | Super admins | Email | Instant | |
| N-STF-20 | Matching queue item waiting more than 24 h | Operations | In-app | Once, then daily | |
| N-STF-21 | Managed-fund allocation insufficient for the next milestone or cycle | Account manager, Finance | In-app + email | Instant | |
| N-STF-22 | Staff security event: lockout, new device, role change, 2FA reset, break-glass access | Super admins | Email | Instant | |
| N-STF-23 | Under-18 blocklist hit at sign-up or profile change | Trust and safety | In-app | Instant | |
| N-STF-24 | Shipping quote missing 24 h after confirmation, or not shipped 2 days after 2/3 funding | Operations | In-app + email | At threshold | |
| N-STF-25 | Daily pilot review ready: red and amber metrics, stuck items, actions due today (B.6.4) | Super admins; other staff who opt in | Email + in-app | Daily 07:30 Europe/Lisbon during the pilot | |

Brand and creator templates generated by staff actions use `{creator_short_name}` only (BKO-036), follow parent NTF-005 to NTF-009, and contain no em dashes.


### B.10.3 Parent codes re-scoped by v2.2 (applied in parent v1.7, 21.2)

| ID | Parent meaning | New meaning |
|---|---|---|
| N-PAY-02 | Creator confirmed: add 2/3 funding | Same, and for shipping campaigns the request is sent only once Dynamisia's shipping quote exists and includes it as a separate line (FD-04) |
| N-PAY-04 | Content approved: add the final 1/3 and release | **Content submitted: add the final 1/3 (and any add-on usage-rights fee) so it can be approved.** Approval then releases payment (FD-01) |
| N-PAY-05 | Release reminder day 3 and day 6 after approval | **Final 1/3 reminder at 24 h and 48 h after submission** |
| N-STF-09 | Release overdue 7 days (Finance) | **Final 1/3 not funded 48 h after submission (Operations and Finance)** |
| N-STF-08 | Urgent ticket / SLA near breach, to the on-duty person | Same event, to the Support role (both founders in the pilot; no rota, FD-08) |
| N-CRT-11 and N-CRT-13 | Content approved; payment released (separate moments) | Sent together at approval, as one email with both facts ("Approved and paid") |

---

## B.11 Non-functional requirements

### B.11.1 Reference deployment (Firebase and Google Cloud, FD-12)

| Concern | Service |
|---|---|
| Identity, passwords, TOTP MFA, session cookies | Firebase Authentication with Identity Platform (TOTP MFA enabled; blocking functions for staff-only rules and lockout counting) |
| Relational data, ledger, audit | Cloud SQL for PostgreSQL (high availability, point-in-time recovery, private IP); read replica for analytics |
| API and console hosting | Cloud Run (separate service for `/admin`), behind an external HTTPS load balancer with Cloud Armor |
| Timers and scheduled jobs | Cloud Scheduler, Cloud Tasks, `scheduled_jobs` table |
| Files and media | Cloud Storage (signed URLs, uniform bucket access, malware scanning on upload); FFmpeg media checks on Cloud Run jobs |
| Secrets and encryption keys | Secret Manager, Cloud KMS (column encryption keys, HMAC pepper) |
| Cache and live counts | Memorystore for Redis (optional; in-process caches acceptable for the pilot) |
| Events between services | Pub/Sub (config invalidation, outbox fan-out) |
| Analytics at scale | BigQuery (nightly export, optional during the pilot) |
| Logs, metrics, traces, alerting | Cloud Logging, Cloud Monitoring, Cloud Trace, Error Reporting |
| Audit archive | Cloud Storage bucket with locked retention (BKO-006a) |

### B.11.2 Performance and capacity

| Item | Target |
|---|---|
| List pages (first 25 rows) | p95 under 800 ms at 100x pilot volume (500 brands, 5,000 creators, 50,000 jobs) |
| Detail drawers | p95 under 600 ms |
| Decisions and mutations | p95 under 1 s excluding Stripe calls |
| Omnibox | p95 under 400 ms |
| SLA pill freshness | 30 s |
| Reconciliation hourly run | under 2 minutes at 100x volume |

### B.11.3 Availability, backup and recovery

- Console availability target 99.5% monthly during the pilot (customer app targets live in the parent).
- Cloud SQL automated backups daily, point-in-time recovery 7 days; quarterly restore test recorded in the ops log. RPO 15 minutes, RTO 4 hours.
- Stripe is the source of truth for money state; after a restore, a webhook replay and a full reconciliation run MUST pass before payouts resume.

### B.11.4 Security

- OWASP ASVS level 2 for `/admin/*`; dependency and container scanning in CI; secrets never in code or frontend bundles (parent 20.12).
- Content Security Policy (no inline scripts), HSTS, `X-Frame-Options: DENY`, strict CORS (admin origin only).
- All staff endpoints covered by automated authorisation tests: for each endpoint and each role, the allowed and forbidden outcome from B.1.3 (a generated test matrix, run in CI).
- Annual penetration test before and after launch of live payments.

### B.11.5 Privacy and retention

Parent 26 applies. Back Office specifics: sensitive reveals logged (BKO-024); creators see access entries (BKO-026, FD-21); under-18 data minimised (BKO-128, BKO-129); staff exports minimised and watermarked; audit events pseudonymised on deletion (BKO-097); learning data from matching decisions disclosed in the privacy notice (purpose: improving matching; never automated decisions about people, PRN-03).

### B.11.6 Environments

Local (emulators), staging (Stripe test mode, synthetic data from parent Appendix C, "TEST MODE" ribbon), production. Production data is never copied to staging. Feature flags and config are per environment; config releases can be promoted from staging to production as a reviewed diff.

### B.11.7 Observability

Every request carries a `request_id` propagated to logs, audit meta and outbox messages. Dashboards: API latency and errors by endpoint, job success and lag, outbox backlog, webhook failures, reconciliation results, SLA breaches. Alerts page both founders by email and phone push (Cloud Monitoring) for P0: reconciliation failure, webhook failures over 5 in 10 minutes, job failures on money jobs, error rate over 5% for 5 minutes.

---

## B.12 End-to-end acceptance scenarios (staging gate)

Each scenario MUST pass on staging with Stripe test mode before launch. "Then" statements are pass criteria.

| ID | Scenario and pass criteria |
|---|---|
| BKO-E2E-01 | **RBAC and mandatory 2FA.** A new Support user signs in without 2FA. Then they're forced to TOTP enrolment and every API returns `403 mfa_enrollment_required`. After enrolment: `GET /safety/cases` returns cases with original text `null` and listed in `redacted`; `PUT /config` returns `403`; `POST /matching/decisions` returns `403`. A Finance user's `PUT /config` on `creator_commission_bps` succeeds with step-up; on `brand_approval_window_hours` returns `403`. |
| BKO-E2E-02 | **Audit trail.** `POST /matching/decisions` with an empty `audit_reason` returns `422 audit_reason_required` and writes no decision. With a valid reason it succeeds and one `audit_events` row exists with actor, roles snapshot, before, after, reason; the request meta row holds the IP; an `UPDATE` on `audit_events` by the app role fails; the daily export manifest hash matches the file. |
| BKO-E2E-03 | **Manual matching and fit label.** A creator applies. Then the brand sees nothing until Operations approves; after approval the brand sees the application with "Matched by Dynamisia" (from config), no numeric score appears on any brand, creator or staff screen or API, the job thread stays locked until the brand selects and the creator confirms, and the decision appears in "Median time to staff match". Changing `approved_match_fit_label` changes the label for new approvals only. |
| BKO-E2E-04 | **Shipping through Dynamisia (FD-03, FD-04).** On a shipping campaign the creator confirms. Then a `quote_needed` task exists and N-STF-16 is sent; the payer has no 2/3 request yet; Operations saves a EUR 12.90 quote; the payer receives N-PAY-02 with two lines (2/3 creator funding, product shipping); before payment "Mark shipped" returns `409 shipping_not_funded` for every role including Super admin; after payment the task is `ready_to_ship`; Operations reveals the address with a reason (audit row), ships with tracking; the brand sees "Shipped" with the tracking link; no brand or agency API response contains address or phone keys; the creator marks "Received" and, with `deadline_from_receipt`, the deadline moves with N-CRT-27 and N-BRD-17. |
| BKO-E2E-05 | **Masking case.** A creator sends "Ping me on WhatsApp +351 912 345 678". Then the brand sees "[contact hidden]"; one masking event and one open case (severity low) exist, linking the creator and the brand workspace; T&S sees the highlighted original after a reveal; Operations sees only the masked text. Two more events within 7 days raise the case to high and send N-STF-18. A warning sends N-TS-03 and increments the confirmed offence count. |
| BKO-E2E-06 | **Two-person rule and reconciliation.** A EUR 1,250.00 manual payout is recorded by Finance user A. Then it is `awaiting_second_approval`; A's approve call returns `403 self_approval_forbidden`; Super admin B approves with step-up; status becomes Sent; ledger groups T-14 balance; `GET /finance/reconciliation` returns `discrepancy_count: 0`. A USD 1,050.00 payout (below USD 1,100) executes without a second approval. |
| BKO-E2E-07 | **Read-only "View as".** Support starts "View as" on a brand Owner. Then the ACL-007 banner shows; `POST /api/campaigns` returns `403 impersonation_read_only`; messages viewed are not marked read for the Owner; start, page views and end are logged; the session ends automatically after 30 minutes. Starting "View as" on a staff account returns `403`. |
| BKO-E2E-08 | **Approval releases; timeout never approves (FD-01).** (a) A creator submits; the payer gets N-PAY-04; the Approve button shows "Waiting for the final 1/3"; the payer funds 3/3; a Campaign Manager approves all assets; in the same transaction the release is created, the Stripe transfer starts, the creator gets "Approved and paid" (N-CRT-11 + N-CRT-13), and reconciliation check R-09 passes. (b) On another job the 72 h window passes with no decision: no approval and no money movement happen, a staff task exists, N-STF-05 is sent; setting `approval_expiry_action = auto_approve` returns `422`. |
| BKO-E2E-09 | **Dispute before approval (FD-02).** A job with 2/3 held (EUR 200 of 300) is disputed by the brand. Then every milestone goes On hold at once, Approve and funding actions disappear for both sides, staff join the thread; Operations proposes a settlement of EUR 100 (commission 15, creator net 85, refund 100); both accept; Finance confirms (below threshold, executes); ledger T-07 balances; holds lift; the brand fee is not refunded. On an already approved job, the dispute action is not available and a crafted request returns `409 invalid_transition`. |
| BKO-E2E-10 | **Contested dispute.** The brand contests a proposal. Then only a `dispute_lead` or Super admin who was not the first handler can decide; their decision is final; N-DSP-04 sent. |
| BKO-E2E-11 | **Niche gate and Dyna cross-niche (FD-07).** A restaurant campaign and a creator whose niche is SaaS only. Then the creator doesn't appear in candidates and a crafted approve call returns `409 hard_filter_failed` (`target_niche`). Next, Dyna shows the campaign in the creator's "For you" because their portfolio has food-product videos; the creator applies from it. Then the card shows the "Dyna cross-niche" badge and reason, and Operations can approve with `dyna_cross_niche`. Separately, adding an equivalence in `niche_equivalences` (Super admin) makes other matching creators eligible. |
| BKO-E2E-12 | **Pending-review creator.** A pending-review creator applies. Then staff approval returns `409 creator_not_reviewed`; after "Review profile now" and approval of the profile, the application can be approved. |
| BKO-E2E-13 | **Managed match.** A brand requests a managed match. Then Operations must add at least 3 creators with reasons before "Deliver shortlist" is enabled; at 36 h without delivery the alert fires; on delivery the brand sees "Recommended by Dynamisia (Matched by Dynamisia)" with reasons and N-BRD-07; learning records exist. |
| BKO-E2E-14 | **Replacement window and brand fee.** The only creator declines before production. Then N-BRD-16 and N-STF-15 fire; with no replacement in 48 h the brand fee (EUR 20) is refunded automatically (T-08 from `brand_fee_deferred`) with N-PAY-08; with a replacement selected in time, the fee stays deferred until the job reaches In production, then is recognised (T-04). |
| BKO-E2E-15 | **Reconciliation failure blocks money.** A test fixture inserts a milestone state that doesn't match the ledger. Then the hourly run reports `discrepancy_count: 1` (check R-02), N-STF-10 is sent, the Ledger pill turns red, transfer retries and manual payout recording return `409 reconciliation_blocked` until Finance resolves the failure. |
| BKO-E2E-16 | **Account manager scope.** AM X is assigned workspace W1 only. Then W2 is absent from lists, omnibox, counts, exports and North-Star ("Your accounts"); `GET /workspaces/W2` returns `403` with no data; X can allocate funds on W1 (flag on) but not record deposits. |
| BKO-E2E-17 | **Under-18.** T&S confirms a suspected minor. Then active jobs are cancelled with no-fault refunds, the account is closed, the blocklist holds only HMAC values, and a new sign-up with the same email (with dots or plus-tag variations) is refused with the neutral message and N-STF-23. |
| BKO-E2E-18 | **Config release and rollback.** Finance changes commission from 1500 to 1600 bps. Then campaigns published before keep 15%, new ones snapshot 16%; Super admin rolls back the release; a new release restores 1500; N-STF-19 sent each time. |
| BKO-E2E-19 | **Session rules.** A staff user is idle 45 minutes. Then the session ends (warning at 40), the next API call returns `401`; an 8-hour-old session ends even if active; a role change ends sessions immediately. |
| BKO-E2E-20 | **Support SLA.** A ticket created on Sunday 23:00 local. Then at 20 h N-STF-08 goes to both founders; at 24 h without a public reply it's red and Super admins are alerted hourly; an internal note doesn't stop the clock; the first public reply does. |
| BKO-E2E-21 | **Broadcast.** Operations previews a broadcast to creators in Portugal with niche SaaS. Then the count and samples show; sending after 6 minutes requires a new preview; recipients with email off get in-app only; suppressed emails are skipped; the text editor blocks an em dash. |
| BKO-E2E-22 | **Recurring with managed fund (flag on).** A 12-cycle campaign on pay-per-campaign is refused at 11+ cycles; with a managed fund and allocation it's accepted; 3 days before cycle 2 the payer is asked to confirm the draw (or the standing instruction applies); insufficient allocation sends N-STF-21. |
| BKO-E2E-23 | **Concurrency.** Two Operations users open the same application; A approves; B's decline returns `409 version_conflict` and B's screen reloads with the new state. |
| BKO-E2E-24 | **Cross-tenant isolation for staff-generated content.** A staff reply in a job thread of workspace W1 and a broadcast never appear for members of W2 or for other creators; customer notifications created by staff jobs follow ACL-013 recipient rules. |
| BKO-E2E-25 | **Usage-rights fee, add-on (FD-10).** A creator's rates sum to EUR 100 for the campaign's rights, mode "added on top". Then staff see EUR 100 add-on on the candidate card; approval snapshots it; the brand accepts it in the selection dialog; the creator re-confirms it; the final-third request is EUR 200 (100 + 100); approval releases EUR 355 (300 − 45 + 100) and the payer total is EUR 432.90 with fee and EUR 12.90 shipping (ledger example 1). |
| BKO-E2E-26 | **Usage-rights fee, included (FD-10).** Same campaign, a creator with EUR 100 included. Then the payer pays only the budget and fee (EUR 320); commission is EUR 30 on the EUR 200 production part; approval releases EUR 270 (ledger example 2). A creator missing a rate for a required right shows "Rights fee to agree" and can't be approved. |
| BKO-E2E-27 | **Language and currency (FD-09).** A creator in Brazil with Portuguese and BRL display (Portuguese live in `supported_ui_languages`). Then their notifications use the Portuguese template; amounts show "EUR 255 (about BRL [x], rate at [time])" using the live rate; the payout arrives at Stripe's rate; staff see `pt` and `BRL` on the creator page while every console amount stays in EUR; with no rate newer than 24 hours, the BRL amount disappears. |
| BKO-E2E-28 | **Support pilot coverage (FD-08).** No rota is configured. Then no rota-gap alert exists; the daily digest lists open tickets with due times; a ticket at 20 h sends N-STF-08 to both founders. |
| BKO-E2E-29 | **Roles and API parity (FD-05).** The generated authorisation test suite calls every endpoint in Appendix F with each of the six roles. Then every allowed role succeeds (or gets redacted data where the table says M or R) and every other role gets `403`; Support reading `GET /safety/cases` gets cases with masked text. |
| BKO-E2E-30 | **Editable product text (FD-20).** Operations changes the hint on wizard step 5 in English and publishes. Then users see the new text within 5 minutes; the audit log and N-STF-19 record it; rolling back restores the old text. Editing a fee-breakdown text needs a second approver. A draft containing an em dash, the word "escrow" or a missing `{amount}` placeholder can't be published. A Super admin renames "Dyna Stars" in the glossary: the preview lists every affected text in every language, and one release updates them all. |
| BKO-E2E-31 | **Adding Japanese (FD-15).** A Super admin runs "Draft with Dyna" for Japanese. Then every text gets a Japanese AI draft; a staff member checks the key screens and the sensitive texts (second approver) and the Japanese masking rules pass tests; Japanese is added to `supported_ui_languages`; a Japanese creator sees the app in Japanese; a brand reads the creator's proposal with "Translate to English" while the original stays one click away. |
| BKO-E2E-32 | **Creator usage-rights terms (FD-16).** A creator offers organic and paid social up to 6 months and doesn't offer raw footage. Then a campaign asking for 12 months of paid social, or raw footage, never lists them as a candidate; on a 6-month paid social campaign their card, profile and selection dialog show the same per-right breakdown; the commission is 15% of the production part only. |
| BKO-E2E-33 | **Real shipping cost (FD-17).** Quote EUR 12.90 paid with 2/3; the actual cost is EUR 15.40. Then the final-third request includes "Shipping adjustment EUR 2.50"; a lost parcel's replacement is quoted and charged to the brand; ledger groups balance and check R-08 passes. |
| BKO-E2E-34 | **Founders' daily pilot review (FD-23).** With `pilot_start_date` set and one approved job whose 7-day results arrived (main E2E-24). Then at 06:30 the snapshot holds 50 metrics; the Today tab shows "Results reporting rate (7 days)" 100% (green against 100%), "Median CPA" EUR 12.50 (grey, Monitor), and "Stuck now" lists an unpaid final third older than 72 h; at 07:30 both Super admins get N-STF-25; Laura adds the action "Call Brightjar about the final third" owned by the CFO, due today, and marks the day reviewed; the action carries over until done; Support sees only the support group. |

---

## B.13 Build phasing for the pilot

| Phase | Must be live | Modules |
|---|---|---|
| P0 (before the first real brand) | Yes | B.1 (all), B.2 shell and navigation, B.3.1, B.3.2, B.3.3, B.3.6, B.3.7, B.3.8, B.3.9, B.3.10, B.3.11, B.3.13 A, B, D, E (Stripe tab, approvals), B.3.14 (join, reply, notes), B.3.15, B.3.18, B.3.19, B.3.20, B.4, B.7 for these modules, B.8 jobs 001 to 004, 007 to 010, 013, 014, 020 to 023, 026 to 030; B.3.23 text keys and editor (English); B.6.4 founders' daily pilot review with BKO-JOB-031 and 032, the daily metrics of the catalogue and main 12.3 and 16.7 (FD-23); usage-rights fee (FD-10); shipping quote with 2/3 (FD-04); approval-release (FD-01) |
| P1 (within the pilot) | Before 5 brands are active | B.3.4 (without managed funds), B.3.5, B.3.12, B.3.13 F, manual payouts tab, B.3.14 broadcasts, B.3.16 community and challenges, B.3.17, B.3.22 (translate buttons, local-currency display, each extra language once its AI-drafted texts and masking rules are checked), B.3.23 translations and glossary, B.6.1, B.6.2, B.6.3 analytics explorer with the 510-metric catalogue (FD-22), remaining jobs |
| P2 (after OPEN decisions) | When cleared | Managed funds held in Stripe (FD-13, OPEN-09), Dyna-assisted support (FD-08), support rota screen (BKO-182), Shop selling, Academy, AI review screen |

---

## Appendix A: Reason code lists

| List | Codes |
|---|---|
| Matching approve | `niche_portfolio_fit`, `language_market_match`, `strong_delivery_history`, `brand_specific_request`, `format_specialist`, `dyna_cross_niche`, `other` |
| Matching decline | `niche_mismatch`, `language_mismatch`, `location_mismatch`, `portfolio_quality_gap`, `capacity_full`, `availability`, `brief_requirements_not_met`, `safety_hold`, `duplicate`, `other` |
| Creator rejection | `insufficient_samples`, `quality`, `policy`, `duplicate`, `under_18`, `other` |
| Reveal | `shipping_fulfilment`, `safety_investigation`, `dispute_evidence`, `verification`, `payout_verification`, `legal_request`, `other` |
| Impersonation | `support_request`, `bug_reproduction`, `safety_investigation`, `dispute_review`, `other` |
| Hold | `cancellation_request`, `rejection_case`, `dispute`, `safety_suspension`, `under_18_review`, `chargeback`, `other` |
| Staff refund | `cancelled_before_selection`, `slot_closed`, `cancellation_outcome`, `dispute_outcome`, `no_fault_cancellation`, `duplicate_payment`, `goodwill`, `other` |
| Shipping incident | `lost`, `damaged`, `returned_to_sender`, `customs_hold`, `wrong_item`, `other` |
| T&S action | `dismiss`, `warn`, `restrict`, `suspend`, `propose_ban`, `ban` |
| Config change | `pricing_decision`, `policy_change`, `bug_fix`, `pilot_tuning`, `rollback`, `other` |

## Appendix B: Staff-facing and customer-facing copy introduced here

All strings follow parent 25.6 (no em dashes, no "escrow", never "simple").

| Where | Text |
|---|---|
| Idle warning | "You'll be signed out in 5 minutes. Stay signed in?" |
| View as banner | "Viewing as [name]. Read-only preview: every action is disabled and this session is in the audit log." |
| Reveal dialog | "Why do you need to see this? Your reason is saved in the audit log." |
| Redacted field | "Hidden for your role" |
| Concurrency | "This changed while you were looking at it." |
| Campaign not ready | "This campaign isn't ready yet: [reasons]. Check it before approving creators." |
| Small screen | "Use a larger screen to take actions." |
| Staff decline, creator | "Thanks for applying to [campaign]. This brief isn't the right fit this time. Keep an eye on new briefs that match your profile." |
| Staff decline, brand | "We didn't send this invitation. [Creator short name] isn't the right fit for this brief right now. Our team can suggest other creators." |
| Job paused (under-18 or safety hold), brand and creator | "This job is paused by Dynamisia. Our team will contact you." |
| Masked text | "[contact hidden]" |
| Reconciled banner | "Reconciled: 0 discrepancies · all currencies balanced" |
| Approval self-block | "Someone else needs to approve this. You created it." |

## Appendix C: Glossary (Back Office additions)

| Term | Meaning |
|---|---|
| Staff gate | The pilot step where staff approve or decline every application and invitation before the other side sees it |
| Fit label | The configured label ("Matched by Dynamisia") shown on staff-approved matches instead of a numeric score |
| Reveal | A logged, reasoned, time-limited display of a sensitive value |
| Case | A Trust and safety record grouping events about one person |
| Approval request | A money action waiting for a second, distinct approver |
| Entry group | A set of ledger lines for one money movement, summing to zero per currency |
| Managed fund | A prepaid workspace budget allocated to campaigns by Finance or the account manager (gated) |
| Config release | A versioned set of configuration changes that can be rolled back together |
| Approval-release | The single brand action that approves the deliverables and releases the creator's payment (FD-01) |
| Usage-rights fee | The creator's own fee for the rights a campaign asks for, included in the budget or added on top (FD-10) |
| Dyna cross-niche | A Dyna recommendation outside the creator's niche, based on their own inputs, that lets staff approve that one match (FD-07) |
| Shipping quote | Dynamisia's shipping cost for a job, charged with the 2/3 payment (FD-04) |
| Text key | A named piece of product text with one value per language, editable from the staff console (FD-20) |
| Display currency | The local currency a user chooses to see approximate amounts in; payments stay in EUR, USD or GBP (FD-09) |

## Appendix D: Traceability of v2.0 audit tags

| Tag | Where in v2.1 |
|---|---|
| `[D14]`, `[D42]`, `[D61]` | B.0.1, B.3.2, config `approved_match_fit_label` |
| `[D1]` | BKO-056, XC-23 |
| `[D48]` | BKO-067, XC-28 |
| `[D10]`, `[D32]` | BKO-057, BKO-071 |
| `[D24]` | BKO-071 |
| `[D26]`, `[M1]`, `[BR17]` | B.3.11 (BR-14 in parent numbering) |
| `[D34]`, `[K2]`, `[X5]` | B.3.10, XC-42 |
| `[D38]`, `[D52]`, `[G3]`, `[D15]` | B.3.4, B.3.13 C, XC-40, XC-64 |
| `[D46]` | B.3.12 |
| `[D49]` | B.3.13 D |
| `[D50]` | B.3.8, XC-31 |
| `[BR1]` | B.4.1, XC-35, OPEN-BKO-01 |
| `[BR10]` | B.4 (release rules), XC-30, XC-33 |
| `[BR16]` | B.6.2 |
| `[BR22]` | BKO-054, BKO-101 |
| `[BR33]` | BKO-114 |
| `[K1]`, `[D47]` | BKO-031, BKO-054 |
| `[K4]` | BKO-032 |
| `[K6]` | XC-54, OPEN-BKO-09 |
| `[D40]`, `[D29]` | B.3.14 |
| `[D35]`, `[H1]`, `[H2]` | B.3.15 |
| `[D31]`, `[CM3]`, `[D11]` | B.3.16 |
| `[D59]` | B.6 |
| `[L2]` to `[L9]`, `[L8]` | B.1 |
| `[D44]`, `[D4]`, `[D8]` | B.2 |
| `[G1]` | B.3.5 |
| `[C1]`, `[C2]`, `[D17]` | B.4.7, BKO-JOB-005 |
| `[OPEN-01]` (v2.0 approval expiry) | Closed by DEC-04; XC-30 |

## Appendix E: Changes from v2.0 (ID map)

| v2.0 | v2.1 |
|---|---|
| BKO-001 to BKO-007 | Kept, expanded (B.1.1, B.1.9), with new sub-requirements 001a, 001b, 002a, 003a to 003c, 004a, 004b, 006a to 006c |
| BKO-API-004 `POST /matching/decide` | `POST /matching/decisions` (alias kept one release) |
| BKO-API-010, 011 `/safety/flags` | `/safety/cases` (cases group events, XC-47) |
| BKO-API-012 `POST /disputes/:id/resolve` | Split: BKO-API-056 proposals (Operations), BKO-API-012 confirmations (Finance), BKO-API-058 second review. BKO-API-057 is reserved |
| BKO-API-014 `POST /finance/payouts/:id/approve` | `POST /approval-requests/:id/approve` (covers every two-person action) |
| BKO-API-015 `POST /messages/threads/:id/post` | `POST /threads/:id/messages` |
| BKO-API-016 `POST /messages/broadcast` | `POST /broadcasts` plus `POST /broadcasts/preview` |
| BKO-API-017 `POST /admin/api/impersonate` | `POST /impersonations` plus `DELETE /impersonations/:id` |
| BKO-API-006, 007 `/brands/:id/...` | `/workspaces/:id/fund-deposits`, `/workspaces/:id/allocations` |
| BKO-JOB-001 | Auto-approve removed |
| BKO-JOB-002 | Split into 002 (confirmation expiry) and 002b (replacement window) |
| BKO-JOB-003 | Codes corrected to N-STF-08 |
| BKO-JOB-005 | Code corrected to N-PAY-06; managed-fund check added |
| `admin_audit_logs` | `audit_events` (parent) extended |
| `safety_flags` | `safety_cases` + `safety_case_events` + extended `masking_events` |
| `config_versions` (snapshot) | Parent key rows + `config_releases` |
| `*_cents` columns | `*_minor` |
| `two_person_payout_threshold_cents` | `two_person_threshold_minor_by_currency` |
| `brand_flat_fee_cents` | `brand_fee_minor_by_currency` |
| `approval_expiry_action: auto_approve` | Removed |
| "Override Niche Gate" | Removed; `niche_equivalences` config |
| BKO-E2E-01 to 07 | Kept and corrected; 08 to 24 added |

**Changes from v2.4 to v2.5 (independent review)**

| Gemini finding | Result | Fix |
|---|---|---|
| 1 "View as" for T&S | Real (main 20.5 and ACL-007) | Main v1.9 |
| 2 Staff summary rows | Real | Main 3.8 rows added; check X-06 now covers 44 rows |
| 3 Recurring final 1/3 | Real | Main CYC-004 |
| 4 Pending-review creators | Real | BKO-064 and main CRA-004, FND-006, JOB-001, JOB-001a |
| 5 Match score on screens | Real | Main pilot notes on every screen |
| 6 Usage-rights fee rounding | Real (also used the old daily rate) | B.4.1, BKO-130a, main 11.1 |
| 7 Usage-rights inputs | Real | Main 5.4 |
| 8 Shipping difference timing | Real | BKO-132a, main JOB-008 |
| 9 Profile gate 5 or 7 | Real | OPEN-BKO-09 closed, "[x] of 7" |
| 10 "Ask Dynamisia" screens | Real | Main MSG-009, BKO-067 |
| 11 Main spec truncated | Not a document problem: the full file has 3,208+ lines; Gemini's input was cut | Give Gemini the file in two parts |
| 12 Appendix H heading | Real | Regenerated (v1.9) |
| 13 XC-35 history | Clarified | XC-35 |
| 14 Campaign-level fee column | Real | Removed from B.9.1 |
| 15 Creator job stages | Real | Main 10.2 |
| 16 Dyna cross-niche placement | Real | BKO-056a, B.9.2, main OPP-001, MNG-005 |
| 17 Rota UI in the pilot | Clarified | BKO-182, BKO-API-097, B.13 |

**Changes from v2.3 to v2.4**

| Area | Change |
|---|---|
| Languages | Users choose; English for the pilot; AI-drafted language views; translate buttons (FD-15): B.3.22, BKO-261a, BKO-266, `feature_ai_translation` |
| Usage rights | Creator's offered rights and longest term; hard filter; same breakdown everywhere; no commission (FD-16): BKO-056, BKO-057, B.4.1 |
| Shipping | Brand always pays the real cost (FD-17): BKO-132, BKO-132a, T-13 |
| Exchange rates | Live market rates, hourly (FD-18): BKO-263, JOB-029 |
| Editable text | B.3.23, view 31, roles rows 66 and 67, BKO-API-125 to 132, JOB-030, content tables, E2E-30 |

**Changes from v2.1 to v2.2**

| Area | Change |
|---|---|
| Approval | Approve = release (FD-01): BKO-115 to BKO-117, B.5.11, T-05, check R-09, JOB-010 re-scoped, N-PAY-04/05 and N-STF-09 re-scoped |
| Disputes | Pre-release only, freeze first (FD-02): BKO-120, BKO-120a, BKO-123 |
| Shipping | Quote at confirmation, paid with 2/3, no override (FD-04): BKO-130a, BKO-132, BKO-132a, B.5.3, BKO-API-124, JOB-028, ledger `shipping_prepaid` |
| Matching | Dyna cross-niche path (FD-07): BKO-056a, reason code `dyna_cross_niche`, `feature_dyna_cross_niche` |
| Usage rights | Creator fee, included or add-on (FD-10): B.4.1, `creator_usage_rights_rates`, snapshots, E2E-25/26 |
| Support | No hourly rota (FD-08): BKO-182, JOB-027 re-scoped |
| Localisation | Language and display currency (FD-09): B.3.22, JOB-029, config keys |
| Verification | Appendix F (roles-to-API parity), Appendix G (notification codes) |

### Changes from v2.5 to v2.6 (second independent review, 22 November 2026)

A second independent review (Gemini) checked v2.5 against the main spec v1.9. Its copy of the main spec stopped at Part 17, so the review covered the whole Back Office spec and Parts 0 to 17 of the main spec. Each finding was checked against the full files:

| Finding | Verdict | Fix | Where |
|---|---|---|---|
| B-01 Two `shipping_tasks` definitions, one with an override column | Real (clarity) | Merged into one definition; override columns removed | B.9.2 |
| B-02 `milestones` still conditional on OPEN-BKO-01 | Real | `usage_rights` kind defined (add-on only); `shipping_adjustment` added | B.9.1 |
| B-03.1 Bank-details list masking | Clarified (no mismatch) | Masked list; values only through reveals | BKO-API-077 |
| B-03.2 Finance and thread join | Clarified (no mismatch) | Internal notes need no join; Finance never joins | BKO-API-015, BKO-API-088 |
| B-03.3 Manual match endpoint | Clarified | `manual_match` on BKO-API-050, SA and OPS only | BKO-103, BKO-API-050 |
| B-03.4 Safety actions endpoint covers two rows | Real (appendix only) | Mapped to rows 26 and 27 | BKO-API-011, Appendix F |
| I-01 Inline `CONFIRM` tags not tracked | Real | Tracked as OPEN-BKO-22 and 23 (renumbered: 18 and 19 were already used), then closed by FD-21; header updated | A.4, BKO-026, BKO-129 |
| I-02 Open items already built as defaults | Real (wording) | Founder confirmed the defaults the same day: closed by FD-21 | A.0, A.4 |
| I-03 No ledger template for a late shipping adjustment | Real | T-18 added | B.4.4, BKO-132a |
| I-04.1 Fee lock moment for managed shortlists | Real | Locked when Operations adds the creator | B.4.1, BKO-063 |
| I-04.2 Included fee larger than the budget | Real | Blocked (`409 usage_rights_exceeds_budget`) | B.4.1, BKO-064, main 11.1 |
| I-05 Inline open tag on roles row 6 | Wording | Same "default" style on rows 6 and 27 | B.1.3 |
| M-01 Match score on two main-spec screens | Real | Pilot notes | main CRP-005, HLP-003 |
| M-02 N-CRT-08 from staff actions not listed | Real | Added | B.10.1, Appendix G |
| M-02 N-CRT-10 from staff actions | Not applicable | Staff never edit a brief; only the brand triggers it | - |
| M-03 Trailing punctuation in CYC-004 | Real | Sentence rewritten | main CYC-004 |
| M-04 XC-03 view count | Historical | Note added (31 views from v2.4) | A.3, A.5 |
| Founder decision: staff defaults | Decision | Closed by FD-21 | A.0, A.4 |
| Founder decision: load the metric catalogue now | Decision | 510-metric catalogue built and moved to P1 (FD-22) | A.0, A.4, BKO-250, B.13 |
| Founder decision: metrics for brands and creators; daily pilot review | Decision | Content results and My stats in the main spec; Today tab, log, digest, targets, jobs, roles rows 69 and 70, BKO-API-133 to 137 (FD-23) | A.0, B.1.3, B.6.4, B.7.2, B.8, B.9.2, B.10, B.12, B.13 |

### Changes in v2.6 after the third independent review (22 November 2026)

A third review (Gemini) checked v2.6 with the main spec v2.0 (its copies stopped mid-Appendix F and before main Part 17; the rest was checked here against the full files). Every finding was real and is fixed, together with three issues found here before the review:

| Finding | Fix | Where |
|---|---|---|
| B-01 FD-22 kept old pilot counts | Counts updated from the catalogue | A.0, BKO-250, main 27.4 |
| I-01 Old version references | Main spec v2.0 in A.6 and B.0.3; A.5 note | A.5, A.6, B.0.3 |
| I-02 Content results tables summarised in prose | Full column lists, types, nullability, indexes | main 22.15, B.9.3 |
| I-03 Snapshot uniqueness with a null currency | `UNIQUE NULLS NOT DISTINCT` | B.9.2, B.9.3 |
| I-04 Duplicate "reviewed" or weekly summary entries | Partial unique index | B.9.2, B.9.3 |
| I-05 Gap at BKO-API-057 | Reserved row | B.7.2 |
| M-01 Header punctuation | Fixed | Header |
| M-02 Milestone kinds missing in main 22.7 | `usage_rights`, `shipping_adjustment` added | main 22.7 |
| M-03 Wrong screen in journey J-B09 | BRD-09 | main 24.5.3 |
| Known: creator My stats metrics not in the catalogue | 6 creator metrics added (first-version approval, selection rate, real turnaround, profile views, times shortlisted, earnings on the way) | Catalogue, main 27.5 |
| Known: "Median turnaround" used as the creator's own turnaround | Replaced by the real delivery turnaround | Catalogue |
| Known: two brand Insights cards not in the catalogue | Brief completion rate, content ready to use, assets awaiting review added | Catalogue, main 27.5 |
| Found here: turnaround metrics marked "higher is better" | Corrected to "lower is better" | Catalogue |
| Found here: main spec section numbering | Content results are main 12.3 (references updated); Part 1 heading restored in the main spec | B.6, B.9.2, B.13, main 1, 12.3 |

## Appendix F: Roles table to API parity (verified by script, FD-05)

Every endpoint in B.7.2 was checked against its row in the B.1.3 roles table. Rule: a read endpoint must allow exactly the roles that have any access in that row (Y, R, M, P, A or SA); a write endpoint must allow exactly the roles with write access (Y, P, A or SA); read-only roles may receive redacted data (B.1.6). The same table drives the generated authorisation tests (BKO-E2E-29).

| Endpoint | Method and path | Roles in API | Roles-table row | Result |
|---|---|---|---|---|
| BKO-API-001 | `GET /overview/north-star` | All staff (scoped) | 1 | Match |
| BKO-API-002 | `GET /matching/queue?tab=managed\|applied\|invited\|replacement` | SA, OPS; SUP, TS (R); AM (R, scoped) | 2 | Match |
| BKO-API-003 | `GET /matching/campaigns/:id/candidates` | SA, OPS | 3 | Match |
| BKO-API-004 | `POST /matching/decisions` | SA, OPS | 3 | Match |
| BKO-API-005 | `POST /creators/:id/verification` | SA, OPS | 4 | Match |
| BKO-API-006 | `POST /workspaces/:id/fund-deposits` | SA, FIN (SU, 2P) | 33 | Match |
| BKO-API-007 | `POST /workspaces/:id/allocations` | SA, FIN, AM (scoped) | 34 | Match |
| BKO-API-008 | `GET /shipping/tasks` | SA, OPS; FIN (R, costs); SUP (R); AM (R, scoped) | 24 | Match |
| BKO-API-009 | `PATCH /shipping/tasks/:id` | SA, OPS | 24 | Match |
| BKO-API-010 | `GET /safety/cases` | SA, TS; OPS, SUP (masked) | 25 | Match |
| BKO-API-011 | `POST /safety/cases/:id/actions` | SA, TS; `ban` SA only (SU) | 26, 27 | Match |
| BKO-API-012 | `POST /disputes/:id/confirmations` | SA, FIN (SU, 2P) | 22 | Match |
| BKO-API-013 | `GET /finance/reconciliation` | SA, FIN | 35 | Match |
| BKO-API-014 | `POST /approval-requests/:id/approve` | SA, FIN (SU) | 31 | Match |
| BKO-API-015 | `POST /threads/:id/messages` | SA, OPS, SUP, TS, AM (scoped); FIN for `is_internal_note = true` only | 36, 37 | Match |
| BKO-API-016 | `POST /broadcasts` | SA, OPS | 61 | Match |
| BKO-API-017 | `POST /impersonations` | SA, OPS, SUP, TS (SU) | 48 | Match |
| BKO-API-018 | `PUT /config` | SA; FIN (money keys only) (SU) | 49 | Match |
| BKO-API-019 | `POST /auth/step-up` | All staff | - | Session (all staff) |
| BKO-API-020 | `GET /me` | All staff | - | Session (all staff) |
| BKO-API-021 | `POST /reveals` | Per B.1.6 | - | Per field group, B.1.6 |
| BKO-API-022 | `POST /matching/decisions/:id/undo` | SA, OPS | 3 | Match |
| BKO-API-023 | `POST /campaigns/:id/managed-shortlist/items` | SA, OPS | 3 | Match |
| BKO-API-024 | `POST /campaigns/:id/managed-shortlist/deliver` | SA, OPS | 3 | Match |
| BKO-API-025 | `GET /creators/:id/inspector` | SA, OPS; TS (R) | 6 | Match |
| BKO-API-026 | `GET /creators` | SA, OPS; FIN, SUP, TS (R) | 56 | Match |
| BKO-API-027 | `GET /creators/:id` | SA, OPS; FIN, SUP, TS (R) | 56 | Match |
| BKO-API-028 | `POST /creators/:id/flags` | SA, OPS, TS | 5 | Match |
| BKO-API-029 | `POST /creators/:id/suspension` / `DELETE /creators/:id/suspension` | SA, OPS, TS | 5 | Match |
| BKO-API-030 | `PATCH /creators/:id/staff-attributes` | SA, OPS | 4 | Match |
| BKO-API-031 | `POST /creators/:id/star-adjustments` | SA, OPS, TS | 43 | Match |
| BKO-API-032 | `POST /creators/:id/social-verifications` | SA, OPS | 4 | Match |
| BKO-API-033 | `GET /workspaces` | All staff (R; AM scoped) | 10 | Match |
| BKO-API-034 | `GET /workspaces/:id` | All staff (R; AM scoped) | 10 | Match |
| BKO-API-035 | `PATCH /workspaces/:id` | SA, OPS | 11 | Match |
| BKO-API-036 | `POST /workspaces/:id/ownership-transfers` | SA (SU); OPS proposes | 15 | Match |
| BKO-API-037 | `POST /workspaces/:id/fund-refunds` | SA, FIN (SU, 2P) | 30 | Match |
| BKO-API-038 | `PATCH /allocations/:id` | SA, FIN, AM (scoped) | 34 | Match |
| BKO-API-039 | `GET /agencies`, `GET /agencies/:id` | All staff (R; AM scoped) | 13 | Match |
| BKO-API-040 | `PATCH /agencies/:id` | SA, OPS | 14 | Match |
| BKO-API-041 | `POST /delegations/:id/actions` | SA, OPS | 14 | Match |
| BKO-API-042 | `GET /users`, `GET /users/:id` | SA, OPS, SUP, TS | 16 | Match |
| BKO-API-043 | `POST /users/:id/actions` | SA, OPS, SUP, TS; disable or reactivate SA only | 16 | Match |
| BKO-API-044 | `POST /data-subject-requests` | SA, SUP | 55 | Match |
| BKO-API-045 | `POST /data-subject-requests/:id/execute` | SA (SU) | 65 | Match |
| BKO-API-046 | `GET /campaigns` | All staff (R; AM scoped) | 17 | Match |
| BKO-API-047 | `GET /campaigns/:id` | All staff (R; AM scoped) | 17 | Match |
| BKO-API-048 | `POST /campaigns/:id/interventions` | SA, OPS; AM (scoped: `extend_deadline`, `reassign_approver`) | 17 | Match |
| BKO-API-049 | `POST /campaigns/:id/status` | SA (SU) | 58 | Match |
| BKO-API-050 | `POST /jobs/:id/interventions` | SA, OPS; AM (scoped: `extend_deadline`) | 17 | Match |
| BKO-API-051 | `POST /notes` | All staff (scoped) | 57 | Match |
| BKO-API-052 | `GET /submissions?queue=precheck\|flagged\|review_sla` | SA, OPS, TS; FIN, SUP (R); AM (R, scoped) | 19 | Match |
| BKO-API-053 | `POST /submissions/:id/moderation` | SA, OPS; TS (`block` only) | 19 | Match |
| BKO-API-054 | `POST /submissions/:id/review-window-extensions` | SA, OPS, AM (scoped) | 20 | Match |
| BKO-API-055 | `GET /cases?type=dispute\|rejection\|cancellation&status=` | SA, OPS, TS; FIN, SUP (R) | 21 | Match |
| BKO-API-056 | `POST /disputes/:id/proposals` | SA, OPS | 21 | Match |
| BKO-API-057 | (reserved: merged into BKO-API-012, Appendix E) | - | - | Reserved (no endpoint) |
| BKO-API-058 | `POST /disputes/:id/second-review` | SA, OPS with `dispute_lead` | 23 | Match |
| BKO-API-059 | `GET /disputes/:id/export.pdf` | SA, OPS, FIN | 59 | Match |
| BKO-API-060 | `POST /shipping/tasks/:id/incidents` | SA, OPS | 24 | Match |
| BKO-API-061 | `POST /shipping/tasks` | SA, OPS | 24 | Match |
| BKO-API-062 | `POST /safety/cases/:id/assign` | SA, TS | 26 | Match |
| BKO-API-063 | `POST /messages/:id/hide` | SA, OPS, TS | 38 | Match |
| BKO-API-064 | `GET /minors/reviews`, `POST /minors/reviews` | SA, OPS, TS | 64 | Match |
| BKO-API-065 | `POST /minors/reviews/:id/decision` | SA, TS (SU) | 28 | Match |
| BKO-API-066 | `GET /finance/jobs/:id/ledger` | SA, FIN; OPS, SUP, AM (R) | 29 | Match |
| BKO-API-067 | `GET /finance/journal` | SA, FIN | 35 | Match |
| BKO-API-068 | `POST /finance/reconciliation/failures/:id/resolve` | SA, FIN | 35 | Match |
| BKO-API-069 | `GET /finance/payments` | SA, FIN; OPS, SUP (R); AM (R, scoped) | 29 | Match |
| BKO-API-070 | `POST /milestones/:id/hold`, `POST /milestones/:id/release-hold` | SA, FIN | 30 | Match |
| BKO-API-071 | `POST /refunds` | SA, FIN (SU, 2P) | 30 | Match |
| BKO-API-072 | `POST /jobs/:id/release-on-instruction` | SA, FIN (SU, 2P) | 30 | Match |
| BKO-API-073 | `POST /transfers/:id/retry` | SA, FIN | 35 | Match |
| BKO-API-074 | `GET /invoices` | SA, FIN; OPS, SUP, AM (R) | 29 | Match |
| BKO-API-075 | `POST /invoices/:id/credit-notes` | SA, FIN (SU) | 30 | Match |
| BKO-API-076 | `POST /invoices/:id/regenerate` | SA, FIN | 30 | Match |
| BKO-API-077 | `GET /manual-payout-accounts?status=` | SA, FIN | 9 | Match |
| BKO-API-078 | `POST /manual-payout-accounts/:id/verification` | SA, FIN (SU) | 9 | Match |
| BKO-API-079 | `POST /manual-payouts/:id/record` | SA, FIN (SU, 2P) | 32 | Match |
| BKO-API-080 | `GET /approval-requests` | SA, FIN | 31 | Match |
| BKO-API-081 | `POST /approval-requests/:id/reject` | SA, FIN (SU) | 31 | Match |
| BKO-API-082 | `GET /chargebacks` | SA, FIN | 35 | Match |
| BKO-API-083 | `POST /chargebacks/:id/evidence` | SA, FIN | 35 | Match |
| BKO-API-084 | `GET /webhooks` | SA, FIN | 35 | Match |
| BKO-API-085 | `POST /webhooks/:id/replay` | SA, FIN | 35 | Match |
| BKO-API-086 | `POST /finance/corrections` | SA, FIN (SU, 2P) | 30 | Match |
| BKO-API-087 | `GET /threads` | SA, OPS, SUP, TS; FIN (R); AM (scoped) | 60 | Match |
| BKO-API-088 | `POST /threads/:id/join` | SA, OPS, SUP, TS, AM (scoped) | 36 | Match |
| BKO-API-089 | `POST /broadcasts/preview` | SA, OPS, SUP | 39 | Match |
| BKO-API-090 | `POST /broadcasts/:id/withdraw` | SA, OPS | 61 | Match |
| BKO-API-091 | `GET /tickets` | SA, OPS, FIN, SUP; TS, AM (R) | 40 | Match |
| BKO-API-092 | `GET /tickets/:id` | SA, OPS, FIN, SUP; TS, AM (R) | 40 | Match |
| BKO-API-093 | `POST /tickets/:id/replies` | SA, OPS, FIN, SUP | 40 | Match |
| BKO-API-094 | `PATCH /tickets/:id` | SA, OPS, FIN, SUP | 40 | Match |
| BKO-API-095 | `POST /tickets/:id/merge` | SA, OPS, FIN, SUP | 40 | Match |
| BKO-API-096 | `GET/POST/PATCH /help-articles` | SA, OPS, SUP; TS, AM (R) | 41 | Match |
| BKO-API-097 | `GET/PUT /support-shifts` | SA, SUP | 62 | Match |
| BKO-API-098 | `POST /community/moderation` | SA, OPS, TS | 42 | Match |
| BKO-API-099 | `GET/POST/PATCH /challenges` | SA, OPS | 44 | Match |
| BKO-API-100 | `POST /challenge-submissions/:id/review` | SA, OPS, TS | 43 | Match |
| BKO-API-101 | `POST /products/:id/review` | SA, TS | 45 | Match |
| BKO-API-102 | `POST /shop-refunds/:id/decision` | SA, FIN, SUP | 46 | Match |
| BKO-API-103 | `GET /qualifier/queue` | SA, OPS; AM (R, scoped) | 47 | Match |
| BKO-API-104 | `POST /qualifier/:id/review` | SA, OPS | 47 | Match |
| BKO-API-105 | `PUT /qualifier/rules` | SA, OPS | 47 | Match |
| BKO-API-106 | `GET /config` | SA, FIN | 49 | Match |
| BKO-API-107 | `POST /config/releases/:id/rollback` | SA (SU) | 63 | Match |
| BKO-API-108 | `GET /feature-flags`, `PUT /feature-flags/:key` | SA (SU) | 50 | Match |
| BKO-API-109 | `GET /staff` | SA | 51 | Match |
| BKO-API-110 | `POST /staff` | SA (SU) | 51 | Match |
| BKO-API-111 | `PATCH /staff/:id/roles` | SA (SU) | 51 | Match |
| BKO-API-112 | `POST /staff/:id/disable`, `POST /staff/:id/reactivate` | SA (SU) | 51 | Match |
| BKO-API-113 | `POST /staff/:id/mfa-reset` | SA (SU) | 51 | Match |
| BKO-API-114 | `GET /audit-events` | SA; OPS, FIN, TS (R) | 52 | Match |
| BKO-API-115 | `POST /audit-events/exports` | SA (SU) | 53 | Match |
| BKO-API-116 | `GET /audit-events/integrity?date=` | SA | 53 | Match |
| BKO-API-117 | `GET /metrics` | SA, OPS, FIN; SUP, TS, AM limited | 1 | Match |
| BKO-API-118 | `GET /metrics/:key/series` | SA, OPS, FIN; SUP, TS, AM limited | 1 | Match |
| BKO-API-119 | `POST /metrics/exports` | SA, OPS, FIN; SUP, TS, AM limited | 1 | Match |
| BKO-API-120 | `GET /ai-requests`, `GET /ai-requests/:id` | SA, OPS with `ai_review` | 54 | Match |
| BKO-API-121 | `DELETE /impersonations/:id` | Session owner, SA | 48 | Match |
| BKO-API-122 | `GET /stream` | All staff | - | Session (all staff) |
| BKO-API-123 | `GET /search?q=` | All staff (scoped) | - | Search, scoped by role (all staff) |
| BKO-API-124 | `POST /shipping/tasks/:id/quote` | SA, OPS | 24 | Match |
| BKO-API-125 | `GET /content/strings` | SA, OPS, SUP | 66 | Match |
| BKO-API-126 | `PATCH /content/strings/:key` | SA, OPS, SUP | 66 | Match |
| BKO-API-127 | `POST /content/translations/ai-draft` | SA, OPS, SUP | 66 | Match |
| BKO-API-128 | `POST /content/releases` | SA, OPS | 68 | Match |
| BKO-API-129 | `POST /content/releases/:id/rollback` | SA, OPS | 68 | Match |
| BKO-API-130 | `GET /content/glossary`, `PUT /content/glossary/:term` | SA | 67 | Match |
| BKO-API-131 | `POST /content/term-renames` | SA (SU) | 67 | Match |
| BKO-API-132 | `POST /content/legal-versions` | SA (SU) | 67 | Match |
| BKO-API-133 | `GET /pilot/daily?date=` | SA, OPS, FIN; SUP, TS (R, own metrics); AM (R, scoped) | 1 | Match |
| BKO-API-134 | `GET/POST/PATCH /pilot/review-entries` | SA, OPS, FIN | 69 | Match |
| BKO-API-135 | `PUT /pilot/targets/:metric_key` | SA (SU) | 70 | Match |
| BKO-API-136 | `GET /content-results?workspace_id=&campaign_id=` | SA, OPS, FIN (R); SUP, TS (R, aggregated only); AM (R, scoped) | 1 | Match |
| BKO-API-137 | `GET /pilot/report/export?from=&to=` | SA, OPS, FIN | 69 | Match |

**Result: 137 endpoints checked, 0 mismatches.**

## Appendix G: Notification code verification (by script, FD-06)

Every notification code used in this document was compared with the catalogue in the main product spec v2.0 (21.2). "Meaning" is the event text there; each use in this document was checked against it.

| Code | Meaning (main spec v2.0) | Status | Used in |
|---|---|---|---|
| N-ACC-04 | Account locked after failed logins | Parent, meaning unchanged | B.1.1, B.10.1 |
| N-ACC-07 | New sign-in from a new device | Parent, meaning unchanged | B.1.1, B.10.1 |
| N-AGY-07 | Connection accepted, declined or ended | Parent, meaning unchanged | A.3 |
| N-BRC-01 | Announcement from Dynamisia (broadcast; never mandatory) | New in v2.2, in main spec | A.3, B.3.14, B.10.2 |
| N-BRD-01 | New application | Parent, meaning unchanged | B.3.2, B.7.3, B.10.1 |
| N-BRD-03 | Creator declined selection or didn't confirm in 72 h | Parent, meaning unchanged | A.3, B.8, B.10.1 |
| N-BRD-05 | Review window ending | Parent, meaning unchanged | B.3.8, B.8, B.10.1 |
| N-BRD-07 | Managed shortlist ready | Parent, meaning unchanged | B.3.2, B.7.2, B.10.1, B.12 |
| N-BRD-09 | Usage rights end soon | Parent, meaning unchanged | B.8, B.10.1 |
| N-BRD-13 | Qualifier brief reviewed by Dynamisia | Parent, meaning unchanged | B.3.17, B.7.2, B.10.1 |
| N-BRD-16 | Replacement window started: select a replacement within 48 hours (countdown) | Parent, meaning unchanged | A.3, B.8, B.10.1, B.12 |
| N-BRD-17 | Dynamisia changed a deadline or campaign setting (extension, pause, slot closed by staff, production clock moved after delivery) | New in v2.2, in main spec | A.3, B.3.7, B.3.10, B.10.2, B.12 |
| N-BRD-18 | Invitation not sent after Dynamisia review (neutral reason category, link to managed match) | New in v2.2, in main spec | A.3, B.3.2, B.5.2, B.10.2 |
| N-BRD-19 | Shipping update: shipped (carrier and tracking link), delivered, or incident; never an address | New in v2.2, in main spec | A.3, B.3.10, B.10.2 |
| N-BRD-20 | Add results for a published video (7-day and 30-day checkpoints, RES-004) | New in v2.6, in main spec | B.8, B.10.1 |
| N-COM-04 | Your post was hidden | Parent, meaning unchanged | B.3.11, B.10.1 |
| N-CRT-02 | Profile approved | Parent, meaning unchanged | B.3.3, B.10.1 |
| N-CRT-03 | Profile changes requested | Parent, meaning unchanged | B.3.3, B.10.1 |
| N-CRT-04 | Profile rejected or suspended | Parent, meaning unchanged | B.3.3, B.10.1 |
| N-CRT-05 | Invitation to a campaign | Parent, meaning unchanged | B.3.2, B.10.1 |
| N-CRT-06R | Confirmation reminder | Parent, meaning unchanged | B.8 |
| N-CRT-08 | Application not selected (campaign staffed) | Parent, meaning unchanged | B.10.1 |
| N-CRT-09 | Deadline reminder | Parent, meaning unchanged | B.8 |
| N-CRT-11 | Content approved | Parent, re-scoped (B.10.3), updated in main spec | B.3.8, B.10.1, B.10.3, B.12 |
| N-CRT-12 | Revision requested / revision due tomorrow | Parent, meaning unchanged | B.8 |
| N-CRT-13 | Payment released | Parent, re-scoped (B.10.3), updated in main spec | B.3.8, B.10.1, B.10.3, B.12 |
| N-CRT-14 | Payout account needs attention | Parent, meaning unchanged | B.3.8, B.3.13, B.10.1 |
| N-CRT-16 | Payout failed | Parent, meaning unchanged | B.3.13, B.10.1 |
| N-CRT-18 | New opportunities that fit (match 70+) | Parent, meaning unchanged | A.3 |
| N-CRT-19 | Onboarding assignment reviewed / challenge reviewed | Parent, meaning unchanged | A.3 |
| N-CRT-21 | Product shipped (tracking added) | Parent, meaning unchanged | B.3.10, B.10.1 |
| N-CRT-23 | Manual bank payout ready, sent or returned | Parent, meaning unchanged | B.3.13, B.10.1 |
| N-CRT-24 | Bank details verified, changes needed or rejected | Parent, meaning unchanged | B.3.13, B.10.1 |
| N-CRT-25 | Application not progressed after Dynamisia review (neutral copy) | New in v2.2, in main spec | A.3, B.3.2, B.10.2 |
| N-CRT-26 | Shipping update: delivery confirmed, or incident with replacement and deadline pause | New in v2.2, in main spec | B.3.10, B.10.2 |
| N-CRT-27 | Dynamisia changed your job deadline (extension, pause, delivery-based start) | New in v2.2, in main spec | A.3, B.3.7, B.3.10, B.10.2, B.12 |
| N-DSP-01 | Dispute or cancellation request opened | Parent, meaning unchanged | B.3.9, B.10.1 |
| N-DSP-03 | Proposed resolution | Parent, meaning unchanged | B.3.9, B.7.2 |
| N-DSP-04 | Dispute resolved or closed | Parent, meaning unchanged | B.3.9, B.10.1, B.12 |
| N-PAY-01 | Funding requested (1/3, 2/3, 3/3 or cycle) | Parent, meaning unchanged | B.3.4, B.3.9, B.3.10, B.8 |
| N-PAY-02 | Creator confirmed: add 2/3 funding (for shipping campaigns, sent once Dynamisia's shipping quote exists, with shipping as a separate line) | Parent, re-scoped (B.10.3), updated in main spec | A.5, B.3.10, B.10.1, B.10.3, B.12 |
| N-PAY-03 | 2/3 funding reminder | Parent, meaning unchanged | B.8, B.10.1 |
| N-PAY-04 | Content submitted: add the final 1/3 (and any add-on usage-rights fee) so it can be approved; approval releases the payment | Parent, re-scoped (B.10.3), updated in main spec | A.5, B.3.8, B.10.1, B.10.3, B.12 |
| N-PAY-05 | Final 1/3 reminder | Parent, re-scoped (B.10.3), updated in main spec | A.5, B.3.8, B.8, B.10.1, B.10.3 |
| N-PAY-06 | Next recurring cycle needs funding | Parent, meaning unchanged | A.3, B.8, B.10.1 |
| N-PAY-08 | Refund issued | Parent, meaning unchanged | B.3.7, B.3.10, B.8, B.10.1, B.12 |
| N-PAY-09 | Receipt and invoice available | Parent, meaning unchanged | A.3, B.3.4 |
| N-PAY-10 | Milestones put on hold / hold removed | Parent, meaning unchanged | B.3.9, B.3.11, B.3.13, B.7.2, B.10.1 |
| N-SHP-03 | Refund requested / decided | Parent, meaning unchanged | B.10.1 |
| N-SHP-04 | Product approved / changes requested / rejected | Parent, meaning unchanged | B.3.16, B.10.1 |
| N-STF-01 | New creator waiting for review | Parent, meaning unchanged | B.8 |
| N-STF-02 | Managed match requested (48 h SLA) | Parent, meaning unchanged | A.3, B.3.2, B.8, B.10.1 |
| N-STF-03 | Qualifier brief sent for review | Parent, meaning unchanged | A.3 |
| N-STF-04 | 2/3 funding overdue 72 h | Parent, meaning unchanged | A.3, B.8, B.10.1 |
| N-STF-05 | Brand review window ended without decision | Parent, meaning unchanged | A.3, B.3.8, B.8, B.10.1, B.12 |
| N-STF-06 | Delivery overdue (deadline + 1 day) | Parent, meaning unchanged | A.3, B.8, B.10.1 |
| N-STF-07 | Chargeback opened (response deadline) | Parent, meaning unchanged | B.8, B.10.1 |
| N-STF-08 | Urgent ticket / SLA near breach (4 h before) and breached | Parent, re-scoped (B.10.3), updated in main spec | A.3, A.6, B.3.15, B.8, B.10.1, B.10.3, B.12 |
| N-STF-09 | Final 1/3 not funded 48 h after submission | Parent, re-scoped (B.10.3), updated in main spec | A.5, B.3.8, B.8, B.10.1, B.10.3 |
| N-STF-10 | Reconciliation mismatch or webhook failure | Parent, meaning unchanged | B.3.8, B.3.13, B.8, B.10.1, B.12 |
| N-STF-12 | Manual payout ready / bank details to verify | Parent, meaning unchanged | B.8, B.10.1 |
| N-STF-13 | A brand selected a creator still pending review: review within 48 h | Parent, meaning unchanged | B.3.3, B.8, B.10.1 |
| N-STF-14 | New self-serve agency signed up | Parent, meaning unchanged | A.3 |
| N-STF-15 | Replacement needed within 48 h (only creator left before production) | Parent, meaning unchanged | B.8, B.10.1, B.12 |
| N-STF-16 | Shipping task created: quote needed | New in v2.2, in main spec | A.3, B.3.10, B.10.2, B.12 |
| N-STF-17 | Money action waiting for second approval (every 24 h; final notice at 14 days) | New in v2.2, in main spec | B.1.7, B.5.5, B.8, B.10.2 |
| N-STF-18 | Trust and safety case high or critical | New in v2.2, in main spec | B.3.11, B.8, B.10.2, B.12 |
| N-STF-19 | Configuration, feature flag or product text changed | New in v2.2, in main spec | B.3.18, B.3.23, B.10.2, B.12 |
| N-STF-20 | Matching queue item waiting more than 24 h | New in v2.2, in main spec | B.3.2, B.8, B.10.2 |
| N-STF-21 | Managed-fund allocation insufficient for the next milestone or cycle | New in v2.2, in main spec | B.3.4, B.8, B.10.2, B.12 |
| N-STF-22 | Staff security event: lockout, new device, role change, 2FA reset, break-glass access | New in v2.2, in main spec | B.1.1, B.1.7, B.3.19, B.10.2 |
| N-STF-23 | Under-18 blocklist hit at sign-up or profile change | New in v2.2, in main spec | B.3.12, B.10.2, B.12 |
| N-STF-24 | Shipping quote missing 24 h after confirmation, or not shipped 2 days after 2/3 funding | New in v2.2, in main spec | A.3, B.3.10, B.8, B.10.2 |
| N-STF-25 | Daily pilot review ready: red and amber metrics, stuck items, actions due today (Back Office B.6.4) | New in v2.6, in main spec | B.6.4, B.8, B.10.2, B.12 |
| N-TS-01 | Report received | Parent, meaning unchanged | B.3.11, B.10.1 |
| N-TS-02 | Report outcome | Parent, meaning unchanged | A.3, B.3.11, B.10.1 |
| N-TS-03 | Warning, restriction or suspension | Parent, meaning unchanged | A.3, B.3.3, B.3.11, B.10.1, B.12 |
| N-WSP-03 | Your role or access changed | Parent, meaning unchanged | B.3.4, B.10.1 |
| N-WSP-06 | Workspace ownership transferred by Dynamisia (how to contest within 30 days) | New in v2.2, in main spec | A.3, B.3.4, B.10.2 |

**Result: 79 codes checked, 0 undefined, 0 clashes.**

## Appendix H: Cross-check with the main product spec v2.0 (by script)

Both documents were compared automatically on 22 November 2026: notification codes, staff roles, the staff permission summary against the roles table, staff paths, shared values and timers, leftover v1.6 wording, staff-gate statuses, feature flags, cross-references, and the founder decisions. The script is re-runnable; any future edit to either document should re-run it.

| ID | Check | Result | Detail |
|---|---|---|---|
| X-01 | Every notification code used in the Back Office spec exists in the main spec catalogue (21.2) | Pass | 80 codes used; undefined: none |
| X-02 | Every notification code used in the main spec exists in its own catalogue | Pass | 125 codes used; undefined: none |
| X-03 | The new v2.2 codes have the same event in both documents | Pass | 18 new codes compared; differences: none |
| X-04 | Re-scoped parent codes carry the new meaning in the main spec | Pass | N-PAY-02, N-PAY-04, N-PAY-05, N-STF-08, N-STF-09; wrong: none |
| X-05 | Staff role list is identical (data model) | Pass | main: ['account_manager', 'finance', 'operations', 'super_admin', 'support', 'trust_safety']; back office: ['account_manager', 'finance', 'operations', 'super_admin', 'support', 'trust_safety'] |
| X-06 | Staff permission summary (main 3.8) agrees with the Back Office roles table (B.1.3), row by row | Pass | 45 rows compared; mismatches: none |
| X-07 | Every staff screen path in the main spec exists in the Back Office navigation | Pass | 21 paths; not found: none |
| X-V | Same value: Brand review window 72 h | Pass | main found; back office found |
| X-V | Same value: Creator confirmation 72 h | Pass | main found; back office found |
| X-V | Same value: 2/3 funding window 72 h | Pass | main found; back office found |
| X-V | Same value: Revision window 3 days | Pass | main found; back office found |
| X-V | Same value: Replacement window 48 h | Pass | main found; back office found |
| X-V | Same value: Managed shortlist 48 h, min 3 | Pass | main found; back office found |
| X-V | Same value: Support first reply 24 h | Pass | main found; back office found |
| X-V | Same value: Staff session 8 h / 45 min | Pass | main found; back office found |
| X-V | Same value: Two-person thresholds EUR 1,000 / USD 1,100 / GBP 900 | Pass | main found; back office found |
| X-V | Same value: Brand fee 20 per currency | Pass | main found; back office found |
| X-V | Same value: Commission 15% | Pass | main found; back office found |
| X-V | Same value: Fit label Matched by Dynamisia | Pass | main found; back office found |
| X-V | Same value: Usage-rights examples (355 add-on, 270 included) | Pass | main found; back office found |
| X-V | Same value: Shipping quote target 24 h | Pass | main found; back office found |
| X-V | Same value: Recurring cap 10 cycles without a managed fund | Pass | main found; back office found |
| X-V | Same value: Address hidden 30 days after Paid or Cancelled | Pass | main found; back office found |
| X-V | Same value: No commission on the usage-rights fee | Pass | main found; back office found |
| X-V | Same value: Creator offers rights and longest term (hard filter) | Pass | main found; back office found |
| X-V | Same value: Brand always pays the real shipping cost | Pass | main found; back office found |
| X-V | Same value: Live market exchange rates, hourly | Pass | main found; back office found |
| X-V | Same value: Users choose language; English for the pilot | Pass | main found; back office found |
| X-V | Same value: Translate on request | Pass | main found; back office found |
| X-V | Same value: Editable product text with versions and glossary | Pass | main found; back office found |
| X-V | Same value: Sensitive text needs a second approver | Pass | main found; back office found |
| X-V | Same value: Manual payout target 5 working days | Pass | main found; back office found |
| X-08 | No outdated wording left in the main spec (24 phrases from v1.6 to v1.8) | Pass | hits: none |
| X-09 | "Moderator" appears only where it explains the rename | Pass | 0 other lines |
| X-10 | No old /a/ staff paths left (except redirect notes) | Pass | 0 lines |
| X-11 | Application staff-gate statuses match | Pass | main: pending_staff_review / staff_declined / new / shortlisted / selected / |
| X-12 | Invitation staff-gate statuses match | Pass | main: pending_staff_review / staff_declined / pending / accepted / declined / expired / withdrawn |
| X-13 | Every feature flag named in the main spec is defined in the Back Office flag table | Pass | main uses ['feature_dyna_support', 'feature_managed_funds', 'feature_manual_matching_only']; missing: none |
| X-14 | Every "Back Office B.x / BKO-xxx" reference in the main spec points to an existing section or requirement | Pass | 17 references; broken: none |
| X-15 | Approval-releases-payment rule stated in both | Pass | BR-06 / PAY-012 (main), BKO-115 (back office) |
| X-16 | Disputes-before-approval rule stated in both | Pass | BR-17 / DSP-001 (main), BKO-120 / BKO-120a (back office) |
| X-17 | Shipping by Dynamisia after 2/3, cost with 2/3, in both | Pass | BR-16 / JOB-008 (main), BKO-130 to BKO-136 (back office) |
| X-18 | Niche rule with Dyna path in both | Pass | BR-18 / MNG-005 (main), BKO-056a (back office) |
| X-20 | Dyna cross-niche matches come from applications only (no invitation path) | Pass | BKO-056a, B.9.2 (back office); MNG-005 (main) |
| X-21 | Recurring cycles fund the final 1/3 before approval in both | Pass | CYC-004, E2E-12 (main) |
| X-22 | Trust and safety can use View as in both | Pass | 20.5, ACL-007 (main); B.1.3 row 48 (back office) |
| X-19 | Language and display currency in both | Pass | LNG-001 / CUR-004 (main), B.3.22 (back office) |

**Result: 47 checks, 0 failed.**

*End of document.*
