/**
 * Brand & Agency workspace parity copy constants matching test.dynamisia.com,
 * Laura's product decisions (D-01..D-67, B1..B8), and corrections_v3 (2026-12-04).
 *
 * Hygiene guarantees:
 * - Zero em-dashes (U+2014)
 * - Zero banned terms (CPY-002..004, BR-02)
 * - Zero raw internal tokens or raw milestone arrow text (D-66)
 */

export const BRAND_COPY = {
  // Dashboard header & actions
  launchCampaign: 'Launch a campaign',
  launchFirstCampaign: 'Launch your first campaign',
  oneThingNeedsYou: '1 thing needs you today.',
  allCaughtUp: 'You are all caught up.',
  openBrandProfile: 'Open brand profile',
  goalsAndKpis: 'Goals, KPIs & Budgets',
  profileCardSub: 'Creators and Dyna use it in every brief.',
  businessResultsNote: 'Business results are shared by your team, not measured by Dynamisia.',
  remainingOf: 'remaining of',
  overOf: 'over',
  ofWord: 'of',
  byWord: 'by',
  doneWord: 'done',
  fundedWord: 'funded',
  seeAll: 'See all',
  viewAll: 'View all',
  weekView: 'Week view',
  noDeadlinesTwoWeeks: 'No deadlines in the next two weeks.',
  nothingThisWeek: 'Nothing scheduled this week.',
  noMessagesYet: 'No messages yet.',
  noActiveCampaigns: 'No active campaigns.',
  newTag: 'New',
  activeCampaignsQuickLinks: 'Jump to active campaign',

  // First-time onboarding empty states (Section 11)
  onbEmptyTitle: 'Get your brand workspace ready',
  onbEmptyBody:
    'Set up your brand context in DynaBrain, link your social handles, or launch your first campaign in 2 minutes.',
  ctaSetupBrandDynaBrain: 'Set up your Brand Profile & DynaBrain',
  ctaAddSocialHandles: 'Add social handles',
  ctaLaunchInTwoMin: 'Launch your campaign in 2 minutes',
  emptySavedCreatorsBody:
    'Bookmark approved creators you want to invite to upcoming briefs, or finish your Brand Profile so Dynamisia can match you.',
  emptyInsightsBody:
    'Approve your first video deliverable and add your brand social handles to track per-video views, 3-second hook rate, and engagement.',

  // Profile completion checklist
  checkWebsite: 'Company website added',
  checkTone: 'Tone of voice defined',
  checkDiff: 'Key differentiator written',
  checkGuidelines: 'Creator filming guidelines added',
  checkPositioning: 'Brand description or positioning added',

  // Campaign card & list
  campaignsSub: 'Every campaign with its status, deadline, protected funding stage, and next step.',
  dueLabel: 'Due',
  perCreatorUnit: 'creator',
  creatorSingular: 'creator',
  creatorPlural: 'creators',
  recurringLabel: 'Recurring',
  colCampaign: 'Campaign',
  colStage: 'Stage',
  colFunded: 'Funded',
  colNext: 'Next',
  filterDue: 'Due',
  filterRecurring: 'Recurring',
  matchedWithPrefix: 'Matched with',
  fitSuffix: 'Fit',
  matchingSlaBanner: 'Matched creators arrive within 24-48 hours after campaign publication.',
  matchingSlaDuePrefix: 'Matching SLA window:',

  // Next-action prompts
  nextPublishDraft: 'Review draft and publish (1st of three equal payments)',
  nextReviewCut: 'Review submitted deliverable',
  nextFundM2: 'Fund 2nd of three equal payments to unlock production',
  nextSelectCreator: 'Review creator applications',
  nextWaitingReview: 'Dynamisia team is reviewing your brief',
  nextFindCreators: 'Find or invite approved creators',
  nextCompleted: 'Campaign approved and paid out',
  nextWaitingRevision: 'Waiting on creator revision cut',
  nextInProduction: 'Creator filming deliverables',

  // Applications table (5-column Test parity)
  colCampaignApp: 'Campaign',
  colFitPct: 'Fit %',
  colProposal: 'Proposal',
  colStatusActions: 'Status',
  shortlistTooltip: 'Shortlist marks top candidates for comparison before locking in one creator',
  shortlistHelperNote:
    'Shortlist marks top candidates for comparison before locking in one creator. Selecting one creator locks the campaign slot and closes remaining applications.',
  singleCreatorLockedBadge: 'Creator booked',
  singleCreatorLockedNote: 'A creator is already locked for this campaign (1 creator per campaign).',
  alreadyInvitedBadge: 'Already invited',

  // Campaign Detail & Review
  statDeadline: 'Deadline',
  statProtectedFunding: 'Protected funding',
  statCreators: 'Creators',
  statBudgetPerCreator: 'Budget per creator',
  selectedCreatorsHeading: 'Selected creators',
  applicationsHeading: 'Applications',
  invitationsHeading: 'Invitations',
  colCreator: 'Creator',
  colSentBy: 'Sent by',
  colSentAt: 'Sent',
  sentByDynamisia: 'Dynamisia team',
  sentByYou: 'Your team',
  noApplicationsYet: 'No applications yet.',
  noInvitationsYet: 'No invitations sent yet.',
  noCreatorsSelectedTitle: 'No creator selected yet',
  noCreatorsSelectedBody: 'Invite approved creators or review incoming applications for this brief.',
  deliverablesHeading: 'Deliverables',
  requirementsHeading: 'Requirements',
  rightsSummaryHeading: 'Usage rights & licensing',
  revisionsIncludedSuffix: 'revision rounds covered',
  rightsTransferNote: 'Rights transfer once deliverables are approved and released.',
  deliveryTypeLabel: 'Delivery',
  languagesLabel: 'Languages',
  countriesLabel: 'Locations',
  worldwideLabel: 'Worldwide / remote',
  shippingLabel: 'Product shipping',
  shippingManagedYes: 'Dynamisia ships privately',
  shippingNotRequired: 'Digital delivery only',
  briefDisclaimer:
    'Dyna drafts are a starting point. Your team is responsible for verifying product claims, legal wording, and ad compliance before publishing.',
  noSubmissionsYet: 'No deliverables uploaded yet.',
  submissionVersionPrefix: 'Version',
  reviewDecisionTitle: 'Your decision',
  reviewApprovalExplain:
    'Clicking Approve & Unlock settles Milestone 3, unlocks the full master download, and releases protected funding right away to the creator balance.',
  reviewAlreadyApproved: 'This deliverable has been approved and settled.',
  reviewBackCampaign: 'Back to campaign',
  reviewHistoryTitle: 'Submission & revision history',
  reviewNoItemsYet: 'Click a timestamp below to anchor feedback to a specific moment.',
  removeLabel: 'Remove',

  // 2-3s Preview Paywall, Usage Agreement Audit Log & Creator Review (Sections 5 & 8)
  contentPendingHeading: 'Deliverables awaiting approval (watermarked preview)',
  contentApprovedHeading: 'Approved master assets & usage terms',
  colAsset: 'Asset',
  colUsageTerms: 'Usage Terms',
  colPerformance: 'Performance',
  colActions: 'Actions',
  downloadMasterBtn: 'Download master file',
  downloadUnlockedNote: 'Full unwatermarked master deliverable unlocked for download.',
  previewClipLabel: 'Watermarked preview trailer',
  watermarkOverlayLabel: 'DYNAMISIA PREVIEW',
  fullFileLockedNote:
    'Watermarked preview only. Full unwatermarked playback and master download unlock after admin approval and payment of the third milestone.',
  usageAgreementTitle: 'English Contract & Usage Agreement',
  contractAutoGenNote:
    'Canonical contract PDF is auto-generated in English when sent to staff/admin review. Finalized only after both Brand and Creator sign.',
  contractStatusExecuted: 'Executed / Finalized',
  contractStatusPendingDual: 'Pending dual signatures',
  contractStatusAutoGenerated: 'Auto-generated (English PDF)',
  contractStatusDraft: 'Generated on staff review submission',
  contractBrandSigned: 'Brand signed',
  contractBrandPending: 'Pending brand signature',
  contractCreatorSigned: 'Creator signed',
  contractCreatorPending: 'Pending creator signature',
  usageAgreementAuditPrefix: 'Audit timestamp:',
  usageAgreementRequireNote:
    'Accept the Campaign Usage & Licensing Agreement checkbox to enable Approve & Unlock.',
  ownerOnlyPayoutNote: 'Only the workspace Owner can approve payouts',
  reviewRatingLabel: 'Rating (1 to 5 stars)',
  reviewCommentLabel: 'Feedback for creator',
  phReviewComment: 'Share feedback on communication, pacing, and turnaround...',
  reviewSubmitBtn: 'Submit creator feedback',
  reviewSubmittedThanks: 'Creator feedback recorded. Thank you.',

  // Two-stage shipping (Sections 3 & 8)
  shipStatusAwaiting: 'Awaiting Shipment',
  shipStatusShipping: 'Shipping',
  shipStatusShipped: 'Shipped',
  shipStatusDelivered: 'Delivered',
  shipStage1Note:
    'Stage 1: share only a product store or reference link now. Shipping campaigns route to Dynamisia Admin review; pickup address, weight, and dimensions are requested in Stage 2 after you select a creator.',
  shipStage2Desc:
    'Your creator is booked. Enter pickup address, package weight, and dimensions so Dynamisia Logistics can calculate and post the delivery quote for Milestone 2.',
  shipDhlQuoteLabel: 'Dynamisia Shipping Quote',
  shipDhlQuotePending: 'Awaiting Dynamisia Shipping Quote',
  shipPickupSubmittedNote: 'Pickup specs submitted to Dynamisia Logistics for shipping quote.',
  shipProductRefLabel: 'Product store / reference link',
  shipIssueReported: 'Shipping status update',
  phPickupAddr: 'e.g. Rua Augusta 120, 1100-053 Lisbon, Portugal',
  phPackageDims: 'e.g. 22 x 16 x 8 cm',

  // Timeline labels
  tlStep1: 'Campaign commitment funded (1st of three equal payments)',
  tlStep2: 'Creator selected for brief',
  tlStep3: 'Creator confirmation funded (2nd of three equal payments)',
  tlStep4: 'Deliverable submitted for review',
  tlStep5: 'Deliverables approved & final payment settled',
  tlStep6: 'Paid out to creator wallet',

  // Find Creators & Exact Filter Sidebar (Section 7)
  searchLabel: 'Search',
  searchPlaceholder: 'Name, niche, country, format',
  matchCampaignLabel: 'Invite to campaign',
  noCampaignSelected: 'Choose a campaign',
  whyFitHeading: 'Why they fit',
  fromProfileInfo: 'from profile details',
  fromLabel: 'From',
  turnaroundLabel: 'turnaround',
  availableNow: 'Available now',
  availabilityBusy: 'Limited availability',
  availabilityAll: 'Any availability',
  portfolioSamplesHeading: 'Portfolio samples',
  noPortfolioYet: 'No public portfolio samples uploaded yet.',
  creatorDetailsHeading: 'Creator details',
  nichesLabel: 'Niches',
  formatsLabel: 'Formats',
  capabilitiesLabel: 'Capabilities',
  skillLevelLabel: 'Skill level',
  availabilityLabel: 'Availability',
  rightsModeLabel: 'Default rights pricing',
  rightsZeroFeeNote: 'Creators keep 100% of usage-rights fees (0% Dynamisia commission).',
  inviteCardHeading: 'Invite to a campaign',
  inviteNoCampaigns: 'Create an active campaign first to invite this creator directly.',
  profilePrivacyNote:
    'Creator home addresses, contact details, and personal socials stay private with Dynamisia.',
  fitSpeaksPrefix: 'Speaks',
  fitNichePrefix: 'Niche:',
  fitFormatsPrefix: 'Formats:',
  fitTurnaroundPrefix: 'Typical turnaround:',
  fitDaysUnit: 'days',
  fitPortfolioUnit: 'portfolio sample(s)',
  filterPrimaryLang: 'Primary Language',
  filterNicheCategory: 'Niche / Category',
  filterEquipment: 'Equipment',
  filterStyle: 'Creator Style',
  filterDemoAvailable: 'Demo / Portfolio Sample Available',
  filterAvailableNow: 'Available Now',
  filterTurnaround: 'Typical Turnaround Time',
  filterBudgetRange: 'Budget / Rate Range',
  filterBudgetFrom: 'Budget from...',
  filterBudgetTo: 'Up to...',
  filterTrackRecord: 'Track Record',
  filterProfile80: 'Profile 80%+ Complete',
  filterAgeRange: 'Age Range',
  filterSortBy: 'Sort By',
  sortMatchScore: 'Sort by Match Score',
  sortRateAsc: 'Rate: low to high',
  sortTurnaroundAsc: 'Fastest turnaround',
  sortCompletedDesc: 'Most completed campaigns',
  anyOption: 'Any',
  trackRecordAny: 'Any / 0',
  trackRecordOnePlus: '1+ completed campaigns',
  completedUnit: 'completed',
  demoAvailableTag: 'Demo sample',

  // Campaign Creation, Multi-Currency & Interactive Quiz Brief Qualifier (Sections 1, 3, 4)
  currencyLabel: 'Campaign currency',
  phCampaignTitle: 'e.g. Spring Skincare Launch Clips',
  phObjective: 'e.g. Drive product trial signups',
  phNiche: 'e.g. Skincare, SaaS, Wellness',
  phAudience: 'e.g. Busy founders aged 25-40 in Europe',
  phLanguages: 'e.g. en, pt, es',
  phRoughIdea: 'e.g. Natural daylight walkthrough with a 3-second opening hook...',
  phProductUrl: 'https://yourstore.com/products/hero-item',
  phQualifierIdea: 'Optional free text, product details, or extra notes for Dyna AI...',
  phPubUrl: 'https://tiktok.com/@yourbrand/video/...',
  phGoalTitle: 'e.g. Produce 12 rights-cleared social videos',
  phGoalKpi: 'e.g. Approved videos per month',
  phClientNiche: 'e.g. Skincare, SaaS, Fitness',
  quizObjectiveLabel: '1. Objective',
  quizStyleLabel: '2. Content style',
  quizPlatformsLabel: '3. Platforms',
  quizAudienceLabel: '4. Target audience',
  quizTurnaroundLabel: '5. Turnaround time',
  quizShippingLabel: '6. Requires Shipment',
  yesLabel: 'Yes',
  noLabel: 'No',
  dynabrainAttachTitle: 'Attach DynaBrain context',
  dynabrainAttachSub:
    'Attach stored brand guidelines, links, documents, or notes so Dyna AI includes them in your brief.',
  dynabrainAttachEmpty: 'No DynaBrain context items stored yet.',
  dynabrainOpenVault: 'Manage DynaBrain vault',
  monthlyVolumeLabel: 'Monthly campaign volume (campaigns / month)',
  cadenceRecurringV3: 'Recurring (6-10+ campaigns/month)',
  milestoneSplitTitle: 'Three equal payments in selected currency',
  milestoneM1Title: 'Milestone 1 · At launch',
  milestoneM1Desc: 'First of three equal payments held in protected funding + fixed platform fee (non-refundable).',
  milestoneM2Title: 'Milestone 2 · At creator selection',
  milestoneM2Desc: 'Second of three equal payments held in protected funding (+ Dynamisia Shipping Quote when shipping applies).',
  milestoneM3Title: 'Milestone 3 · At Approve & Unlock',
  milestoneM3Desc: 'Final of three equal payments unlocks unwatermarked master download after admin approval and releases protected funding immediately.',
  organicSocialDefaultNote:
    'Organic social usage rights default to €20 (adjustable, minimum €0). Creators keep 100% of usage-rights fees.',
  fixedFeeLabel: 'Fixed platform fee',
  dhlQuotePendingLabel: '+ Dynamisia Shipping Quote in Stage 2',
  requiredTitleError: 'Please enter a campaign title.',

  // Calendar (Section 9)
  calendarSub:
    'Plan weekly content and track campaign launches, creator selection, deadlines, revisions, approvals, funding stages, and custom prep notes.',
  agendaTitle: 'Upcoming agenda by category',
  noAgendaEvents: 'No upcoming events match these filters.',
  prevPeriodLabel: 'Previous period',
  nextPeriodLabel: 'Next period',
  weekOfPrefix: 'Week of',
  calTypeLaunch: 'Campaign launch',
  calTypeFunding: 'Funding stage',
  calTypeSelection: 'Creator selection',
  calTypeDeadline: 'Deliverable deadline',
  calTypeDelivery: 'Asset delivery',
  calTypeRevision: 'Revision window',
  calTypeApproval: 'Approval',
  calTypeReview: 'Review window',
  calBlockDeadlines: 'Deadlines',
  calBlockReviews: 'Reviews & Approvals',
  calBlockPayments: 'Payments & Funding',
  calBlockNotes: 'Custom Notes',
  calNoteDateLabel: 'Date',
  calNoteTitleLabel: 'Event or note title',
  calNoteBodyLabel: 'Preparation details',
  phCalNoteTitle: 'e.g. Prepare product kit for courier pickup',
  phCalNoteBody: 'e.g. Confirm box dimensions and reference URL',
  calPrepSuffix: 'min prep',
  calNoteSaved: 'Calendar note added.',
  calNoteDeleted: 'Calendar note removed.',
  calEmptyBlock: 'Nothing scheduled in this category.',

  // Messaging (Section 9)
  msgLinkCampaign: 'Campaign',
  msgLinkCreator: 'Creator',
  msgAskHelp: 'Ask Dyna',
  msgTranslateTo: 'Translate to',

  // Centralized Notification Center (Section 9)
  notifColCampaigns: 'Campaign Updates',
  notifColReviews: 'Content & Draft Reviews',
  notifColFilming: 'Filming Status',
  notifColDeadlines: 'Deadlines',
  notifColRecommended: 'Recommended Actions',
  notifColBilling: 'Billing / Funding',
  notifColEmpty: 'All clear here.',

  // Payments & Billing (Sections 7 & 10, correction_v4 US EIN & direct payment)
  paymentsSub:
    'Monthly budget, per-campaign milestone progress, default card or bank account payment methods, and US EIN billing notices.',
  kpiMonthlyBudget: 'Monthly budget',
  kpiAllocated: 'Allocated',
  kpiPaidOut: 'Paid out',
  editMonthlyBudget: 'Edit monthly budget',
  byCampaignHeading: 'Campaign funding breakdown',
  noFundingJobsYet: 'Publish a campaign and confirm a creator to track milestone breakdowns here.',
  paymentMethodSummary: 'Card / Bank Account ···· 4242',
  pmKindLabel: 'Payment method type',
  pmBrandLabel: 'Provider, card brand, or bank name',
  pmLast4Label: 'Last 4 digits',
  pmExpLabel: 'Expiry (MM/YY, cards only)',
  pmDefaultLabel: 'Set as default for automatic direct payments',
  pmAdded: 'Saved payment method added.',
  pmRemoved: 'Saved payment method removed.',
  pmEmpty: 'No saved payment methods configured yet.',
  rbacOwnerAdminPayments: 'Only workspace Owners and Admins can manage saved payment methods.',
  billingAddressLabel: 'Billing address',
  billingCountryLabel: 'Billing country',
  vatStatusReverseCharge: 'Tax ID recorded · Deferred until US EIN finalized',
  vatStatusLocal: 'Tax ID recorded · Deferred until US EIN finalized',
  vatStatusInvalid: 'Check Tax ID format',
  ibanSectionTitle: 'Optional bank account (IBAN) verification',
  ibanInputLabel: 'Company IBAN (optional for bank transfers)',
  phIban: 'e.g. PT50 0002 0123 1234 5678 9015 4',
  ibanSavedPrefix: 'Verified IBAN:',
  ibanValidMsg: 'IBAN checksum verified and saved.',
  ibanInvalidMsg: 'IBAN checksum is invalid. Please double-check the digits.',
  colSubtotal: 'Subtotal',
  colTax: 'Tax (US EIN)',
  colTotal: 'Total',

  // Goals, Workspace Profile, DynaBrain & RBAC (Section 10)
  goalsSub:
    'Track SMART objectives, KPIs, assigned team owners, and monthly budget allocation in one unified view.',
  goalsDisclaimer:
    'Dynamisia delivers agreed creative assets. Business KPIs are tracked by your team and never govern creator pay.',
  kpiLabel: 'KPI',
  baselineLabel: 'Current / baseline',
  targetLabel: 'Target',
  deadlineLabel: 'Deadline',
  identityHeading: 'Identity',
  socialLinksHeading: 'Social links & handles',
  voiceHeading: 'Positioning & creator guidelines',
  profileCompleteTag: 'Profile ready',
  linkedinLabel: 'LinkedIn URL',
  socialPlatformLabel: 'Social platform',
  socialHandleLabel: 'Handle or URL',
  addSocialHandleBtn: 'Add social handle',
  phSocialHandle: 'e.g. @yourbrand or https://instagram.com/yourbrand',
  workspaceCurrencyLabel: 'Workspace default currency',
  workspaceNameLabel: 'Workspace / brand name',
  workspaceIndustryLabel: 'Industry',
  createWorkspaceHeading: 'Create another isolated workspace',
  createWorkspaceDesc:
    'Create unlimited brand spaces under your umbrella account with isolated Brand Profile, DynaBrain vault, default currency, campaigns, and Stripe payment methods.',
  createWorkspaceBtn: 'Create workspace',
  phWorkspaceName: 'e.g. Loopwise UK',
  dynabrainKindLabel: 'Item type',
  dynabrainTitleLabel: 'Title',
  dynabrainContentLabel: 'Link, note, contact details, or file path',
  dynabrainFileLabel: 'Upload file (optional)',
  dynabrainAddBtn: 'Add to DynaBrain',
  dynabrainDownloadBtn: 'View / Download',
  dynabrainAdded: 'Added to DynaBrain vault.',
  dynabrainDeleted: 'Removed from DynaBrain vault.',
  rbacNoDeleteFiles: 'Campaign Managers can upload brand files but cannot delete stored files.',
  goalsBudgetHeading: 'Budget allocation',
  goalsAssignedLabel: 'Assigned owner',
  goalsUnassigned: 'Unassigned',
  goalsBudgetPerGoalLabel: 'Target monthly spend',
  rbacMatrixTitle: 'Workspace RBAC permission tiers',
  rbacOwnerTitle: 'Owner',
  rbacOwnerPerms:
    'Full access · View all data · Update & delete brand files · Manage Stripe payment methods · ONLY role permitted to approve payouts',
  rbacAdminTitle: 'Admin',
  rbacAdminPerms:
    'View all data · Update & delete brand files · Manage Stripe payment methods · Cannot approve payouts',
  rbacManagerTitle: 'Campaign Manager',
  rbacManagerPerms:
    'View campaigns & assets · Upload brand files only · Cannot delete files · Cannot manage Stripe payment methods · Cannot approve payouts',

  // Wizard human-readable labels (no raw internal tokens)
  rightsModeAddOn: 'Paid separately',
  rightsModeIncluded: 'Part of production budget',
  cadenceOneTime: 'One-time campaign',
  cadenceRecurring: 'Recurring (6-10+ campaigns/month)',
  cyclesLabel: 'Cycles',
  deliveryBoth: 'Edited video + raw footage',
  deliveryEdited: 'Edited video',
  deliveryRaw: 'Raw footage',
  visPublic: 'Open to matched creators',
  visInvite: 'Invite only',
  visManaged: 'Managed match by Dynamisia',
  portAllowed: 'Creator may display in portfolio',
  portConfidential: 'Keep confidential (no portfolio)',

  // Insights chart & deliverables labels (Section 9)
  chartMonth1: '2 months ago',
  chartMonth2: 'Last month',
  chartMonth3: 'Current',
  chartActive: 'Active campaigns',
  chartAssets: 'Approved assets',
  chartDrafts: 'Draft campaigns',
  hookRateLabel: '3-second hook rate',
  publishedAssetsUnit: 'published',
  insightsPilotBadge: 'Pilot',
  insightsDeliverablesTitle: 'Performance by individual video deliverable',
  insightsDeliverablesSub:
    'Track views, 3-second hook rate, and engagement for each approved video alongside your Brand Profile social handles.',
  insightsLinkedHandles: 'Linked brand social handles',
  insightsNoHandles: 'No brand social handles linked yet.',
  insightsColVideo: 'Video Deliverable',
  insightsColPlatform: 'Platform & Handle',
  insightsColViews: 'Views',
  insightsColHook: '3s Hook Rate',
  insightsColEngagement: 'Engagement Rate',

  // Agency Hub
  agencyStatsActive: 'Active campaigns',
  agencyStatsReviews: 'Awaiting review',
  agencyStatsSpend: 'Monthly spend',
  agencyPayerAgency: 'Agency funds milestones',
  agencyPayerBrand: 'Brand funds milestones',
  agencyColPerson: 'Team member',
  agencyColRole: 'Role',
  agencyColStatus: 'Status',
  agencyNoTeam: 'No agency team members added yet.',
  agencyClientsCountSuffix: 'client workspace(s)',

  // correction_v4: Multi-objective, Multi-creator pricing & Guaranteed Brief Persistence
  customObjectiveLabel: 'Add custom objective (optional)',
  phCustomObjective: 'e.g. App Installs or Customer Education',
  addObjectiveBtn: 'Add',
  objectivesSelectedSuffix: 'selected',
  objectivesHeading: 'Campaign objectives',
  feeBreakdownTitle: 'Multi-creator fee & budget breakdown',
  feeBaseCreatorLabel: 'Base fee for 1 creator',
  feeAdditionalCreatorsLabel: 'Additional creators',
  feePerAdditionalUnit: 'each',
  feeTotalPlatformLabel: 'Total platform fee',
  feeTotalBudgetLabel: 'Total creator budget',
  feeTotalBrandFundingLabel: 'Estimated total brand funding',
  feeM1DueLabel: 'Due at Milestone 1 (first of three equal payments + platform fee)',
  briefSnapshotHeading: 'Campaign brief summary',
  briefEditTabBtn: 'Edit full brief',
  briefSummaryLabel: 'Brief overview',
  briefObjectivesLabel: 'Objectives',
  briefAudienceLabel: 'Target niche & audience',
  briefHooksLabel: 'Opening hooks',
  briefDeliverablesLabel: 'Deliverables & formats',
  briefRightsLabel: 'Usage rights & revisions',
  briefDosDontsLabel: 'Do and do-not guidance',
  briefSectionEmpty: 'Populated automatically from campaign specs.',

  // correction_v4: US EIN Tax & Flexible Direct Payment (Card OR Bank Account)
  einSectionTitle: 'US EIN tax status & direct payment preferences',
  einNumberLabel: 'US EIN (optional while registration is pending)',
  phEinNumber: 'e.g. 12-3456789',
  taxModeLabel: 'Tax calculation mode',
  taxModePending: 'US EIN pending (tax deferred)',
  taxModeConfigured: 'US EIN configured',
  taxModeDeferred: 'Deferred until EIN finalized',
  taxStatusPendingBadge: 'US EIN pending',
  taxStatusConfiguredBadge: 'Configured',
  autoPayLabel: 'Automatic direct milestone funding',
  autoPayDesc:
    'Automatically fund Milestone 1, 2, and 3 using your default card or bank account when you approve each milestone.',
  defaultMethodTypeLabel: 'Default direct payment method type',
  methodTypeCard: 'Card',
  methodTypeBank: 'Bank account',
  saveBillingPrefsBtn: 'Save billing preferences',
  billingPrefsSaved: 'US EIN and direct payment preferences saved.',
  pmSetDefaultBtn: 'Set as default',
  pmDefaultBadge: 'Default direct payment',
  pmDefaultUpdated: 'Default direct payment method updated.',
  pmBrandPlaceholder: 'Visa, Mastercard, or Bank Name',
  pmLast4BankPlaceholder: '4242 or last 4 digits',
  taxDeferredCell: 'Deferred (US EIN)',
  dashPaymentsCardTitle: 'Upcoming & required payment actions',
  dashPaymentsManageBtn: 'Payments & funding',
  dashPaymentsSetupMethod: 'Set up a tokenized Stripe payment method for direct milestone funding',
  dashPaymentsDraftM1: 'Fund first of three equal payments to publish',
  dashPaymentsJobM2: 'Fund second of three equal payments',
  dashPaymentsJobM3: 'Review & settle final payment',

  // correction_v4: Brand Brain Structured Columns Workspace & MCP/Canva Connector
  brainOpenPageBtn: 'Open Brand Brain',
  brainBackWorkspaceBtn: 'Brand Profile & Settings',
  brainSearchPlaceholder: 'Search ideas, niche, metrics, or notes...',
  brainFilterAllStatuses: 'All statuses',
  brainFilterAllNiches: 'All niches',
  brainSortLabel: 'Sort by',
  brainSortNewest: 'Newest',
  brainSortStatus: 'Status',
  brainSortTitle: 'Title',
  brainSortNiche: 'Niche',
  brainColumnsLabel: 'Columns',
  brainColIdea: 'Idea / Concept',
  brainColNiche: 'Category / Niche',
  brainColStatus: 'Status',
  brainColMetrics: 'Metrics / Performance',
  brainColNotes: 'Notes / Next Steps',
  brainColActions: 'Actions',
  brainNichePlaceholder: 'e.g. Skincare, SaaS, Hooks',
  brainMetricsPlaceholder: 'e.g. 42% 3s hook rate, 2.6x CTR',
  brainNotesPlaceholder: 'e.g. Pair with 2 creators for Q2 launch',
  brainStatusPending: 'Pending',
  brainStatusInReview: 'In Review',
  brainStatusAccepted: 'Accepted',
  brainStatusReady: 'Ready for Campaign',
  brainStatusArchived: 'Archived',
  brainBtnAccept: 'Accept',
  brainBtnMarkReady: 'Mark Ready for Campaign',
  brainBtnMoveReview: 'In Review',
  brainBtnUseInCampaign: 'Use in campaign',
  brainAcceptedNotice: 'Brand Brain item accepted and saved.',
  brainReadyNotice: 'Brand Brain item marked Ready for Campaign.',
  brainUpdatedNotice: 'Brand Brain item status updated.',
  brainNoMatch: 'No Brand Brain items match your current search or filters.',
  brainUploadHint: 'Drag and drop a guideline PDF, brief, image, or doc, or choose a file.',
  mcpEndpointLabel: 'MCP server endpoint',
  mcpCopyEndpointBtn: 'Copy /api/v1/mcp',
  mcpCopiedNotice: 'MCP endpoint copied to clipboard.',

  // correction_v4: Brand Goals & KPIs Visual & Interactive Checklist
  goalBaselineMetricLabel: 'Baseline',
  goalCurrentMetricLabel: 'Current',
  goalTargetMetricLabel: 'Target',
  goalStatusLabel: 'Status',
  goalStatusActive: 'Active',
  goalStatusCompleted: 'Completed',
  goalStatusArchived: 'Archived',
  goalUpdateProgressBtn: 'Save progress',
  goalProgressSaved: 'Goal progress and checklist saved.',
  goalChecklistHeading: 'Action checklist',
  goalChecklistAddPlaceholder: 'Add a checklist task for this goal...',
  goalChecklistAddBtn: 'Add task',
  goalChecklistEmpty: 'No checklist tasks yet. Add the first task below.',
  goalTasksDoneSuffix: 'tasks done',

  // correction_v4: Brand Social Media Handles
  socialCustomPlatformLabel: 'Custom platform name',
  phSocialCustomPlatform: 'e.g. Threads, Twitch, Substack',
  socialUrlLabel: 'Profile URL (optional)',
  phSocialUrl: 'https://instagram.com/yourbrand',
  socialNotesLabel: 'Reporting notes (optional)',
  phSocialNotes: 'e.g. Main paid UGC whitelisting handle',
  socialEditBtn: 'Edit',
  socialUpdateBtn: 'Update handle',
  socialCancelEditBtn: 'Cancel',
  socialSavedNotice: 'Brand social handles saved.',
  socialEmptyNote:
    'No social handles saved yet. Add Instagram, TikTok, YouTube, LinkedIn, X, BlueSky, Pinterest, or a custom platform below.',

  // correction_v4: Calendar, Messaging & File Uploads
  calBlockOther: 'Onboarding, Challenges & Community',
  msgAttachedPrefix: 'Attachment:',
  msgAttachHint: 'Images, PDFs, or brief docs',
  msgTranslatedPrefix: 'Translated to',
  csvUploadLabel: 'Upload CSV file',
  csvUploadHint: 'Select a .csv results export to load into the preview box.',
  csvLoadedNotice: 'CSV file loaded into preview.',

  // correction_v5: Brand Brain Low-Density Visuals, Collapsible Drawer & Canva MCP Import
  brainViewCards: 'Cards view',
  brainViewTable: 'Table view',
  brainPipelineTitle: 'Concept pipeline',
  brainNicheChartTitle: 'Ideas by niche',
  brainChannelsTitle: 'Connected channels',
  brainNoChannelsYet: 'No social channels connected yet.',
  brainManageChannelsBtn: 'Manage channels',
  brainDrawerTabAdd: 'Add item',
  brainDrawerTabCanva: 'Import from Canva',
  brainBtnLaunchCampaign: 'Launch campaign',
  brainSourceLinkLabel: 'Open source',
  canvaTitleLabel: 'Canva design title',
  canvaTitlePlaceholder: 'e.g. Spring Launch Storyboard v2',
  canvaUrlLabel: 'Canva design URL (https://)',
  canvaUrlPlaceholder: 'https://www.canva.com/design/DAG.../view',
  canvaNotesLabel: 'Design notes (optional)',
  canvaNotesPlaceholder: 'e.g. Approved 9:16 opener frames for creators',
  canvaImportBtn: 'Import from Canva',
  canvaImportingBtn: 'Importing...',
  canvaImportSuccess: 'Canva design imported into Brand Brain.',
  canvaUrlInvalidError: 'Enter a valid https:// Canva design URL.',

  // correction_v5: Brand Brief Audit, Translation & Live Campaign Publishing
  briefFormatsLabel: 'Formats',
  briefLanguagesLabel: 'Languages',
  briefCountriesLabel: 'Countries / locations',
  briefRevisionsLabel: 'Revisions included',
  briefFeeBudgetLabel: 'Platform fee & budget breakdown',
  briefTranslatingLabel: 'Translating brief...',
  campaignLiveCreatorsNotice: 'Campaign is now live and visible in Creator Opportunities.',
  msgPendingAttachmentLabel: 'Ready to attach',
  msgTranslatingLabel: 'Translating...',

  // correction_v6: Brand Brain Enrichment, Positioning Auto-Draft, MCP, Video Metrics, Pricing Math & Payment Gate
  brainTabOverview: 'Overview & Intelligence',
  brainTabConcepts: 'Knowledge & Concepts',
  brainTabMcp: 'Canva & Integrations',
  brainPublicIntelTitle: 'Public link intelligence',
  brainPublicIntelSub:
    'Enter public URLs or handles (Website, Instagram, LinkedIn, TikTok, BlueSky, Blogs, Newsletters) to generate a concise summary of what your brand is and does.',
  brainSummaryHeading: 'Public brand summary',
  brainSummaryEmpty:
    'Add your public website or social links and click Save & Enrich / Next to generate your Brand Brain summary.',
  brainSaveEnrichBtn: 'Save & Enrich / Next',
  brainEnrichingBtn: 'Enriching public links...',
  brainEnrichSuccess: 'Public links enriched and Brand Brain summary updated.',
  brainOpenAllLinksBtn: 'Open All Links',
  brainCreateReportNoteBtn: 'Create Reporting Note',
  brainReportNoteSuccess: 'Reporting note created in Brand Brain.',
  brainNoLinksNotice: 'No public URLs available to open yet.',
  brainPositioningAutoBtn: 'Auto-draft from Brand Brain',
  brainPositioningAutoHint:
    'Auto-populated from your Brand Brain and public links. Edit freely; your refinements are preserved.',
  brainMcpConnectBtn: 'Connected Tools',
  brainMcpModalTitle: 'Brand Brain Connected Tools',
  brainMcpModalSub:
    'Connect authorized Canva or workspace tools for read/write Brand Brain context using get_brand_brain and update_brand_brain.',
  brainMcpReadBtn: 'Test Read (get_brand_brain)',
  brainMcpWriteBtn: 'Sync Write (update_brand_brain)',
  brainMcpReadSuccess: 'Loaded Brand Brain context via MCP get_brand_brain.',
  brainMcpWriteSuccess: 'Synced Brand Brain update via MCP update_brand_brain.',
  videoColViews: 'Views',
  videoColFirstHook: '1st Hook (3s)',
  videoColSecondHook: '2nd Hook (15s)',
  paymentGateTitle: 'Stripe payment method required before funding Milestone 1',
  paymentGateBody:
    'Complete tokenized Stripe payment-method setup (SetupIntent) before funding the first of three equal payments and publishing this campaign live to creators.',
  paymentGateCta: 'Set up Stripe payment method',
  pricingCreatorBudgetLabel: '1. Creator Budget',
  pricingDueNowLabel: '2. Due Now (Milestone 1 + Platform Fee)',
  pricingFutureMilestonesLabel: '3. Scheduled Future Milestones',
  pricingTotalBrandCostLabel: '4. Total Brand Campaign Cost',
  pricingCreatorNetPayoutLabel: '5. Creator Net Payout (separate from brand cost)',
  pricingCreatorFeeNote: 'After 15% creator platform service deduction',
  pricingAddOnRightsLabel: 'Optional Usage Rights Add-on',
  qualAttachSummaryLabel: 'Include Brand Brain public summary & positioning',

  // V1 Launch Integrations (Section 5.1 & v9 Feature Flags)
  stripeAttachCardBtn: 'Add payment method via Stripe',
  stripeAttachCardConfirm: 'Continue with Stripe SetupIntent',
  stripeAttachCardSuccess: 'Tokenized payment method saved via Stripe SetupIntent.',
  brainManualFallbackToggle: 'Save a link',
  brainManualFallbackTitle: 'Save a link or brand note',
  brainManualFallbackSub:
    'Save a public link, paste brand notes, or attach a file/screenshot to complete your Brand Brain summary.',
  brainManualFallbackSubmit: 'Save link & update summary',
  brainManualFallbackSuccess: 'Link saved and Brand Brain summary updated.',
  mcpDownloadMdBtn: 'Download Review Packet (Markdown)',
  mcpDownloadCsvBtn: 'Download Review Packet (CSV)',
  gcalComingSoon: 'Google Calendar sync · Coming soon (v2)',
} as const;

