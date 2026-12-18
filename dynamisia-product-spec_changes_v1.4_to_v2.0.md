# Dynamisia Product Specification: changes from v1.4 to v2.0

**What this is:** only what changed between the version already delivered (**v1.4**, 19 November 2026) and the current version (**v2.0**, 22 November 2026). It includes the changes of the intermediate versions v1.5 to v1.9. Text that didn't change is not repeated here.
**Owner:** Laura Andrade, Dynamisia
**Full current text:** `dynamisia-product-spec.md` (v2.0). When this summary and the full v2.0 disagree, the full v2.0 wins.
**Companion document:** `dynamisia_back_office_spec_v2.6.md` (staff console `/admin/*`) is a separate document and is sent in full; it isn't covered here. The metric catalogue `docs/dynamisia_metric_catalogue_510.xlsx` is the master data file both specs refer to.

## How to read this document

- Sections follow the order of v2.0. Each heading is the section's number and title in v2.0.
- **New section:** the section didn't exist in v1.4; its full text is given.
- **Added:** requirements, table rows or paragraphs that are new inside an existing section.
- **Changed:** shown as **Before** (v1.4) and **Now** (v2.0). In tables, a "Version" column marks the two rows.
- **Removed:** text in v1.4 that is no longer in v2.0.
- Requirement IDs (for example CYC-004, BR-15, N-BRD-20) are the same in both versions; no ID was removed or reused.
- Every difference between the two files was checked by script: all 546 new or changed passages and all 284 passages that were changed or removed are covered below.

## Summary

18 new sections, 119 items added, 263 items changed, 22 items removed.

| Part | New sections | Items added | Items changed | Items removed |
|---|---|---|---|---|
| Document header | 0 | 0 | 1 | 0 |
| 0. How to read this document | 4 | 0 | 2 | 0 |
| 1. Product overview | 0 | 5 | 5 | 0 |
| 2. Global settings | 0 | 2 | 2 | 0 |
| 3. Users, roles and permissions | 1 | 24 | 34 | 5 |
| 4. Information architecture, navigation and screen inventory | 0 | 4 | 25 | 2 |
| 5. Accounts, sign-up, login, workspaces, invitations and agencies | 0 | 2 | 3 | 0 |
| 6. Brand workspace | 0 | 0 | 5 | 0 |
| 7. Campaigns | 0 | 2 | 10 | 0 |
| 8. Creators | 0 | 0 | 6 | 0 |
| 9. Discovery and matching | 0 | 3 | 5 | 1 |
| 10. Jobs, delivery, review, approval, revisions, rejection and disputes | 0 | 2 | 15 | 1 |
| 11. Payments: protected milestone funding, Stripe Connect, fees, invoices and tax | 1 | 2 | 17 | 0 |
| 12. Assets and usage rights | 1 | 0 | 2 | 0 |
| 13. Messaging, contact masking and reporting | 0 | 1 | 1 | 0 |
| 14. Support, help widget and the Dynamisia Guide | 0 | 0 | 3 | 0 |
| 16. Creator growth: Academy, levels, challenges, goals, For you, Dyna Stars | 1 | 0 | 2 | 0 |
| 17. Community (CRT-17 to CRT-19) | 0 | 0 | 1 | 0 |
| 20. Staff console | 0 | 1 | 4 | 0 |
| 21. Notifications and emails | 0 | 20 | 6 | 0 |
| 22. Data structure: every entity and field | 6 | 17 | 75 | 8 |
| 23. Status machines and transitions | 0 | 1 | 2 | 1 |
| 24. Screen specifications, user journeys and screen flows | 0 | 5 | 20 | 3 |
| 25. Design system, copy rules and accessibility | 1 | 0 | 3 | 0 |
| 26. Privacy, security behaviour, audit and compliance (functional) | 0 | 0 | 2 | 0 |
| 27. Analytics and marketplace KPIs | 3 | 0 | 1 | 0 |
| 28. End-to-end acceptance scenarios | 0 | 1 | 6 | 0 |
| 29. Decisions and open items | 0 | 26 | 3 | 0 |
| 30. Appendices | 0 | 1 | 2 | 1 |
| **Total** | **18** | **119** | **263** | **22** |

**Parts with no change:** 15. Dyna (AI) functional specification, 18. Creator Studio (CRT-16), 19. Creator Shop (CRT-20 to CRT-24).

**New sections:** 0.6 Changes in v1.7 (22 November 2026); 0.7 Changes in v1.8 (22 November 2026, final decisions); 0.8 Changes in v1.9 (22 November 2026, independent review); 0.9 Changes in v2.0 (22 November 2026, second independent review); 3.10 Tenancy and data access model (who can see which records); 11.12 Managed funds (gated) (v1.7); 12.3 Content results (BRD-19, BRD-23, BRD-31; DEC-38); 16.7 My stats (CRT-33; DEC-38); 22.0 Conventions (apply to every table); 22.11 Join tables (replace every list of foreign keys or structured items); 22.12 Technical and infrastructure tables; 22.13 Classification and RLS summary; 22.14 Additions in v1.7 and v1.8; 22.15 Additions in v2.0; 25.8 Editable product text (v1.8); 27.4 Metric catalogue; 27.5 Metrics brands and creators see; 27.6 Founders' daily pilot review.

**The biggest changes since v1.4, in short** (details in the sections below and in 0.6 to 0.9):
- Money: approval releases the payment; the final 1/3 is funded when the creator submits, before approval, also in recurring cycles; brand review window of 72 hours.
- Usage rights are each creator's own terms (included in the budget or added on top), with no commission, locked when Dynamisia approves the match.
- Shipping always goes through Dynamisia: quote paid with the 2/3 payment; the brand always pays the real cost; brands never see addresses.
- Disputes only before approval, run by Dynamisia.
- Pilot matching is manual: staff approve every application and invitation; "80%+ Fit" instead of a match score.
- Stripe fees absorbed by Dynamisia; live exchange rates; users choose their language and display currency; all product text editable.
- Data structure rewritten to production level (22.0 to 22.15), tenancy and data access model (3.10), staff permissions aligned with the Back Office spec.
- New: content results for brands (12.3), My stats for creators (16.7), metric catalogue and the founders' daily pilot review (27.4 to 27.6).
- Founder decisions DEC-13 to DEC-38 added (29.1).

---

## Changes, section by section

### Document header

**Changed**

**Before:**

> **Version:** 1.4 (functional specification; founder decisions DEC-01 to DEC-12 applied; grouped navigation; user journeys and screen flows; independent review fixes applied)
> **Date:** 19 November 2026
> **Owner:** Laura Andrade, Dynamisia
> **Status:** Approved product scope. Items marked **OPEN** need a founder decision before the related build phase starts.
> **Reference prototype:** the approved Canopy demo (demo.dynamisia.com, and the latest claude.ai artifact). When this document and the prototype disagree, this document wins. When this document is silent, the prototype shows the intended behaviour and visual design.

**Now:**

> **Version:** 2.0 (second independent review fixes of 22 November 2026 applied, see 0.9; v1.9: first independent review fixes, see 0.8; v1.8: final founder decisions, see 0.7; v1.7 aligned this document with the Back Office spec and the decisions of 21 November 2026, see 0.6. Earlier, v1.6: functional specification; technical-review fixes of 20 Nov 2026 applied, Part 22 data model normalised; founder decisions DEC-01 to DEC-15 applied; grouped navigation; user journeys and screen flows; independent review fixes applied)
> **Date:** 22 November 2026 (v1.6: 19 November 2026)  
> **Companion document:** `dynamisia_back_office_spec` v2.6 (staff console `/admin/*`). The two documents MUST agree; where they overlap, the Back Office spec details staff behaviour and this document details customer behaviour.
> **Owner:** Laura Andrade, Dynamisia
> **Status:** Approved product scope. Items marked **OPEN** need a founder decision before the related build phase starts.
> **Reference prototype:** the approved Canopy demo (demo.dynamisia.com, and the latest claude.ai artifact). When this document and the prototype disagree, this document wins. When this document is silent, the prototype shows the intended behaviour and visual design.

---

### 0.4 Glossary

**Changed**

| Version | Term | Meaning |
|---|---|---|
| Before | Protected milestone funding | Dynamisia's payment model: the payer funds the job in three cumulative thirds and releases payment after approval. MUST NOT be called escrow. |
| Now | Protected milestone funding | Dynamisia's payment model: the payer funds the job in three cumulative thirds; the brand's approval of the deliverables releases the payment (BR-06). MUST NOT be called escrow. |

| Version | Term | Meaning |
|---|---|---|
| Before | Payer | The party that funds and releases a campaign: the brand (brand-paid) or the agency (agency-paid). |
| Now | Payer | The party that funds a campaign (funding the final third lets approval release it): the brand (brand-paid) or the agency (agency-paid). |

---

### 0.6 Changes in v1.7 (22 November 2026)

*New section in v2.0 (full text).*

v1.7 brings this document into line with the Back Office spec v2.2/v2.3 and the founder decisions of 21 November 2026 (DEC-16 to DEC-29). Every conflicting rule was rewritten in place; nothing below is left as a contradiction elsewhere in the document.

| Topic | What changed | Where |
|---|---|---|
| Approval releases the payment | Approval is the last step and releases the money; the final 1/3 is requested when the creator submits and must be funded before approval; no separate Release step; timeout still never approves | BR-06, BR-08, REV-004, REV-009, PAY-012, 11.3, 23.2, J-B10, J-B11, J-C08, N-PAY-04/05, N-STF-09 |
| Disputes | Only before approval; freeze all money; run by Dynamisia | BR-17, DSP-001, DSP-004 |
| Shipping | Always by Dynamisia; quote paid with 2/3; brands see status and tracking only | BR-16, JOB-004, JOB-008, BRD-20, step 3, J-B09, PRV-006, 22.14 |
| Usage-rights fee | Per creator, included or added on top, locked at the match | BR-15, creator onboarding, step 5, JOB-002, JOB-003, 11.1, RGT-001, TAX-002, 22.14 |
| Matching | Manual staff gate, "80%+ Fit", target niche, Dyna cross-niche path | BR-18, step 4, 9.2, MNG-004, MNG-005, MSG-001 |
| Language and currency | Interface per user language; local display currency | LNG-001, CUR-004, CPY-001, DEC-02 |
| Staff | Roles: Trust and safety replaces Moderator, Account manager added; console at `/admin/*`; 8 h sessions; staff matrix rewritten to match Back Office B.1.3 | 3.5, 3.8, 4.5, ACC-012, 22.1 |
| Support | No hourly rota in the pilot | SUP-013, N-STF-08 |
| Money extras | Stripe fees absorbed; managed funds section (gated); recurring cap 10 cycles without a managed fund | BR-19, 11.10, 11.12, step 3 |
| Notifications | New codes N-BRD-17 to 19, N-CRT-25 to 27, N-WSP-06, N-STF-16 to 24, N-BRC-01; re-scoped N-PAY-02, N-PAY-04, N-PAY-05, N-STF-08, N-STF-09 | 21.2 |
| Review window | 72 hours | REV-009, 10.5, step 5 |

Both documents were then compared by script (36 checks: notification codes, staff roles, staff permissions, paths, shared values and timers, leftover wording, statuses, flags, cross-references, founder decisions): all pass. The report is Appendix H of the Back Office spec (v2.4 holds the latest run).

---

### 0.7 Changes in v1.8 (22 November 2026, final decisions)

*New section in v2.0 (full text).*

| Topic | What changed | Where |
|---|---|---|
| Languages | Users choose their language; English is the pilot language; Dyna drafts translations of product text; "Translate" buttons for briefs, scripts and messages | LNG-001, LNG-004, LNG-005, CPY-024, DEC-30 |
| Usage rights | Creator sets the rights they offer, the longest term and the fee; matching respects it; full breakdown at the match; no commission on the fee | BR-15, creator onboarding, 9.2, DEC-31 |
| Shipping | Brand always pays the real cost; differences settled with the final third | BR-16, 11.1, DEC-32 |
| Exchange rates | Live market rates, refreshed at least hourly | CUR-004, DEC-33 |
| Legal | Lawyer once the pilot has more data | DEC-34 |
| Editable text | Every product text is a text key editable from the staff console, per language, versioned, with a keyword glossary | 25.8, DEC-35, Back Office B.3.23 |

OPEN-BKO-18 to OPEN-BKO-21 are closed by these decisions. The two documents were re-checked by script after these changes (Back Office Appendix H).

---

### 0.8 Changes in v1.9 (22 November 2026, independent review)

*New section in v2.0 (full text).*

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

---

### 0.9 Changes in v2.0 (22 November 2026, second independent review)

*New section in v2.0 (full text).*

A second independent review (Gemini) checked v1.9 against the Back Office spec v2.5. Every real finding is fixed here and in Back Office v2.6 (full list in its Appendix E):

| Finding | Fix | Where |
|---|---|---|
| Match score still mentioned on the brand-facing creator profile and in a help article | Pilot notes ("80%+ Fit") | CRP-005, HLP-003 |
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

### 1.4 Business rules (non-negotiable)

**Added**

| ID | Rule |
|---|---|
| BR-15 | **Creator usage-rights terms** (v1.7, completed in v1.8): usage rights are the creator's own terms, set in their profile: which rights they offer (organic social, paid social, website, email, raw footage, exclusivity), the longest term they accept for each (3, 6, 12 months or perpetual), the fee for each right and term, and whether the fee is **included in the budget** or **added on top**. A creator is matched only to campaigns asking for rights and terms they offer. The fee for a campaign is calculated from the campaign's rights, described in full while the match is made (staff, the brand and the creator all see the same breakdown), locked when Dynamisia approves the match, accepted by the brand at selection and re-confirmed by the creator. Fees added on top are paid with the final third. **No commission is ever charged on the usage-rights fee**, in either mode. |
| BR-16 | **Shipping always goes through Dynamisia** (v1.7): brands never see creator addresses or phone numbers. Dynamisia quotes the shipping cost when the creator confirms; the quote is paid with the 2/3 payment; Dynamisia ships only after that payment succeeds. **The brand always pays the real shipping cost**: any difference from the quote is charged (or credited) with the final third, and replacement shipments are charged to the brand unless Dynamisia caused the problem (v1.8). |
| BR-17 | **Disputes happen before approval** (v1.7): a dispute can be opened only before the brand approves. It freezes all money on the job and Dynamisia runs it to the end. After approval the payment is final on the platform (card chargebacks excepted, PAY-042). |
| BR-18 | **Pilot matching is manual** (`feature_manual_matching_only`, v1.7): Dynamisia staff approve every application and invitation before the other side sees it; matches show the label "80%+ Fit" instead of a score. A creator is matched only within the campaign's target niche, a niche a Super admin lists as equivalent, or a campaign Dyna recommended to them from their own inputs and that they acted on. Dyna suggests; staff decide. |
| BR-19 | **Stripe processing fees are absorbed by Dynamisia** (v1.7). |

**Changed**

