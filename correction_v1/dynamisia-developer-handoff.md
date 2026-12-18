# Dynamisia: developer handoff (2 December 2026)

## What you're getting

| # | File | What it is | Use it for |
|---|---|---|---|
| 1 | `dynamisia-changes-and-dev-vs-test.md` | **Start here.** Every change since spec v2.0 / Back Office v2.6, and what dev does today vs test vs the final spec, screen by screen, with the 8 blockers first | Your work list |
| 2 | `dynamisia-product-spec_v2.1.md` | Full final product spec (customer app: public site, brand, agency, creator) | The rules for every customer screen |
| 3 | `dynamisia_back_office_spec_v2.7.md` | Full final staff console spec (`/admin/*`) | The rules for every staff screen |
| 4 | `dynamisia_metric_groups_530.csv` | All 530 metrics with their group, colour, sub-group and chart | Building the staff analytics dashboards |
| 5 | test.dynamisia.com | The approved mockup | **The visual reference**: layout, icons, logo, colours, cards, wording |

Test accounts for dev and test are shared with you separately (not in these files).

**Don't use:** the old product spec files (v1.4 and v2.0), Back Office v2.1 to v2.6, or `dynamisia-final-preview.html` (it is not in test's design).

## How to read them

1. **Which source wins:** Laura's decisions (D-01 to D-65), then product spec v2.1 and Back Office v2.7, then test, then today's dev.
2. **Build each screen like test, then apply the rules.** Where a rule says "exactly like test", copy test. Where test is wrong (for example the Wallet commission on usage rights), the changes file says so.
3. **Every decision has an ID** (D-xx in the product spec section 0.11, FD-xx in the Back Office). Use them in tickets and pull requests.
4. **Rules marked (v2.1) or (v2.7)** in the specs are the new ones.

## Build order

1. **Blockers B1 to B8** (changes file 6.1): unapproved creators shown to brands, agency seeing brand invoices, pre-ticked Terms and 18+, no email verification or onboarding, log-out impossible, wrong routing, dev password on the log-in page, message masking and threads.
2. **Design pass:** load Plus Jakarta Sans everywhere (self-hosted), test's icons, bridge logo, status colours, creator peach and pink, phone bottom dock, microphone on text boxes, show/hide on passwords, "Coming soon" badge.
3. **Accounts:** verification, onboarding for every role, Google and LinkedIn sign-in, reset password, accept invitation.
4. **Creator core loop:** Opportunities → Accept → job page → upload → Wallet. No fit score anywhere (D-59).
5. **Brand core loop:** wizard with real Dyna (15 sections) → campaign → review and approval (final 1/3, then Approve and release).
6. **Staff console:** campaign review before going live, Matching board with requirements, creators, deliverables, ledger, payouts, messages, support, usage and engagement, Today, the 11 metric groups with charts.
7. **Everything else**, then the end-to-end test below.

## Done means

- Every decision ID in the changes file is built and can be checked on dev.
- The end-to-end journey works on dev with test accounts: brand publishes and funds 1/3 → staff accept the campaign → staff match a creator who meets every must-have → brand selects → creator confirms → brand adds 2/3 → Dynamisia ships → creator uploads → brand adds the final 1/3 and approves → creator is paid (€182.28 example in the Wallet) → ledger shows 0 discrepancies → the Today page and metric groups show it.
- No placeholder, prototype or developer text on any screen.

## Still open (build the default, it can change later)

| # | Question | Default |
|---|---|---|
| Q-01 | Date format on cards | "Fri 5 Dec" |
| Q-04 | Fade past deadlines? | Only completed items fade |
| Q-07 | Landing page buttons | App entry next to pilot and waitlist forms |
| Q-08 | Who pays the "Pay out now" fee | Dynamisia |
| Q-09 | One-click Accept through the staff check? | Yes |