export type BrandCalendarEventType =
  | 'deadline'
  | 'delivery'
  | 'revision'
  | 'brand_review'
  | 'payout_funding'
  | 'onboarding_profile'
  | 'challenge'
  | 'community';

export const BRAND_CALENDAR_TYPES: ReadonlyArray<{
  type: BrandCalendarEventType;
  glyph: string;
  cssClass: string;
  labelKey: string;
}> = [
  { type: 'deadline', glyph: '▲', cssClass: 'ev-deadline', labelKey: 'v4.cal.cat_deadline' },
  { type: 'delivery', glyph: '■', cssClass: 'ev-delivery', labelKey: 'v4.cal.cat_delivery' },
  { type: 'revision', glyph: '↺', cssClass: 'ev-revision', labelKey: 'v4.cal.cat_revision' },
  { type: 'brand_review', glyph: '◐', cssClass: 'ev-review', labelKey: 'v4.cal.cat_brand_review' },
  {
    type: 'payout_funding',
    glyph: '€',
    cssClass: 'ev-payout',
    labelKey: 'v4.cal.cat_payout_funding',
  },
  {
    type: 'onboarding_profile',
    glyph: '○',
    cssClass: 'ev-onboarding',
    labelKey: 'v4.cal.cat_onboarding_profile',
  },
  { type: 'challenge', glyph: '★', cssClass: 'ev-challenge', labelKey: 'v4.cal.cat_challenge' },
  { type: 'community', glyph: '◇', cssClass: 'ev-community', labelKey: 'v4.cal.cat_community' },
];