| Version | ID | Rule |
|---|---|---|
| Before | BR-01 | **Protected milestone funding** in three cumulative thirds per job: 1/3 at campaign commitment, 2/3 once **both sides have agreed** (the brand selected the creator and the creator confirmed the job; the payer is never asked for 2/3 on the brand's selection alone), 3/3 after approval of the agreed deliverables. Shown as "1/3, 2/3, 3/3", never as percentages to users. |
| Now | BR-01 | **Protected milestone funding** in three cumulative thirds per job: 1/3 at campaign commitment, 2/3 once **both sides have agreed** (the brand selected the creator and the creator confirmed the job; the payer is never asked for 2/3 on the brand's selection alone), 3/3 when the creator submits, before approval (approval then releases the payment, BR-06). Shown as "1/3, 2/3, 3/3", never as percentages to users. |

| Version | ID | Rule |
|---|---|---|
| Before | BR-02 | The words "escrow" or "escrowed" MUST NOT appear anywhere in the product, emails or help content, unless a regulated escrow structure is put in place and legally approved. Use "protected milestone funding", "payment held pending approval", "ready for release". |
| Now | BR-02 | The words "escrow" or "escrowed" MUST NOT appear anywhere in the product, emails or help content, unless a regulated escrow structure is put in place and legally approved. Use "protected milestone funding", "payment held pending approval", "released on approval". |

| Version | ID | Rule |
|---|---|---|
| Before | BR-06 | Approval is a creative decision only. It never moves money. Funding the final third and releasing payment are separate actions by the payer. |
| Now | BR-06 | **Approval releases the payment** (v1.7). The brand's approval of every asset is the final step: in the same action the job's payment is released to the creator (one transfer of the creator net, or the manual payout queue). Approval is possible only when 3/3, plus any add-on usage-rights fee and shipping adjustment, is funded. A review window that ends without a decision never approves anything (DEC-04). |

| Version | ID | Rule |
|---|---|---|
| Before | BR-08 | Only the campaign's payer can fund or release: the brand Owner (brand-paid) or the agency's designated payer (agency-paid). Campaign Managers can only request funding. |
| Now | BR-08 | Only the campaign's payer can fund: the brand Owner (brand-paid) or the agency's designated payer (agency-paid). Campaign Managers can only request funding. By funding the final third, the payer authorises Dynamisia to release the payment when an allowed brand role approves the deliverables (3.6). |

---

### 1.5 Scope of version 1

**Changed**

**Before:**

> - Native mobile apps (the web app must work fully on mobile browsers).
> - Real escrow or regulated holding structures beyond what Stripe Connect provides and legal approves.
> - Public creator ratings or reviews.
> - Follower analytics, audience verification, social account connections for creators.
> - Ad-account integrations (Meta, TikTok, Google) and performance attribution.
> - Automated legal contracting and e-signature.
> - Cryptocurrency, tokens or any cash-like reward.
> - Automated assessment or scoring of creators or brands, and automated rejection.
> - Real server-side video rendering in Creator Studio (edit decisions are stored; rendering is a later phase).
> - Live video calls inside the platform.
> - Multi-language interface (the interface is English; content can be in any language). Confirmed: English only at launch (DEC-02).

**Now:**

> - Native mobile apps (the web app must work fully on mobile browsers).
> - Real escrow or regulated holding structures beyond what Stripe Connect provides and legal approves.
> - Public creator ratings or reviews.
> - Follower analytics, audience verification, social account connections for creators. (Dynamisia staff may record follower counts by hand for review; never shown to brands.)
> - Ad-account integrations (Meta, TikTok, Google) and performance attribution.
> - Automated legal contracting and e-signature.
> - Cryptocurrency, tokens or any cash-like reward.
> - Automated assessment or scoring of creators or brands, and automated rejection. (Dyna recommendations to creators, BR-18, are suggestions, not scores.)
> - Real server-side video rendering in Creator Studio (edit decisions are stored; rendering is a later phase).
> - Live video calls inside the platform.

---

### 2.2 Currencies

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | CUR-004 | Creators see budgets in the campaign currency, plus an approximate conversion into their payout currency, labelled "approximately" with the date of the rate. |
| Now | CUR-004 | Every user (brand users and creators) can choose a **display currency** in Account settings (default from their country; any currency the rate source provides). Amounts are always shown in the campaign currency, plus the approximate value in the display currency at the **live market exchange rate** (refreshed at least every hour), labelled "approximately" with the time of the rate (v1.8). If no rate newer than 24 hours is available, only the campaign amount is shown. The display never changes what is charged or paid; payouts convert at Stripe's rate at transfer time (CUR-005). |

---

### 2.3 Languages and content

**Added**

| ID | Requirement |
|---|---|
| LNG-004 | **Translate on request** (v1.8): briefs, scripts, messages, proposals and revision comments show a "Translate to [my language]" button. Dyna translates for that reader only; the original stays the official version and is always one click away ("Show original"); translated text is labelled "Translated by Dyna". Contact masking runs before translation. A brand and a creator who don't share a language can work together this way. |
| LNG-005 | **Adding a language** (v1.8): Dyna drafts every product text in the new language from the English source (Part 25.8); a Dynamisia staff member checks the key screens and the masking rules for that language, then switches it live. Until a text is checked it can still be shown, labelled internally as "AI draft", and is improved over time from the content editor. |

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | LNG-001 | Interface language: English. All text MUST be externalized so other languages can be added later. |
| Now | LNG-001 | **Interface language: the user chooses** (v1.8). Every user picks their language in Account settings (default from the browser if available, else English) from the list of live languages; screens, emails and notifications follow it, falling back to English when a text has no translation. **English is the pilot language**; any other language (for example Japanese, to work with Japanese creators) can be switched on by Dynamisia at any time using LNG-005. The staff console stays in English. |

---

### 3.2 Brand workspace roles

**Changed**

| Version | Role | Purpose |
|---|---|---|
| Before | **Owner** | Controls the workspace: people, agency access, billing, funding and releasing (brand-paid campaigns), archive and deletion. A workspace has one or two active Owners; never zero, never more than two. |
| Now | **Owner** | Controls the workspace: people, agency access, billing, funding (brand-paid campaigns; funding the final third lets approval release the payment), archive and deletion. A workspace has one or two active Owners; never zero, never more than two. |

| Version | Role | Purpose |
|---|---|---|
| Before | **Finance** | Sees billing for brand-paid campaigns and exports spend. Cannot fund or release. |
| Now | **Finance** | Sees billing for brand-paid campaigns and exports spend. Cannot fund. |

---

### 3.3 Agency roles

**Changed**

| Version | Agency role | Purpose |
|---|---|---|
| Before | Agency payer | Funds and releases agency-paid campaigns of clients that granted access. May hold no workspace membership. |
| Now | Agency payer | Funds agency-paid campaigns of clients that granted access. May hold no workspace membership. |

---

### 3.5 Staff roles

**Added**

| Staff role | Purpose |
|---|---|
| **Trust and safety** | Community moderation, Trust and safety (masking cases with unmasked text, reports, warnings, restrictions, suspensions, ban proposals), under-18 blocklist, Shop product approval, challenge submissions review. Replaces the v1.6 Moderator role. |
| **Account manager** | Only the brand workspaces and agencies assigned to them: content and budget strategy, campaign follow-up, managed-fund allocations, workspace threads. |

A staff account can hold several staff roles. Every staff action writes an audit event (Part 26). The complete staff permission matrix, with field-level redaction and the endpoint for each action, is in the Back Office spec (B.1.3, Appendix F); the summary in 3.8 matches it.

**Removed**

| Staff role | Purpose |
|---|---|
| **Moderator** | Community moderation, Trust and safety (masked events, reports), Shop product approval, challenge submissions review. |

A staff account can hold several staff roles. Every staff action writes an audit event (Part 26).

---

### 3.6 Permission matrix: brand workspace

**Changed**

| Version | Action | Owner | Manager | Reviewer | Finance | Viewer | Agency member (by assigned role) |
|---|---|---|---|---|---|---|---|
| Before | Approve a deliverable version | Y | S | S in Single approver mode; recommend only in Two-step mode (REV-003) | N | N | Manager or Reviewer |
| Now | Approve a deliverable version (releases the payment, BR-06; needs 3/3 funded) | Y | S | S in Single approver mode; recommend only in Two-step mode (REV-003) | N | N | Manager or Reviewer |

| Version | Action | Owner | Manager | Reviewer | Finance | Viewer | Agency member (by assigned role) |
|---|---|---|---|---|---|---|---|
| Before | Fund a milestone, release payment | P | N | N | N | N | Never (agency payer acts from agency billing) |
| Now | Fund a milestone (the release itself happens at approval, BR-06) | P | N | N | N | N | Never (agency payer acts from agency billing) |

| Version | Action | Owner | Manager | Reviewer | Finance | Viewer | Agency member (by assigned role) |
|---|---|---|---|---|---|---|---|
| Before | Reveal shipping address (fulfilment view) | Y | S | N | N | N | Manager role only |
| Now | See shipping status and tracking (never the address, BR-16) | Y | S | N | N | N | Manager role only |

---

### 3.7 Permission matrix: agency

**Changed**

| Version | Action | Agency admin | Agency payer | Agency member |
|---|---|---|---|---|
| Before | Fund and release agency-paid campaigns | N (unless also payer) | Y | N |
| Now | Fund agency-paid campaigns | N (unless also payer) | Y | N |

| Version | Action | Agency admin | Agency payer | Agency member |
|---|---|---|---|---|
| Before | Fund and release inside a client workspace when the Agency admin also holds the payer role | Y (as payer) | Y | N |
| Now | Fund inside a client workspace when the Agency admin also holds the payer role | Y (as payer) | Y | N |

---

### 3.8 Permission matrix: staff

**Added**

| Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|
| View creator directory and profiles (private fields per B.1.6) | Y | Y | Read | Read | Read | N |
| Matching queue (view) | Y | Y | N | Read | Read | Assigned (read) |
| Campaign interventions (extend deadline, pause, close slots, reassign approver) | Y | Y | Read | Read | Read | Assigned (extend deadline, reassign approver) |
| Cancel campaigns, forced status changes | Y (forced: Super admin only) | Y (cancel) | N | N | N | N |
| Holds, refunds, settlements, releases on a payer's written instruction | Y | N | Y | N | N | N |
| Feature flags | Y | N | N | N | N | N |
| Internal notes | Y | Y | Y | Y | Y | Assigned |
| Trust and safety cases | Y (unmasked) | Masked read | N | Masked read | Y (unmasked) | N |
| Warnings, restrictions, suspensions | Y | N | N | N | Y | N |
| Permanent ban | Y | N | N | N | Proposes | N |
| Under-18 blocklist | Y | Read, can file a review | N | N | Y | N |
| Shipping desk (quotes, shipping, incidents) | Y | Y | Read (costs) | Read (no address) | N | Assigned (read, no address) |
| Creator shipping address (logged reveal) | Y | Y | N | N | Read | N |
| Challenge reviews, Dyna Stars adjustments | Y | Y | N | N | Y | N |
| Founders' daily pilot review: write notes, decisions and actions | Y | Y | Y | N | N | N |
| Handle disputes (non-money steps) | Y | Y | Read | Read | Account actions only | N |
| Emergency workspace ownership transfer | Y | Proposes | N | N | N | N |
| AI request review | Y | With AI review permission | N | N | N | N |
| Product text and translations: view, draft, draft with Dyna | Y | Y | N | Suggest changes | N | N |
| Product text: publish and roll back (sensitive texts need a second approver) | Y | Y | N | N | N | N |
| Glossary rename across all texts; legal page versions | Y | N | N | N | N | N |

**Changed**

Table columns changed.

| Before: Action | Super admin | Operations | Finance | Support | Moderator |

Now: Action · Super admin · Operations · Finance · Support · Trust and safety · Account manager

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | Manage staff accounts and roles | Y | N | N | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | Manage staff accounts and roles | Y | N | N | N | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | View all workspaces, accounts, campaigns, jobs | Y | Y | Y | Y | Y (read) |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | View workspaces, campaigns and jobs | Y | Y | Y (read) | Y (read) | Y (read) | Assigned only (read) |

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | Read-only "View as" preview | Y | Y | N | Y | N |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | Read-only "View as" preview | Y | Y | N | Y | Y | N |

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | Approve, reject, flag creator profiles | Y | Y | N | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | Approve, reject, request changes on creator profiles | Y | Y | N | N | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | Verify, flag or suspend agencies | Y | Y | N | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | Flag, suspend, reinstate creators | Y | Y | N | N | Y | N |

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | Manage matches, invite creators on behalf of brands | Y | Y | N | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | Matching decisions, managed shortlists, invite on behalf of brands | Y | Y | N | N | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | Change fee, commission, currency configuration | Y | N | Y | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | Fee, commission, currency configuration | Y | N | Y | N | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | Support queue, replies, internal notes | Y | Y | Y | Y | N |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | Support queue, replies | Y | Y | Y | Y | Read | Assigned (read) |

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | Join a thread as Dynamisia team | Y | Y | N | Y | N |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | Join a thread as Dynamisia team | Y | Y | N | Y | Y | Assigned |

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | Moderate deliverables | Y | Y | N | N | Y |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | Moderate deliverables | Y | Y | N | N | Y (block for safety) | N |

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | Community moderation, Trust and safety | Y | N | N | N | Y |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | Community moderation | Y | Y | N | Read | Y | N |

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | Shop product approval | Y | N | N | N | Y |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | Shop product approval | Y | N | N | N | Y | N |

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | Shop refunds | Y | N | Y | Y (decides when the seller declines or doesn't reply) | N |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | Shop refunds | Y | N | Y | Y (decides when the seller declines or doesn't reply) | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | Brief Qualifier reviews, rules, learning records | Y | Y | N | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | Brief Qualifier reviews, rules, learning records | Y | Y | N | N | N | Assigned (read) |

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | Help articles (Dynamisia Guide) | Y | Y | N | Y | N |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | Help articles (Dynamisia Guide) | Y | Y | N | Y | Read | Read |

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | Analytics dashboard | Y | Y | Y | Y (support metrics) | Y (moderation metrics) |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | Analytics dashboard | Y | Y | Y | Support metrics | Safety metrics | Assigned accounts |

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | Audit log | Y | Y (read) | Y (read) | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | Audit log | Y | Read | Read | N | Read | N |

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | View and verify manual payout bank details | Y | N | Y | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | View and verify manual payout bank details | Y | N | Y | N | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | Record manual payouts; confirm as second admin (different person) | Y | N | Y | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | Record manual payouts; confirm as second admin (different person) | Y | N | Y | N | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | Handle disputes (non-money steps) | Y | Y | N | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | Managed-fund deposits | Y | N | Y | N | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | Academy content and challenges editing | Y | Y | N | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | Managed-fund allocations | Y | N | Y | N | N | Assigned |

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | Settlement payments (SLT-005) | Y | N | Y | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | Settlement payments (SLT-005) | Y | N | Y | N | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | Change campaign status (cancel, dispute) | Y | Y | N | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | Confirm dispute money outcomes | Y | N | Y | N | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|---|
| Before | Dispute second review (Dispute lead permission) | Y | Y (with Dispute lead) | N | N | N |

| Version | Action | Super admin | Operations | Finance | Support | Trust and safety | Account manager |
|---|---|---|---|---|---|---|---|
| Now | Dispute second review (Dispute lead permission) | Y | Y (with Dispute lead) | N | N | N | N |

**Removed**

| Action | Super admin | Operations | Finance | Support | Moderator |
|---|---|---|---|---|---|
| Set milestone states manually, hold, refund, release | Y | N | Y | N | N |
| Challenge reviews | Y | Y | N | N | Y |
| Read stored AI prompts and outputs (AI review permission) | Y | Y (with AI review) | N | N | N |

---

### 3.9 Universal access rules

**Changed**

| Version | ID | Rule |
|---|---|---|
| Before | ACL-007 | Staff read-only preview ("View as") renders exactly what the target user sees, disables every action, shows a banner "Viewing as [name]. Read-only preview: every action is disabled and this session is in the audit log." and logs start and end. |
| Now | ACL-007 | Staff read-only preview ("View as") renders exactly what the target user sees, disables every action, shows a banner "Viewing as [name]. Read-only preview: every action is disabled and this session is in the audit log." and logs start and end. Allowed for Super admin, Operations, Support and Trust and safety (3.8); targets can be brand users, agency users or creators, never staff accounts; sessions end after 30 minutes. |

---

### 3.10 Tenancy and data access model (who can see which records)

*New section in v2.0 (full text).*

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

### 4.1 Public website (logged out)

**Added**

PUB-02 and PUB-03 MUST NOT load third-party form embeds or scripts (for example HubSpot), so the app's security policy (Content Security Policy) can stay strict (DEC-14). Before launch they use Dynamisia's own interest form (name, email, role: brand or creator, company or main niche, marketing-consent checkbox), stored in the Dynamisia database; after launch they show the sign-up CTAs. If leads should also reach HubSpot, the server forwards each submission through HubSpot's API after the person has consented, never from the browser.

**Removed**

The existing landing site lead forms (HubSpot embeds for brand and creator interest) SHOULD remain on PUB-02 and PUB-03 until launch, then be replaced by sign-up CTAs.

---

### 4.2 Brand app navigation (role-dependent)

**Added**

| Screen ID | Path | Screen | Roles |
|---|---|---|---|
| BRD-31 | /b/c/:id/results | Campaign detail, tab Results (content results, 12.3) | Owner, Manager |

**Changed**

| Version | Section | Tabs under the top bar | Screens |
|---|---|---|---|
| Before | Content | Assets · Shipping | BRD-19, BRD-20 |
| Now | Content | Assets · Shipping status | BRD-19, BRD-20 |

| Version | Screen ID | Path | Screen | Roles |
|---|---|---|---|---|
| Before | BRD-12 | /b/find | Find creators (search, filters, match score) | Owner, Manager |
| Now | BRD-12 | /b/find | Find creators (search, filters, match score; pilot: fit label, BR-18) | Owner, Manager |

| Version | Screen ID | Path | Screen | Roles |
|---|---|---|---|---|
| Before | BRD-20 | /b/fulfilment | Shipping fulfilment (restricted) | Owner, Manager |
| Now | BRD-20 | /b/shipping | Shipping status (tracking only, never addresses, BR-16) | Owner, Manager |

---

### 4.4 Creator app navigation

**Added**

| Screen ID | Path | Screen |
|---|---|---|
| CRT-33 | /c/stats | My stats (work record and content results, 16.7) |

**Changed**

| Version | Section | Tabs under the top bar | Screens |
|---|---|---|---|
| Before | Home | Dashboard · Calendar | CRT-01, CRT-09 |
| Now | Home | Dashboard · Stats · Calendar | CRT-01, CRT-33, CRT-09 |

---

### 4.5 Staff console navigation

**Added**

**v1.7:** the staff console now lives at `/admin/*` with a persistent left rail of 7 domains and 31 views, including Content and translations (25.8), Shipping desk, Under-18 blocklist, Ledger and reconciliation, Budgets and managed funds, Invoices, Payouts and approvals, Chargebacks and webhooks, and AI review. The authoritative list is Back Office spec B.2.2; old `/a/*` paths redirect (B.2.3). The grouping below is kept as the summary of what each area contains; items a staff role can't use are hidden.

**Changed**

| Version | Screen ID | Path | Screen |
|---|---|---|---|
| Before | STF-01 | /a/overview | Overview and KPI cards |
| Now | STF-01 | /admin | Overview and KPI cards |

| Version | Screen ID | Path | Screen |
|---|---|---|---|
| Before | STF-02 | /a/campaigns | All campaigns, filters, risk flags |
| Now | STF-02 | /admin/campaigns | All campaigns, filters, risk flags |

| Version | Screen ID | Path | Screen |
|---|---|---|---|
| Before | STF-03 | /a/campaign/:id | Campaign management (matches, notes, statuses, payments) |
| Now | STF-03 | /admin/campaigns/:id | Campaign management (matches, notes, statuses, payments) |

| Version | Screen ID | Path | Screen |
|---|---|---|---|
| Before | STF-04 | /a/creators | Creator approvals and list |
| Now | STF-04 | /admin/creators | Creator approvals and list |

| Version | Screen ID | Path | Screen |
|---|---|---|---|
| Before | STF-05 | /a/brands | Brands and workspaces |
| Now | STF-05 | /admin/brands | Brands and workspaces |

| Version | Screen ID | Path | Screen |
|---|---|---|---|
| Before | STF-06 | /a/payments | Payments and payouts |
| Now | STF-06 | /admin/finance/payments | Payments and payouts |

| Version | Screen ID | Path | Screen |
|---|---|---|---|
| Before | STF-07 | /a/deliverables | Deliverable moderation |
| Now | STF-07 | /admin/deliverables | Deliverable moderation |

| Version | Screen ID | Path | Screen |
|---|---|---|---|
| Before | STF-08 | /a/disputes | Disputes and cancellation requests |
| Now | STF-08 | /admin/disputes | Disputes and cancellation requests |

| Version | Screen ID | Path | Screen |
|---|---|---|---|
| Before | STF-09 | /a/analytics | Analytics |
| Now | STF-09 | /admin/analytics | Analytics |

| Version | Screen ID | Path | Screen |
|---|---|---|---|
| Before | STF-10 | /a/accounts | Accounts, organizations, delegations, "View as" |
| Now | STF-10 | /admin/accounts | Accounts, organizations, delegations, "View as" |

| Version | Screen ID | Path | Screen |
|---|---|---|---|
| Before | STF-11 | /a/trust | Trust and safety |
| Now | STF-11 | /admin/safety | Trust and safety |

| Version | Screen ID | Path | Screen |
|---|---|---|---|
| Before | STF-12 | /a/support | Support queue and ticket detail |
| Now | STF-12 | /admin/support | Support queue and ticket detail |

| Version | Screen ID | Path | Screen |
|---|---|---|---|
| Before | STF-13 | /a/growth | Challenge reviews, shared creator goals |
| Now | STF-13 | /admin/growth | Challenge reviews, shared creator goals |

| Version | Screen ID | Path | Screen |
|---|---|---|---|
| Before | STF-14 | /a/community | Community moderation |
| Now | STF-14 | /admin/community | Community moderation |

| Version | Screen ID | Path | Screen |
|---|---|---|---|
| Before | STF-15 | /a/qualifier | Brief Qualifier: review, rules, records, insights, data protection |
| Now | STF-15 | /admin/qualifier | Brief Qualifier: review, rules, records, insights, data protection |

| Version | Screen ID | Path | Screen |
|---|---|---|---|
| Before | STF-16 | /a/shop | Academy and Shop |
| Now | STF-16 | /admin/shop | Academy and Shop |

| Version | Screen ID | Path | Screen |
|---|---|---|---|
| Before | STF-17 | /a/help | Help article editor |
| Now | STF-17 | /admin/help-cms | Help article editor |

| Version | Screen ID | Path | Screen |
|---|---|---|---|
| Before | STF-18 | /a/staff | Staff accounts and roles |
| Now | STF-18 | /admin/staff | Staff accounts and roles |

| Version | Screen ID | Path | Screen |
|---|---|---|---|
| Before | STF-19 | /a/audit | Audit log |
| Now | STF-19 | /admin/audit-log | Audit log |

| Version | Screen ID | Path | Screen |
|---|---|---|---|
| Before | STF-20 | /a/messages | Thread oversight and joining |
| Now | STF-20 | /admin/messages | Thread oversight and joining |

| Version | Screen ID | Path | Screen |
|---|---|---|---|
| Before | STF-21 | /a/config | Configuration: currencies, fees, commission, option lists, limits |
| Now | STF-21 | /admin/config | Configuration: currencies, fees, commission, option lists, limits |

**Removed**

Six main sections with tabs (NAV rules apply); items a staff role can't use are hidden, and a section with no usable tabs disappears.

---

### 5.2 Login, sessions and passwords

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | ACC-012 | Sessions last 30 days on "Keep me signed in", otherwise until the browser closes. Staff sessions last 12 hours and always require two-step verification. |
| Now | ACC-012 | Sessions last 30 days on "Keep me signed in", otherwise until the browser closes. Staff sessions last 8 hours, end after 45 minutes idle, and always require two-step verification (Back Office BKO-003). |

---

### 5.4 Creator onboarding

**Added**

| Field | Rules |
|---|---|
| Usage-rights terms | Required before the first match (v1.7, completed in v1.8 and v1.9, BR-15). Shown as a table: one row per right (organic social, paid social, website, email, raw footage, exclusivity) with an "I offer this" switch, the longest term the creator accepts (3, 6, 12 months, perpetual) and a fee for each term up to that limit. Fees are entered in the creator's chosen currency (the same as the starting fee) and converted for each campaign (11.1). One mode for all jobs: "Included in my fee" or "Added on top of the budget". A right switched on without a fee shows **"Rights fee to agree"**: the creator gets a prompt to add it, and Dynamisia can't approve a match that needs that right until it's filled. Brands see these terms on the creator's profile and the exact fee for their campaign at the match. |
| Language and display currency | Defaults from the browser and country; editable in Account settings (LNG-001, CUR-004). |

**Changed**

| Version | Field | Rules |
|---|---|---|
| Before | Social profiles | Optional, private: visible only to the creator and Dynamisia staff, used for review and matching; never shown to brands |
| Now | Social profiles | Required (v1.7): at least one, and every account the creator holds on supported platforms (Instagram, TikTok, YouTube, LinkedIn, Snapchat, X, Facebook, Pinterest, other), plus a website if any. Private: visible only to the creator and Dynamisia staff, used for review and matching; never shown to brands. |

| Version | Field | Rules |
|---|---|---|
| Before | Shipping address | Optional, private; required before accepting a job that ships a product |
| Now | Shipping address | Optional, private; required before accepting a job that ships a product. Seen only by Dynamisia staff, never by brands (BR-16). |

---

### 6.1 Brand dashboard (Owner and Campaign Manager)

**Changed**

| Version | Region | Content |
|---|---|---|
| Before | Suggested creators | For the first open campaign not fully staffed: top three by match score with "View" and "Invite" |
| Now | Suggested creators | For the first open campaign not fully staffed: top three by match score with "View" and "Invite"  Pilot (BR-18): the number isn't shown; lists may still be ordered by it, and staff-approved matches show "80%+ Fit". |

---

### 6.2 Brand profile (BRD-26)

**Changed**

**Before:**

> **Identity** (Owner edits; Manager read-only): brand name, website, industry, main product or service, brand description, logo (from Brand files).
> **Social links** (Owner edits): Instagram, TikTok, LinkedIn, YouTube, Other link. URLs validated; stored as entered.
> **Positioning and voice** (Owner and Manager edit): target audience, what makes you different (value proposition), tone of voice, claims you can back up or things to avoid (Dyna only uses claims listed here or in a campaign), brand guidelines for creators.
> **Brand files** (Owner and Manager): upload logo, brand guidelines, product images, past ads or examples, other. Each file: name, type, size, date, who added it, Remove. Allowed: images (JPG, PNG, WebP, SVG), PDF, MP4/MOV, ZIP; max 200 MB per file, 5 GB per workspace. Uploading a file of type Logo sets the logo. Visibility note: "Visible to your workspace and the Dynamisia team. Attach files to a campaign brief to share them with the creators you select."
> **Archive or delete this workspace** (Owner): see WSP-004/005.

**Now:**

> **Identity** (Owner edits; Manager read-only): brand name, website, industry, main product or service, brand description, logo (from Brand files).
> **Social links** (Owner edits): Instagram, TikTok, LinkedIn, YouTube, Other link. URLs validated; stored as entered.
> **Positioning and voice** (Owner and Manager edit): target audience, what makes you different (value proposition), tone of voice, claims you can back up or things to avoid (Dyna only uses claims listed here or in a campaign), brand guidelines for creators.
> **Brand files** (Owner and Manager): upload logo, brand guidelines, product images, past ads or examples, other. Each file: name, type, size, date, who added it, Remove. Allowed: images (JPG, PNG, WebP), PDF, MP4/MOV, ZIP; max 200 MB per file, 5 GB per workspace. Uploading a file of type Logo sets the logo. SVG files are not accepted anywhere on the platform, because they can carry scripts (DEC-13); the upload shows "SVG files aren't accepted. Upload your logo as a PNG (transparent background works best) or WebP." Visibility note: "Visible to your workspace and the Dynamisia team. Attach files to a campaign brief to share them with the creators you select."
> **Archive or delete this workspace** (Owner): see WSP-004/005.

---

### 6.3 Goals and KPIs (BRD-27)

**Changed**

**Before:**

> Purpose: capture the brand's positioning, SMART objectives, KPIs and planned initiatives so Dyna and the team can shape briefs and matching. Disclaimer at the top: "Dynamisia delivers the agreed creative assets. Business KPIs such as sign-ups or cost per lead are tracked and shared by your team; Dynamisia doesn't measure or guarantee them. KPIs marked 'Dynamisia, automatic' come from your campaigns here."

**Now:**

> Purpose: capture the brand's positioning, SMART objectives, KPIs and planned initiatives so Dyna and the team can shape briefs and matching. Disclaimer at the top: "Dynamisia delivers the agreed creative assets. Business KPIs such as sign-ups or cost per lead are tracked and shared by your team; Dynamisia doesn't guarantee them. KPIs marked 'Dynamisia, automatic' come from your campaigns here, and KPIs marked 'From your content results' come from the results you add (12.3)."

---

### 6.3.3 KPIs you track

**Changed**

**Before:**

> Table: KPI name, unit, source (free text, for example "Meta Ads Manager"; or "Dynamisia, automatic"), how often (Weekly, Monthly, Quarterly), current value (editable unless automatic), Remove. Automatic KPIs provided by Dynamisia: **Approved assets in the last 31 days**, **Version approval rate** (approved versions ÷ decided versions). Updating a KPI current value updates objectives using that KPI.

**Now:**

> Table: KPI name, unit, source (free text, for example "Meta Ads Manager"; or "Dynamisia, automatic"), how often (Weekly, Monthly, Quarterly), current value (editable unless automatic), Remove. Automatic KPIs provided by Dynamisia: **Approved assets in the last 31 days**, **Version approval rate** (approved versions ÷ decided versions). KPIs from content results (12.3, source "From your content results"): **Median views per organic post**, **Hook rate** (3-second view rate), **Engagement rate**, **Paid CTR**, **CPA**; their current value updates when results are added. Updating a KPI current value updates objectives using that KPI.

---

### 6.5 Insights (BRD-23, Owner)

**Changed**

**Before:**

> Content-operations objectives with targets editable by the Owner: produce [n] assets this month, generate [n] hook variations, test [n] creator styles, build a raw-footage library (10 clips), testing cadence (recurring campaigns), clearer demos. KPI cards: delivered assets, approval rate, average turnaround, creator response rate, brief completion rate, content ready to use, awaiting review, asset production (31 days). Private creator feedback list. Formats commissioned chart. Disclaimer: "Dynamisia doesn't track or promise views, engagement, sales or ad performance."

**Now:**

> Content-operations objectives with targets editable by the Owner: produce [n] assets this month, generate [n] hook variations, test [n] creator styles, build a raw-footage library (10 clips), testing cadence (recurring campaigns), clearer demos. KPI cards: delivered assets, approval rate, average turnaround, creator response rate, brief completion rate, content ready to use, awaiting review, asset production (31 days). Private creator feedback list. Formats commissioned chart. **Content results block** (12.3, RES-006): published assets, results reporting at 7 and 30 days, medians of views, hook rate, completion, watch time and engagement (organic) and CTR, CPM, cost per click, CPA and ROAS (paid), compared by format, hook, creator, objective, platform and placement, with the best and weakest assets. Disclaimer: "Results are the numbers your team adds. Dynamisia doesn't promise views, engagement, sales or ad performance, and payment never depends on them."

---

### Step 3: Content

**Changed**

| Version | Field | Rules |
|---|---|---|
| Before | Delivery schedule | One-time delivery, or Recurring delivery: frequency (Weekly, Every 2 weeks, Monthly, Custom every N days 3–90), first delivery date, ends after N cycles (2–24) or on an end date, brand review window per cycle (1–7 days, default 3), creator revision window (1–7 days, default 3) |
| Now | Delivery schedule | One-time delivery, or Recurring delivery: frequency (Weekly, Every 2 weeks, Monthly, Custom every N days 3–90), first delivery date, ends after N cycles (2–10 for pay-per-campaign; up to 24 with a Dynamisia managed fund, DEC-36) or on an end date, brand review window per cycle (72 hours), creator revision window (1–7 days, default 3) |

| Version | Field | Rules |
|---|---|---|
| Before | Product shipping | No / Yes, we'll ship the product. If yes: shipping notes (optional) and the creator's address is required before they confirm. |
| Now | Product shipping | No / Yes, Dynamisia ships the product (BR-16). If yes: product description, pickup address or fulfilment instructions, quantity, declared value, whether it must come back, and "Start the deadline when the product arrives" with a production window in days. The creator's address is required before they confirm and is seen only by Dynamisia staff. The shipping cost is quoted by Dynamisia after the creator confirms and paid with the 2/3 payment. |

---

### Step 4: Creators

**Added**

| Field | Rules |
|---|---|
| Target niche | Required to publish, one from Appendix A.9. Creators are matched only within this niche, a niche Dynamisia lists as equivalent, or through a Dyna recommendation the creator acted on (BR-18). |

---

### Step 5: Budget and rights

**Changed**

| Version | Field | Rules |
|---|---|---|
| Before | Budget per creator | Required, in the workspace currency, within CUR-007 limits. Hint: "Covers production, usage rights and any exclusivity." |
| Now | Budget per creator | Required, in the workspace currency, within CUR-007 limits. Hint: "Covers production. Each creator's usage-rights fee for the rights you choose is shown before you select them: some creators include it in the budget, others add it on top (BR-15)." |

| Version | Field | Rules |
|---|---|---|
| Before | Review and revision windows | Under "Advanced": brand review window 3–10 days (default 5; 3 for recurring) and creator revision window 1–7 days (default 3). For one-time and recurring campaigns. |
| Now | Review and revision windows | Under "Advanced": brand review window fixed at 72 hours for one-time and recurring campaigns (set by Dynamisia) and creator revision window 1–7 days (default 3). For one-time and recurring campaigns. |

**Before:**

> - **Fee breakdown** for one creator and in total: budget per creator × number of creators, brand fee (once per campaign), "You pay", and "Each creator receives after the 15% commission". For recurring campaigns: per cycle and total planned commitment, with "Protected funding applies to each cycle on its own. Nothing is charged automatically for future cycles, and approving one cycle doesn't approve the next."
> - **Value split** (informational, shown to brand and creator): production versus rights. Rights share = budget × (paid 15% + website 5% + email 3% + raw 5%) × term factor (3 months 0.6, 6 months 0.8, 12 months 1.0, Perpetual 1.5); exclusivity = 10% of budget when requested; production = the rest. Finance can edit these percentages (configuration).
> - **Protected milestone funding explainer** for one creator: three steps with cumulative amounts (1/3, 2/3, 3/3).
> - Dyna card: "Pricing, rights and funding in plain language".

**Now:**

> - **Fee breakdown** for one creator and in total: budget per creator × number of creators, brand fee (once per campaign), "You pay", and "Each creator receives after the 15% commission". For recurring campaigns: per cycle and total planned commitment, with "Protected funding applies to each cycle on its own. Nothing is charged automatically for future cycles, and approving one cycle doesn't approve the next."
> - **Usage-rights fees** (v1.7): "Each creator sets their own fee for the rights you choose. You'll see it before you select anyone; fees added on top are paid with the final 1/3."
> - **Shipping** (if chosen): "Dynamisia quotes the shipping cost after the creator confirms; it's paid with the 2/3 payment."
> - **Value split** (informational guidance only; the amount actually agreed is each creator's own usage-rights fee, BR-15; shown to brand and creator): production versus rights. Rights share = budget × (paid 15% + website 5% + email 3% + raw 5%) × term factor (3 months 0.6, 6 months 0.8, 12 months 1.0, Perpetual 1.5); exclusivity = 10% of budget when requested; production = the rest. Finance can edit these percentages (configuration).
> - **Protected milestone funding explainer** for one creator: three steps with cumulative amounts (1/3, 2/3, 3/3).
> - Dyna card: "Pricing, rights and funding in plain language".

---

### 7.5 Campaign detail (BRD-05 to BRD-10, BRD-31)

*Heading changed. Before: "7.5 Campaign detail (BRD-05 to BRD-10)".*

**Added**

| Tab | Content |
|---|---|
| Results (BRD-31) | Per creator and per approved asset: where it's published (RES-001), latest results, computed rates, reporting status at 7 and 30 days, "Add results" and "Import CSV"; best asset by the metric the brand picks (hook rate, engagement, CTR, CPA) (12.3) |

**Changed**

| Version | Tab | Content |
|---|---|---|
| Before | Creators | Recommended creators with match score; applicants (proposal, availability, match score, Select, Shortlist, Decline); invited (status); shortlisted; "Request a managed match from Dynamisia" |
| Now | Creators | Recommended creators with match score; applicants (proposal, availability, match score, Select, Shortlist, Decline); invited (status); shortlisted; "Request a managed match from Dynamisia"  Pilot (BR-18): the number isn't shown; lists may still be ordered by it, and staff-approved matches show "80%+ Fit". |

| Version | Tab | Content |
|---|---|---|
| Before | Payments | Per creator: three milestones with state, amount, cumulative total, dates; actions for the payer (Fund 2/3, Fund 3/3, Release); locked line for others "Funding is added by [payer]" plus "Request funding" |
| Now | Payments | Per creator: three milestones with state, amount, cumulative total, dates; actions for the payer (Fund 2/3, Fund 3/3; approval releases the payment, BR-06); locked line for others "Funding is added by [payer]" plus "Request funding" |

**Before:**

> Header on every tab: title, status pill, deadline with relative time, payment status ("1/3 funded", "2/3 funded", "Ready for release"), next action button (for example "Select a creator", "Fund 2/3", "Review delivery"), and a commitment banner when 1/3 isn't funded yet.

**Now:**

> Header on every tab: title, status pill, deadline with relative time, payment status ("1/3 funded", "2/3 funded", "3/3 funded: approve to release"), next action button (for example "Select a creator", "Fund 2/3", "Review delivery"), and a commitment banner when 1/3 isn't funded yet.

---

### 7.7 Recurring campaigns: cycle lifecycle

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | CYC-004 | **Cycle 1** follows the normal flow (1/3 at publishing, 2/3 at confirmation, 3/3 after approval). **Cycles 2 onward**: the payer funds 2/3 in one payment when the cycle is requested, 3 days before it starts (N-PAY-06), because commitment and confirmation already happened; the final 1/3 after that cycle's approval. Nothing is charged automatically. |
| Now | CYC-004 | **Cycle 1** follows the normal flow (1/3 at publishing, 2/3 at confirmation, 3/3 when the creator submits, before approval). **Cycles 2 onward**: the payer funds 2/3 in one payment when the cycle is requested, 3 days before it starts (N-PAY-06), because commitment and confirmation already happened; the final 1/3 when that cycle's creator submits, before approval (BR-06). Nothing is charged automatically. Approval releases each cycle's payment (BR-06), which is why the final 1/3 is always funded before approval. |

| Version | ID | Requirement |
|---|---|---|
| Before | CYC-008 | Approving one cycle never approves another. Each cycle job is released separately. |
| Now | CYC-008 | Approving one cycle never approves another. Each cycle job is released separately, at its own approval. |

---

### 8.1 Creator dashboard (CRT-01)

**Changed**

| Version | Region | Content |
|---|---|---|
| Before | Relevant opportunities | Top three open campaigns by match score |
| Now | Relevant opportunities | Top three open campaigns by match score  Pilot (BR-18): the number isn't shown; lists may still be ordered by it, and staff-approved matches show "80%+ Fit". |

---

### 8.2 Creator profile (CRT-25) and portfolio (CRT-26)

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | CRP-005 | Brand-facing profile (BRD-13) shows: photo, short name, city and country, region, approval badge "Reviewed by Dynamisia", languages and dialects, niches, formats, capabilities, styles, equipment, turnaround, starting fee (converted), availability, skill level and Academy badges, platform record ("[n] campaigns completed on Dynamisia · [x]% on time"), bio, featured samples, "View portfolio", match score breakdown when opened from a campaign, and actions (Select for [campaign], Invite to apply, Save). Never: surname, contact details, socials, external links, follower counts, quiz answers, Academy progress, goals. |
| Now | CRP-005 | Brand-facing profile (BRD-13) shows: photo, short name, city and country, region, approval badge "Reviewed by Dynamisia", languages and dialects, niches, formats, capabilities, styles, equipment, turnaround, starting fee (converted), availability, skill level and Academy badges, platform record ("[n] campaigns completed on Dynamisia · [x]% on time"), bio, featured samples, "View portfolio", match score breakdown when opened from a campaign (pilot: hidden while `feature_manual_matching_only` is on; a staff-approved match shows "80%+ Fit" instead, BR-18), and actions (Select for [campaign], Invite to apply, Save). Never: surname, contact details, socials, external links, follower counts, quiz answers, Academy progress, goals. |

---

### 8.3 Creator approval (staff)

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | CRA-004 | Pending creators can apply and can be selected (DEC-09), but only after the brand explicitly acknowledges that the creator hasn't been reviewed yet (JOB-001a). The "Pending review: not yet reviewed by Dynamisia" badge appears on every card, profile, application, shortlist and selection dialog. Rejected, Changes requested and Suspended creators can't be selected. |
| Now | CRA-004 | Pending creators can apply and can be selected (DEC-09), but only after the brand explicitly acknowledges that the creator hasn't been reviewed yet (JOB-001a). The "Pending review: not yet reviewed by Dynamisia" badge appears on every card, profile, application, shortlist and selection dialog. Rejected, Changes requested and Suspended creators can't be selected. **Pilot (BR-18, `feature_manual_matching_only` on):** staff approve a creator's profile before passing their application or any invitation to the brand, and Find creators lists only Approved creators, so JOB-001a doesn't happen in the pilot. |

---

### 8.5 Opportunities (CRT-02, CRT-03)

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | OPP-001 | Lists open campaigns visible to the creator: open campaigns whose language and location requirements the creator meets (location empty = worldwide) and whose portfolio setting is compatible with theirs (RGT-005), plus invite-only campaigns they're invited to. Campaigns with "Funding pending" show that label. |
| Now | OPP-001 | Lists open campaigns visible to the creator: open campaigns whose language and location requirements the creator meets (location empty = worldwide) and whose portfolio setting is compatible with theirs (RGT-005), plus invite-only campaigns they're invited to. Campaigns with "Funding pending" show that label. **Dyna recommendations (v1.9, BR-18):** campaigns Dyna recommends outside the creator's niche appear in the dashboard "For you" card and in Opportunities with a "Recommended for you by Dyna" tag and the reason; only these out-of-niche campaigns are shown. |

| Version | ID | Requirement |
|---|---|---|
| Before | OPP-002 | Card: brand name and logo, campaign title, objective, formats, assets × length, deadline (relative), budget (campaign currency plus approximate payout currency), "You receive [amount] after the 15% commission", shipping badge, social mode badge, match score with breakdown on hover/tap. |
| Now | OPP-002 | Card: brand name and logo, campaign title, objective, formats, assets × length, deadline (relative), budget (campaign currency plus approximate payout currency), "You receive [amount] after the 15% commission", shipping badge, social mode badge, match score with breakdown on hover/tap.  Pilot (BR-18): the number isn't shown; lists may still be ordered by it, and staff-approved matches show "80%+ Fit". |

---

### 8.7 Applications and invitations page (BRD-16 and CRT-07)

**Changed**

**Before:**

> Brand view: grouped by campaign; each application shows creator short name, match score, proposal, availability, samples, status (New, Shortlisted, Selected, Declined, Withdrawn), actions Select, Shortlist, Decline (optional reason sent to creator as a neutral message). Creator view: tabs Applications (status per campaign) and Invitations (Accept, Decline).

**Now:**

> Brand view: grouped by campaign; each application shows creator short name, match score (pilot: "80%+ Fit" label instead, BR-18), proposal, availability, samples, status (New, Shortlisted, Selected, Declined, Withdrawn), actions Select, Shortlist, Decline (optional reason sent to creator as a neutral message). Creator view: tabs Applications (status per campaign) and Invitations (Accept, Decline).

---

### 9.1 Find creators (BRD-12)

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | FND-003 | Choosing a campaign ("Match for: [campaign]") sorts by match score and shows the score on every card. |
| Now | FND-003 | Choosing a campaign ("Match for: [campaign]") sorts by match score and shows the score on every card.  Pilot (BR-18): the number isn't shown; lists may still be ordered by it, and staff-approved matches show "80%+ Fit". |

| Version | ID | Requirement |
|---|---|---|
| Before | FND-004 | Card: photo, short name, city, languages, top formats, starting fee, turnaround, skill level, approval badge, featured sample thumbnail, match score, Save, View, Invite. |
| Now | FND-004 | Card: photo, short name, city, languages, top formats, starting fee, turnaround, skill level, approval badge, featured sample thumbnail, match score, Save, View, Invite.  Pilot (BR-18): the number isn't shown; lists may still be ordered by it, and staff-approved matches show "80%+ Fit". |

| Version | ID | Requirement |
|---|---|---|
| Before | FND-006 | Approved creators appear, plus pending creators with the "Pending review" badge (selectable with acknowledgement, JOB-001a). A filter "Reviewed by Dynamisia only" is on by default for new workspaces and can be turned off. Suspended and rejected creators never appear. |
| Now | FND-006 | Approved creators appear, plus pending creators with the "Pending review" badge (selectable with acknowledgement, JOB-001a). A filter "Reviewed by Dynamisia only" is on by default for new workspaces and can be turned off. Suspended and rejected creators never appear. **Pilot (BR-18):** only Approved creators are listed; the badge and acknowledgement apply when the flag is off. |

---

### 9.2 Match score (transparent, rules-based)

**Added**

Total 0–100, shown with its breakdown. **Pilot (v1.7, BR-18): while `feature_manual_matching_only` is on, the score is computed and stored for learning but never shown to brands or creators; staff-approved matches show the label "80%+ Fit" instead, and N-CRT-18 uses hard-filter eligibility instead of a score.**

**Changed**

**Before:**

> **Hard filters before scoring:** portfolio-use compatibility (RGT-005), and the brand's "Reviewed by Dynamisia only" filter when on. Creators failing a hard filter get no score for that campaign.

**Now:**

> **Hard filters before scoring:** usage rights (the creator offers every right the campaign asks for, at that term or longer, BR-15), target niche (exact, a listed equivalence, or an acted-on Dyna recommendation, BR-18), portfolio-use compatibility (RGT-005), and the brand's "Reviewed by Dynamisia only" filter when on. Creators failing a hard filter get no score for that campaign.

**Removed**

Total 0–100, shown with its breakdown.

---

### 9.3 Managed match

**Added**

| ID | Requirement |
|---|---|
| MNG-004 | **Staff gate in the pilot** (BR-18): applications wait in "Pending Dynamisia review" and reach the brand only after staff approve them; brand invitations reach the creator only after staff approve them. Creators see "Applied"; declined items use neutral copy (Back Office B.3.2). |
| MNG-005 | **Dyna cross-niche recommendations** (BR-18): Dyna may show a creator an open campaign outside their niche in "For you", based only on the creator's own inputs (portfolio tags, capabilities, past formats, stated experience), with a "Why you're seeing this" line. If the creator applies from it, staff may approve that match; without it, a niche mismatch can't be approved. Brand and staff invitations stay within the niche rule. |

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | MNG-002 | Operations shortlists at least 3 creators within 48 hours, records the reason for each ("Portuguese and English, SaaS demo samples, 3-day turnaround") and invites them on the brand's behalf. The brand sees the shortlist with reasons and selects. |
| Now | MNG-002 | Operations shortlists at least 3 creators within 48 hours, records the reason for each ("Portuguese and English, SaaS demo samples, 3-day turnaround") and invites them on the brand's behalf. The brand sees the shortlist, labelled "Recommended by Dynamisia (80%+ Fit)", with reasons and each creator's usage-rights fee for the campaign (BR-15, locked when Operations added the creator), and selects. |

---

### 10.1 Selecting a creator

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | JOB-001 | Brand selects from Applicants, Shortlisted, Recommended, a Managed shortlist or a creator profile ("Select for [campaign]"). Requirements: campaign 1/3 funded (CMP-003), an open creator slot (11.11), and the creator is Approved, or Pending review with the JOB-001a acknowledgement. Selection does **not** require a payout method: that check happens when the creator confirms (JOB-003, GLB-002). If the creator has no payout method yet, the dialog says "[Creator] still needs to add payout details before confirming". |
| Now | JOB-001 | Brand selects from Applicants, Shortlisted, Recommended, a Managed shortlist or a creator profile ("Select for [campaign]"). Requirements: campaign 1/3 funded (CMP-003), an open creator slot (11.11), and the creator is Approved, or Pending review with the JOB-001a acknowledgement. Selection does **not** require a payout method: that check happens when the creator confirms (JOB-003, GLB-002). If the creator has no payout method yet, the dialog says "[Creator] still needs to add payout details before confirming". **Pilot (BR-18):** brands select from staff-approved applications and managed shortlists; on a creator profile, "Select for [campaign]" is replaced by "Invite", which goes through the staff gate (MNG-004). |

| Version | ID | Requirement |
|---|---|---|
| Before | JOB-001a | **Selecting a creator who is pending review** (DEC-09): the selection dialog shows an amber warning block before anything else: "[First name L.] hasn't been reviewed by Dynamisia yet. We haven't checked their identity, portfolio or onboarding assignment. You can still work with them; protected milestone funding and the review step apply as usual." The brand must tick "I understand this creator is still pending review and I want to select them" before the Confirm button activates. The acknowledgement (who, when, wording version) is stored on the job and shown in Activity. Operations is alerted (N-STF-13) and reviews that creator first, within 48 hours. If the creator is then rejected or suspended before the job is Paid, Operations contacts the brand, who can use **No-fault cancellation** (CAN-004). Funding and release still go only to creators with a payout method ready. |
| Now | JOB-001a | **Selecting a creator who is pending review** (DEC-09; only when `feature_manual_matching_only` is off): the selection dialog shows an amber warning block before anything else: "[First name L.] hasn't been reviewed by Dynamisia yet. We haven't checked their identity, portfolio or onboarding assignment. You can still work with them; protected milestone funding and the review step apply as usual." The brand must tick "I understand this creator is still pending review and I want to select them" before the Confirm button activates. The acknowledgement (who, when, wording version) is stored on the job and shown in Activity. Operations is alerted (N-STF-13) and reviews that creator first, within 48 hours. If the creator is then rejected or suspended before the job is Paid, Operations contacts the brand, who can use **No-fault cancellation** (CAN-004). Funding and release still go only to creators with a payout method ready. |

| Version | ID | Requirement |
|---|---|---|
| Before | JOB-002 | Selection dialog: creator short name, campaign, deliverables, deadline, creator receives (net), rights summary, and the funding line "Next: 2/3 funding is added when [creator] confirms." Confirm creates the job with status **Selected, awaiting creator confirmation** and notifies the creator (N-CRT-06). |
| Now | JOB-002 | Selection dialog: creator short name, campaign, deliverables, deadline, creator receives (net), rights summary, the creator's usage-rights fee and mode (accepted here, BR-15), and the funding line "Next: 2/3 funding is added when [creator] confirms." Confirm creates the job with status **Selected, awaiting creator confirmation** and notifies the creator (N-CRT-06). |

| Version | ID | Requirement |
|---|---|---|
| Before | JOB-003 | The creator must confirm within **72 hours** (configurable). Confirm screen: brief (full script now visible), deliverables, deadline, revision rounds, rights summary, shipping address (if needed), net amount, funding steps, and two required checkboxes: "I've read the brief and can deliver by [deadline]" and "I agree to the usage rights summary and the Dynamisia creator terms". Confirm or Decline (optional reason). Confirm stays disabled until the creator has a payout method ready (Stripe Active or verified bank details), with "Add your payout details to accept paid work" and a link to Wallet (GLB-002). |
| Now | JOB-003 | The creator must confirm within **72 hours** (configurable). Confirm screen: brief (full script now visible), deliverables, deadline, revision rounds, rights summary and usage-rights fee, shipping address (if needed; seen only by Dynamisia), net amount, funding steps, and two required checkboxes: "I've read the brief and can deliver by [deadline]" and "I agree to the usage rights summary and the Dynamisia creator terms". Confirm or Decline (optional reason). Confirm stays disabled until the creator has a payout method ready (Stripe Active or verified bank details), with "Add your payout details to accept paid work" and a link to Wallet (GLB-002). |

| Version | ID | Requirement |
|---|---|---|
| Before | JOB-004 | Milestone 2 is requested only when **both sides have agreed**: the brand has selected the creator (JOB-002) and the creator has confirmed (JOB-003). When the creator confirms: the payer is asked to fund **2/3** (N-PAY-02). Payer funds → job status **In production**; creator notified (N-CRT-07 "You're cleared to start"). Until 2/3 is funded, the creator sees "Waiting for the brand to add 2/3 funding. Don't start production yet." |
| Now | JOB-004 | Milestone 2 is requested only when **both sides have agreed**: the brand has selected the creator (JOB-002) and the creator has confirmed (JOB-003). When the creator confirms: the payer is asked to fund **2/3** (N-PAY-02); for shipping campaigns this request waits for Dynamisia's shipping quote and includes it as a separate line (BR-16). Payer funds → job status **In production**; creator notified (N-CRT-07 "You're cleared to start"). Until 2/3 is funded, the creator sees "Waiting for the brand to add 2/3 funding. Don't start production yet." |

| Version | ID | Requirement |
|---|---|---|
| Before | JOB-005 | If the payer hasn't funded 2/3 within 72 hours of creator confirmation: reminders at 24 h and 48 h (N-PAY-03), at 72 h a staff task for Operations (N-STF-04). When 2/3 is funded more than 24 hours after confirmation, the deadline moves later by the whole days between confirmation and funding, rounded up (confirmed Monday 10:00, funded Friday 09:00 → 4 days), automatically, with a note in Activity. |
| Now | JOB-005 | If the payer hasn't funded 2/3 within 72 hours of creator confirmation (for shipping campaigns, of the shipping quote): reminders at 24 h and 48 h (N-PAY-03), at 72 h a staff task for Operations (N-STF-04). When 2/3 is funded more than 24 hours after confirmation, the deadline moves later by the whole days between confirmation and funding, rounded up (confirmed Monday 10:00, funded Friday 09:00 → 4 days), automatically, with a note in Activity. |

| Version | ID | Requirement |
|---|---|---|
| Before | JOB-008 | Shipping campaigns: after confirmation the brand sees the creator's address on the restricted Shipping fulfilment page (BRD-20, only Owner and Managers with the campaign in scope), adds the carrier and tracking number, and marks "Shipped". The creator marks "Received". The address is hidden again 30 days after the job is paid or cancelled. The deadline counts from "Received" when the brand ships late (configurable "deadline from receipt" setting per campaign, default off). |
| Now | JOB-008 | **Shipping campaigns** (BR-16): when the creator confirms, Dynamisia Operations creates a shipping task and quotes the cost (target within 24 hours); the 2/3 request includes the quote; once it is paid, Dynamisia ships and adds carrier and tracking. The brand sees status and tracking only (BRD-20), never the address. The creator or Dynamisia marks "Received". When the campaign uses "Start the deadline when the product arrives", the deadline becomes the receipt date plus the production window. Lost or damaged parcels pause the deadline until a replacement ships. Staff can no longer reveal the address 30 days after the job is Paid or Cancelled. Workflow: Back Office B.3.10. **Real shipping cost (v1.9, BR-16):** Operations records the actual cost when the label is bought. If that's before the final 1/3 is requested, the difference is a line on the final-third payment (an extra charge, or a credit that lowers it; a credit larger than the final-third payment is refunded). If the actual cost or a replacement shipment comes after the final 1/3 is paid, a separate "Shipping adjustment" payment request is sent for a shortfall (N-PAY-01) or an automatic refund is made for an overpayment (N-PAY-08). Shipping adjustments never block approval or the creator's payment; an unpaid adjustment after 7 days creates a Finance task. |

---

### 10.2 Job detail for creators (CRT-05)

**Changed**

**Before:**

> Creator job stages (shown to the creator): Invited, Applied, Selected, Awaiting confirmation, Brief received, In production, Submitted, Revision requested, Approved, Payout pending, Paid, Cancelled.

**Now:**

> Creator job stages (shown to the creator): Invited, Applied, Selected, Awaiting confirmation, Brief received, In production, Submitted, Revision requested, Approved and paid, Payment on its way (only while a release is blocked or a transfer is processing), Paid, Cancelled.

---

### 10.4 Review and approval (BRD-11)

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | REV-004 | Approve dialog: "Approving confirms these assets meet the brief. It doesn't move money. [Payer] adds the final 1/3 and releases payment next." Confirm → job status **Approved**; creator notified (N-CRT-11); payer asked to fund 3/3 and release (N-PAY-04). |
| Now | REV-004 | Approve dialog (v1.7, BR-06): "Approving confirms these assets meet the brief and releases [creator net] to [creator short name] now." The button is enabled only when 3/3 (plus any add-on usage-rights fee) is funded; otherwise it reads "Waiting for the final 1/3" and the payer sees "Add the final 1/3 to approve". A payer who approves gets one combined dialog: "Add the final 1/3 ([amount]) and approve." Confirm → job status **Approved and released**; the release (one transfer of the creator net, or the manual payout queue) is created in the same action; the creator is notified (N-CRT-11 and N-CRT-13 together). |

| Version | ID | Requirement |
|---|---|---|
| Before | REV-005 | Partial approval: approved assets become downloadable at once. The next version contains only the assets not yet approved. The job is Approved when every asset is approved. |
| Now | REV-005 | Partial approval: approved assets become downloadable at once. The next version contains only the assets not yet approved. The job is Approved and released when every asset is approved; partial approval releases nothing. |

| Version | ID | Requirement |
|---|---|---|
| Before | REV-009 | Brand review window: set per campaign in step 5 (default 5 days; 3 for recurring cycles), counted from submission. Reminders at 48 h and 24 h before the end (N-BRD-05). If no decision when it ends, the job is escalated to Operations (N-STF-05), who contacts the brand. There is no auto-approval: Operations follows up with the brand until a decision is made (DEC-04). |
| Now | REV-009 | Brand review window: **72 hours** from submission for one-time and recurring campaigns (v1.7; set by Dynamisia). When the creator submits, the payer is asked to fund the final 1/3 (N-PAY-04), with reminders at 24 h and 48 h (N-PAY-05) and a staff task at 48 h (N-STF-09). Reminders to reviewers at 48 h and 24 h before the end (N-BRD-05). If there is no decision when it ends, the job is escalated to Operations (N-STF-05), who contacts the brand. There is no auto-approval: Operations follows up until a decision is made (DEC-04). |

---

### 10.5 Timers and deadlines summary

**Added**

| Timer | Default | What happens |
|---|---|---|
| Payer final 1/3 | During review, from submission | Reminders 24 h and 48 h (N-PAY-05); staff task at 48 h (N-STF-09); approval stays locked until funded |
| Shipping quote | 24 h after creator confirmation | Staff alert (N-STF-24); the 2/3 request waits for the quote |

**Changed**

| Version | Timer | Default | What happens |
|---|---|---|---|
| Before | Brand review | 5 days (recurring 3) | Reminders 48 h, 24 h before end; escalation |
| Now | Brand review | 72 hours | Reminders 48 h, 24 h before end; escalation |

**Removed**

| Timer | Default | What happens |
|---|---|---|
| Payer 3/3 and release | 7 days after approval | Reminders day 3 and day 6 (N-PAY-05); day 7 staff task (Finance) |

---

### 10.7 Statuses that block money

**Changed**

**Before:**

> A job with an open cancellation request, a rejection case or a dispute puts all its milestones **On hold** and notifies the payer and creator (N-PAY-10) (shown as "Disputed" or "On hold" in the payment column). No funding or release is possible while on hold (BR-07).

**Now:**

> A job with an open cancellation request, a rejection case or a dispute puts all its milestones **On hold** and notifies the payer and creator (N-PAY-10) (shown as "Disputed" or "On hold" in the payment column). No funding, approval or release is possible while on hold (BR-07).

---

### 10.8 Disputes

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | DSP-001 | Open a dispute: brand Owner, Manager, payer or creator, from the job page ("Something's wrong with this job"). Reason (quality, missed deadline, scope, payment, conduct, rights, other), description (required), evidence attachments. |
| Now | DSP-001 | Open a dispute: brand Owner, Manager, payer or creator, from the job page ("Something's wrong with this job"), **only before approval** (BR-17). Reason (quality, missed deadline, scope, payment, conduct, rights, other), description (required), evidence attachments. Opening it puts every milestone On hold at once and disables approval and funding for both sides; Dynamisia runs the case from there. After approval the action isn't available; later problems go to Support. |

| Version | ID | Requirement |
|---|---|---|
| Before | DSP-004 | Resolutions: continue with extra time; extra revision round; partial release (amount set by staff, Finance confirms); full release; full or partial refund; cancel with outcome table; account action (warning, suspension). Money outcomes need Finance confirmation (two-person rule above a threshold, default per currency in 11.11; the second person must be a different admin). |
| Now | DSP-004 | Resolutions: continue with extra time; extra revision round; partial release (amount set by staff, Finance confirms, never more than the money held); full release (treated as approval; needs 3/3 held); full or partial refund; cancel with outcome table; account action (warning, suspension). Money outcomes need Finance confirmation (two-person rule above a threshold, default per currency in 11.11; the second person must be a different admin). |

---

### 11.1 Money model per job

**Added**

| Item | Formula | Example (B = 300) |
|---|---|---|
| Usage-rights fee R (BR-15) | Creator's rates converted to the campaign currency at the live rate when Dynamisia approves the match (for a managed shortlist: when Operations adds the creator to it), rounded half up to whole minor units (cents), then locked. Added on top: funded with the final third. Included: inside B, and must be lower than B (otherwise Dynamisia can't approve the match: "Usage-rights fee is more than the budget") | R = 100: added on top → payer 420, creator 355; included → payer 320, creator 270 |
| Shipping (BR-16) | Dynamisia's quote, paid with the 2/3 payment; the brand always pays the real cost (difference charged or credited with the final third) | e.g. 12.90 |

**Changed**

| Version | Item | Formula | Example (B = 300) |
|---|---|---|---|
| Before | Payer total | B × creators + F | 320 |
| Now | Payer total | (B + R added on top + shipping) × creators + F | 320 (R = 0, no shipping) |

| Version | Item | Formula | Example (B = 300) |
|---|---|---|---|
| Before | Commission | round(B × c) | 45 |
| Now | Commission | round(P × c), where P = B (fee added on top) or B − R (fee included); never on R, F or shipping | 45 |

| Version | Item | Formula | Example (B = 300) |
|---|---|---|---|
| Before | Creator net | B − commission | 255 |
| Now | Creator net | P − commission + R | 255 (R = 0) |

**Before:**

> Display to users is always cumulative: "1/3 funded (100 of 300)", "2/3 funded (200 of 300)", "3/3 funded (300 of 300)".

**Now:**

> Display to users is always cumulative: "1/3 funded (100 of 300)", "2/3 funded (200 of 300)", "3/3 funded (300 of 300)". Stripe processing fees are absorbed by Dynamisia (BR-19). Ledger accounts and journal templates: Back Office B.4.

---

### 11.2 Rounding

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | PAY-002 | Commission = round half up of B × c, in minor units. |
| Now | PAY-002 | Commission = round half up of P × c, in minor units (P as in 11.1). |

---

### 11.3 Milestone states

**Changed**

| Version | State | Shown to users as | Meaning |
|---|---|---|---|
| Before | ready | Ready for release | 3/3 funded and the job approved (milestone 3) or approved for release |
| Now | ready | Approved, payment on its way | Approved (all assets) with 3/3 funded; the release is processing or waiting for a hold, the reconciliation block or a failed transfer to clear |

**Before:**

> Release applies to the whole job: when the payer releases, all three milestones become released together and one transfer of the creator net is made and the creator is notified (N-CRT-13). Exceptions: settlements, extra rounds and rights extensions (11.11). Confirmed (DEC-06): nothing is released before the deliverables are approved. Creators can see the state of each milestone at every step (PAY-036).

**Now:**

> Release applies to the whole job: when the brand approves every asset (BR-06), all three milestones become released together and one transfer of the creator net is made and the creator is notified (N-CRT-13). Exceptions: settlements, extra rounds and rights extensions (11.11). Confirmed (DEC-06): nothing is released before the deliverables are approved. Creators can see the state of each milestone at every step (PAY-036).

---

### 11.4 Payer flows

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | PAY-012 | **Fund 3/3** after approval, and **Release payment** right after (two separate confirmations in one dialog: "Add the final 1/3 ([amount])" then "Release [net] to [creator short name]"). The payer can fund 3/3 earlier (any time after 2/3) but release only after approval. The job becomes Ready for release when it is both approved and 3/3 funded, whichever happens last. |
| Now | PAY-012 | **Fund 3/3** when the creator submits (any time after 2/3 is also allowed): "Add the final 1/3 ([amount])", with any add-on usage-rights fee and shipping adjustment as separate lines. There is no separate Release step: approval releases the payment (BR-06, REV-004). |

---

### 11.5 Creator payouts (Stripe Connect)

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | PAY-033 | **Release** creates a transfer of the creator net to the connected account in the campaign currency. Stripe then pays out to the creator's bank on the account's payout schedule (default daily automatic; creators can see "Expected in your bank by [date]" when Stripe provides it). Currency conversion happens at Stripe (CUR-005). |
| Now | PAY-033 | **Release** (created by approval, BR-06) creates a transfer of the creator net to the connected account in the campaign currency. Stripe then pays out to the creator's bank on the account's payout schedule (default daily automatic; creators can see "Expected in your bank by [date]" when Stripe provides it). Currency conversion happens at Stripe (CUR-005). |

| Version | ID | Requirement |
|---|---|---|
| Before | PAY-036 | Milestone visibility for creators: the job page and Wallet show each of the three milestones with its current state (Not funded, Funding requested, Awaiting payment authorization, Funded and held pending approval, On hold, Ready for release, Released, Refunded), the cumulative amount (1/3, 2/3, 3/3 of the budget) and the date it changed. Creators see states and amounts only, never the payer's payment method or invoices. |
| Now | PAY-036 | Milestone visibility for creators: the job page and Wallet show each of the three milestones with its current state (Not funded, Funding requested, Awaiting payment authorization, Funded and held pending approval, On hold, Approved and payment on its way, Released, Refunded), the cumulative amount (1/3, 2/3, 3/3 of the budget) and the date it changed. Creators see states and amounts only, never the payer's payment method or invoices. |

---

### 11.5a Manual bank payouts (countries Stripe doesn't support) (DEC-07)

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | MPO-003 | **Privacy:** bank details are private (P), encrypted, never shown to brands, agencies, Operations, Support or Moderators. Only Finance and Super admin can view them, and every view is logged. The creator sees the details masked (last 4 characters) after saving. |
| Now | MPO-003 | **Privacy:** bank details are private (P), encrypted, never shown to brands, agencies, Operations, Support, Trust and safety or Account managers. Only Finance and Super admin can view them, and every view is logged. The creator sees the details masked (last 4 characters) after saving. |

| Version | ID | Requirement |
|---|---|---|
| Before | MPO-005 | **Timing:** a manual payout can only be created when the job is done: approved, 3/3 funded and released by the payer. Funds stay on the platform until then, exactly like Stripe payouts. There are no partial or early manual payouts (DEC-06). |
| Now | MPO-005 | **Timing:** a manual payout can only be created when the job is done: approved with 3/3 funded (approval releases it, BR-06). Funds stay on the platform until then, exactly like Stripe payouts. There are no partial or early manual payouts (DEC-06). |

| Version | ID | Requirement |
|---|---|---|
| Before | MPO-008a | **Release for manual-payout creators:** the payer's Release action works the same; instead of a Stripe transfer it moves the ManualPayout to Ready for manual payout and sends N-STF-12. The milestones show Released; the job becomes **Paid** when the admin records the payout as Sent. |
| Now | MPO-008a | **Release for manual-payout creators:** approval works the same; instead of a Stripe transfer it moves the ManualPayout to Ready for manual payout and sends N-STF-12. The milestones show Released; the job becomes **Paid** when the admin records the payout as Sent. |

---

### 11.8 Invoices, receipts and tax

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | TAX-001 | Payers receive a **receipt** per payment (N-PAY-09) and a downloadable **invoice** from Dynamisia for the brand fee and commission (platform services). Invoice numbering: sequential per legal entity, prefix DYN-YYYY-, no gaps. |
| Now | TAX-001 | Payers receive a **receipt** per payment (N-PAY-09) and a downloadable **invoice** from Dynamisia for the brand fee, commission and shipping (platform services). Invoice numbering: sequential per legal entity, prefix DYN-YYYY-, no gaps. |

| Version | ID | Requirement |
|---|---|---|
| Before | TAX-002 | Creator fees are invoiced through **Stripe** (DEC-05): for each job, Stripe Invoicing issues the invoice for the creator's production fee (the creator budget) on the creator's behalf, and Dynamisia issues its own invoice for the brand fee and commission. Both invoices are linked to the job, emailed to the payer and downloadable from Billing. Creators receive a copy of each invoice issued in their name plus a monthly earnings statement in Wallet. The payments lawyer confirms the self-billing wording and tax treatment per country after company registration. |
| Now | TAX-002 | Creator fees are invoiced through **Stripe** (DEC-05): for each job, Stripe Invoicing issues the invoice for the creator's fee (the creator budget, plus any usage-rights fee added on top) on the creator's behalf, and Dynamisia issues its own invoice for the brand fee, commission and any shipping. Both invoices are linked to the job, emailed to the payer and downloadable from Billing. Creators receive a copy of each invoice issued in their name plus a monthly earnings statement in Wallet. The payments lawyer confirms the self-billing wording and tax treatment per country after company registration. |

---

### 11.10 Configuration owned by Finance

**Changed**

**Before:**

> Commission rate (campaigns), Shop commission rate, brand fee per currency, budget min/max per currency, bank transfer threshold, two-person rule threshold, payout country list, refund outcome table, value-split percentages (7.1 step 5), invoice entity details. Every change is versioned with who, when, old and new value.

**Now:**

> Commission rate (campaigns), Shop commission rate, brand fee per currency, budget min/max per currency, bank transfer threshold, two-person rule threshold, payout country list, refund outcome table, value-split percentages (7.1 step 5), invoice entity details, display currencies and the live exchange-rate refresh interval (default 60 minutes). Full key list: Back Office B.3.18. Every change is versioned with who, when, old and new value.

---

### 11.11 Slots, settlements, extra rounds, rights extensions and thresholds

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | SLT-006 | **Paid extra revision round** (REV-006): the Owner, Manager or assigned Reviewer proposes it with an amount; the creator accepts or declines in the job (ExtraRoundOffer). On acceptance the payer is asked to fund it (N-PAY-01); the creator starts the extra round only after funding. Commission 15%, no brand fee. It is released together with the job's release. |
| Now | SLT-006 | **Paid extra revision round** (REV-006): the Owner, Manager or assigned Reviewer proposes it with an amount; the creator accepts or declines in the job (ExtraRoundOffer). On acceptance the payer is asked to fund it (N-PAY-01); the creator starts the extra round only after funding. Commission 15%, no brand fee. It must be funded before approval and is released together with the job at approval. |

---

### 11.12 Managed funds (gated) (v1.7)

*New section in v2.0 (full text).*

| ID | Requirement |
|---|---|
| MGF-001 | A brand workspace can work in `admin_managed_fund` mode: the brand deposits a budget (for example USD 2,000) and a Dynamisia account manager allocates it across campaigns and sets the content and budget strategy with the brand. |
| MGF-002 | Deposits are held in Stripe, earmarked per workspace in the ledger and never used for anything else. Drawing from the fund for a milestone still needs the payer's confirmation in the app, or a standing instruction the payer recorded (BR-08). |
| MGF-003 | Recurring campaigns with more than 10 cycles need a managed fund (DEC-36). |
| MGF-004 | The feature stays off (`feature_managed_funds = false`) until the payments lawyer clears it (OPEN-09). Staff workflow: Back Office B.3.4 and B.3.13 C. |

---

### 12.2 Usage rights model

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | RGT-001 | A **usage rights agreement** record is created when the creator confirms the job: rights list, term, start (approval date), end, exclusivity category text, both acknowledgements (brand at publish, creator at confirmation) with timestamps, and the plain-language summary text exactly as shown. |
| Now | RGT-001 | A **usage rights agreement** record is created when the creator confirms the job: rights list, term, the creator's usage-rights fee and mode (BR-15), start (approval date), end, exclusivity category text, both acknowledgements (brand at publish, creator at confirmation) with timestamps, and the plain-language summary text exactly as shown. |

| Version | ID | Requirement |
|---|---|---|
| Before | RGT-004 | The Terms page (PUB-05) explains each right with examples. Legal review required before launch. |
| Now | RGT-008 | The Terms page (PUB-05) explains each right with examples. Legal review required before launch. |

---

### 12.3 Content results (BRD-19, BRD-23, BRD-31; DEC-38)

*New section in v2.0 (full text).*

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

### 13.1 Threads

**Added**

| ID | Requirement |
|---|---|
| MSG-009 | **"Ask Dynamisia" before confirmation** (v1.9, pilot, BR-18): creators see an "Ask Dynamisia" button on the opportunity detail (CRT-03) and on their application and invitation (CRT-07); brands see it on each applicant card, the managed shortlist and the campaign Creators tab (BRD-07, BRD-16). It opens a thread in Messages titled "Dynamisia · [campaign] · [creator short name]" with a "Dynamisia" badge, so it's never confused with the job thread. Dynamisia staff answer and pass questions and answers between the two sides in their own words; contact masking applies; first reply within 24 hours. After the creator confirms, the thread becomes read-only and links to the unlocked job thread. |

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | MSG-001 | One thread per **job** (brand side and the creator), created when the creator applies or is invited. Before selection the thread is limited: the creator's proposal plus up to 3 messages each way. After selection it is unlimited. |
| Now | MSG-001 | One thread per **job** (brand side and the creator). In the pilot (BR-18) the thread is **locked** until the brand has selected the creator and the creator has confirmed; before that, either side can use "Ask Dynamisia", a thread relayed by Dynamisia staff (Back Office BKO-067, OPEN-BKO-13). After confirmation it is unlimited. |

---

### 14.2 Contacting support

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | SUP-007 | Priority (staff-set or rule-based): Urgent (payment failed with production blocked, safety, account takeover), High (disputes, deadlines within 48 h), Normal, Low. Urgent tickets alert the on-duty Support person immediately (N-STF-08). |
| Now | SUP-007 | Priority (staff-set or rule-based): Urgent (payment failed with production blocked, safety, account takeover), High (disputes, deadlines within 48 h), Normal, Low. Urgent tickets alert the Support person immediately (N-STF-08). |

---

### 14.3 Staff side

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | SUP-013 | Coverage: rota with at least one Support staff on duty every hour of every day; the console shows who's on duty. |
| Now | SUP-013 | Coverage (v1.7): no hourly rota in the pilot. Every ticket gets a first reply from a person within 24 hours, every day; both founders get a daily open-ticket digest and an alert 4 hours before a breach. Dyna-assisted draft replies may come after the pilot (`feature_dyna_support`), always sent by a person. |

---

### 14.5 Dynamisia Guide (help center)

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | HLP-003 | Launch article set (minimum, adapted from the 19 demo articles): How Dynamisia works for brands; Creating your first campaign; Writing a good brief with Dyna; The Brief Qualifier; Choosing creators and the match score; Protected milestone funding explained; Fees: the brand fee and the 15% commission; Reviewing deliverables and requesting revisions; Usage rights explained; Inviting your team and roles; Working with an agency; Getting started as a creator; How to win your first brief; Getting paid and setting up payouts; Deadlines, revisions and late delivery; Disputes and cancellations; Creator Academy, challenges and Dyna Stars; Your data and privacy; Contacting the team. |
| Now | HLP-003 | Launch article set (minimum, adapted from the 19 demo articles): How Dynamisia works for brands; Creating your first campaign; Writing a good brief with Dyna; The Brief Qualifier; Choosing creators and fit labels (pilot: "80%+ Fit" on staff-approved matches; the match score section is published when matching opens, BR-18); Protected milestone funding explained; Fees: the brand fee and the 15% commission; Reviewing deliverables and requesting revisions; Usage rights explained; Inviting your team and roles; Working with an agency; Getting started as a creator; How to win your first brief; Getting paid and setting up payouts; Deadlines, revisions and late delivery; Disputes and cancellations; Creator Academy, challenges and Dyna Stars; Your data and privacy; Contacting the team. |

---

### 16.4 Creator goals and KPIs (CRT-15)

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | CGL-001 | Goal fields: name, KPI (Jobs completed, Approval rate, Revision rate, Average turnaround, Earnings, Academy lessons completed, Challenges completed, New formats or niches tried, Custom KPI with unit), target, deadline (optional), current value (only for Custom; other KPIs are calculated from platform data). |
| Now | CGL-001 | Goal fields: name, KPI (Jobs completed, Approval rate, Revision rate, Average turnaround, Earnings, Median views per video, Engagement rate, Academy lessons completed, Challenges completed, New formats or niches tried, Custom KPI with unit), target, deadline (optional), current value (only for Custom; other KPIs are calculated from platform data). |

---

### 16.5 For you (creator dashboard)

**Changed**

| Version | Rule | Condition | Suggestion |
|---|---|---|---|
| Before | Opportunity | Open brief with match score 80+ not yet applied | Open the brief |
| Now | Opportunity | Open brief with match score 80+ not yet applied (pilot: a brief the creator is eligible for under the hard filters, BR-18) | Open the brief |

---

### 16.7 My stats (CRT-33; DEC-38)

*New section in v2.0 (full text).*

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

### 17. Community (CRT-17 to CRT-19)

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | COM-006 | Moderation: Report (13.3); Moderators (STF-14) can hide, restore, pin, lock, move category, warn, and suspend from Community (time-limited). Hidden content stays visible to its author with "Hidden by Dynamisia: [reason]". |
| Now | COM-006 | Moderation: Report (13.3); Trust and safety staff (STF-14) can hide, restore, pin, lock, move category, warn, and suspend from Community (time-limited). Hidden content stays visible to its author with "Hidden by Dynamisia: [reason]". |

---

### 20.1 Staff roles (summary; full matrix in Part 3)

**Added**

| Role | Purpose |
|---|---|
| Account manager | Assigned workspaces and agencies: strategy, campaign follow-up, managed-fund allocations |

**Changed**

| Version | Role | Purpose |
|---|---|---|
| Before | Moderator | Community, Shop product review, reports, Trust and safety queue |
| Now | Trust and safety | Community, Shop product review, reports, Trust and safety queue, under-18 blocklist, "View as" (read-only) |

---

### 20.3 Campaigns (STF-02, STF-03)

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | ADM-001 | List of all campaigns with filters: status, risk flag, brand, payer type, currency, date, visibility, managed. Risk flags: Missing information (missingDetails not empty after publish), Funding overdue, No applicants after 5 days, Deadline in 48 h with no submission, Overdue delivery, Review overdue, Release overdue, Dispute open. |
| Now | ADM-001 | List of all campaigns with filters: status, risk flag, brand, payer type, currency, date, visibility, managed. Risk flags: Missing information (missingDetails not empty after publish), Funding overdue, No applicants after 5 days, Deadline in 48 h with no submission, Overdue delivery, Review overdue, Final 1/3 overdue, Dispute open. |

---

### 20.5 Brands (STF-05) and Accounts (STF-10)

**Changed**

**Before:**

> Brands: workspaces with Owners, members, agencies, campaigns, spend, flags, notes; actions: flag, suspend workspace, add note, view Qualifier briefs. Accounts: search any user, organizations and delegations, sessions, two-step status, lock/unlock, force password reset, resend verification, "View as" (Super admin, Operations and Support; read-only, banner and logging as in ACL-007).

**Now:**

> Brands: workspaces with Owners, members, agencies, campaigns, spend, flags, notes; actions: flag, suspend workspace, add note, view Qualifier briefs. Accounts: search any user, organizations and delegations, sessions, two-step status, lock/unlock, force password reset, resend verification, "View as" (Super admin, Operations, Support and Trust and safety; read-only, banner and logging as in ACL-007).

---

### 20.6 Payments (STF-06)

**Changed**

**Before:**

> Tables: payments (filter by status, currency, payer, date), milestones on hold, releases pending, refunds, chargebacks with deadlines, transfers and payout failures, reconciliation mismatches, webhook log with replay, **Manual payouts** tab (11.5a: bank details to verify, payouts ready, sent, returned). Actions (Finance): verify bank details, record manual payouts (admin only, with proof; second admin above threshold), create refund, mark on hold/remove hold (with reason), retry transfer, upload chargeback evidence, export.

**Now:**

> Tables: payments (filter by status, currency, payer, date), milestones on hold, final thirds waiting, blocked releases, refunds, chargebacks with deadlines, transfers and payout failures, reconciliation mismatches, webhook log with replay, **Manual payouts** tab (11.5a: bank details to verify, payouts ready, sent, returned). Actions (Finance): verify bank details, record manual payouts (admin only, with proof; second admin above threshold), create refund, mark on hold/remove hold (with reason), retry transfer, upload chargeback evidence, export.

---

### 21.2 Notification catalogue

**Added**

| ID | Event | Recipient | Channel | Timing | M |
|---|---|---|---|---|---|
| N-WSP-06 | Workspace ownership transferred by Dynamisia (how to contest within 30 days) | Former Owners | Email | Instant | M |
| N-BRD-17 | Dynamisia changed a deadline or campaign setting (extension, pause, slot closed by staff, production clock moved after delivery) | Owners, Managers in scope | Email + in-app | Instant | M |
| N-BRD-18 | Invitation not sent after Dynamisia review (neutral reason category, link to managed match) | Inviter, Managers in scope | In-app; email digest | Instant |  |
| N-BRD-19 | Shipping update: shipped (carrier and tracking link), delivered, or incident; never an address | Owners, Managers in scope | Email + in-app | Instant |  |
| N-BRD-20 | Add results for a published video (7-day and 30-day checkpoints, RES-004) | Owners, Managers in scope | Email + in-app | At checkpoint, 09:00 workspace time |  |
| N-CRT-25 | Application not progressed after Dynamisia review (neutral copy) | Applicant | In-app; email digest | Instant |  |
| N-CRT-26 | Shipping update: delivery confirmed, or incident with replacement and deadline pause | Creator | Email + in-app | Instant | M |
| N-CRT-27 | Dynamisia changed your job deadline (extension, pause, delivery-based start) | Creator | Email + in-app | Instant | M |
| N-CRT-28 | New results shared on your video (RES-005) | Creator | In-app; email digest | Batched daily |  |

| ID | Event | Recipient | Channel | Timing |
|---|---|---|---|---|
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

**Changed**

| Version | ID | Event | Recipient | Channel | Timing | M |
|---|---|---|---|---|---|---|
| Before | N-PAY-02 | Creator confirmed: add 2/3 funding | Payer(s) | Email + in-app | Instant | M |
| Now | N-PAY-02 | Creator confirmed: add 2/3 funding (for shipping campaigns, sent once Dynamisia's shipping quote exists, with shipping as a separate line) | Payer(s) | Email + in-app | Instant | M |

| Version | ID | Event | Recipient | Channel | Timing | M |
|---|---|---|---|---|---|---|
| Before | N-PAY-04 | Content approved: add the final 1/3 and release | Payer(s) | Email + in-app | Instant | M |
| Now | N-PAY-04 | Content submitted: add the final 1/3 (and any add-on usage-rights fee) so it can be approved; approval releases the payment | Payer(s) | Email + in-app | Instant | M |

| Version | ID | Event | Recipient | Channel | Timing | M |
|---|---|---|---|---|---|---|
| Before | N-PAY-05 | Release reminder | Payer(s) | Email + in-app | Day 3 and day 6 after approval | M |
| Now | N-PAY-05 | Final 1/3 reminder | Payer(s) | Email + in-app | 24 h and 48 h after submission | M |

| Version | ID | Event | Recipient | Channel | Timing |
|---|---|---|---|---|---|
| Before | N-STF-08 | Urgent ticket / SLA near breach | On-duty Support, Support leads | In-app + email | Instant; hourly when overdue |
| Now | N-STF-08 | Urgent ticket / SLA near breach (4 h before) and breached | Support role (both founders in the pilot) | In-app + email | Instant; hourly while overdue |

| Version | ID | Event | Recipient | Channel | Timing |
|---|---|---|---|---|---|
| Before | N-STF-09 | Release overdue 7 days | Finance | In-app | Day 7 |
| Now | N-STF-09 | Final 1/3 not funded 48 h after submission | Operations, Finance | In-app | At 48 h |

| Version | ID | Event | Recipient | Channel | Timing |
|---|---|---|---|---|---|
| Before | N-STF-11 | Product or report waiting | Moderators | In-app | Instant |
| Now | N-STF-11 | Product or report waiting | Trust and safety | In-app | Instant |

---

### 22. Data structure: every entity and field

**Removed**

Conventions: every table has `id` (UUID), `created_at`, `updated_at` (UTC timestamps). Money is integer minor units plus a `currency` (ISO 4217). Soft delete uses `deleted_at`. "FK" means a reference to another entity. Enumerations list allowed values. Fields marked **P** are private (personal data; access limited per Part 3 and Part 26). This is a functional data model; the developer may normalize further.

---

### 22.0 Conventions (apply to every table)

*New section in v2.0 (full text).*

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

---

### 22.1 Identity and access

**Added**

**UserSession** `user_sessions` · user · O, S · personal
A record of sign-ins for the "Sessions and devices" list in Account settings (ACC-01), not a credential: user FK, firebase_auth_time, device_label, ip [personal], user_agent, created_at, last_seen_at, revoked_at. Revoking a session sets `users.tokens_valid_after`.

**WorkspaceInvitation** `workspace_invitations` · workspace · M (Owner), S · personal
workspace_id, email, role, scope_type, token_hash [secret], status (pending | accepted | expired | revoked), expires_at [internal], sent_by FK users, accepted_by FK users. Campaign scopes in `workspace_invitation_campaigns`.

**AgencyMember** `agency_members` · agency · O (agency admins), S · internal
agency_id, user FK, agency_role (admin | payer | member), status (active | removed).

**AgencyInvitation** `agency_invitations` · agency · O (agency admins), S · personal
agency_id, email, agency_role, token_hash [secret], status (pending | accepted | expired | revoked), expires_at [internal], sent_by FK users, accepted_by FK users.

**Delegation** `delegations` · workspace + agency · M (Owner), O (agency admins), S · internal
workspace_id, agency_id, role_ceiling, approval_required (bool), status (pending | active | declined | withdrawn | revoked), requested_by_side (brand | agency), granted_by FK users, revoked_at.

**Changed**

**Before:**

> **User**: email (unique, P), email_verified_at, password_hash, two_factor_enabled, two_factor_secret (encrypted), full_name (P), account_type (brand_user | creator | staff), country, time_zone, locale, status (active | locked | deactivated | deleted), locked_until, last_login_at, terms_accepted_at, terms_version, marketing_opt_in.

**Now:**

> **User** `users` · platform · O, S · personal
> firebase_uid (unique) [secret], email (unique), email_verified_at, full_name, account_type (brand_user | creator | staff), country, time_zone, locale (honoured for all customer text, LNG-001), display_currency (CUR-004), status (active | disabled | deactivated | deleted), tokens_valid_after (all Firebase ID tokens issued before this time are refused: used for sign-out everywhere, role changes and lockouts), must_change_password (bool; true for the provisioned admin and after a staff reset, ACC-017), mfa_enrolled (bool, mirrored from Firebase), mfa_reenroll_required (bool; set when two-step verification must be set up again, for example after a recovery or a role that requires it, ACC-013), last_login_at [internal], terms_accepted_at [internal], terms_version [internal], marketing_opt_in [internal]. No password, password hash, TOTP secret or lockout counter is stored here: Firebase enforces passwords, TOTP and the lockout rule (ACC-011), and the app reacts through `status` and `tokens_valid_after`.

**Before:**

> **StaffRoleAssignment**: user FK, role (super_admin | operations | finance | support | moderator), extra_permissions[] (dispute_lead | ai_review), granted_by FK, granted_at, revoked_at.

**Now:**

> **StaffRoleAssignment** `staff_role_assignments` · platform · S (Super admin) · internal
> user FK, role (super_admin | operations | finance | support | trust_safety | account_manager), extra_permissions text[] (dispute_lead | ai_review), granted_by FK users, granted_at, revoked_at.

**Before:**

> **Workspace** (brand): name, slug, industry, company_stage, company_size, country, time_zone, billing_currency, monthly_content_budget, typical_budget_band, primary_objective, status (active | archived | suspended | deletion_requested), archived_at, created_by FK, ownership_status (brand_owned | agency_managed | claim_pending), managed_by_agency FK (nullable), created_by_agency (bool).

**Now:**

> **Workspace** `workspaces` · workspace (its own row) · M, G, S · internal
> name [public on agency-run and creator-facing screens], slug, industry, company_stage, company_size, country, time_zone, billing_currency, monthly_content_budget_minor, typical_budget_band, primary_objective, status (active | archived | suspended | deletion_requested), archived_at, ownership_status (brand_owned | agency_managed | claim_pending), managed_by_agency_id FK agencies (nullable), created_by FK users, created_by_agency (bool).

**Before:**

> **Membership**: workspace FK, user FK, role (owner | campaign_manager | content_reviewer | finance | viewer), scope_type (all | campaigns | assignments | shared_items), scope_campaign_ids[], via (direct | agency), agency FK (nullable), status (active | proposal | no_access), invited_by FK.

**Now:**

> **Membership** `memberships` · workspace · M (Owner), S · internal
> workspace_id, user FK, role (owner | campaign_manager | content_reviewer | finance | viewer), scope_type (all | campaigns | assignments | shared_items), via (direct | agency), agency_id FK (nullable), status (active | proposal | no_access), invited_by FK users. Scopes are rows in `membership_campaign_scopes` and `membership_review_assignments` (22.11).

**Before:**

> **Agency**: name, website, country, time_zone, billing_currency, team_size, services[], contact_name, contact_email (P), typical_clients_band, status (active | suspended), verified_at, verified_by FK, created_via (self_serve | staff | brand_user), created_by FK. **AgencyMember**: agency FK, user FK, agency_role (admin | payer | member). **Delegation**: workspace FK, agency FK, role_ceiling, approval_required (bool), status (pending | active | declined | withdrawn | revoked), granted_by FK, revoked_at, requested_by_side (brand | agency).

**Now:**

> **Agency** `agencies` · agency · O (agency members), linked workspaces' Owners see name and status, S · internal
> name [public], website, country, time_zone, billing_currency, team_size, services text[], contact_name [personal], contact_email [personal], typical_clients_band, status (active | suspended), verified_at, verified_by FK users, created_via (self_serve | staff | brand_user), created_by FK users.

**Removed**

**Session**: user FK, device label, ip (P), user_agent, created_at, last_seen_at, expires_at, revoked_at.

**Invitation**: workspace FK or agency FK, email (P), role, scope fields, token_hash, status (pending | accepted | expired | revoked), expires_at, sent_by FK, accepted_by FK.

---

### 22.2 Brand profile and strategy (all workspace-owned: carry `workspace_id`; access M, G, S)

*Heading changed. Before: "22.2 Brand profile and strategy".*

**Changed**

**Before:**

> **BrandProfile** (1:1 workspace): website, description, product_or_service, target_audience, value_proposition, tone_of_voice, claims_and_avoid, guidelines_text, logo_file FK, contact_name, contact_email (P), legal_name, billing_address (P), tax_id (P), billing_contact_email (P), default_objective, default_product, default_audience, default_usage_term, approval_workflow (single | two_step | precheck), default_revision_rounds.

**Now:**

> **BrandProfile** `brand_profiles` (1:1 workspace) · internal
> workspace_id (unique), website [public], description [public], product_or_service, target_audience, value_proposition, tone_of_voice, claims_and_avoid, guidelines_text, logo_file_id FK files, contact_name [personal], contact_email [personal], legal_name, billing_address [personal], tax_id [personal], billing_contact_email [personal], default_objective, default_product, default_audience, default_usage_term, approval_workflow (single | two_step | precheck), default_revision_rounds. Billing columns: Owner and Finance only.

**Before:**

> **BrandSocialLink**: workspace FK, platform (instagram | tiktok | linkedin | youtube | other), url.

**Now:**

> **BrandSocialLink** `brand_social_links` · internal: workspace_id, platform (instagram | tiktok | linkedin | youtube | other), url.

**Before:**

> **BrandFile**: workspace FK, file FK, kind (logo | guidelines | product_image | past_ad | other), added_by FK.

**Now:**

> **BrandFile** `brand_files` · internal: workspace_id, file_id FK files, kind (logo | guidelines | product_image | past_ad | other), added_by FK users.

**Before:**

> **Positioning** (1:1 workspace): audience, need, category, benefit, alternative, difference, statement (generated text), updated_by FK.

**Now:**

> **Positioning** `positionings` (1:1 workspace) · internal: workspace_id (unique), audience, need, category, benefit, alternative, difference, statement, updated_by FK users.

**Before:**

> **Objective**: workspace FK, specific, kpi_name, baseline (decimal), target (decimal), unit, current (decimal, nullable), current_updated_at, achievable, relevant, deadline (date), owner_name, smart_flags {s,m,a,r,t}, created_by FK.

**Now:**

> **Objective** `objectives` · internal: workspace_id, specific, kpi_name, baseline (numeric), target (numeric), unit, current (numeric, nullable), current_updated_at, achievable, relevant, deadline (date), owner_name [personal], smart_s, smart_m, smart_a, smart_r, smart_t (bool), created_by FK users.

**Before:**

> **Kpi**: workspace FK, name, unit, source_text, frequency (weekly | monthly | quarterly), current (decimal), automatic (null | approved_assets_31d | approval_rate).

**Now:**

> **Kpi** `kpis` · internal: workspace_id, name, unit, source_text, frequency (weekly | monthly | quarterly), current (numeric), automatic (null | approved_assets_31d | approval_rate).

**Before:**

> **Initiative**: workspace FK, name, content_needed, objective FK (nullable), when_text, status (planned | in_progress | done), campaign FK (nullable).

**Now:**

> **Initiative** `initiatives` · internal: workspace_id, name, content_needed, objective_id FK (nullable), when_text, status (planned | in_progress | done), campaign_id FK (nullable).

**Before:**

> **QualifierSession**: workspace FK, user FK, mode_last (chat | quiz | paste), answers (JSON: website, socials, who, tone, difference, uploads[], goal, kpis, budget_band, timeline), labels (JSON per field: provided | suggested | confirmed), paste_text, completeness (0–100), status (needs_input | ready_for_review | reviewed), sent_at, handoff_campaign FK, review FK.

**Now:**

> **QualifierSession** `qualifier_sessions` · internal: workspace_id, user FK, mode_last (chat | quiz | paste), answers jsonb (snapshot: website, socials, who, tone, difference, goal, kpis, budget_band, timeline), labels jsonb (per field: provided | suggested | confirmed), paste_text, completeness (0–100), status (needs_input | ready_for_review | reviewed), sent_at, handoff_campaign_id FK campaigns. Uploaded files in `qualifier_session_files`.

**Before:**

> **QualifierReview**: session FK, staff FK, notes, next_step (proceed | request_info | book_call), reviewed_at.

**Now:**

> **QualifierReview** `qualifier_reviews` · access M, S · internal: workspace_id, session_id FK, staff_id FK users, notes [staff-only], next_step (proceed | request_info | book_call), reviewed_at.

**Before:**

> **LearningRecord**: source (qualifier | matching | review), workspace FK (nullable), campaign FK (nullable), field, suggested_value, final_value, outcome (accepted | edited | rejected | handoff | reason), actor FK, rule_version.

**Now:**

> **LearningRecord** `learning_records` · access S, Y · internal: workspace_id (nullable), campaign_id (nullable), source (qualifier | matching | review), field, suggested_value, final_value, outcome (accepted | edited | rejected | handoff | reason), actor_id FK users, rule_version.

**Before:**

> **QualifierRuleSet**: version, weights (JSON), active (bool), changed_by FK.

**Now:**

> **QualifierRuleSet** `qualifier_rule_sets` · platform · S · internal: version, weights jsonb, active (bool), changed_by FK users.

---

### 22.3 Creators (creator-owned: carry `creator_id`; access O, S, and only the brand-facing columns of CRP-005 to M, G and K)

*Heading changed. Before: "22.3 Creators".*

**Added**

**CreatorSocialProfile** `creator_social_profiles` · access O, S · sensitive: creator_id, platform, url, follower_count (staff-recorded), verified_by_staff (bool), verified_by FK users, verified_at. Never shown to brands.

**Changed**

**Before:**

> **CreatorProfile**: user FK, display_name, legal_first_name (P), legal_surname (P), photo_file FK, bio, country, city, region, latitude/longitude (approximate, P), languages[], dialects[], age_range (P, opt-in), gender_identity (P, opt-in), demographic_opt_in (bool), niches[], formats[], capabilities[], capability_other, equipment[], styles[], raw_footage (bool), saas_demo (bool), physical_product (bool), turnaround_days, starting_fee (minor units), fee_currency, availability (available | limited | unavailable), portfolio_use (flexible | required), profile_status (incomplete | pending_review | approved | changes_requested | rejected | suspended), status_reason, approved_at, approved_by FK, level (starter | rising | pro), level_override_reason, portfolio_quality (standard | strong | outstanding, staff-only), completed_jobs_count, on_time_rate, revision_rate, approval_rate, stars_balance, phone (P), shipping_address (P, encrypted), payout_status, stripe_account_id, payout_country, payout_currency, social_profiles (P, JSON).

**Now:**

> **CreatorProfile** `creator_profiles` · personal
> user FK (unique), display_name [public], legal_first_name, legal_surname, photo_file_id FK files [public], bio [public], country [public], city [public], region [public], latitude, longitude (rounded to about 1 km), languages text[] [public], dialects text[] [public], age_range [sensitive], gender_identity [sensitive], demographic_opt_in (bool), niches text[] [public], formats text[] [public], capabilities text[] [public], capability_other [public], equipment text[] [public], styles text[] [public], raw_footage, saas_demo, physical_product (bool) [public], turnaround_days [public], starting_fee_minor [public], fee_currency [public], availability (available | limited | unavailable) [public], portfolio_use (flexible | required) [internal], profile_status (incomplete | pending_review | approved | changes_requested | rejected | suspended) [internal], status_reason [internal], approved_at [internal], approved_by FK users [internal], level (starter | rising | pro) [public], level_override_reason [internal], portfolio_quality (standard | strong | outstanding) [internal, staff-only], completed_jobs_count [public], on_time_rate [public], revision_rate [internal], approval_rate [internal], stars_balance [internal], phone [sensitive], shipping_address [sensitive], payout_status [internal], stripe_account_id [secret], payout_country, payout_currency. Social profile links in `creator_social_profiles`.

**Before:**

> **PortfolioItem**: creator FK, file FK, title, format, niche, description, featured (bool), sort_order.

**Now:**

> **PortfolioItem** `portfolio_items` · public (when the profile is approved): creator_id, file_id FK files, title, format, niche, description, featured (bool), sort_order.

**Before:**

> **OnboardingAssignment**: creator FK, topic, started_at, due_at, restarts_used, submission_file FK, note, status (not_started | in_progress | submitted | reviewed), feedback, tags[], reviewed_by FK.

**Now:**

> **OnboardingAssignment** `onboarding_assignments` · access O, S · internal: creator_id, topic, started_at, due_at, restarts_used, submission_file_id FK files, note, status (not_started | in_progress | submitted | reviewed), feedback, tags text[], reviewed_by FK users.

---

### 22.4 Campaigns and briefs (workspace-owned: `workspace_id` on every row; access M, G, S, and K for creator-facing columns)

*Heading changed. Before: "22.4 Campaigns and briefs".*

**Changed**

**Before:**

> **Campaign**: workspace FK, created_by FK, payer_type (brand | agency), payer_agency FK, title, company, product, website, industry, objective, audience, idea, claims_avoid, linked_objective FK, formats[], platforms[], assets_per_creator, video_length, delivery_format (raw | light | full | both), deadline (date), deadline_tz, schedule_type (one_time | recurring), recurrence (JSON: frequency, every_n_days, first_date, end_mode, cycles, end_date, review_days, revision_days), shipping_required, shipping_notes, deadline_from_receipt (bool), creators_needed, visibility (public | invite | managed), languages[], dialects[], countries[], city, radius_km, capabilities[], capability_other, social_mode (asset | profile | post), social_platforms[], posts_per_creator, posting_expectations, equipment[], demographic_text, budget_per_creator, currency, revision_rounds, review_days, revision_days, usage_rights[], usage_term (3m | 6m | 12m | perpetual), portfolio_use (allowed | not_allowed_required), instructions, value_split (JSON), commission_rate_snapshot, brand_fee_snapshot, status (Part 23), published_at, cancelled_at, cancel_reason, initiative FK, current_brief_version.

**Now:**

> **Campaign** `campaigns` · internal
> workspace_id, created_by FK users, payer_type (brand | agency), payer_agency_id FK agencies, title [public on opportunity listings], company [public], product [public], website [public], industry [public], target_niche [public] (BR-18), objective [public], audience, idea, claims_avoid, linked_objective_id FK objectives, formats text[], platforms text[], assets_per_creator, video_length, delivery_format (raw | light | full | both), deadline (date), deadline_tz, schedule_type (one_time | recurring), recurrence_frequency (weekly | biweekly | monthly | every_n_days), recurrence_every_n_days, first_delivery_date, recurrence_end_mode (cycles | end_date), cycles_planned, recurrence_end_date, review_days, revision_days, shipping_required, shipping_notes, deadline_from_receipt (bool), creators_needed, visibility (public | invite | managed), languages text[], dialects text[], countries text[], city_location_id FK city_locations (nullable), radius_km, capabilities text[], capability_other, social_mode (asset | profile | post), social_platforms text[], posts_per_creator, posting_expectations, equipment text[], demographic_text, budget_per_creator_minor, currency, revision_rounds, usage_rights text[], usage_term (3m | 6m | 12m | perpetual), portfolio_use (allowed | not_allowed_required), instructions, value_split jsonb (snapshot), commission_rate_snapshot, brand_fee_snapshot_minor, status (Part 23), published_at, cancelled_at, cancel_reason, initiative_id FK initiatives, current_brief_version.

**Before:**

> **Brief**: campaign FK, version, state (draft | shared | approved), sections (JSON keyed by section: text, origin drafted | edited | written), change_summary, created_by FK, approved_at. Previous versions are immutable.

**Now:**

> **Brief** `briefs` · internal: workspace_id, campaign_id FK, version, state (draft | shared | approved), sections jsonb (immutable snapshot per version: text and origin drafted | edited | written), change_summary, created_by FK users, approved_at. Unique (campaign_id, version).

**Before:**

> **CampaignSlot**: campaign FK, number, status (open | filled | completed | closed), job FK (current), closed_at, closed_by FK (or system), refund FK, replacement_window_ends_at (nullable).

**Now:**

> **CampaignSlot** `campaign_slots` · internal: workspace_id, campaign_id FK, number, status (open | filled | completed | closed), current_job_id FK jobs (nullable), closed_at, closed_by FK users (null = system), refund_id FK refunds, replacement_window_ends_at.

**Before:**

> **CampaignCycle** (recurring): campaign FK, number, start_date, deadline, status (scheduled | awaiting_funding | active | completed | cancelled).

**Now:**

> **CampaignCycle** `campaign_cycles` · internal: workspace_id, campaign_id FK, number, start_date, deadline, status (scheduled | awaiting_funding | active | skipped | paused | completed | cancelled).

**Before:**

> **CampaignAttachment**: campaign FK, brand_file FK (files shared with selected creators).

**Now:**

> **CampaignAttachment** `campaign_attachments` · access M, G, S, K (selected creators) · internal: workspace_id, campaign_id FK, brand_file_id FK brand_files.

---

### 22.5 Matching and applications

**Added**

**SavedOpportunity** `saved_opportunities` · creator · O · internal: creator_id, campaign_id FK. Unique (creator_id, campaign_id).

**Changed**

**Before:**

> **SavedCreator**: workspace FK, creator FK, notes, tags[], saved_by FK.

**Now:**

> **SavedCreator** `saved_creators` · workspace · M, G · internal: workspace_id, creator_id FK, notes, tags text[], saved_by FK users.

**Before:**

> **Application**: campaign FK, creator FK, origin (applied | invited | managed), proposal, available_confirmed (bool), proposed_date, sample_items[], match_score, match_breakdown (JSON), status (new | shortlisted | selected | declined | withdrawn | closed), decline_reason, decided_by FK.

**Now:**

> **Application** `applications` · workspace · M, G, K, S · internal: workspace_id, campaign_id FK, creator_id FK, origin (applied | invited | managed), proposal (masked), available_confirmed (bool), proposed_date, match_score, match_breakdown jsonb (snapshot; hidden in the pilot), fit_label (snapshot), usage_rights_fee_minor, usage_rights_fee_currency, usage_rights_mode (included | add_on), usage_rights_fee_locked_at, status (pending_staff_review | staff_declined | new | shortlisted | selected | declined | withdrawn | closed), decline_reason, decided_by FK users. Samples in `application_samples`.

**Before:**

> **ManagedShortlist**: campaign FK, staff FK, due_at, items (creator FK, reason), status (open | delivered).

**Now:**

> **ManagedShortlist** `managed_shortlists` · workspace · M, G, S · internal: workspace_id, campaign_id FK, staff_id FK users, due_at, status (open | delivered). Creators in `managed_shortlist_items`.

**Before:**

> **Invitation (campaign)**: campaign FK, creator FK, invited_by FK, by_staff (bool), message, status (pending | accepted | declined | expired), expires_at, reason.

**Now:**

> **CampaignInvitation** `campaign_invitations` · workspace · M, G, K, S · internal: workspace_id, campaign_id FK, creator_id FK, invited_by FK users, by_staff (bool), message (masked), status (pending_staff_review | staff_declined | pending | accepted | declined | expired | withdrawn), staff_decision_id FK, expires_at, decline_reason.

---

### 22.6 Jobs, delivery and review (workspace-owned: `workspace_id` on every row; access M, G, K, S)

*Heading changed. Before: "22.6 Jobs, delivery and review".*

**Added**

**JobDeadlineExtension** `job_deadline_extensions` · internal: workspace_id, job_id FK, days, reason, created_by FK users (null = system).

**JobPostLink** `job_post_links` · internal: workspace_id, job_id FK, platform, url, added_at, confirmed_at.

**PendingSelectionAck** `pending_selection_acks` · access M, G, S · internal: workspace_id, job_id FK (unique), user FK, wording_version, acknowledged_at.

**Changed**

**Before:**

> **Job**: campaign FK, slot FK, cycle FK (nullable), creator FK, pending_ack FK (nullable), application FK, status (Part 23), creator_stage, selected_by FK, selected_at, confirm_due_at, confirmed_at, production_started_at, deadline, deadline_extensions (JSON list: days, reason, by), net_amount, rights_agreement FK, shipping (JSON: carrier, tracking, shipped_at, received_at), revision_rounds_included, revision_rounds_used, post_links (JSON per platform), brand_feedback (private), creator_feedback (private), completed_at, cancelled_at.

**Now:**

> **Job** `jobs` · internal
> workspace_id, campaign_id FK, slot_id FK, cycle_id FK (nullable), creator_id FK, application_id FK, status (Part 23), creator_stage, selected_by FK users, selected_at, confirm_due_at, confirmed_at, production_started_at, deadline, net_amount_minor, revision_rounds_included, revision_rounds_used, shipping_carrier, shipping_tracking, shipped_at, received_at, brand_feedback [sensitive; brand side and staff only, shown to the creator as private feedback], creator_feedback [sensitive; creator and staff only], completed_at, cancelled_at. Deadline changes in `job_deadline_extensions`, post links in `job_post_links`, pending-review acknowledgement in `pending_selection_acks`.

**Before:**

> **Submission**: job FK, version, files (list: file FK, slot final | raw | clip | thumb | support, asset_number), note, confirmations (JSON with timestamps), status (submitted | in_precheck | in_review | approved | partly_approved | revision_requested | rejected), submitted_at, opened_at, decided_at, review_due_at.

**Now:**

> **Submission** `submissions` · internal: workspace_id, job_id FK, version, note (masked), confirmed_brief_at, confirmed_ownership_at, confirmed_rights_at, status (submitted | in_precheck | in_review | approved | partly_approved | revision_requested | rejected), submitted_at, opened_at, decided_at, review_due_at. Files in `submission_files`. Unique (job_id, version).

**Before:**

> **ReviewComment**: submission FK, author FK, timestamp_ms (nullable = general), checklist_item, category, text, requested_change, outside_scope_flag, state (draft | sent).

**Now:**

> **ReviewComment** `review_comments` · internal: workspace_id, submission_id FK, author FK users, timestamp_ms (null = general), checklist_item, category, text, requested_change, outside_scope_flag (bool), state (draft | sent). Drafts are visible to the brand side only.

**Before:**

> **ReviewDecision**: submission FK, step (reviewer_recommendation | precheck | decision), decision (approve | approve_assets | revision | reject | ready | needs_changes | pass | return | block), asset_numbers[], reason_code, reason_text, extra_round_option (ask | paid | help), extra_amount, actor FK.

**Now:**

> **ReviewDecision** `review_decisions` · internal: workspace_id, submission_id FK, step (reviewer_recommendation | precheck | decision), decision (approve | approve_assets | revision | reject | ready | needs_changes | pass | return | block), reason_code, reason_text, extra_round_option (ask | paid | help), extra_amount_minor, actor FK users. Assets covered in `review_decision_assets`.

**Before:**

> **UsageRightsAgreement**: job FK, rights[], term, portfolio_use (allowed | not_allowed), start_date, end_date, exclusivity_text, summary_text, brand_ack_at, brand_ack_by FK, creator_ack_at.

**Now:**

> **UsageRightsAgreement** `usage_rights_agreements` · internal: workspace_id, job_id FK (unique), rights text[], term, portfolio_use (allowed | not_allowed), start_date, end_date, exclusivity_text, summary_text, brand_ack_at, brand_ack_by FK users, creator_ack_at.

**Before:**

> **Asset**: workspace FK, job FK, submission FK, file FK, asset_number, approved_at, rights_end_date, tags[].

**Now:**

> **Asset** `assets` · access M, G, S (creator sees own approved work) · internal: workspace_id, job_id FK, submission_id FK, file_id FK files, asset_number, approved_at, rights_end_date, tags text[].

**Before:**

> **RightsExtension**: job FK, assets[], amount, new_term, new_end_date, offered_by FK, status (offered | accepted | declined | funded | released), release FK.

**Now:**

> **RightsExtension** `rights_extensions` · internal: workspace_id, job_id FK, amount_minor, new_term, new_end_date, offered_by FK users, status (offered | accepted | declined | funded | released), release_id FK releases. Assets in `rights_extension_assets`.

**Before:**

> **UsageRightsAmendment**: agreement FK, extension FK, old_end_date, new_end_date, summary_text, created_at.

**Now:**

> **UsageRightsAmendment** `usage_rights_amendments` · internal: workspace_id, agreement_id FK, extension_id FK, old_end_date, new_end_date, summary_text.

**Before:**

> **ExtraRoundOffer**: job FK, submission FK, proposed_by FK, amount, status (offered | accepted | declined | funded | released), milestone FK.

**Now:**

> **ExtraRoundOffer** `extra_round_offers` · internal: workspace_id, job_id FK, submission_id FK, proposed_by FK users, amount_minor, status (offered | accepted | declined | funded | released), milestone_id FK milestones.

**Before:**

> **BriefAcknowledgement**: brief FK (version), creator FK, response (read | scope_change), reason, responded_at.

**Now:**

> **BriefAcknowledgement** `brief_acknowledgements` · internal: workspace_id, brief_id FK, creator_id FK, response (read | scope_change), reason, responded_at. Unique (brief_id, creator_id).

**Before:**

> **CancellationRequest**: job FK, requested_by FK, side (brand | creator), reason, details, status (open | agreed | escalated | closed), outcome (JSON).

**Now:**

> **CancellationRequest** `cancellation_requests` · internal: workspace_id, job_id FK, requested_by FK users, side (brand | creator), reason, details, status (open | agreed | escalated | closed), outcome jsonb (snapshot).

**Before:**

> **Dispute**: job FK, opened_by FK, reason, description, evidence files[], status, assignee FK, proposed_resolution (JSON), finance_confirmed_by FK, second_reviewer FK, resolved_at, outcome_code.

**Now:**

> **Dispute** `disputes` · internal: workspace_id, job_id FK, opened_by FK users, reason, description, status, assignee FK users, proposed_resolution jsonb (snapshot), finance_confirmed_by FK users, second_reviewer FK users, resolved_at, outcome_code. Evidence in `dispute_evidence`.

---

### 22.7 Money (workspace-owned unless stated; access: payer side by role (Owner or agency payer), Finance members for receipts and invoices, K for states and amounts of their own job, S (Finance) and Y)

*Heading changed. Before: "22.7 Money".*

**Changed**

**Before:**

> **Milestone**: slot FK (Milestone 1 before selection), job FK (after selection), campaign FK (brand fee), kind (m1 | m2 | m3 | brand_fee | extra_round | rights_extension | cycle), amount, currency, commission_rate_snapshot, state (Part 11.3), payment FK, funded_at, released_at, refunded_amount, hold_reason, state_before_hold, settled_amount. (Brand fee milestone: refund_reason cancelled_before_selection | replacement_window_expired | all_slots_closed.)

**Now:**

> **Milestone** `milestones` · internal: workspace_id, campaign_id FK, slot_id FK (Milestone 1 before selection), job_id FK (after selection), kind (m1 | m2 | m3 | brand_fee | extra_round | rights_extension | cycle | usage_rights | shipping_adjustment; `usage_rights` only for a fee added on top, funded with m3; `shipping_adjustment` for a separate shipping adjustment request, Back Office B.9.1), amount_minor, currency, commission_rate_snapshot, state (11.3), state_before_hold, funded_at, released_at, refunded_amount_minor, settled_amount_minor, hold_reason, refund_reason (cancelled_before_selection | replacement_window_expired | all_slots_closed | other). Payments that funded it in `payment_milestones`.

**Before:**

> **Payment**: payer_type, workspace FK or agency FK, initiated_by FK, amount, tax_amount, currency, method_type, stripe_payment_intent_id, stripe_charge_id, status (requires_action | processing | succeeded | failed | refunded | partially_refunded | disputed), failure_reason, receipt_url, milestones[].

**Now:**

> **Payment** `payments` · internal: workspace_id, payer_type (brand | agency), agency_id FK (nullable), initiated_by FK users, amount_minor, tax_amount_minor, currency, method_type, stripe_payment_intent_id [secret], stripe_charge_id [secret], status (requires_action | processing | succeeded | failed | refunded | partially_refunded | disputed), failure_reason, receipt_url.

**Before:**

> **Release**: job FK, type (job | settlement | extra_round | rights_extension), released_by FK, gross, commission, net, currency, stripe_transfer_id, status (pending | succeeded | failed | reversed), released_at.

**Now:**

> **Release** `releases` · internal: workspace_id, job_id FK, type (job | settlement | extra_round | rights_extension), released_by FK users, gross_minor, commission_minor, net_minor, currency, stripe_transfer_id [secret], status (pending | succeeded | failed | reversed), released_at.

**Before:**

> **Refund**: payment FK, amount, reason, created_by FK, finance_confirmed_by FK, stripe_refund_id, status.

**Now:**

> **Refund** `refunds` · internal: workspace_id, payment_id FK, amount_minor, reason, created_by FK users (null = automatic rule), finance_confirmed_by FK users, stripe_refund_id [secret], status (pending | succeeded | failed).

**Before:**

> **Chargeback**: payment FK, stripe_dispute_id, amount, reason, evidence_due_at, status, outcome.

**Now:**

> **Chargeback** `chargebacks` · access S (Finance) · internal: workspace_id, payment_id FK, stripe_dispute_id [secret], amount_minor, reason, evidence_due_at, status, outcome.

**Before:**

> **Payout** (mirror of connected-account payouts): creator FK, stripe_payout_id, amount, currency, arrival_date, status.

**Now:**

> **Payout** `payouts` · creator · O, S · internal: creator_id, stripe_payout_id [secret], amount_minor, currency, arrival_date, status.

**Before:**

> **Invoice**: number, entity, workspace FK or agency FK, lines (JSON: description, amount, tax), totals, currency, issued_at, pdf_file FK, type (platform | creator_fee_via_stripe), stripe_invoice_id, issued_on_behalf_of (creator FK, for creator fee invoices).

**Now:**

> **Invoice** `invoices` · internal: workspace_id (null only for agency-level statements), agency_id FK (nullable), number (from `invoice_sequences`), entity, type (platform | creator_fee_via_stripe), issued_on_behalf_of_creator_id FK (nullable), totals_minor, tax_total_minor, currency, issued_at, pdf_file_id FK files, stripe_invoice_id [secret]. Lines in `invoice_lines`.

**Before:**

> **ManualPayoutAccount** (P, encrypted): creator FK, holder_name, holder_address, bank_name, bank_country, currency, iban_or_account, swift_bic, routing_code, intermediary (JSON), proof_file FK, status (not_set_up | waiting | verified | changes_needed | rejected), verified_by FK, verified_at, last4.

**Now:**

> **ManualPayoutAccount** `manual_payout_accounts` · creator · O (masked), S (Finance, Super admin) · sensitive: creator_id (unique), holder_name, holder_address, bank_name, bank_country, currency, iban_or_account, swift_bic, routing_code, intermediary jsonb, proof_file_id FK files, status (not_set_up | waiting | verified | changes_needed | rejected) [internal], verified_by FK users [internal], verified_at [internal], last4 [internal].

**Before:**

> **ManualPayout**: job FK, creator FK, release FK, net_amount, campaign_currency, status (waiting_release | ready | sent | confirmed | returned), sent_at, amount_sent, currency_sent, fx_rate, fees, fees_paid_by (platform | creator), bank_reference, proof_file FK, recorded_by FK, confirmed_by FK (second admin), creator_confirmed_at.

**Now:**

> **ManualPayout** `manual_payouts` · access O (own), S (Finance, Super admin) · internal: workspace_id, job_id FK, creator_id FK, release_id FK, net_amount_minor, campaign_currency, status (waiting_release | ready | sent | confirmed | returned), sent_at, amount_sent_minor, currency_sent, fx_rate, fees_minor, fees_paid_by (platform | creator), bank_reference, proof_file_id FK files, recorded_by FK users, confirmed_by FK users (a different admin), creator_confirmed_at.

**Before:**

> **PaymentMethod** (reference only): owner (workspace | agency | creator), stripe_payment_method_id, brand, last4, expiry, default (bool). No card numbers are stored.

**Now:**

> **PaymentMethod** `payment_methods` · owner (workspace, agency or creator) · O, S · internal: owner_type (workspace | agency | creator), owner_id, stripe_payment_method_id [secret], card_brand, last4, expiry_month, expiry_year, is_default (bool). No card numbers are stored.

**Before:**

> **WebhookEvent**: provider, event_id (unique), type, received_at, processed_at, status, error, payload_ref.

**Now:**

> **WebhookEvent** `webhook_events` · system · Y, S (Finance) · internal: provider, event_id (unique), type, received_at, processed_at, status, error, payload_ref [secret].

**Before:**

> **ConfigVersion**: key, value (JSON), changed_by FK, reason, effective_at.

**Now:**

> **ConfigVersion** `config_versions` · platform · S · internal: key, value jsonb, changed_by FK users, reason, effective_at.

**Removed**

**PendingSelectionAck**: job FK, user FK, wording_version, acknowledged_at.

---

### 22.8 Communication

**Added**

**ThreadParticipant** `thread_participants` · internal: workspace_id, thread_id FK, user FK, last_read_at. Primary key (thread_id, user_id).

**Message** `messages` · personal: workspace_id, thread_id FK, author FK users, kind (text | system | file) [internal], body (masked text), original_body [sensitive; staff-only, safety review], mask_kinds text[] [internal], edited_at, hidden_by FK users, hidden_reason. Files in `message_attachments`.

**TicketReply** `ticket_replies` · personal: ticket_id FK, author FK users, public (bool; false = internal note, staff only), body. Files in `ticket_reply_attachments`.

**ArticleFeedback** `article_feedback` · S · internal: article_id FK, user FK (nullable), helpful (bool), comment [personal].

**CannedReply** `canned_replies` · S · internal: title, body, topic, created_by FK users, active (bool).

**SupportShift** `support_shifts` · S · personal: staff_id FK users, starts_at, ends_at.

**HelpContextMap** `help_context_maps` · platform · internal: screen_id (unique). Articles in `help_context_articles`.

**Changed**

**Before:**

> **Thread**: job FK or application FK, kind (job | support_join), staff_joined (bool). **ThreadParticipant**: thread FK, user FK, last_read_at. **Message**: thread FK, author FK, kind (text | system | file), body (masked text), original_body (encrypted, staff-only for safety review), mask_kinds[], files[], edited_at, hidden_by FK, hidden_reason.

**Now:**

> **Thread** `threads` · workspace · M, G, K (own job or application), S (when joined) · internal: workspace_id, job_id FK or application_id FK (exactly one), kind (job | support_join), staff_joined (bool).

**Before:**

> **Notification**: recipient FK, type (N-*), title, body, link, channels[], read_at, email_status, related (JSON).

**Now:**

> **Notification** `notifications` · user · O, Y · internal: recipient FK users, workspace_id (nullable), type (N-*), title, body, link, channels text[] (in_app | email | push), read_at, email_status.

**Before:**

> **NotificationPreference**: user FK, category, in_app (bool), email (instant | digest | off).

**Now:**

> **NotificationPreference** `notification_preferences` · user · O · internal: user FK, category, in_app (bool), email (instant | digest | off). Primary key (user_id, category).

**Before:**

> **Ticket**: number, requester FK, role_label, workspace FK, campaign FK, job FK, thread FK, topic, message, attachments[], contact_pref, time_window, phone (P), priority, status, assignee FK, first_reply_due_at, first_replied_at, resolved_at, satisfaction (yes | no), satisfaction_comment. **TicketReply**: ticket FK, author FK, public (bool), body, files[].

**Now:**

> **Ticket** `tickets` · requester + staff · O, S · personal: number (unique), requester FK users, role_label [internal], workspace_id (nullable), campaign_id FK, job_id FK, thread_id FK, topic [internal], message, contact_pref, time_window, phone [sensitive], priority [internal], status [internal], assignee FK users, first_reply_due_at, first_replied_at, resolved_at, satisfaction (yes | no), satisfaction_comment. Files in `ticket_attachments`.

**Before:**

> **HelpArticle**: slug, title, category, summary, body, audience, status, version, updated_by FK. **ArticleFeedback**: article FK, user FK, helpful (bool), comment.

**Now:**

> **HelpArticle** `help_articles` · platform · public (audience = public), otherwise by audience: slug (unique), title, category, summary, body, audience (public | brands | creators | staff), status, version, updated_by FK users [internal].

**Before:**

> **Report**: reporter FK, target_type, target_id, reason, details, priority, status, handled_by FK, outcome.

**Now:**

> **Report** `reports` · S (Trust and safety), reporter sees own · personal: reporter FK users, target_type, target_id, reason, details, priority [internal], status [internal], handled_by FK users, outcome [internal].

**Before:**

> **ModerationAction**: target, action, reason, actor FK, expires_at.

**Now:**

> **ModerationAction** `moderation_actions` · S · internal: target_type, target_id, action, reason, actor FK users, expires_at.

---

### 22.9 Growth, community, studio and shop (creator-owned or platform; access O and S unless stated)

*Heading changed. Before: "22.9 Growth, community, studio, shop".*

**Changed**

**Before:**

> **Track**, **Lesson**, **LearningCheckQuestion** (staff-managed content). **LessonProgress**: creator FK, lesson FK, done_at. **TrackCompletion**: creator FK, track FK, completed_at, badge. **CheckAttempt**: creator FK, track FK, score, passed.

**Now:**

> **Track** `tracks`, **Lesson** `lessons`, **LearningCheckQuestion** `learning_check_questions` · platform · readable by creators, edited by S · internal.
> **LessonProgress** `lesson_progress`: creator_id, lesson_id FK, done_at. **TrackCompletion** `track_completions`: creator_id, track_id FK, completed_at, badge [public]. **CheckAttempt** `check_attempts`: creator_id, track_id FK, score, passed.

**Before:**

> **Challenge**: title, type, cadence, description, rules[], skill, example, starts_at, ends_at, status. **ChallengeSubmission**: challenge FK, creator FK, file FK, note, feature_consent, status (submitted | reviewed | featured), feedback, reviewed_by FK.

**Now:**

> **Challenge** `challenges` · platform · internal: title, type, cadence, description, rules text[], skill, example, starts_at, ends_at, status.
> **ChallengeSubmission** `challenge_submissions` · internal: challenge_id FK, creator_id, file_id FK files, note, feature_consent (bool), status (submitted | reviewed | featured), feedback, reviewed_by FK users. Featured ones are readable by all creators.

**Before:**

> **CreatorGoal**: creator FK, name, kpi, unit, target, current, deadline. **CreatorGoalSettings**: creator FK, share (bool).

**Now:**

> **CreatorGoal** `creator_goals`: creator_id, name, kpi, unit, target, current, deadline. **CreatorGoalSettings** `creator_goal_settings`: creator_id (unique), share (bool); staff read goals only when share is true.

**Before:**

> **StarEntry**: creator FK, amount (+/−), reason, source (track | challenge | helpful | staff), source_id, actor FK.

**Now:**

> **StarEntry** `star_entries`: creator_id, amount, reason, source (track | challenge | helpful | staff), source_id, actor FK users.

**Before:**

> **Recommendation**: creator FK, rule, data (JSON), texts (noticed, try, why), action_link, dismissed_at.

**Now:**

> **Recommendation** `recommendations`: creator_id, rule, data jsonb, text_noticed, text_try, text_why, action_link, dismissed_at.

**Before:**

> **ForumCategory**, **ForumGroup** (name, description, type public | invite, created_by FK), **GroupMember**, **Post** (author FK, category, group FK, title, body, tags[], attachments[], pinned, locked, hidden, answer_reply FK), **Reply** (post FK, author FK, body, attachments[], hidden), **HelpfulMark** (reply FK, creator FK).

**Now:**

> **ForumCategory** `forum_categories` · platform: name, region, sort_order. **ForumGroup** `forum_groups`: name, description, type (public | invite), created_by FK users. **GroupMember** `group_members`: group_id FK, user FK, role (member | owner), joined_at.
> **Post** `posts` · readable by creators (invite-only groups: members) · personal: author FK users, category_id FK, group_id FK (nullable), title, body (masked), tags text[] [internal], pinned, locked, hidden (bool) [internal], answer_reply_id FK replies. Files in `post_attachments`.
> **Reply** `replies` · personal: post_id FK, author FK users, body (masked), hidden (bool) [internal]. Files in `reply_attachments`.
> **HelpfulMark** `helpful_marks`: reply_id FK, creator_id. Primary key (reply_id, creator_id).

**Before:**

> **StudioProject** (creator FK, job FK nullable, name), **StudioDraft** (project FK, name, script, captions, overlay_lines[], shot_list, notes), **StudioVersion** (draft FK, number, snapshot JSON, note), **StudioFile** (draft FK, file FK, sort), **StudioUsage** (creator FK, month, assists_used).

**Now:**

> **StudioProject** `studio_projects`: creator_id, job_id FK (nullable), name. **StudioDraft** `studio_drafts`: project_id FK, name, script, captions, overlay_lines text[], shot_list, notes. **StudioVersion** `studio_versions`: draft_id FK, number, snapshot jsonb, note. **StudioFile** `studio_files`: draft_id FK, file_id FK files, sort. **StudioUsage** `studio_usage`: creator_id, month, assists_used. Primary key (creator_id, month).

**Before:**

> **Product** (seller FK, type, title, description, price, currency, level, tags[], cover FK, files[], included[], status, review_notes), **Sale** (product FK, buyer FK, price, currency, commission, net, payment FK, status pending | available | refund_requested | refunded, available_at, transfer FK).

**Now:**

> **Product** `products` · readable by creators when approved: seller_creator_id FK, type, title [public], description [public], price_minor [public], currency, level, tags text[], cover_file_id FK files, included_items text[] [public], status, review_notes [internal, staff]. Files in `product_files`.
> **Sale** `sales` · buyer and seller see their own: product_id FK, buyer_creator_id FK, price_minor, currency, commission_minor, net_minor, payment_id FK, status (pending | available | refund_requested | refunded), available_at, release_id FK releases.

---

### 22.10 Files, audit, staff operations and AI

*Heading changed. Before: "22.10 Files and audit".*

**Changed**

**Before:**

> **File**: owner_type, owner_id, storage_key, original_name, mime_type, size_bytes, duration_ms, width, height, orientation, checksum, malware_status (pending | clean | infected), visibility (private | workspace | job | public_profile), uploaded_by FK. Downloads use short-lived signed URLs only.

**Now:**

> **File** `files` · follows its owner: owner_type (workspace | creator | agency | platform), owner_id, workspace_id (when owner_type is workspace), storage_key [secret], original_name [personal], mime_type, declared_size (bytes the client announced before upload), size_bytes (measured after upload), upload_status (pending | uploaded | scanning | ready | rejected), upload_expires_at (the signed upload URL stops working at this time; pending rows past it are deleted), checksum_sha256, malware_status (pending | clean | infected), preview_storage_key [secret] (watermarked preview, REV-002), poster_storage_key [secret] (still image for video players), duration_ms, width, height, orientation, visibility (private | workspace | job | public_profile), uploaded_by FK users. Downloads use short-lived signed URLs only. SVG is never accepted (DEC-13).

**Before:**

> **AdminNote** (staff-only): target_type (campaign | job | creator | workspace | agency | dispute | qualifier), target_id, author FK, body, created_at.

**Now:**

> **AdminNote** `admin_notes` · S only · internal: target_type (campaign | job | creator | workspace | agency | dispute | qualifier), target_id, workspace_id (nullable), author FK users, body.

**Before:**

> **StaffTask**: type (funding_overdue | review_overdue | delivery_overdue | release_overdue | managed_match | creator_review | deletion_request | payment_failed | cycle_skipped | other), target, assignee_role, assignee FK, due_at, status (open | done | dismissed), resolved_by FK.

**Now:**

> **StaffTask** `staff_tasks` · S, Y · internal: type (funding_overdue | review_overdue | delivery_overdue | final_third_overdue | shipping_quote | shipping_overdue | managed_match | creator_review | deletion_request | payment_failed | cycle_skipped | other), target_type, target_id, workspace_id (nullable), assignee_role, assignee FK users, due_at, status (open | done | dismissed), resolved_by FK users.

**Before:**

> **Flag**: target_type (creator | workspace | agency | user), target_id, reason, raised_by FK (or system), status (open | cleared), cleared_by FK.

**Now:**

> **Flag** `flags` · S · internal: target_type (creator | workspace | agency | user), target_id, reason, raised_by FK users (null = system), status (open | cleared), cleared_by FK users.

**Before:**

> **MaskingEvent**: user FK, surface (message | proposal | application | delivery_note | invitation | post | reply | listing | studio_note), source_id, kinds[], created_at.

**Now:**

> **MaskingEvent** `masking_events` · S (Trust and safety), Y · personal: user FK, workspace_id (nullable), surface (message | proposal | application | delivery_note | invitation | post | reply | listing | studio_note) [internal], source_id [internal], kinds text[] [internal].

**Before:**

> **DailyTip**: text, level (starter | rising | pro | all), active.

**Now:**

> **DailyTip** `daily_tips` · platform · internal: text, level (starter | rising | pro | all), active (bool).

**Before:**

> **AuditEvent**: actor FK (or system), actor_role, action, target_type, target_id, workspace FK, before (JSON), after (JSON), ip (P), user_agent, reason, created_at. Append-only.

**Now:**

> **AuditEvent** `audit_events` · S (read), Y (write) · internal, append-only: actor FK users (null = system), actor_role, process_name (system actions), action, target_type, target_id, workspace_id (nullable), before jsonb, after jsonb, reason. Request details in `audit_request_meta` (22.12) so they can be deleted after 12 months while the event stays.

**Before:**

> **AIRequest**: feature, user FK, workspace FK or creator FK, model, template_version, input_tokens, output_tokens, latency_ms, status, prompt_ref (30-day retention), output_ref, feedback (up | down), feedback_reason.

**Now:**

> **AIRequest** `ai_requests` · S (AI review permission), Y · internal: feature, user FK, workspace_id (nullable), creator_id (nullable), model, template_version, input_tokens, output_tokens, latency_ms, status, prompt_ref [secret] (30-day retention), output_ref [secret], feedback (up | down), feedback_reason.

**Removed**

**SavedOpportunity**: creator FK, campaign FK.

**CannedReply**: title, body, topic, created_by FK, active.

**SupportShift**: staff FK, starts_at, ends_at (rota for 24-hour coverage).

**HelpContextMap**: screen_id, article slugs[] (for the help widget).

---

### 22.11 Join tables (replace every list of foreign keys or structured items)

*New section in v2.0 (full text).*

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

---

### 22.12 Technical and infrastructure tables

*New section in v2.0 (full text).*

These support reliability, security and reporting. None is shown to brands or creators. Owner: system; access **Y** and **S** as stated.

**OutboxMessage** `outbox_messages` · Y · internal: topic (email | push | webhook_out | search_index | analytics), aggregate_type, aggregate_id, workspace_id (nullable), dedupe_key (unique), payload jsonb [personal when it contains a recipient], status (pending | sending | sent | failed | dead), attempts, next_attempt_at, last_error, sent_at. Written in the same transaction as the change it announces; a worker sends it (ACL-013).

**ScheduledJob** `scheduled_jobs` · Y, S (Operations read) · internal: job_type (reminder | confirmation_timeout | funding_timeout | review_window | revision_window | replacement_window | cycle_request | digest | reconciliation | retention_cleanup | other), target_type, target_id, workspace_id (nullable), run_at, status (scheduled | running | done | cancelled | failed), attempts, locked_by, locked_until, last_error, payload jsonb. Powers every timer in 10.5.

**IdempotencyKey** `idempotency_keys` · Y · internal: scope (actor_id + route), key, request_hash, response_status, response_ref, expires_at. Unique (scope, key). Money actions and uploads require one (PAY-017).

**LedgerEntry** `ledger_entries` · Y (write), S (Finance read) · internal, append-only: entry_group_id (all entries of one money movement), workspace_id (nullable), account (payer_funds_held | creator_payable | creator_paid | platform_fee_revenue | platform_commission_revenue | refunds_payable | processor_fees | fx_difference | manual_payout_clearing), direction (debit | credit), amount_minor, currency, milestone_id, payment_id, release_id, refund_id, manual_payout_id, sale_id (all nullable FKs), description, occurred_at. Every entry group balances to zero per currency; daily reconciliation compares it with Stripe (11.7).

**InvoiceSequence** `invoice_sequences` · Y, S (Finance) · internal: entity, year, prefix, next_number. Primary key (entity, year). Incremented inside the invoice transaction with a row lock, so numbers have no gaps (TAX-001).

**FxRate** `fx_rates` · Y, S · internal: base_currency, quote_currency, rate (numeric 18,8), as_of_date, source. Unique (base, quote, as_of_date). Used for displayed conversions, GMV totals and manual payouts; Stripe's own rate applies to Stripe conversions (CUR-005).

**CityLocation** `city_locations` · platform · public: country_code, city_name, admin_area, latitude, longitude, population, source. Used for city and radius search (FND-002, 7.1 step 4).

**UserProviderLink** `user_provider_links` · O, S · personal: user FK, provider (password | google | linkedin), provider_uid [secret], linked_at. Ready for social login (ACC-006); only "password" at launch.

**UserRecoveryCode** `user_recovery_codes` · O (generate), Y (verify) · secret: user FK, batch_id, code_hash, used_at. Used to recover two-step verification; recovery sets `users.mfa_reenroll_required`.

**AuthActionToken** `auth_action_tokens` · Y · secret: user FK (nullable), email [personal], purpose (verify_email | change_email | first_login | admin_provisioning | invitation_accept), token_hash, expires_at [internal], used_at [internal], created_ip [personal]. Firebase sends its own reset and verification links where it can; this table holds the app's own one-time links.

**PushToken** `push_tokens` · O, Y · secret: user FK, platform (ios | android | web) [internal], token, device_label [personal], last_seen_at [internal], revoked_at [internal]. Ready for a later mobile app: push is not used at launch (NTF-001).

**PushDeliveryAttempt** `push_delivery_attempts` · Y · internal: notification_id FK, push_token_id FK, status (sent | failed | invalid_token), provider_message_id, error, attempted_at. Not used at launch (NTF-001).

**EmailSuppression** `email_suppressions` · Y, S (Support) · personal: email (stored as a normalised lowercase value and a hash for lookups), reason (bounce | complaint | unsubscribed | manual) [internal], source [internal], lifted_at [internal]. Mandatory notifications to a suppressed address appear in-app and create a Support task (NTF-005).

**AuditRequestMeta** `audit_request_meta` · S (read), Y (write) · personal: audit_event_id FK (unique), request_id [internal], ip, user_agent, geo_country [internal], auth_method [internal], user_session_id FK. Deleted after 12 months (26.2); the audit event stays.

**FeatureFlag** `feature_flags` · S (Super admin) · internal: key (unique), description, enabled (bool), rollout_percentage, updated_by FK users. Targets in `feature_flag_targets` (22.11).

**ProductEvent** `product_events` · Y (write), S (Analytics read) · internal: event_name (27.2), occurred_at, actor_pseudo_id (pseudonymised, no email or name), role, workspace_pseudo_id (nullable), campaign_id (nullable), device_type, properties jsonb (no personal content, no free text). Retained 25 months, then aggregated.

---

### 22.13 Classification and RLS summary

*New section in v2.0 (full text).*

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

*New section in v2.0 (full text).*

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

---

### 22.15 Additions in v2.0

*New section in v2.0 (full text).*

| Area | Change |
|---|---|
| Content results (DEC-38) | **`asset_publications`**: id, workspace_id, asset_id FK assets, platform (`tiktok` \| `instagram` \| `facebook` \| `youtube` \| `linkedin` \| `x` \| `pinterest` \| `snapchat` \| `website` \| `email` \| `other`), placement (`organic` \| `paid` \| `website` \| `email`), url (null allowed only for paid), external_id (null), published_at date, notes (null), created_by FK users, created_at, updated_at, version; index (workspace_id, asset_id). **`asset_results`** (a new row per save; the latest per publication is current): id, workspace_id, publication_id FK, as_of_date (not before published_at), views, reach, likes, comments, shares, saves, three_second_views, complete_views, avg_watch_seconds numeric(8,2), follows_gained, link_clicks, impressions, video_plays_3s, clicks, spend_minor, conversions, conversion_name, conversion_value_minor, currency (required when spend or value is set), source (`manual` \| `csv_import` \| `integration`), import_id FK results_imports (null), proof_file_id FK files (null), shared_organic bool default true, shared_ads bool default false, created_by FK users, created_at; all counts are bigint, 0 or more, null when not reported; organic rows require views, paid rows require impressions and spend_minor (RES-002); check constraints for RES-008; index (publication_id, as_of_date desc). **`results_imports`**: id, workspace_id, file_id FK files, template (`meta` \| `tiktok` \| `dynamisia`), rows_matched, rows_unmatched, rows_invalid, created_by FK users, created_at, confirmed_at (null until confirmed). Access: workspace (O; Owners and Managers write), creator reads the shared fields of their own assets (K), staff per Back Office (S). |
| Founders' daily pilot review | `pilot_daily_snapshots` and `pilot_review_entries`, staff-only (Back Office B.9.2). |
| Metric catalogue | `metric_definitions` seeded from `docs/dynamisia_metric_catalogue_510.xlsx` (27.4), with `catalogue_id` (`M-001`..`M-510`), `metric_key`, `definition`, `daily_review_group`, `target`, `target_label`, `amber_threshold`, `red_threshold`, `direction`, `customer_audience`. |

---

### 23.2 Job

**Added**

| From | To | Trigger |
|---|---|---|
| Approved and released | Ready for release ("Approved, payment on its way") | Only when the release can't complete at once: a hold, the reconciliation block or a failed transfer |

**Changed**

| Version | From | To | Trigger |
|---|---|---|---|
| Before | Submitted | Approved | Brand approves all assets |
| Now | Submitted | Approved and released | An allowed brand role approves all assets with 3/3 (and any add-on) funded; the release is created in the same action (BR-06) |

| Version | From | To | Trigger |
|---|---|---|---|
| Before | Ready for release | Paid | Payer releases and the Stripe transfer succeeds; for manual-payout creators, when the admin records the payout as Sent (MPO-008a) |
| Now | Approved and released / Ready for release | Paid | The release created at approval succeeds (Stripe transfer); for manual-payout creators, when the admin records the payout as Sent (MPO-008a) |

**Removed**

| From | To | Trigger |
|---|---|---|
| Approved | Ready for release | Approved and 3/3 funded, whichever happens last |

---

### 24.1 Public

**Changed**

| Version | Screen | Layout and content | Actions |
|---|---|---|---|
| Before | PUB-02 For brands | "Get the content. Keep control." Benefits list, Dyna brief preview, match score explanation, pricing with the 300 → 320 example, what you pay for (assets, not views), CTA | Create a campaign |
| Now | PUB-02 For brands | "Get the content. Keep control." Benefits list, Dyna brief preview, match score explanation (pilot: "80%+ Fit" explanation), pricing with the 300 → 320 example, what you pay for (assets, not views), CTA | Create a campaign |

---

### 24.2 Brand

**Added**

| Screen | Layout | Key states and actions |
|---|---|---|
| BRD-20 Shipping status | Table of shipping jobs: creator short name, status (quote pending, paid, shipped, delivered, incident), carrier, tracking link, shipped and received dates. No addresses (BR-16) | Owner, Manager |
| BRD-31 Results | 12.3: publications table, results form, CSV import preview |  |

**Removed**

| Screen | Layout | Key states and actions |
|---|---|---|
| BRD-20 Shipping fulfilment | Table of jobs needing shipping: creator short name, address (revealed on click, logged), carrier, tracking, shipped, received | Access limited per JOB-008 |

---

### 24.3 Creator (mobile-first)

**Added**

| Screen | Layout | Notes |
|---|---|---|
| CRT-33 My stats | 16.7: period filter, work record cards, content results list; mobile first |  |

---

### 24.5.3 Brand journeys

**Added**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | BRD-09 Payments | Creator confirms; Dynamisia quotes shipping | N-PAY-02 with a "Product shipping by Dynamisia" line | 2/3 request with the shipping line |
| 2 | Payment dialog | Payer funds 2/3 including shipping | Dynamisia's shipping task becomes ready to ship | Job In production |

**Changed**

| Version | Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|---|
| Before | 2 | BRD-12 | Filters, sorts by match | Cards show match score; pending creators badged; "Reviewed by Dynamisia only" filter on for new workspaces |  |
| Now | 2 | BRD-12 | Filters, sorts by match | Cards show match score (pilot: no number, BR-18); pending creators badged (not listed in the pilot); "Reviewed by Dynamisia only" filter on for new workspaces |  |

| Version | Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|---|
| Before | 3 | BRD-12 | Opens a card |  | BRD-13 profile with match breakdown; "View portfolio" → BRD-14 player |
| Now | 3 | BRD-12 | Opens a card |  | BRD-13 profile with match breakdown (hidden in the pilot); "View portfolio" → BRD-14 player |

| Version | Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|---|
| Before | 1 | BRD-07 / BRD-13 | "Select for [campaign]" | Checks JOB-001 | Selection dialog: deliverables, deadline, net, rights, "Next: 2/3 funding is added when [creator] confirms" |
| Now | 1 | BRD-07 / BRD-13 | "Select for [campaign]" | Checks JOB-001 | Selection dialog: deliverables, deadline, net, rights, the creator's usage-rights fee to accept (BR-15), "Next: 2/3 funding is added when [creator] confirms" |

| Version | Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|---|
| Before | 3 | Creator confirms (J-C05) |  | N-PAY-02 to payer | Payer: banner and button "Add 2/3 funding ([amount])" |
| Now | 3 | Creator confirms (J-C05) |  | N-PAY-02 to payer (shipping campaigns: after Dynamisia's shipping quote) | Payer: banner and button "Add 2/3 funding ([amount])" |

**Before:**

> **J-B09 Ship a product**

**Now:**

> **J-B09 Product shipping (handled by Dynamisia)**

| Version | Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|---|
| Before | 3a | BRD-11 | "Approve" (all or selected assets) → dialog "Approving doesn't move money" → Confirm | Job Approved (or partly approved); assets added to Assets; N-CRT-11; N-PAY-04 | Header next action becomes "Add final 1/3 and release" (payer) |
| Now | 3a | BRD-11 | "Approve" (all or selected assets) → dialog "Approving releases [net] to [creator] now" → Confirm (enabled only when 3/3 is funded) | Job Approved and released; assets added to Assets; N-CRT-11 + N-CRT-13 | Payments shows Released; campaign moves to Payment released, then Completed |

| Version | Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|---|
| Before | Alt | No decision in 5 days | N-BRD-05 at 48 h and 24 h; N-STF-05 at end | Operations follows up (no auto-approval) |  |
| Now | Alt | No decision in 72 hours | N-BRD-05 at 48 h and 24 h; N-STF-05 at end | Operations follows up (no auto-approval) |  |

**Before:**

> **J-B11 Fund the final 1/3 and release**

**Now:**

> **J-B11 Fund the final 1/3 (before approval)**

| Version | Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|---|
| Before | 3 | BRD-20 | Enters carrier and tracking; "Mark as shipped" | N-CRT-21 | Row "Shipped" |
| Now | 3 | BRD-20 | Sees carrier and tracking once Dynamisia ships | N-BRD-19, N-CRT-21 | Row "Shipped"; no address shown |

| Version | Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|---|
| Before | 4 | Creator marks received | N-BRD-14 | Row "Received"; deadline from receipt if that setting is on |  |
| Now | 4 | BRD-20 | Creator or Dynamisia marks received | N-BRD-19 (delivered), N-CRT-26 | Row "Received"; deadline from receipt if that setting is on |

| Version | Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|---|
| Before | 1 | Email N-PAY-04 / BRD-09 | Payer clicks "Add the final 1/3 and release" |  | Dialog with two confirmations: "Add the final 1/3 ([amount])" then "Release [net] to [creator]" |
| Now | 1 | Email N-PAY-04 / BRD-09 | Payer clicks "Add the final 1/3" |  | Dialog "Add the final 1/3 ([amount])", with any add-on usage-rights fee and shipping adjustment lines |

| Version | Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|---|
| Before | 2 | Dialog / Stripe | Pays 3/3 | Milestone 3 funded; job Ready for release | Second confirmation active |
| Now | 2 | Dialog / Stripe | Pays 3/3 | Milestone 3 funded | Approve button unlocked for reviewers |

| Version | Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|---|
| Before | 3 | Dialog | Confirms release | Transfer (Stripe) or manual payout queue (11.5a); job Paid when transfer succeeds; N-CRT-13; invoices N-PAY-09 | BRD-09 shows Released; campaign moves to Payment released, then Completed |
| Now | 3 | BRD-11 | An allowed brand role approves | Release created at once: Stripe transfer or manual payout queue (11.5a); job Paid when the transfer succeeds; N-CRT-11 + N-CRT-13; invoices N-PAY-09 | BRD-09 shows Released; campaign moves to Payment released, then Completed |

| Version | Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|---|
| Before | Alt |  | Job on hold or disputed | Release disabled "Payment is on hold while Dynamisia reviews this" |  |
| Now | Alt |  | Job on hold or disputed | Funding and approval disabled "Payment is on hold while Dynamisia reviews this" |  |

**Removed**

| Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|
| 1 | BRD-01 Needs you / BRD-20 | "Ship product to [creator]" |  | BRD-20 row |
| 2 | BRD-20 | "Show address" | Reveals address, logs it | Address visible |

---

### 24.5.4 Agency journeys

**Changed**

**Before:**

> **J-A03 Agency payer funds and releases**: same as J-B04 step 10, J-B08 step 4 and J-B11, started from AGY-03 Agency billing ("Needs funding" and "Ready for release" lists) or from the email; the money dialog names the agency as payer.

**Now:**

> **J-A03 Agency payer funds**: same as J-B04 step 10, J-B08 step 4 and J-B11, started from AGY-03 Agency billing ("Needs funding" and "Final 1/3 needed" lists) or from the email; the money dialog names the agency as payer.

---

### 24.5.5 Creator journeys

**Changed**

| Version | Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|---|
| Before | 3 | Payer funds | N-CRT-07 | CRT-05 header "In production · due [date]", next action "Upload delivery" |  |
| Now | 3 |  | Payer funds 2/3 | N-CRT-07 | CRT-05 header "In production · due [date]", next action "Upload delivery" |

| Version | Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|---|
| Before | 1 |  | Brand approves | N-CRT-11 | CRT-05 "Approved. Waiting for the brand to add the final 1/3 and release." Milestones ribbon shows each state (PAY-036) |
| Now | 1 |  | Brand approves (3/3 already funded) | N-CRT-11 + N-CRT-13 | CRT-05 "Approved and paid". Milestones ribbon shows Released (PAY-036) |

| Version | Step | Screen | Person does | System does | Sees next |
|---|---|---|---|---|---|
| Before | 2 |  | Payer releases | N-CRT-13 | Wallet: Stripe path "Released, on its way" then N-CRT-15 "Paid out" with bank date; Bank path "Ready for manual payout" then N-CRT-23 "Sent" with reference |
| Now | 2 |  | Transfer or manual payout | N-CRT-15 / N-CRT-23 | Wallet: Stripe path "Released, on its way" then N-CRT-15 "Paid out" with bank date; Bank path "Ready for manual payout" then N-CRT-23 "Sent" with reference |

---

### 24.5.7 Staff journeys

**Changed**

**Before:**

> **J-S09 Watch delivery risks**: STF-01 risk queues → STF-02 filtered by flag (Funding overdue, Review overdue, Overdue delivery, Release overdue, No applicants) → open campaign → message, extend deadline, nudge payer, or internal note → flag clears when the condition ends.

**Now:**

> **J-S09 Watch delivery risks**: STF-01 risk queues → STF-02 filtered by flag (Funding overdue, Review overdue, Overdue delivery, Final 1/3 overdue, No applicants) → open campaign → message, extend deadline, nudge payer, or internal note → flag clears when the condition ends.

---

### 25.4 Status colour families

**Changed**

| Version | Family | Statuses |
|---|---|---|
| Before | Gold (waiting) | Awaiting payment, Awaiting confirmation, Funding requested, Submitted for review, Pending review, Ready for release |
| Now | Gold (waiting) | Awaiting payment, Awaiting confirmation, Funding requested, Submitted for review, Pending review, Pending Dynamisia review, Approved, payment on its way |

---

### 25.6 Copy rules (all product text, emails, help content, AI output)

**Changed**

| Version | Rule | Detail |
|---|---|---|
| Before | CPY-001 | Plain, confident, helpful English. Short sentences. Second person ("you"). |
| Now | CPY-001 | Plain, confident, helpful language (English source text; translations follow the same rules, LNG-001). Short sentences. Second person ("you"). |

| Version | Rule | Detail |
|---|---|---|
| Before | CPY-004 | Never say escrow; use "protected milestone funding", "payment held pending approval", "ready for release". Show funding as cumulative 1/3, 2/3, 3/3. |
| Now | CPY-004 | Never say escrow; use "protected milestone funding", "payment held pending approval", "released on approval". Show funding as cumulative 1/3, 2/3, 3/3. |

---

### 25.8 Editable product text (v1.8)

*New section in v2.0 (full text).*

Every word in the product can be changed by Dynamisia without a developer.

| ID | Requirement |
|---|---|
| CPY-020 | **No hard-coded text.** Every piece of customer-facing text (screens, buttons, labels, hints, empty states, errors, emails, in-app notifications, Dyna system messages, status names, option lists, help article titles) is stored as a **text key** with one value per language, for example `wizard.step5.budget.hint`. The app reads the published value at runtime. Legal pages (terms, privacy) are versioned documents with acceptance tracking and are edited the same way, with a stricter publish step. |
| CPY-021 | **Content editor** (staff console, Back Office B.3.23): search by text, key or screen; see where a text appears (screen preview); edit; preview in context on desktop and mobile; save as draft; publish. Every publish creates a version that can be rolled back in one click. |
| CPY-022 | **Keywords and glossary**: product terms (for example "Dyna", "Dyna Stars", "protected milestone funding", "80%+ Fit", "Dynamisia Guide") are glossary entries. Renaming a term previews every text that uses it, in every language, and replaces them in one release after confirmation (Super admin). Forbidden words (escrow, simple) and em dashes are blocked by the editor (CPY-002 to CPY-004). |
| CPY-023 | **Placeholders are protected**: values such as `{creator_short_name}` or `{amount}` can't be deleted or renamed in a translation; the editor refuses to publish a text with missing or unknown placeholders, or one longer than the space its screen allows. |
| CPY-024 | **Languages**: each text shows its status per language (missing, AI draft, checked). "Draft with Dyna" fills missing languages from the English source (LNG-005); staff check and publish. |
| CPY-025 | **Who can change text**: Operations and Super admin edit and publish; Support can suggest changes; glossary renames and legal pages: Super admin only. Every change is in the audit log and Super admins are notified (N-STF-19). |
| CPY-026 | **Safe changes**: texts that state money, rights or legal terms (fee breakdowns, rights summaries, funding explainers, terms) are marked "sensitive" and need a second staff member to approve before publishing. Published changes reach users within 5 minutes; emails already sent are not changed. |

---

### 26.1 Privacy by design

**Changed**

| Version | ID | Requirement |
|---|---|---|
| Before | PRV-006 | Private creator data (P fields) visible only to the creator and staff with need; shipping addresses only to the job's brand roles during fulfilment (JOB-008). Brands never see creator contact details, legal surnames, socials or demographic data (except filter matches the creator opted into, without showing the values). |
| Now | PRV-006 | Private creator data (P fields) visible only to the creator and staff with need; shipping addresses only to Dynamisia staff during fulfilment, by logged reveal (BR-16, JOB-008). Brands never see creator contact details, legal surnames, socials or demographic data (except filter matches the creator opted into, without showing the values). |

---

### 26.3 Security behaviour users experience

**Changed**

**Before:**

> Two-step verification rules (ACC-013); lockouts (ACC-011); new-device emails (N-ACC-07); signed, expiring download links; malware scanning on every upload; role checks enforced on the server for every read and write (the interface hiding a button is never the protection); rate limits on sign-up, login, messaging, applications, AI; encryption in transit (TLS) and at rest; field-level encryption for addresses, phone numbers, 2FA secrets and original message bodies; no card data stored (Stripe only). Staff access follows least privilege and every staff read of private data is logged.

**Now:**

> Two-step verification rules (ACC-013); lockouts (ACC-011); new-device emails (N-ACC-07); signed, expiring download links; malware scanning on every upload; role checks enforced on the server for every read and write (the interface hiding a button is never the protection); rate limits on sign-up, login, messaging, applications, AI; encryption in transit (TLS) and at rest; column-level encryption for every column classed sensitive or secret in Part 22 (addresses, phone numbers, bank details, original message bodies, tokens); passwords and two-step secrets are held by Firebase Identity Platform, never in the Dynamisia database; no card data stored (Stripe only). Staff access follows least privilege and every staff read of private data is logged.

---

### 27.2 Product event tracking (minimum events)

**Changed**

**Before:**

> sign_up_started, sign_up_completed, email_verified, onboarding_completed (brand, creator), qualifier_started, qualifier_suggest, qualifier_handoff, wizard_step_viewed (step), dyna_brief_drafted, dyna_section_redrafted, campaign_published, funding_started, funding_succeeded, opportunity_viewed, application_submitted, invitation_sent, creator_selected, creator_confirmed, submission_uploaded, revision_requested, content_approved, payment_released, dispute_opened, ticket_created, help_article_viewed, academy_lesson_done, challenge_submitted, community_post_created, shop_purchase. Each event carries role, workspace or creator ID (pseudonymized in the analytics tool), campaign ID where relevant, device type. No personal content in events.

**Now:**

> sign_up_started, sign_up_completed, email_verified, onboarding_completed (brand, creator), qualifier_started, qualifier_suggest, qualifier_handoff, wizard_step_viewed (step), dyna_brief_drafted, dyna_section_redrafted, campaign_published, funding_started, funding_succeeded, opportunity_viewed, application_submitted, invitation_sent, creator_selected, creator_confirmed, submission_uploaded, revision_requested, content_approved, payment_released, dispute_opened, ticket_created, help_article_viewed, academy_lesson_done, challenge_submitted, community_post_created, shop_purchase, asset_publication_added, results_added, results_imported, results_shared, stats_viewed. Each event carries role, workspace or creator ID (pseudonymized in the analytics tool), campaign ID where relevant, device type. No personal content in events.

---

### 27.4 Metric catalogue

*New section in v2.0 (full text).*

The staff Analytics explorer (Back Office B.6.3) reads 510 metric definitions in 11 domains, loaded as data from the master seed file `docs/dynamisia_metric_catalogue_510.xlsx` (DEC-37). Every KPI in 27.1 is in the catalogue with the same definition, and each metric has one database view (`v_kpi_<key>`; `v_kpi_active_campaigns` aliases `v_active_campaigns`). 382 metrics are live in the pilot, 108 after the pilot and 20 when their feature exists.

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

---

### 27.5 Metrics brands and creators see

*New section in v2.0 (full text).*

The catalogue is for Dynamisia staff. Brands and creators see their own version of these metrics, computed with the same definitions and limited to their own data (DEC-38):

| Who | Where | Metrics |
|---|---|---|
| Brand (Owners, Managers; Reviewers and Viewers read) | Insights (6.5), campaign Results tab (BRD-31), Assets chips, Goals (6.3.3) | 27 metrics (26 live in pilot; ROAS `M-406` is after pilot / `draft` in the master catalogue): approved assets, content ready to use, assets awaiting review, brief completion rate, first-version approval rate, revision rate, on-time delivery, average turnaround, invitation acceptance, assets downloaded, rights ending and expired; content results: published assets, publications, views, hook rate, completion rate, watch time, engagement rate, shares and saves per 1,000 views, paid CTR, CPM, cost per click, CPA, ROAS; GMV of their own campaigns |
| Creator | My stats (16.7) | 21 metrics: jobs completed, approval, first-version approval, revision and on-time rates, real average turnaround, applications and selection rate, invitation acceptance, profile views by brands, times shortlisted, earnings released and on the way, usage-rights fees; content results the brand shares: views, hook rate, completion rate, watch time, engagement, shares and saves per 1,000 views (ad results only when shared) |

The catalogue column "Also shown to customers" marks these metrics.

---

### 27.6 Founders' daily pilot review

*New section in v2.0 (full text).*

During the pilot the founders review 50 catalogue metrics every day, in 8 groups (brands, creators, matching, production, quality, content performance, money, trust and support), on the staff Overview "Today" tab, with a daily review log and a 07:30 digest (N-STF-25). Details: Back Office B.6.4.

---

### 28. End-to-end acceptance scenarios

**Added**

**E2E-24 Content results and daily review**: Loopwise publishes Ana's approved video as a TikTok organic post and as a Meta paid ad. Then: a Meta paid ad on a video whose rights are organic only is refused with the extension link (RES-001); with paid social rights it saves. At day 7 Laura gets N-BRD-20, adds organic results (views 12,400; likes 410; comments 38; shares 55; saves 21; 3-second views 7,800) and imports the Meta CSV (impressions 20,000; clicks 300; spend EUR 150.00; conversions 12). Then the Results tab shows engagement rate 4.2%, hook rate 62.9%, CTR 1.5%, CPM EUR 7.50, cost per click EUR 0.50, CPA EUR 12.50; Ana gets N-CRT-28 and sees the organic results only in My stats; the next morning the founders' Today tab shows the publication in "Results reporting rate (7 days)" and both medians, and the 07:30 digest arrives (N-STF-25).

**Changed**

**Before:**

> **E2E-01 Brand happy path (one creator, EUR 300)**
> 1. Laura signs up as a brand, verifies email, completes onboarding (Loopwise, SaaS, EUR). Then she lands on the dashboard with the profile and goals cards; welcome email received.
> 2. She completes the brand profile (website, LinkedIn, description, difference, tone, guidelines, logo). Then the profile card disappears (7 of 7).
> 3. She adds a SMART objective "Grow trial sign-ups from paid social" (KPI trial sign-ups, 400 → 800, deadline in 90 days) and an initiative "Hook-testing pack". Then the objective shows 5 SMART badges and "No data yet".
> 4. She clicks "Create campaign" on the initiative. Then the wizard opens on step 2 prefilled with objective "Hook variations for paid ads".
> 5. She completes steps, drafts the brief with Dyna, edits two hooks, sets budget 300, 1 creator, paid social 12 months, 1 revision. Then step 5 shows You pay EUR 320, creator receives EUR 255.
> 6. She publishes and pays 1/3. Then she pays EUR 120 (100 + 20 fee); campaign Open for applications; receipt email; Activity shows "Published" and "1/3 funded".
> 7. Creator Ana (approved, payouts active, Portuguese and English) sees the opportunity with "You receive EUR 255 after the 15% commission", applies with a proposal. Then Laura gets N-BRD-01.
> 8. Laura selects Ana. Ana confirms within 72 h. Then Laura is asked to fund 2/3, pays EUR 100, Ana sees "You're cleared to start", status In production.
> 9. Ana uploads two final videos and raw clips, maps assets, ticks confirmations, submits. Then Laura gets N-BRD-04; status Submitted for review.
> 10. Laura comments at 0:03 "Hook too slow" and requests a revision. Then the counter shows 1 of 1 used; Ana gets N-CRT-12 with the timestamped comment.
> 11. Ana submits v2. Laura approves. Then approval dialog states it doesn't move money; Ana gets N-CRT-11; Laura gets N-PAY-04.
> 12. Laura funds the final 1/3 (EUR 100) and releases. Then Ana's wallet shows EUR 255 released; Stripe transfer created; invoice available; campaign Payment released then Completed; assets appear in Assets with "Paid social · 12 months".

**Now:**

> **E2E-01 Brand happy path (one creator, EUR 300)**
> 1. Laura signs up as a brand, verifies email, completes onboarding (Loopwise, SaaS, EUR). Then she lands on the dashboard with the profile and goals cards; welcome email received.
> 2. She completes the brand profile (website, LinkedIn, description, difference, tone, guidelines, logo). Then the profile card disappears (7 of 7).
> 3. She adds a SMART objective "Grow trial sign-ups from paid social" (KPI trial sign-ups, 400 → 800, deadline in 90 days) and an initiative "Hook-testing pack". Then the objective shows 5 SMART badges and "No data yet".
> 4. She clicks "Create campaign" on the initiative. Then the wizard opens on step 2 prefilled with objective "Hook variations for paid ads".
> 5. She completes steps, drafts the brief with Dyna, edits two hooks, sets budget 300, 1 creator, paid social 12 months, 1 revision. Then step 5 shows You pay EUR 320, creator receives EUR 255.
> 6. She publishes and pays 1/3. Then she pays EUR 120 (100 + 20 fee); campaign Open for applications; receipt email; Activity shows "Published" and "1/3 funded".
> 7. Creator Ana (approved, payouts active, Portuguese and English) sees the opportunity with "You receive EUR 255 after the 15% commission", applies with a proposal. Then Laura gets N-BRD-01.
> 8. Laura selects Ana. Ana confirms within 72 h. Then Laura is asked to fund 2/3, pays EUR 100, Ana sees "You're cleared to start", status In production.
> 9. Ana uploads two final videos and raw clips, maps assets, ticks confirmations, submits. Then Laura gets N-BRD-04 and, as payer, N-PAY-04 (add the final 1/3); status Submitted for review.
> 10. Laura comments at 0:03 "Hook too slow" and requests a revision. Then the counter shows 1 of 1 used; Ana gets N-CRT-12 with the timestamped comment.
> 11. Ana submits v2. Laura funds the final 1/3 (EUR 100). Then the Approve button unlocks.
> 12. Laura approves; the dialog states approving releases EUR 255 to Ana now. Then Ana gets "Approved and paid" (N-CRT-11 + N-CRT-13); Ana's wallet shows EUR 255 released; Stripe transfer created; invoice available; campaign Payment released then Completed; assets appear in Assets with "Paid social · 12 months".

**Before:**

> **E2E-03 Agency-paid campaign**: an agency member creates a campaign in a client workspace. Then payer = agency; only the agency payer can fund and release; the brand's Billing excludes it with a note; revoking the agency later leaves the campaign and amounts owed intact.

**Now:**

> **E2E-03 Agency-paid campaign**: an agency member creates a campaign in a client workspace. Then payer = agency; only the agency payer can fund; the brand's Billing excludes it with a note; revoking the agency later leaves the campaign and amounts owed intact.

**Before:**

> **E2E-10 Manual bank payout**: a creator in a country Stripe doesn't support saves bank details; Finance verifies them; the creator is selected, confirms, delivers; the brand approves, funds 3/3 and releases. Then the job appears in the Manual payouts queue; an admin records the transfer with reference and proof (a second admin confirms above 1,000); the creator sees "Sent", then presses "I received it". Before release, no manual payout can be created; Operations and Support can't see the bank details.

**Now:**

> **E2E-10 Manual bank payout**: a creator in a country Stripe doesn't support saves bank details; Finance verifies them; the creator is selected, confirms, delivers; the brand funds 3/3 and approves (which releases it). Then the job appears in the Manual payouts queue; an admin records the transfer with reference and proof (a second admin confirms above 1,000); the creator sees "Sent", then presses "I received it". Before release, no manual payout can be created; Operations and Support can't see the bank details.

**Before:**

> **E2E-12 Recurring campaign**: monthly, 3 cycles. Then each cycle needs its own 1/3 funding (reminder 3 days before), approving cycle 1 doesn't approve cycle 2, nothing is charged automatically.

**Now:**

> **E2E-12 Recurring campaign**: monthly, 3 cycles. Then cycle 1 follows the normal flow (1/3 at publishing, 2/3 once the creator confirms, 3/3 when the creator submits, before approval); for cycles 2 and 3 the payer is asked 3 days before each cycle starts (N-PAY-06) to fund 2/3 in one payment, and the final 1/3 when that cycle's creator submits, before approval (CYC-004); the brand fee is charged once; an unfunded cycle is skipped after its start date + 3 days (CYC-006); approving cycle 1 doesn't approve cycle 2; nothing is charged automatically.

**Before:**

> **E2E-14 Permissions**: a Content Reviewer opens a campaign URL they aren't assigned to. Then they see the access denied state and the server returns no data. A Viewer tries to download an unshared asset: denied. A Manager tries to release: the action isn't available and the server rejects a crafted request.

**Now:**

> **E2E-14 Permissions**: a Content Reviewer opens a campaign URL they aren't assigned to. Then they see the access denied state and the server returns no data. A Viewer tries to download an unshared asset: denied. A Manager tries to fund a milestone: the action isn't available and the server rejects a crafted request. A Reviewer tries to approve before 3/3 is funded: the button is locked and the server rejects it.

**Before:**

> **E2E-16 Support SLA**: a creator opens a Payment ticket on a Sunday at 23:00. Then the confirmation shows a due time 24 h later in their time zone, the on-duty person sees it, and the first public reply stops the timer.

**Now:**

> **E2E-16 Support SLA**: a creator opens a Payment ticket on a Sunday at 23:00. Then the confirmation shows a due time 24 h later in their time zone, the Support team sees it, and the first public reply stops the timer.

---

### 29.1 Founder decisions (confirmed 19 November 2026)

**Added**

| ID | Was | Decision |
|---|---|---|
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
| DEC-29 | Founder, 21 Nov 2026 | Pilot matching is manual: staff approve every application and invitation; matches show "80%+ Fit" (BR-18). |
| DEC-30 | Founder, 22 Nov 2026 | Users choose their interface language from the live languages; Dyna drafts translations; English is the pilot language; "Translate" buttons let brands and creators work across languages (LNG-001, LNG-004, LNG-005). |
| DEC-31 | Founder, 22 Nov 2026 | Usage rights are the creator's own terms (rights offered, longest term, fee); shown in full at the match; no commission on the usage-rights fee (BR-15). |
| DEC-32 | Founder, 22 Nov 2026 | The brand always pays the real shipping cost (BR-16). |
| DEC-33 | Founder, 22 Nov 2026 | Exchange rates for display are live market rates (CUR-004). |
| DEC-34 | Founder, 22 Nov 2026 | The payments lawyer is brought in once the pilot has produced more data; managed funds stay off until then (OPEN-09, 11.12). |
| DEC-35 | Founder, 22 Nov 2026 | All product text is editable by Dynamisia from the staff console, per language, with versions and a keyword glossary (25.8). |
| DEC-36 | Founder, 22 Nov 2026 | The staff defaults are confirmed (Back Office FD-21): only a Super admin can ban (Trust and Safety proposes); Support never sees creators' private socials; staff approve a pending creator's profile before their application (CRA-004); pay-per-campaign recurring delivery is capped at 10 cycles (CYC-001, MGF-003); staff sessions last 8 hours with 45 minutes idle; both founders are Super admins; creators see when the Dynamisia team accessed their private details (Account and data export, PRV-004); suspected-minor block entries are kept until 18 plus 1 year, or 5 years if unknown. Privacy-notice wording goes to the lawyer with OPEN-09. |
| DEC-37 | Founder, 22 Nov 2026 | The 510-metric catalogue is built and loaded now (P1 explorer; seeded in P0 for the 50 daily review metrics), not later (27.4; Back Office FD-22, master seed file `docs/dynamisia_metric_catalogue_510.xlsx`). |
| DEC-38 | Founder, 22 Nov 2026 | Metrics for everyone: brands record where approved videos are published and add their social and ad results (typed or CSV; platform connections later), with checkpoints at 7 and 30 days, required by the pilot terms but never a payment condition (12.3); creators see their own work record and the results brands share (16.7); the founders review 50 pilot metrics daily in the staff console until the pilot ends (27.6, Back Office FD-23). |

**Changed**

| Version | ID | Was | Decision |
|---|---|---|---|
| Before | DEC-02 | OPEN-02 | The interface is English only at launch. Campaign content can be in any language. |
| Now | DEC-02 | OPEN-02 | Superseded in v1.7 (DEC-24): the interface follows each user's language; English live at launch, other languages per OPEN-BKO-18. Campaign content can be in any language. |

| Version | ID | Was | Decision |
|---|---|---|---|
| Before | DEC-06 | OPEN-10 | Nothing is released to the creator before the deliverables are approved. Creators can see the state of each milestone at every step. |
| Now | DEC-06 | OPEN-10 | Nothing is released to the creator before the deliverables are approved; approval itself releases the payment (DEC-16). Creators can see the state of each milestone at every step. |

| Version | ID | Was | Decision |
|---|---|---|---|
| Before | DEC-07 | OPEN-03 | Creators in countries Stripe doesn't support can be paid manually by bank transfer, only after the job is done (approved, 3/3 funded, released), and only by an admin staff member (Finance or Super admin), with proof recorded (11.5a). |
| Now | DEC-07 | OPEN-03 | Creators in countries Stripe doesn't support can be paid manually by bank transfer, only after the job is done (approved with 3/3 funded, which releases it), and only by an admin staff member (Finance or Super admin), with proof recorded (11.5a). |

---

### D. Prototype map

**Added**

| Prototype route | Spec screen |
|---|---|
| #/admin/* | STF-01 to STF-21 and the other Back Office views (Back Office B.2.2) |

**Changed**

| Version | Prototype route | Spec screen |
|---|---|---|
| Before | #/b/c/:id (tabs) | BRD-05 to BRD-10 |
| Now | #/b/c/:id (tabs) | BRD-05 to BRD-10, BRD-31 |

| Version | Prototype route | Spec screen |
|---|---|---|
| Before | #/b/messages, #/b/calendar, #/b/assets, #/b/fulfilment | BRD-17 to BRD-20 |
| Now | #/b/messages, #/b/calendar, #/b/assets, #/b/shipping | BRD-17 to BRD-20 |

**Removed**

| Prototype route | Spec screen |
|---|---|
| #/a/* | STF-01 to STF-21 |

---

*End of changes document.*