export const BRAND_OBJECTIVE_OPTIONS: ReadonlyArray<string> = [
  'Organic Social Growth',
  'Product Awareness',
  'Paid Ad Creatives',
  'Website Conversion',
  'Product Launch',
  'Testimonial Proof',
];

export const CURRENCY_OPTIONS: ReadonlyArray<{ value: 'EUR' | 'USD' | 'GBP'; label: string }> = [
  { value: 'EUR', label: 'EUR €' },
  { value: 'USD', label: 'USD $' },
  { value: 'GBP', label: 'GBP £' },
];

export const QUIZ_OBJECTIVE_OPTIONS: ReadonlyArray<string> = [
  'Organic Social Growth',
  'Product Awareness',
  'Paid Ad Creatives',
  'Website Conversion',
  'Product Launch',
  'Testimonial Proof',
];

export const QUIZ_STYLE_OPTIONS: ReadonlyArray<string> = [
  'Authentic talking-head',
  'Problem-solution demo',
  'Unboxing & first look',
  'Day-in-the-life lifestyle',
  'Voiceover B-roll',
];

export const QUIZ_PLATFORM_OPTIONS: ReadonlyArray<string> = [
  'TikTok',
  'Instagram Reels',
  'YouTube Shorts',
  'Meta Ads',
  'Website',
];

export const QUIZ_AUDIENCE_OPTIONS: ReadonlyArray<string> = [
  'Gen Z (18-24)',
  'Young adults (25-34)',
  'Professionals (35-44)',
  'Parents & families',
  'Founders & B2B teams',
];

export const TURNAROUND_BUCKETS: ReadonlyArray<{ value: string; label: string }> = [
  { value: '', label: 'Any' },
  { value: '2', label: '2 days' },
  { value: '3', label: '3 days' },
  { value: '5', label: '5 days' },
  { value: '7', label: '7 days' },
  { value: '8+', label: '7+ days' },
];

export const AGE_RANGE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: '', label: 'Any' },
  { value: '18-24', label: '18-24' },
  { value: '25-34', label: '25-34' },
  { value: '35-44', label: '35-44' },
  { value: '45+', label: '45+' },
];

export const EQUIPMENT_FILTER_OPTIONS: ReadonlyArray<string> = [
  'iPhone / 4K Smartphone',
  'DSLR / Mirrorless',
  'Studio Lighting',
  'External Mic / Lavalier',
  'Tripod / Gimbal',
];

export const STYLE_FILTER_OPTIONS: ReadonlyArray<string> = [
  'Authentic & conversational',
  'Studio polished',
  'High-energy hooks',
  'Educational / tutorial',
  'Lifestyle aesthetic',
];

export const DYNABRAIN_KIND_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'idea', label: 'Idea / Concept' },
  { value: 'campaign_concept', label: 'Campaign Concept' },
  { value: 'guideline', label: 'Brand Guideline' },
  { value: 'document', label: 'Document' },
  { value: 'link', label: 'Website / Link' },
  { value: 'note', label: 'Note' },
  { value: 'metric', label: 'Performance Metric' },
  { value: 'contact', label: 'Contact' },
  { value: 'image', label: 'Image / Asset' },
];

export const BRAND_BRAIN_STATUS_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'pending', label: BRAND_COPY.brainStatusPending },
  { value: 'in_review', label: BRAND_COPY.brainStatusInReview },
  { value: 'accepted', label: BRAND_COPY.brainStatusAccepted },
  { value: 'ready_for_campaign', label: BRAND_COPY.brainStatusReady },
  { value: 'archived', label: BRAND_COPY.brainStatusArchived },
];

export const PAYMENT_METHOD_KIND_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'iban', label: 'IBAN (Bank Transfer / SEPA)' },
  { value: 'stripe', label: 'Stripe' },
  { value: 'mastercard', label: 'MasterCard (Credit / Debit Card)' },
  { value: 'card', label: 'Card (Visa / Mastercard / Amex)' },
  { value: 'bank_account', label: 'Bank account (IBAN / ACH)' },
];

export const SOCIAL_PLATFORM_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'Website', label: 'Website' },
  { value: 'Instagram', label: 'Instagram' },
  { value: 'LinkedIn', label: 'LinkedIn' },
  { value: 'TikTok', label: 'TikTok' },
  { value: 'BlueSky', label: 'BlueSky' },
  { value: 'Blog', label: 'Blog' },
  { value: 'Newsletter', label: 'Newsletter' },
  { value: 'YouTube', label: 'YouTube' },
  { value: 'X', label: 'X' },
  { value: 'Pinterest', label: 'Pinterest' },
  { value: 'Custom', label: 'Custom platform' },
];

export const TRANSLATE_LOCALE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'en', label: 'English' },
  { value: 'pt', label: 'Portuguese' },
  { value: 'es', label: 'Spanish' },
  { value: 'fr', label: 'French' },
  { value: 'de', label: 'German' },
  { value: 'it', label: 'Italian' },
];

export const ROLE_SELECT_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'owner', label: 'Owner' },
  { value: 'finance', label: 'Admin (Finance & Stripe)' },
  { value: 'manager', label: 'Campaign Manager' },
  { value: 'reviewer', label: 'Reviewer' },
  { value: 'viewer', label: 'Viewer' },
];

export const PLATFORM_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'tiktok', label: 'TikTok' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'youtube', label: 'YouTube' },
];

export const PLACEMENT_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'organic', label: 'Organic' },
  { value: 'paid', label: 'Paid' },
];

export const RIGHTS_TERM_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: '3m', label: '3 months' },
  { value: '6m', label: '6 months' },
  { value: '12m', label: '12 months' },
  { value: 'perpetual', label: 'Perpetual' },
];
