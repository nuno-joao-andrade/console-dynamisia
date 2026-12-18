import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CanopyIcon } from '@shared/ui/CanopyIcons';
import {
  AccessDeniedView,
  BrandLogoSquare,
  CanopyBrandMark,
  ComingSoonPill,
  EmptyState,
  PasswordInput,
  StatusPill,
  UserAvatar,
  VoiceTextArea,
} from '@shared/ui/CanopyPrimitives';
import {
  DateFormatPreference,
  formatFriendlyDate,
  formatWholeMoneyMajor,
  getBrowserDateFormatPreview,
  normalizeDateFormat,
  setActiveDisplayPreferences,
} from '@shared/lib/format';
import { useContentBundle } from '@shared/lib/i18n';
import { trackTelemetryEvent, useDwellTelemetry } from '@shared/lib/telemetry';
import { BrandAgencyWorkspace } from './BrandAgencyWorkspace';
import { CREATOR_COPY } from './creatorParityCopy';
import { CreatorWorkspace } from './CreatorWorkspace';
import { OnboardingPages } from './OnboardingPages';
import { PublicPages } from './PublicPages';
import {
  BrandBootstrapResponse,
  BrandInsightsResponse,
  CreatorOpportunityItem,
  CreatorStatsResponse,
  CreatorWorkspaceResponse,
  CustomerAccountResponse,
  CustomerSession,
  HelpArticleItem,
  WorkspaceResultsResponse,
  changeAccountPassword,
  createAccessRequest,
  createSharedSupportTicket,
  createWorkspace,
  customerLogout,
  disableAccount2fa,
  enrollAccount2fa,
  verifyAccount2fa,
  fetchBrandBootstrap,
  fetchBrandInsights,
  fetchCreatorOpportunities,
  fetchCreatorStats,
  fetchCreatorWorkspace,
  fetchCustomerAccount,
  fetchCustomerMe,
  fetchPublicHelp,
  fetchWorkspaceResults,
  joinCommunityGroupByInvite,
  openBrandAskDynamisia,
  replySharedSupportTicket,
  requestGdprExport,
  revokeAccountSession,
  setActiveImpersonationId,
  togglePushNotifications,
  updateCustomerAccount,
} from './generated/customer-api/client';

const PUBLIC_EXACT_ROUTES = [
  '/',
  '/brands',
  '/for-brands',
  '/for-creators',
  '/how',
  '/how-it-works',
  '/terms',
  '/privacy',
  '/cookies',
  '/usage-rights',
  '/help',
  '/guide',
  '/login',
  '/signup',
  '/reset',
  '/reset-password',
];

const ONBOARDING_EXACT_ROUTES = [
  '/verify-email',
  '/onboarding/brand',
  '/onboarding/agency',
  '/onboarding/creator',
];

const BRAND_EXACT_ROUTES = new Set([
  '/b/dash',
  '/b/insights',
  '/b/calendar',
  '/b/brain',
  '/b/campaigns',
  '/b/new',
  '/b/qualify',
  '/b/applications',
  '/b/find',
  '/b/saved',
  '/b/assets',
  '/b/shipping',
  '/b/messages',
  '/b/workspace',
  '/b/goals',
  '/b/people',
  '/b/settings',
  '/b/billing',
  '/b/payments',
  '/b/notifications',
]);

const AGENCY_EXACT_ROUTES = new Set([
  '/g/portfolio',
  '/g/clients',
  '/g/clients/new',
  '/g/team',
  '/g/billing',
]);

const CREATOR_EXACT_ROUTES = new Set([
  '/c',
  '/c/dash',
  '/c/home',
  '/c/stats',
  '/c/calendar',
  '/c/opps',
  '/c/applications',
  '/c/jobs',
  '/c/messages',
  '/c/grow',
  '/c/grow/academy',
  '/c/grow/challenges',
  '/c/grow/goals',
  '/c/grow/studio',
  '/c/community',
  '/c/community/guidelines',
  '/c/shop',
  '/c/shop/purchases',
  '/c/wallet',
  '/c/guide',
  '/c/profile',
  '/c/portfolio',
  '/c/diary',
  '/c/onboarding',
  '/c/notifications',
]);

const PENDING_GROUP_INVITE_KEY = 'dyna_pending_group_invite';

interface ToastNotification {
  id: string;
  kind: 'ok' | 'err';
  message: string;
}

function extractGroupInviteCode(routeStr: string): string | null {
  try {
    const searchCode = new URLSearchParams(window.location.search).get('invite');
    if (searchCode && searchCode.trim()) return searchCode.trim();
  } catch {
    // ignore URL parsing errors
  }
  const qIdx = routeStr.indexOf('?');
  if (qIdx >= 0) {
    try {
      const hashCode = new URLSearchParams(routeStr.slice(qIdx + 1)).get('invite');
      if (hashCode && hashCode.trim()) return hashCode.trim();
    } catch {
      // ignore query parsing errors
    }
  }
  return null;
}

function readStoredGroupInvite(): string | null {
  try {
    const v = window.sessionStorage.getItem(PENDING_GROUP_INVITE_KEY);
    return v && v.trim() ? v.trim() : null;
  } catch {
    return null;
  }
}

function writeStoredGroupInvite(code: string | null) {
  try {
    if (code && code.trim()) {
      window.sessionStorage.setItem(PENDING_GROUP_INVITE_KEY, code.trim());
    } else {
      window.sessionStorage.removeItem(PENDING_GROUP_INVITE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function clearStaleImpersonationState() {
  setActiveImpersonationId(null);
  try {
    window.sessionStorage.removeItem('dyna_impersonation_id');
    window.sessionStorage.removeItem('dyna_view_as');
    const url = new URL(window.location.href);
    if (url.searchParams.has('view_as')) {
      url.searchParams.delete('view_as');
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    }
  } catch {
    // ignore history/storage errors
  }
}

/** Reads both hash routing and top-level browser pathname (`B6`). */
function readActiveRoute(): string {
  const rawHash = window.location.hash.replace(/^#/, '');
  if (rawHash && rawHash.startsWith('/')) {
    return rawHash;
  }
  const path = window.location.pathname || '/';
  if (path !== '/' && path !== '/index.html') {
    return path;
  }
  return '/';
}

function isPublicRoute(route: string): boolean {
  const clean = route.split('?')[0] || '/';
  return (
    PUBLIC_EXACT_ROUTES.includes(clean) ||
    clean.startsWith('/help/') ||
    clean.startsWith('/guide/')
  );
}

function isOnboardingRoute(route: string): boolean {
  const clean = route.split('?')[0] || '/';
  return ONBOARDING_EXACT_ROUTES.includes(clean) || clean.startsWith('/invite/');
}

function isAdminPath(cleanRoute: string): boolean {
  return cleanRoute === '/admin' || cleanRoute.startsWith('/admin/');
}

function isAllowedBrandRoute(cleanRoute: string, hasAgency: boolean): boolean {
  if (cleanRoute === '/account' || cleanRoute === '/support') return true;
  if (BRAND_EXACT_ROUTES.has(cleanRoute)) return true;
  if (
    cleanRoute.startsWith('/b/c/') ||
    cleanRoute.startsWith('/b/review/') ||
    cleanRoute.startsWith('/creator/')
  ) {
    return true;
  }
  if (hasAgency && (AGENCY_EXACT_ROUTES.has(cleanRoute) || cleanRoute.startsWith('/g/client/'))) {
    return true;
  }
  return false;
}

function isAllowedCreatorRoute(cleanRoute: string): boolean {
  if (cleanRoute === '/account' || cleanRoute === '/support') return true;
  if (CREATOR_EXACT_ROUTES.has(cleanRoute)) return true;
  if (cleanRoute.startsWith('/c/opp/')) return true;
  if (
    /^\/c\/job\/[^/]+(\/(overview|brief|deliverables|payment|messages))?$/.test(cleanRoute)
  ) {
    return true;
  }
  if (/^\/c\/upload\/[^/]+$/.test(cleanRoute)) return true;
  if (/^\/c\/grow\/challenges\/[^/]+$/.test(cleanRoute)) return true;
  if (/^\/c\/grow\/academy\/[^/]+$/.test(cleanRoute)) return true;
  if (/^\/c\/community\/post\/[^/]+$/.test(cleanRoute)) return true;
  return false;
}

function closeAllNavPopovers() {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('details.nav-pop[open]').forEach((el) => {
    el.removeAttribute('open');
  });
}

export function CustomerApp() {
  const [uiLocale, setUiLocale] = useState(() => {
    if (typeof window === 'undefined') return 'en';
    const stored = window.localStorage.getItem('dyna_ui_locale')?.trim().toLowerCase();
    return stored && ['en', 'pt', 'es', 'fr', 'de', 'it'].includes(stored) ? stored : 'en';
  });
  const { t } = useContentBundle(uiLocale);

  const [route, setRoute] = useState(readActiveRoute);
  const [session, setSession] = useState<CustomerSession | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string | null>(null);

  const [brandBootstrap, setBrandBootstrap] = useState<BrandBootstrapResponse | null>(null);
  const [brandInsights, setBrandInsights] = useState<BrandInsightsResponse | null>(null);
  const [resultsData, setResultsData] = useState<WorkspaceResultsResponse | null>(null);
  const [creatorStats, setCreatorStats] = useState<CreatorStatsResponse | null>(null);
  const [opportunities, setOpportunities] = useState<CreatorOpportunityItem[]>([]);
  const [creatorWorkspace, setCreatorWorkspace] = useState<CreatorWorkspaceResponse | null>(null);
  const [accountData, setAccountData] = useState<CustomerAccountResponse | null>(null);

  const [toasts, setToasts] = useState([] as ToastNotification[]);
  const toastTimersRef = useRef({} as Record<string, number>);
  const toastSeqRef = useRef(0);
  const prevCleanRouteRef = useRef(readActiveRoute().split('?')[0] || '/');
  const [pendingGroupInvite, setPendingGroupInvite] = useState(() => {
    const fromUrl = extractGroupInviteCode(readActiveRoute());
    if (fromUrl) {
      writeStoredGroupInvite(fromUrl);
      return fromUrl as string | null;
    }
    return readStoredGroupInvite() as string | null;
  });
  const joiningInviteRef = useRef(null as string | null);

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimersRef.current[id];
    if (timer !== undefined) {
      window.clearTimeout(timer);
      delete toastTimersRef.current[id];
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearAllToasts = useCallback(() => {
    Object.values(toastTimersRef.current).forEach((timer) => window.clearTimeout(timer));
    toastTimersRef.current = {};
    setToasts([]);
  }, []);

  const setActionBanner = useCallback(
    (msg: string | null) => {
      if (!msg || !msg.trim()) {
        setToasts((prev) => {
          prev.forEach((tItem) => {
            if (tItem.kind === 'ok') {
              const timer = toastTimersRef.current[tItem.id];
              if (timer !== undefined) {
                window.clearTimeout(timer);
                delete toastTimersRef.current[tItem.id];
              }
            }
          });
          return prev.filter((tItem) => tItem.kind !== 'ok');
        });
        return;
      }
      const clean = msg.trim();
      toastSeqRef.current += 1;
      const id = `toast-ok-${Date.now()}-${toastSeqRef.current}`;
      setToasts((prev) => {
        const filtered = prev.filter((item) => !(item.kind === 'ok' && item.message === clean));
        return [...filtered, { id, kind: 'ok', message: clean }];
      });
      const timer = window.setTimeout(() => {
        delete toastTimersRef.current[id];
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4000);
      toastTimersRef.current[id] = timer;
    },
    []
  );

  const setActionError = useCallback(
    (msg: string | null) => {
      if (!msg || !msg.trim()) {
        setToasts((prev) => {
          prev.forEach((tItem) => {
            if (tItem.kind === 'err') {
              const timer = toastTimersRef.current[tItem.id];
              if (timer !== undefined) {
                window.clearTimeout(timer);
                delete toastTimersRef.current[tItem.id];
              }
            }
          });
          return prev.filter((tItem) => tItem.kind !== 'err');
        });
        return;
      }
      const clean = msg.trim();
      toastSeqRef.current += 1;
      const id = `toast-err-${Date.now()}-${toastSeqRef.current}`;
      setToasts((prev) => {
        const filtered = prev.filter((item) => !(item.kind === 'err' && item.message === clean));
        return [...filtered, { id, kind: 'err', message: clean }];
      });
      const timer = window.setTimeout(() => {
        delete toastTimersRef.current[id];
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 6000);
      toastTimersRef.current[id] = timer;
    },
    []
  );

  const clearPendingGroupInvite = useCallback(() => {
    writeStoredGroupInvite(null);
    setPendingGroupInvite(null);
    joiningInviteRef.current = null;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('invite')) {
        url.searchParams.delete('invite');
        window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
      }
    } catch {
      // ignore URL errors
    }
  }, []);

  const clearSessionScopedState = useCallback(() => {
    setSelectedWorkspaceId(null);
    setBrandBootstrap(null);
    setBrandInsights(null);
    setResultsData(null);
    setCreatorStats(null);
    setOpportunities([]);
    setCreatorWorkspace(null);
    setAccountData(null);
  }, []);

  useEffect(() => {
    return () => {
      Object.values(toastTimersRef.current).forEach((timer) => window.clearTimeout(timer));
      toastTimersRef.current = {};
    };
  }, []);

  // Mobile "More" menu sheet (`D-31`)
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);

  // Unified Ask Dyna modal (`D-13`)
  const [askDynaOpen, setAskDynaOpen] = useState(false);
  const [askDynaTab, setAskDynaTab] = useState<'ai' | 'team'>('ai');
  const [dynaPrompt, setDynaPrompt] = useState('');
  const [dynaAnswer, setDynaAnswer] = useState<string | null>(null);
  const [teamMsg, setTeamMsg] = useState('');
  const [teamSent, setTeamSent] = useState(false);

  // Support modal & Guide FAB
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [quickTicketSubject, setQuickTicketSubject] = useState('');
  const [quickTicketBody, setQuickTicketBody] = useState('');
  const [quickTicketPage, setQuickTicketPage] = useState('');
  const [ticketReplyById, setTicketReplyById] = useState<Record<string, string>>({});

  const [guideOpen, setGuideOpen] = useState(false);
  const [guideQuery, setGuideQuery] = useState('');
  const [guideItems, setGuideItems] = useState<HelpArticleItem[]>([]);

  // Account settings, umbrella workspaces & security state
  const [acctCurrency, setAcctCurrency] = useState(() => {
    if (typeof window === 'undefined') return 'EUR';
    const stored = window.localStorage.getItem('dyna_display_currency')?.trim().toUpperCase();
    return stored && ['EUR', 'USD', 'GBP', 'BRL', 'CAD', 'AUD'].includes(stored) ? stored : 'EUR';
  });
  const [acctDateFormat, setAcctDateFormat] = useState<DateFormatPreference>(() => {
    if (typeof window === 'undefined') return 'auto';
    return normalizeDateFormat(window.localStorage.getItem('dyna_date_format'));
  });
  const [draftLocale, setDraftLocale] = useState(uiLocale);
  const [draftCurrency, setDraftCurrency] = useState(acctCurrency);
  const [draftDateFormat, setDraftDateFormat] = useState<DateFormatPreference>(acctDateFormat);
  const [savingAccountPrefs, setSavingAccountPrefs] = useState(false);

  useEffect(() => {
    setActiveDisplayPreferences({
      locale: uiLocale,
      displayCurrency: acctCurrency,
      dateFormat: acctDateFormat,
    });
  }, [uiLocale, acctCurrency, acctDateFormat]);
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwResetCounter, setPwResetCounter] = useState(0);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [mfaSetup, setMfaSetup] = useState<{
    secret_base32: string;
    otpauth_uri: string;
    qr_svg_data_uri: string;
  } | null>(null);
  const [mfaVerifyCode, setMfaVerifyCode] = useState('');
  const [mfaDisableCode, setMfaDisableCode] = useState('');
  const [mfaBusy, setMfaBusy] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [gdprRequestReceipt, setGdprRequestReceipt] = useState<string | null>(null);
  const [refRateMajor, setRefRateMajor] = useState<string>('');
  const [refRateCurrency, setRefRateCurrency] = useState<string>('EUR');
  const [refRateNotes, setRefRateNotes] = useState<string>('');
  const [refRateSaving, setRefRateSaving] = useState(false);
  const [newWsName, setNewWsName] = useState('');
  const [newWsCurrency, setNewWsCurrency] = useState<'EUR' | 'USD' | 'GBP'>('EUR');
  const [newWsIndustry, setNewWsIndustry] = useState('');
  const [creatingWs, setCreatingWs] = useState(false);

  const navigateHash = useCallback((nextHash: string) => {
    closeAllNavPopovers();
    setMoreSheetOpen(false);
    setGuideOpen(false);
    const normalized = nextHash.startsWith('#') ? nextHash : `#${nextHash}`;
    if (window.location.pathname !== '/' && window.location.pathname !== '/index.html') {
      window.history.replaceState(null, '', `/${normalized}`);
    } else if (window.location.hash !== normalized) {
      window.location.hash = normalized;
    }
    setRoute(normalized.slice(1) || '/');
  }, []);

  const onHashAnchorClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, targetHash: string) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }
      e.preventDefault();
      if (session) {
        trackTelemetryEvent({
          role: session.account_type === 'creator' ? 'creator' : 'brand',
          workspaceId: selectedWorkspaceId ?? session.workspace_id ?? null,
          entityType: session.account_type === 'creator' ? 'creator' : 'brand',
          entityId:
            session.account_type === 'creator'
              ? session.user_id
              : selectedWorkspaceId ?? session.workspace_id ?? null,
          eventName: 'nav_click',
          route: targetHash.replace(/^#/, ''),
          targetElement: targetHash,
        });
      }
      navigateHash(targetHash);
    },
    [navigateHash, session, selectedWorkspaceId]
  );

  useEffect(() => {
    closeAllNavPopovers();
    setMoreSheetOpen(false);
    setGuideOpen(false);
    const nextClean = route.split('?')[0] || '/';
    if (prevCleanRouteRef.current !== nextClean) {
      prevCleanRouteRef.current = nextClean;
      clearAllToasts();
    }
    const foundInvite = extractGroupInviteCode(route);
    if (foundInvite) {
      writeStoredGroupInvite(foundInvite);
      setPendingGroupInvite(foundInvite);
    }
  }, [route, clearAllToasts]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      document.querySelectorAll('details.nav-pop[open]').forEach((d) => {
        if (!d.contains(target) || target.closest('.pop-panel a')) {
          d.removeAttribute('open');
        }
      });
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeAllNavPopovers();
        setMoreSheetOpen(false);
        setGuideOpen(false);
        setAskDynaOpen(false);
        setSupportModalOpen(false);
      }
    };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    const onHash = () => setRoute(readActiveRoute());
    window.addEventListener('hashchange', onHash);
    window.addEventListener('popstate', onHash);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('popstate', onHash);
    };
  }, []);

  const defaultHomeHashFor = useCallback((me: CustomerSession) => {
    if (!me.email_verified) return '#/verify-email';
    if (me.onboarding_completed === false) {
      if (me.account_type === 'creator') return '#/onboarding/creator';
      if (me.agency_id) return '#/onboarding/agency';
      return '#/onboarding/brand';
    }
    if (me.account_type === 'creator') return '#/c/dash';
    if (me.agency_id) return '#/g/portfolio';
    return '#/b/dash';
  }, []);

  const resolveSafeWorkspaceId = useCallback(
    (me: CustomerSession, candidateWid?: string | null): string | undefined => {
      if (me.account_type !== 'brand_user') return undefined;
      const workspaces = me.workspaces ?? [];
      if (workspaces.length > 0) {
        if (candidateWid && workspaces.some((w) => w.workspace_id === candidateWid)) {
          return candidateWid;
        }
        if (me.workspace_id && workspaces.some((w) => w.workspace_id === me.workspace_id)) {
          return me.workspace_id;
        }
        return workspaces[0]?.workspace_id;
      }
      return me.workspace_id ?? undefined;
    },
    []
  );

  const refreshCustomerData = useCallback(
    async (me: CustomerSession, overrideWid?: string | null) => {
      if (me.account_type === 'brand_user') {
        const candidateWid = overrideWid !== undefined ? overrideWid : selectedWorkspaceId ?? me.workspace_id;
        const safeWid = resolveSafeWorkspaceId(me, candidateWid);
        setCreatorStats(null);
        setOpportunities([]);
        setCreatorWorkspace(null);
        setSelectedWorkspaceId(safeWid ?? null);

        const [boot, acct] = await Promise.all([
          fetchBrandBootstrap(safeWid),
          fetchCustomerAccount(),
        ]);
        setBrandBootstrap(boot);
        setAccountData(acct);
        const savedLocale = (acct.user.locale || 'en').trim().toLowerCase();
        const savedCurrency = (acct.user.display_currency || 'EUR').trim().toUpperCase();
        const savedDateFormat = normalizeDateFormat(acct.user.date_format);
        setUiLocale(savedLocale);
        setDraftLocale(savedLocale);
        setAcctCurrency(savedCurrency);
        setDraftCurrency(savedCurrency);
        setAcctDateFormat(savedDateFormat);
        setDraftDateFormat(savedDateFormat);
        setActiveDisplayPreferences({
          locale: savedLocale,
          displayCurrency: savedCurrency,
          dateFormat: savedDateFormat,
          fxRates: acct.fx_rates,
        });
        if (typeof window !== 'undefined') {
          window.localStorage.setItem('dyna_ui_locale', savedLocale);
          window.localStorage.setItem('dyna_display_currency', savedCurrency);
          window.localStorage.setItem('dyna_date_format', savedDateFormat);
        }
        setPushEnabled(Boolean(acct.user.push_notifications_enabled));
        if (boot.workspace?.id) {
          setSelectedWorkspaceId(boot.workspace.id);
          const [ins, res] = await Promise.all([
            fetchBrandInsights(boot.workspace.id),
            fetchWorkspaceResults(boot.workspace.id),
          ]);
          setBrandInsights(ins);
          setResultsData(res);
        } else {
          setBrandInsights(null);
          setResultsData(null);
        }
      } else {
        setSelectedWorkspaceId(null);
        setBrandBootstrap(null);
        setBrandInsights(null);
        setResultsData(null);
        const [opps, cstats, cw, acct] = await Promise.all([
          fetchCreatorOpportunities(),
          fetchCreatorStats(),
          fetchCreatorWorkspace(),
          fetchCustomerAccount(),
        ]);
        setOpportunities(opps.items);
        setCreatorStats(cstats);
        setCreatorWorkspace(cw);
        setAccountData(acct);
        const savedLocale = (acct.user.locale || 'en').trim().toLowerCase();
        const savedCurrency = (acct.user.display_currency || 'EUR').trim().toUpperCase();
        const savedDateFormat = normalizeDateFormat(acct.user.date_format);
        setUiLocale(savedLocale);
        setDraftLocale(savedLocale);
        setAcctCurrency(savedCurrency);
        setDraftCurrency(savedCurrency);
        setAcctDateFormat(savedDateFormat);
        setDraftDateFormat(savedDateFormat);
        setActiveDisplayPreferences({
          locale: savedLocale,
          displayCurrency: savedCurrency,
          dateFormat: savedDateFormat,
          fxRates: acct.fx_rates,
        });
        if (typeof window !== 'undefined') {
          window.localStorage.setItem('dyna_ui_locale', savedLocale);
          window.localStorage.setItem('dyna_display_currency', savedCurrency);
          window.localStorage.setItem('dyna_date_format', savedDateFormat);
        }
        setPushEnabled(Boolean(acct.user.push_notifications_enabled));
      }
    },
    [selectedWorkspaceId, resolveSafeWorkspaceId]
  );

  const refreshSession = useCallback(async () => {
    const me = await fetchCustomerMe().catch(() => null);
    if (!me) {
      clearSessionScopedState();
      setSession(null);
      return null;
    }
    setSession((prev) => {
      if (prev && (prev.user_id !== me.user_id || prev.account_type !== me.account_type)) {
        clearSessionScopedState();
      }
      return me;
    });
    const safeWid = resolveSafeWorkspaceId(me, me.workspace_id);
    setSelectedWorkspaceId(safeWid ?? null);
    await refreshCustomerData(me, safeWid ?? null);
    return me;
  }, [clearSessionScopedState, refreshCustomerData, resolveSafeWorkspaceId]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const viewAsId = params.get('view_as');
    setActiveImpersonationId(viewAsId);

    const urlInvite = extractGroupInviteCode(readActiveRoute());
    if (urlInvite) {
      writeStoredGroupInvite(urlInvite);
      setPendingGroupInvite(urlInvite);
    }

    fetchCustomerMe(viewAsId)
      .then((me) => {
        setSession(me);
        if (me) {
          const safeWid = resolveSafeWorkspaceId(me, me.workspace_id);
          setSelectedWorkspaceId(safeWid ?? null);
          const cur = readActiveRoute().split('?')[0] || '/';
          if (cur === '/' || cur === '/login' || cur === '/signup') {
            navigateHash(defaultHomeHashFor(me));
          }
          return refreshCustomerData(me, safeWid ?? null);
        }
        clearSessionScopedState();
        return undefined;
      })
      .catch(() => {
        clearSessionScopedState();
        setSession(null);
      })
      .finally(() => setSessionChecked(true));
  }, [clearSessionScopedState, defaultHomeHashFor, navigateHash, refreshCustomerData, resolveSafeWorkspaceId]);

  // Auto-join pending private community group invite once authenticated as a creator
  useEffect(() => {
    if (!session || !pendingGroupInvite) return;
    if (session.account_type !== 'creator') {
      clearPendingGroupInvite();
      setActionError(CREATOR_COPY.commInviteRoleWarn);
      return;
    }
    if (session.email_verified === false || session.onboarding_completed === false) {
      return;
    }
    if (joiningInviteRef.current === pendingGroupInvite) return;
    joiningInviteRef.current = pendingGroupInvite;
    const code = pendingGroupInvite;

    joinCommunityGroupByInvite(code)
      .then(async (joined) => {
        clearPendingGroupInvite();
        await refreshCustomerData(session, null);
        navigateHash('#/c/community');
        window.setTimeout(() => {
          setActionBanner(`${CREATOR_COPY.commInviteJoinedNotice} ${joined.name}`);
        }, 60);
      })
      .catch((err) => {
        clearPendingGroupInvite();
        setActionError(err instanceof Error ? err.message : CREATOR_COPY.commInviteBannerTitle);
      });
  }, [
    session,
    pendingGroupInvite,
    clearPendingGroupInvite,
    refreshCustomerData,
    navigateHash,
    setActionBanner,
    setActionError,
  ]);

  useEffect(() => {
    if (!guideOpen) return;
    const roleCategory =
      session?.account_type === 'creator'
        ? 'creators'
        : session?.agency_id
          ? 'agencies'
          : 'brands';
    fetchPublicHelp({ category: roleCategory, q: guideQuery })
      .then((r) => {
        const scoped = r.items.filter((item) => {
          const cat = (item.category || '').toLowerCase();
          if (session?.account_type === 'creator') {
            return cat !== 'brands' && cat !== 'agencies';
          }
          return cat !== 'creators';
        });
        setGuideItems(scoped);
      })
      .catch(() => {});
  }, [guideOpen, guideQuery, session?.account_type, session?.agency_id]);

  // Enforce mandatory email verification gate and keep signed-in users inside the app
  useEffect(() => {
    if (!session) return;
    const cur = route.split('?')[0] || '/';
    if (!session.email_verified) {
      if (cur !== '/verify-email') {
        navigateHash('#/verify-email');
      }
      return;
    }
    if (cur === '/' || cur === '/login' || cur === '/signup') {
      navigateHash(defaultHomeHashFor(session));
    }
  }, [session, route, navigateHash, defaultHomeHashFor]);

  // Fetch Creator Reference Rate when viewing Account Settings
  useEffect(() => {
    if (!session || session.account_type !== 'creator') return;
    const cur = route.split('?')[0] || '/';
    if (cur !== '/account') return;
    fetch('/api/v1/creator/reference-rate', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        const minor =
          typeof data.reference_rate_minor === 'number'
            ? data.reference_rate_minor
            : typeof data.starting_fee_minor === 'number'
              ? data.starting_fee_minor
              : null;
        if (minor !== null) {
          setRefRateMajor(String(Math.round(minor / 100)));
        } else if (typeof data.reference_rate_major === 'number') {
          setRefRateMajor(String(Math.round(data.reference_rate_major)));
        }
        if (typeof data.currency === 'string' && data.currency) {
          setRefRateCurrency(data.currency);
        }
        if (typeof data.notes === 'string') {
          setRefRateNotes(data.notes);
        }
      })
      .catch(() => {});
  }, [session, route]);

  const currentCleanForTelemetry = route.split('?')[0] || '/';
  const isBrandSession = Boolean(session && session.account_type === 'brand_user');
  const brandWidForTelemetry = selectedWorkspaceId ?? session?.workspace_id ?? brandBootstrap?.workspace?.id ?? null;

  useDwellTelemetry({
    enabled: isBrandSession && currentCleanForTelemetry === '/b/brain',
    role: 'brand',
    workspaceId: brandWidForTelemetry,
    entityType: 'brand',
    entityId: brandWidForTelemetry,
    eventName: 'brand_brain_dwell',
    route: '/b/brain',
    targetElement: 'brand_brain_view',
  });

  useDwellTelemetry({
    enabled:
      isBrandSession &&
      (currentCleanForTelemetry === '/b/insights' || currentCleanForTelemetry === '/b/goals'),
    role: 'brand',
    workspaceId: brandWidForTelemetry,
    entityType: 'brand',
    entityId: brandWidForTelemetry,
    eventName: 'performance_kpi_dwell',
    route: currentCleanForTelemetry,
    targetElement: 'brand_performance_view',
  });

  const handleAuthenticated = async (me: CustomerSession) => {
    clearStaleImpersonationState();
    clearSessionScopedState();
    clearAllToasts();
    const safeWid = resolveSafeWorkspaceId(me, me.workspace_id);
    setSession(me);
    setSelectedWorkspaceId(safeWid ?? null);
    await refreshCustomerData(me, safeWid ?? null);
    navigateHash(defaultHomeHashFor(me));
  };

  const handleLogout = async () => {
    closeAllNavPopovers();
    await customerLogout().catch(() => {});
    clearStaleImpersonationState();
    clearSessionScopedState();
    clearAllToasts();
    setSession(null);
    navigateHash('#/login');
  };

  const handleSwitchWorkspace = async (wid: string) => {
    if (!session || session.account_type !== 'brand_user') return;
    const safeWid = resolveSafeWorkspaceId(session, wid);
    setSelectedWorkspaceId(safeWid ?? null);
    await refreshCustomerData(session, safeWid ?? null);
  };

  if (!sessionChecked) {
    return (
      <div className="shellA" data-role="brand">
        <div className="bloom b1" aria-hidden="true" />
        <div className="bloom b2" aria-hidden="true" />
        <main className="page">
          <div className="card raised">{t('common.loading')}</div>
        </main>
      </div>
    );
  }

  const cleanRoute = route.split('?')[0] || '/';

  // Blocker B6 / D-50: /admin path on customer port always renders AccessDeniedView!
  if (isAdminPath(cleanRoute)) {
    return (
      <div className="shellA" data-role={session?.account_type === 'creator' ? 'creator' : 'brand'}>
        <div className="bloom b1" aria-hidden="true" />
        <div className="bloom b2" aria-hidden="true" />
        <AccessDeniedView
          title={t('access.denied.title')}
          description={t('access.denied.desc')}
          homeLabel={t('access.denied.home')}
          askLabel={t('access.denied.ask')}
          requestedNote={t('access.denied.sent')}
          onGoHome={() => navigateHash(session ? defaultHomeHashFor(session) : '#/')}
          onAskAccess={
            session
              ? async () => {
                  await createAccessRequest({
                    requested_route: cleanRoute,
                    target_scope: 'super_admin',
                    workspace_id: session.workspace_id,
                  });
                }
              : undefined
          }
        />
      </div>
    );
  }

  // Mandatory email verification gate (v1): block workspace access until email is verified
  if (session && !session.email_verified) {
    return (
      <OnboardingPages
        route="/verify-email"
        session={session}
        pendingGroupInvite={pendingGroupInvite}
        onDismissGroupInvite={clearPendingGroupInvite}
        onNavigateHash={navigateHash}
        onAuthenticated={handleAuthenticated}
        onRefreshSession={refreshSession}
        onLogout={handleLogout}
        t={t}
      />
    );
  }

  // Dedicated Verification, Onboarding, Invitation & Private Creator Group Invite screens (B4, D-47, D-53, v4)
  const shouldShowCreatorInviteAuth = Boolean(
    !session &&
      pendingGroupInvite &&
      (cleanRoute === '/' ||
        cleanRoute === '/login' ||
        cleanRoute === '/signup' ||
        !isPublicRoute(route))
  );
  if (isOnboardingRoute(route) || shouldShowCreatorInviteAuth) {
    return (
      <OnboardingPages
        route={shouldShowCreatorInviteAuth && cleanRoute !== '/login' ? '/signup' : route}
        session={session}
        pendingGroupInvite={pendingGroupInvite}
        onDismissGroupInvite={clearPendingGroupInvite}
        onNavigateHash={navigateHash}
        onAuthenticated={handleAuthenticated}
        onRefreshSession={refreshSession}
        onLogout={handleLogout}
        t={t}
      />
    );
  }

  // Render auth/legal PublicPages if signed out (first page is always Login), or explicit legal/help sub-route when signed in
  const isUnauthAllowedRoute = (r: string): boolean => {
    const c = r.split('?')[0];
    return (
      c === '/login' ||
      c === '/signup' ||
      c === '/reset' ||
      c === '/forgot-password' ||
      c === '/reset-password' ||
      c === '/legal/terms' ||
      c === '/legal/privacy' ||
      c === '/legal/cookies' ||
      c === '/terms' ||
      c === '/privacy' ||
      c === '/cookies'
    );
  };
  if (
    !session ||
    (isPublicRoute(route) &&
      cleanRoute !== '/' &&
      cleanRoute !== '/login' &&
      cleanRoute !== '/signup')
  ) {
    const pubRoute = !session && !isUnauthAllowedRoute(route) ? '/login' : route;
    return (
      <PublicPages
        route={pubRoute}
        session={session}
        onNavigateHash={navigateHash}
        onAuthenticated={handleAuthenticated}
        t={t}
      />
    );
  }

  const isCreator = session.account_type === 'creator';
  const hasAgency = Boolean(session.agency_id);
  const effectiveRoute =
    cleanRoute === '/' || cleanRoute === '/login' || cleanRoute === '/signup'
      ? defaultHomeHashFor(session).slice(1)
      : route;
  const effectiveCleanRoute = effectiveRoute.split('?')[0] || (isCreator ? '/c/dash' : '/b/dash');
  const activeWorkspaceId = selectedWorkspaceId ?? session.workspace_id ?? brandBootstrap?.workspace?.id ?? '';
  const activeWorkspaceName =
    brandBootstrap?.workspace?.name ?? session.workspace_name ?? session.display_name;
  const activeCreatorJobsCount = (creatorWorkspace?.jobs ?? []).filter(
    (j) => !['paid', 'paid_out', 'completed', 'cancelled'].includes(j.status)
  ).length;
  const notifications = isCreator
    ? creatorWorkspace?.notifications ?? []
    : brandBootstrap?.notifications ?? [];
  const unreadCount = notifications.filter((n) => {
    return !n.read;
  }).length;

  // Dynamic live activity badges across Brand and Creator top navigation (correction_v5)
  const brandCampaignsBadge = (brandBootstrap?.campaigns ?? []).filter(
    (c) => !['draft', 'cancelled', 'archived', 'completed'].includes(c.status)
  ).length;

  const brandCreatorsBadge = brandBootstrap?.creators_directory?.length ?? 0;

  const brandReviewAssetsCount = (brandBootstrap?.jobs ?? []).filter((j) =>
    ['submitted_for_review', 'revision_requested'].includes(j.status)
  ).length;
  const brandActiveShippingCount = (brandBootstrap?.shipping_tasks ?? []).filter((s) =>
    ['ready_to_ship', 'pending', 'awaiting_shipment', 'awaiting_pickup', 'issue'].includes(
      s.status
    )
  ).length;
  const brandContentBadge = brandReviewAssetsCount + brandActiveShippingCount;

  const brandUnreadMsgNotifs = (brandBootstrap?.notifications ?? []).filter(
    (n) => !n.read && /msg|message|thread|chat/i.test(`${n.code} ${n.title}`)
  ).length;
  const brandUnreadThreads = (brandBootstrap?.threads ?? []).filter((th) => {
    const last = th.messages[th.messages.length - 1];
    return Boolean(last && !last.is_me);
  }).length;
  const brandMessagesBadge = Math.max(brandUnreadMsgNotifs, brandUnreadThreads);

  const creatorUnreadMsgNotifs = (creatorWorkspace?.notifications ?? []).filter(
    (n) => !n.read && /msg|message|thread|chat/i.test(`${n.code} ${n.title}`)
  ).length;
  const creatorUnreadThreads = (creatorWorkspace?.threads ?? []).filter((th) => {
    const last = th.messages[th.messages.length - 1];
    return Boolean(last && !last.is_me);
  }).length;
  const creatorMessagesBadge = Math.max(creatorUnreadMsgNotifs, creatorUnreadThreads);

  const creatorWalletWholeMajor =
    creatorWorkspace?.wallet.available_whole_major ??
    Math.round((creatorWorkspace?.wallet.available_minor ?? 0) / 100);

  // Blocker B6 / D-50: role mismatch or unknown route -> AccessDeniedView!
  const routeAllowed = isCreator
    ? isAllowedCreatorRoute(effectiveCleanRoute)
    : isAllowedBrandRoute(effectiveCleanRoute, hasAgency);

  const creatorHomeOn =
    effectiveCleanRoute === '/c' ||
    effectiveCleanRoute === '/c/dash' ||
    effectiveCleanRoute === '/c/home' ||
    effectiveCleanRoute === '/c/stats' ||
    effectiveCleanRoute === '/c/calendar';
  const creatorOppsOn =
    effectiveCleanRoute.startsWith('/c/opps') ||
    effectiveCleanRoute.startsWith('/c/opp/') ||
    effectiveCleanRoute === '/c/applications';
  const creatorJobsOn =
    effectiveCleanRoute === '/c/jobs' ||
    effectiveCleanRoute.startsWith('/c/job/') ||
    effectiveCleanRoute.startsWith('/c/upload/');
  const creatorMessagesOn = effectiveCleanRoute === '/c/messages';
  const creatorDiaryOn = effectiveCleanRoute === '/c/diary';
  const creatorGrowNavOn =
    effectiveCleanRoute === '/c/grow' || effectiveCleanRoute.startsWith('/c/grow/');
  const creatorGrowOn = creatorGrowNavOn || creatorDiaryOn;
  const creatorCommunityOn =
    effectiveCleanRoute.startsWith('/c/community') || effectiveCleanRoute.startsWith('/c/shop');

  const brandHomeOn =
    effectiveCleanRoute === '/b/dash' ||
    effectiveCleanRoute === '/b/insights' ||
    effectiveCleanRoute === '/b/calendar';
  const brandCampaignsOn =
    effectiveCleanRoute === '/b/campaigns' ||
    effectiveCleanRoute === '/b/new' ||
    effectiveCleanRoute === '/b/qualify' ||
    effectiveCleanRoute === '/b/applications' ||
    effectiveCleanRoute.startsWith('/b/c/') ||
    effectiveCleanRoute.startsWith('/b/review/');
  const brandCreatorsOn =
    effectiveCleanRoute === '/b/find' ||
    effectiveCleanRoute === '/b/saved' ||
    effectiveCleanRoute.startsWith('/creator/');
  const brandContentOn = effectiveCleanRoute === '/b/assets' || effectiveCleanRoute === '/b/shipping';
  const brandMessagesOn = effectiveCleanRoute === '/b/messages';
  const brandBrainOn = effectiveCleanRoute === '/b/brain';
  const brandSettingsOn =
    effectiveCleanRoute === '/b/workspace' ||
    effectiveCleanRoute === '/b/goals' ||
    effectiveCleanRoute === '/b/people' ||
    effectiveCleanRoute === '/b/settings' ||
    effectiveCleanRoute === '/b/billing' ||
    effectiveCleanRoute === '/b/payments';

  type SubnavEntry =
    | { kind: 'link'; hash: string; label: string }
    | { kind: 'group'; id: string; items: { hash: string; label: string }[] };

  const mkLinks = (items: { hash: string; label: string }[]): SubnavEntry[] =>
    items.map((it) => ({ kind: 'link', ...it }));

  // Secondary .subnav pills for active section (deduplicated: Brand Settings lives in the gear menu only)
  const subnavItems: SubnavEntry[] = isCreator
    ? creatorHomeOn
      ? mkLinks([
          { hash: '#/c/dash', label: t('creator.sub.dashboard') },
          { hash: '#/c/stats', label: t('creator.sub.stats') },
          { hash: '#/c/calendar', label: t('creator.sub.calendar') },
        ])
      : creatorOppsOn
        ? mkLinks([
            { hash: '#/c/opps', label: t('creator.opp.sub_briefs') },
            { hash: '#/c/opps?saved=1', label: t('creator.opp.saved_tab') },
            { hash: '#/c/applications', label: t('creator.opp.sub_apps') },
          ])
        : creatorGrowOn
          ? [
              { kind: 'link', hash: '#/c/grow', label: t('creator.grow.sub_overview') },
              { kind: 'link', hash: '#/c/grow/goals', label: t('creator.grow.sub_goals') },
              { kind: 'link', hash: '#/c/diary', label: t('v4.creator.diary.nav') },
              { kind: 'link', hash: '#/c/grow/challenges', label: t('creator.grow.sub_challenges') },
              {
                kind: 'group',
                id: 'grow-academy-studio',
                items: [
                  { hash: '#/c/grow/academy', label: t('creator.grow.sub_academy') },
                  { hash: '#/c/grow/studio', label: t('creator.grow.sub_studio') },
                ],
              },
            ]
          : creatorCommunityOn
            ? mkLinks([
                { hash: '#/c/community', label: t('nav.community') },
                { hash: '#/c/community/guidelines', label: t('creator.community.sub_guidelines') },
                { hash: '#/c/shop', label: t('creator.community.sub_shop') },
                { hash: '#/c/shop/purchases', label: t('creator.shop.sub_purchases') },
              ])
            : effectiveCleanRoute === '/c/profile' ||
                effectiveCleanRoute === '/c/portfolio' ||
                effectiveCleanRoute === '/c/onboarding'
              ? mkLinks([
                  { hash: '#/c/profile', label: t('creator.account.sub_profile') },
                  { hash: '#/c/portfolio', label: t('creator.account.sub_portfolio') },
                  { hash: '#/c/diary', label: t('v4.creator.diary.nav') },
                  { hash: '#/c/onboarding', label: t('creator.onboarding.title') },
                ])
              : []
    : effectiveCleanRoute.startsWith('/g/')
      ? mkLinks([
          { hash: '#/g/portfolio', label: t('agency.portfolio.title') },
          { hash: '#/g/clients/new', label: t('agency.clients.new_title') },
          { hash: '#/g/team', label: t('agency.team.title') },
          { hash: '#/g/billing', label: t('agency.billing.title') },
        ])
      : brandCampaignsOn
        ? mkLinks([
            { hash: '#/b/campaigns', label: t('brand.sub.all_campaigns') },
            { hash: '#/b/new', label: t('brand.sub.new_campaign') },
            { hash: '#/b/qualify', label: t('brand.sub.qualifier') },
            { hash: '#/b/applications', label: t('brand.sub.applications') },
          ])
        : brandCreatorsOn
          ? mkLinks([
              { hash: '#/b/find', label: t('brand.sub.find_creators') },
              { hash: '#/b/saved', label: t('brand.sub.saved_creators') },
            ])
          : brandContentOn
            ? mkLinks([
                { hash: '#/b/assets', label: t('brand.sub.assets') },
                { hash: '#/b/shipping', label: t('brand.sub.shipping') },
              ])
            : brandSettingsOn
              ? []
              : brandHomeOn
                ? mkLinks([
                    { hash: '#/b/dash', label: t('brand.sub.dash') },
                    { hash: '#/b/insights', label: t('brand.sub.insights') },
                    { hash: '#/b/calendar', label: t('brand.sub.calendar') },
                  ])
                : [];

  const isSubnavOn = (targetHash: string): boolean => {
    if (targetHash === '#/c/opps?saved=1') {
      return effectiveCleanRoute === '/c/opps' && effectiveRoute.includes('saved=1');
    }
    if (targetHash === '#/c/opps') {
      return (
        (effectiveCleanRoute === '/c/opps' && !effectiveRoute.includes('saved=1')) ||
        effectiveCleanRoute.startsWith('/c/opp/')
      );
    }
    if (targetHash === '#/c/dash') {
      return (
        effectiveCleanRoute === '/c/dash' ||
        effectiveCleanRoute === '/c/home' ||
        effectiveCleanRoute === '/c'
      );
    }
    if (targetHash === '#/c/grow/challenges') {
      return (
        effectiveCleanRoute === '/c/grow/challenges' ||
        effectiveCleanRoute.startsWith('/c/grow/challenges/')
      );
    }
    if (targetHash === '#/c/grow/academy') {
      return (
        effectiveCleanRoute === '/c/grow/academy' ||
        effectiveCleanRoute.startsWith('/c/grow/academy/')
      );
    }
    if (targetHash === '#/c/community') {
      return (
        effectiveCleanRoute === '/c/community' ||
        effectiveCleanRoute.startsWith('/c/community/post/')
      );
    }
    return `#${effectiveRoute}` === targetHash || `#${effectiveCleanRoute}` === targetHash;
  };

  const homeHref = isCreator
    ? '#/c/dash'
    : hasAgency && !activeWorkspaceId
      ? '#/g/portfolio'
      : '#/b/dash';

  return (
    <div className="shellA navv13" data-role={isCreator ? 'creator' : 'brand'}>
      <div className="bloom b1" aria-hidden="true" />
      <div className="bloom b2" aria-hidden="true" />

      {session.impersonation && (
        <div className="preview-banner" role="status">
          <span>
            {t('shell.preview_mode', { reason: session.impersonation.reason_code })}
          </span>
          <button
            type="button"
            className="btn sm"
            onClick={() => {
              clearStaleImpersonationState();
              clearSessionScopedState();
              clearAllToasts();
              window.location.href = '/#/';
            }}
          >
            {t('shell.exit_preview')}
          </button>
        </div>
      )}

      {session.email_verified === false && (
        <div className="preview-banner" role="status">
          <span>{t('auth.verify.banner')}</span>
          <button
            type="button"
            className="btn sm primary"
            onClick={() => navigateHash('#/verify-email')}
          >
            {t('auth.verify.banner_cta')}
          </button>
        </div>
      )}

      <header className="canopy">
        <div className="canopy-top">
          <a
            href={homeHref}
            onClick={(e) => onHashAnchorClick(e, homeHref)}
            style={{ textDecoration: 'none' }}
          >
            <CanopyBrandMark mode={isCreator ? 'creator' : 'brand'} />
          </a>

          {!isCreator && (session.workspaces?.length ?? 0) > 0 && (
            <div className="ws-sw">
              <select
                aria-label={t('brand.sub.workspace')}
                value={activeWorkspaceId}
                onChange={(e) => handleSwitchWorkspace(e.target.value)}
              >
                {(session.workspaces ?? []).map((ws) => (
                  <option value={ws.workspace_id} key={ws.workspace_id}>
                    {ws.workspace_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <nav id="topnav" aria-label={t('app.brand.name')}>
            {!isCreator ? (
              <>
                <a
                  href="#/b/dash"
                  className={`dyna-nav-glow-btn ${brandHomeOn ? 'on active' : ''}`}
                  aria-current={brandHomeOn ? 'page' : undefined}
                  onClick={(e) => onHashAnchorClick(e, '#/b/dash')}
                >
                  <CanopyIcon name="home" size={15} />
                  <span className="l">{t('brand.nav.home')}</span>
                </a>
                <a
                  href="#/b/campaigns"
                  className={`dyna-nav-glow-btn ${brandCampaignsOn ? 'on active' : ''}`}
                  aria-current={brandCampaignsOn ? 'page' : undefined}
                  onClick={(e) => onHashAnchorClick(e, '#/b/campaigns')}
                >
                  <CanopyIcon name="camp" size={15} />
                  <span className="l">{t('brand.nav.campaigns')}</span>
                  {brandCampaignsBadge > 0 && (
                    <span className="cnt">{brandCampaignsBadge}</span>
                  )}
                </a>
                <a
                  href="#/b/find"
                  className={`dyna-nav-glow-btn ${brandCreatorsOn ? 'on active' : ''}`}
                  aria-current={brandCreatorsOn ? 'page' : undefined}
                  onClick={(e) => onHashAnchorClick(e, '#/b/find')}
                >
                  <CanopyIcon name="users" size={15} />
                  <span className="l">{t('brand.nav.creators')}</span>
                  {brandCreatorsBadge > 0 && (
                    <span className="cnt">{brandCreatorsBadge}</span>
                  )}
                </a>
                <a
                  href="#/b/assets"
                  className={`dyna-nav-glow-btn ${brandContentOn ? 'on active' : ''}`}
                  aria-current={brandContentOn ? 'page' : undefined}
                  onClick={(e) => onHashAnchorClick(e, '#/b/assets')}
                >
                  <CanopyIcon name="film" size={15} />
                  <span className="l">{t('brand.nav.content')}</span>
                  {brandContentBadge > 0 && (
                    <span className="cnt">{brandContentBadge}</span>
                  )}
                </a>
                <a
                  href="#/b/brain"
                  className={`dyna-nav-glow-btn ${brandBrainOn ? 'on active' : ''}`}
                  aria-current={brandBrainOn ? 'page' : undefined}
                  onClick={(e) => onHashAnchorClick(e, '#/b/brain')}
                >
                  <CanopyIcon name="spark" size={15} />
                  <span className="l">{'Brand Brain'}</span>
                </a>
                {hasAgency && (
                  <a
                    href="#/g/portfolio"
                    className={`dyna-nav-glow-btn ${effectiveCleanRoute.startsWith('/g/') ? 'on active' : ''}`}
                    aria-current={effectiveCleanRoute.startsWith('/g/') ? 'page' : undefined}
                    onClick={(e) => onHashAnchorClick(e, '#/g/portfolio')}
                  >
                    <CanopyIcon name="building" size={15} />
                    <span className="l">{t('brand.nav.agency')}</span>
                  </a>
                )}
              </>
            ) : (
              <>
                <a
                  href="#/c/dash"
                  className={`dyna-nav-glow-btn ${creatorHomeOn ? 'on active' : ''}`}
                  aria-current={creatorHomeOn ? 'page' : undefined}
                  onClick={(e) => onHashAnchorClick(e, '#/c/dash')}
                >
                  <CanopyIcon name="home" size={15} />
                  <span className="l">{t('nav.home')}</span>
                </a>
                <a
                  href="#/c/opps"
                  className={`dyna-nav-glow-btn ${creatorOppsOn ? 'on active' : ''}`}
                  aria-current={creatorOppsOn ? 'page' : undefined}
                  onClick={(e) => onHashAnchorClick(e, '#/c/opps')}
                >
                  <CanopyIcon name="spark" size={15} />
                  <span className="l">{t('nav.opportunities')}</span>
                </a>
                <a
                  href="#/c/jobs"
                  className={`dyna-nav-glow-btn ${creatorJobsOn ? 'on active' : ''}`}
                  aria-current={creatorJobsOn ? 'page' : undefined}
                  onClick={(e) => onHashAnchorClick(e, '#/c/jobs')}
                >
                  <CanopyIcon name="film" size={15} />
                  <span className="l">{t('nav.my_campaigns')}</span>
                  {activeCreatorJobsCount > 0 && (
                    <span className="cnt">{activeCreatorJobsCount}</span>
                  )}
                </a>
                <a
                  href="#/c/grow"
                  className={`dyna-nav-glow-btn ${creatorGrowNavOn ? 'on active' : ''}`}
                  aria-current={creatorGrowNavOn ? 'page' : undefined}
                  onClick={(e) => onHashAnchorClick(e, '#/c/grow')}
                >
                  <CanopyIcon name="plant" size={15} />
                  <span className="l">{t('nav.grow')}</span>
                </a>
                <a
                  href="#/c/diary"
                  className={`dyna-nav-glow-btn ${creatorDiaryOn ? 'on active' : ''}`}
                  aria-current={creatorDiaryOn ? 'page' : undefined}
                  onClick={(e) => onHashAnchorClick(e, '#/c/diary')}
                >
                  <CanopyIcon name="book" size={15} />
                  <span className="l">{t('v4.creator.diary.nav')}</span>
                </a>
                <a
                  href="#/c/community"
                  className={`dyna-nav-glow-btn ${creatorCommunityOn ? 'on active' : ''}`}
                  aria-current={creatorCommunityOn ? 'page' : undefined}
                  onClick={(e) => onHashAnchorClick(e, '#/c/community')}
                >
                  <CanopyIcon name="users" size={15} />
                  <span className="l">{t('nav.community')}</span>
                </a>
              </>
            )}
          </nav>

          <div className="end">
            {!isCreator ? (
              <>
                <a
                  href="#/b/new"
                  className={`ctl ai dyna-nav-glow-btn ${effectiveCleanRoute === '/b/new' ? 'on active' : ''}`}
                  aria-current={effectiveCleanRoute === '/b/new' ? 'page' : undefined}
                  onClick={(e) => onHashAnchorClick(e, '#/b/new')}
                >
                  <CanopyIcon name="spark" size={14} />
                  <span className="ctl-label">{t('shell.new_campaign')}</span>
                </a>
                <button
                  type="button"
                  className={`icon-btn dyna-nav-glow-btn ${askDynaOpen ? 'on active' : ''}`}
                  aria-label={t('nav.ask_dyna')}
                  title={t('nav.ask_dyna')}
                  onClick={() => {
                    setAskDynaTab('team');
                    setAskDynaOpen(true);
                  }}
                >
                  <CanopyIcon name="spark" size={16} />
                </button>
              </>
            ) : (
              <>
                <a
                  href="#/c/wallet"
                  className={`wallet-chip dyna-nav-glow-btn ${effectiveCleanRoute === '/c/wallet' ? 'on active' : ''}`}
                  aria-current={effectiveCleanRoute === '/c/wallet' ? 'page' : undefined}
                  title={t('nav.wallet')}
                  onClick={(e) => onHashAnchorClick(e, '#/c/wallet')}
                >
                  <CanopyIcon name="wallet" size={14} />
                  <span className="num">
                    {formatWholeMoneyMajor(
                      creatorWalletWholeMajor,
                      creatorWorkspace?.wallet.currency ?? 'EUR'
                    )}
                  </span>
                </a>
                <a
                  href="#/c/guide"
                  className={`icon-btn dyna-nav-glow-btn ${effectiveCleanRoute === '/c/guide' ? 'on active' : ''}`}
                  aria-current={effectiveCleanRoute === '/c/guide' ? 'page' : undefined}
                  aria-label={t('nav.ask_dyna')}
                  title={t('nav.ask_dyna')}
                  onClick={(e) => onHashAnchorClick(e, '#/c/guide')}
                >
                  <CanopyIcon name="spark" size={16} />
                </a>
              </>
            )}

            <a
              href={isCreator ? '#/c/messages' : '#/b/messages'}
              className={`icon-btn dyna-nav-glow-btn ${(isCreator ? creatorMessagesOn : brandMessagesOn) ? 'on active' : ''}`}
              aria-current={(isCreator ? creatorMessagesOn : brandMessagesOn) ? 'page' : undefined}
              aria-label={isCreator ? t('nav.messages') : t('brand.nav.messages')}
              title={isCreator ? t('nav.messages') : t('brand.nav.messages')}
              onClick={(e) =>
                onHashAnchorClick(e, isCreator ? '#/c/messages' : '#/b/messages')
              }
            >
              <CanopyIcon name="msg" size={16} />
              {(isCreator ? creatorMessagesBadge : brandMessagesBadge) > 0 && (
                <span className="dot-n">
                  {(isCreator ? creatorMessagesBadge : brandMessagesBadge) > 9
                    ? '9+'
                    : isCreator
                      ? creatorMessagesBadge
                      : brandMessagesBadge}
                </span>
              )}
            </a>

            <a
              href={isCreator ? '#/c/notifications' : '#/b/notifications'}
              className={`icon-btn dyna-nav-glow-btn ${effectiveCleanRoute.endsWith('/notifications') ? 'on active' : ''}`}
              aria-current={effectiveCleanRoute.endsWith('/notifications') ? 'page' : undefined}
              aria-label={t('shell.notifications')}
              title={t('shell.notifications')}
              onClick={(e) =>
                onHashAnchorClick(e, isCreator ? '#/c/notifications' : '#/b/notifications')
              }
            >
              <CanopyIcon name="bell" size={16} />
              {unreadCount > 0 && <span className="dot-n">{unreadCount > 9 ? '9+' : unreadCount}</span>}
            </a>

            {!isCreator && (
              <details className="nav-pop">
                <summary
                  className={`icon-btn dyna-nav-glow-btn ${brandSettingsOn ? 'on active' : ''}`}
                  aria-label={t('shell.settings_menu')}
                  title={t('shell.settings_menu')}
                >
                  <CanopyIcon name="gear" size={16} />
                </summary>
                <div className="pop-panel">
                  <div className="pop-head">
                    <strong>{t('shell.settings_menu')}</strong>
                  </div>
                  {(
                    [
                      ['#/b/workspace', 'brand.sub.workspace', 'gear'],
                      ['#/b/brain', 'v4.brand.brain.title', 'spark'],
                      ['#/b/goals', 'v3.brand.goals_merged_title', 'chart'],
                      ['#/b/people', 'brand.sub.people', 'users'],
                      ['#/b/settings', 'brand.sub.settings', 'euro'],
                      ['#/b/billing', 'brand.sub.billing', 'pay'],
                      ['#/b/payments', 'brand.sub.payments', 'pay'],
                    ] as const
                  ).map(([h, lk, icoName]) => (
                    <a
                      href={h}
                      key={h}
                      className={effectiveCleanRoute === h.slice(1) ? 'on' : ''}
                      onClick={(e) => onHashAnchorClick(e, h)}
                    >
                      <CanopyIcon name={icoName} size={15} />
                      <span>{t(lk)}</span>
                    </a>
                  ))}
                </div>
              </details>
            )}

            <details className="nav-pop acct">
              <summary
                aria-label={t('shell.account_menu')}
                title={t('shell.account_menu')}
                style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', borderRadius: '999px' }}
              >
                <span className="me">
                  {isCreator ? (
                    <UserAvatar
                      name={creatorWorkspace?.profile.short_name || session.display_name}
                      size="sm"
                      tone="creator"
                      ringed
                      photoUrl={creatorWorkspace?.profile.photo_url}
                    />
                  ) : (
                    <BrandLogoSquare name={activeWorkspaceName} size={30} />
                  )}
                </span>
              </summary>
              <div className="pop-panel">
                <div className="pop-head">
                  <strong>{session.display_name}</strong>
                  <span className="tiny muted">{session.email}</span>
                  <span className="tiny muted">
                    {isCreator
                      ? CREATOR_COPY.roleCreatorAccount
                      : hasAgency
                        ? CREATOR_COPY.roleAgencyAccount
                        : `${CREATOR_COPY.roleBrandAccount} · ${activeWorkspaceName}`}
                  </span>
                </div>
                <a
                  href="#/account"
                  className={cleanRoute === '/account' ? 'on' : ''}
                  onClick={(e) => onHashAnchorClick(e, '#/account')}
                >
                  <CanopyIcon name="gear" size={15} />
                  <span>{t('shell.account_menu')}</span>
                </a>
                {isCreator && (
                  <>
                    <a
                      href="#/c/profile"
                      className={cleanRoute === '/c/profile' ? 'on' : ''}
                      onClick={(e) => onHashAnchorClick(e, '#/c/profile')}
                    >
                      <CanopyIcon name="user" size={15} />
                      <span>{t('creator.account.sub_profile')}</span>
                    </a>
                    <a
                      href="#/c/portfolio"
                      className={cleanRoute === '/c/portfolio' ? 'on' : ''}
                      onClick={(e) => onHashAnchorClick(e, '#/c/portfolio')}
                    >
                      <CanopyIcon name="grid" size={15} />
                      <span>{t('creator.account.sub_portfolio')}</span>
                    </a>
                    <a
                      href="#/c/diary"
                      className={cleanRoute === '/c/diary' ? 'on' : ''}
                      onClick={(e) => onHashAnchorClick(e, '#/c/diary')}
                    >
                      <CanopyIcon name="book" size={15} />
                      <span>{t('v4.creator.diary.nav')}</span>
                    </a>
                    <a
                      href="#/c/wallet"
                      className={cleanRoute === '/c/wallet' ? 'on' : ''}
                      onClick={(e) => onHashAnchorClick(e, '#/c/wallet')}
                    >
                      <CanopyIcon name="wallet" size={15} />
                      <span>{t('nav.wallet')}</span>
                    </a>
                    <a
                      href="#/c/shop/purchases"
                      className={cleanRoute === '/c/shop/purchases' ? 'on' : ''}
                      onClick={(e) => onHashAnchorClick(e, '#/c/shop/purchases')}
                    >
                      <CanopyIcon name="bag" size={15} />
                      <span>{t('creator.shop.sub_purchases')}</span>
                    </a>
                    <a
                      href="#/c/onboarding"
                      className={cleanRoute === '/c/onboarding' ? 'on' : ''}
                      onClick={(e) => onHashAnchorClick(e, '#/c/onboarding')}
                    >
                      <CanopyIcon name="check" size={15} />
                      <span>{t('creator.onboarding.title')}</span>
                    </a>
                  </>
                )}
                {hasAgency && (
                  <a
                    href="#/g/portfolio"
                    className={cleanRoute.startsWith('/g/') ? 'on' : ''}
                    onClick={(e) => onHashAnchorClick(e, '#/g/portfolio')}
                  >
                    <CanopyIcon name="building" size={15} />
                    <span>{t('shell.agency_hub')}</span>
                  </a>
                )}
                <a
                  href={isCreator ? '#/c/notifications' : '#/b/notifications'}
                  className={cleanRoute.endsWith('/notifications') ? 'on' : ''}
                  onClick={(e) =>
                    onHashAnchorClick(e, isCreator ? '#/c/notifications' : '#/b/notifications')
                  }
                >
                  <CanopyIcon name="bell" size={15} />
                  <span>{t('shell.notifications')}</span>
                </a>
                <a
                  href="#/support"
                  className={cleanRoute === '/support' ? 'on' : ''}
                  onClick={(e) => onHashAnchorClick(e, '#/support')}
                >
                  <CanopyIcon name="inbox" size={15} />
                  <span>{t('shell.open_full_support')}</span>
                </a>
                <a
                  href="#/terms"
                  onClick={(e) => onHashAnchorClick(e, '#/terms')}
                >
                  <CanopyIcon name="shield" size={15} />
                  <span>{CREATOR_COPY.navPolicies}</span>
                  <span className="tiny muted" style={{ marginLeft: 'auto' }}>{'Pending legal review'}</span>
                </a>
                <div className="pop-foot">
                  <button type="button" className="btn sm" onClick={handleLogout}>
                    <CanopyIcon name="logout" size={14} />
                    <span>{t('auth.logout')}</span>
                  </button>
                </div>
              </div>
            </details>
          </div>
        </div>
      </header>

      {/* Secondary .subnav pill bar */}
      {routeAllowed &&
        effectiveCleanRoute !== '/account' &&
        effectiveCleanRoute !== '/support' &&
        subnavItems.length > 0 && (
          <div className="subnav-wrap">
            <nav className="subnav" aria-label={t('app.brand.name')}>
              {subnavItems.map((entry) => {
                if (entry.kind === 'group') {
                  return (
                    <div className="subnav-group" key={entry.id}>
                      {entry.items.map((it) => {
                        const on = isSubnavOn(it.hash);
                        return (
                          <a
                            href={it.hash}
                            key={it.hash}
                            className={on ? 'on' : ''}
                            aria-current={on ? 'page' : undefined}
                            onClick={(e) => onHashAnchorClick(e, it.hash)}
                          >
                            {it.label}
                          </a>
                        );
                      })}
                    </div>
                  );
                }
                const on = isSubnavOn(entry.hash);
                return (
                  <a
                    href={entry.hash}
                    key={entry.hash}
                    className={on ? 'on' : ''}
                    aria-current={on ? 'page' : undefined}
                    onClick={(e) => onHashAnchorClick(e, entry.hash)}
                  >
                    {entry.label}
                  </a>
                );
              })}
            </nav>
          </div>
        )}

      {toasts.length > 0 && (
        <div className="toast-stack" role="status" aria-live="polite">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`toast-item ${toast.kind === 'err' ? 'toast-err' : 'toast-ok'}`}
              role={toast.kind === 'err' ? 'alert' : 'status'}
            >
              <span>{toast.message}</span>
              <button
                type="button"
                className="toast-close"
                aria-label={t('common.close')}
                onClick={() => dismissToast(toast.id)}
              >
                {'×'}
              </button>
            </div>
          ))}
        </div>
      )}

      <main className="page">

        {!routeAllowed ? (
          <AccessDeniedView
            title={t('access.denied.title')}
            description={t('access.denied.desc')}
            homeLabel={t('access.denied.home')}
            askLabel={t('access.denied.ask')}
            requestedNote={t('access.denied.sent')}
            onGoHome={() => navigateHash(defaultHomeHashFor(session))}
            onAskAccess={async () => {
              await createAccessRequest({
                requested_route: cleanRoute,
                target_scope: cleanRoute.startsWith('/g/') ? 'super_admin' : 'workspace_owner',
                workspace_id: activeWorkspaceId || null,
              });
            }}
          />
        ) : (
          <>
            {/* SHARED `#/account` (Language, Currency/FX, Umbrella Workspaces, Password, 2FA, Devices, Push, GDPR Request & Deletion) */}
            {effectiveCleanRoute === '/account' && accountData && (
              <section className="stack">
                <div className="card raised stack">
                  <h2>{t('shared.acct.title')}</h2>
                  <div className="grid3">
                    <div className="field">
                      <label htmlFor="acct-locale">{t('shared.acct.locale')}</label>
                      <select
                        id="acct-locale"
                        className="inp"
                        value={draftLocale}
                        onChange={(e) => setDraftLocale(e.target.value)}
                      >
                        {CREATOR_COPY.accountLocales.map(([code, label]) => (
                          <option value={code} key={code}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="acct-currency">{t('shared.acct.currency')}</label>
                      <select
                        id="acct-currency"
                        className="inp"
                        value={draftCurrency}
                        onChange={(e) => setDraftCurrency(e.target.value)}
                      >
                        {CREATOR_COPY.accountCurrencies.map(([code, label]) => (
                          <option value={code} key={code}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="acct-date-format">Date format</label>
                      <select
                        id="acct-date-format"
                        className="inp"
                        value={draftDateFormat}
                        onChange={(e) =>
                          setDraftDateFormat(normalizeDateFormat(e.target.value))
                        }
                      >
                        <option value="auto">
                          {`Browser default (${getBrowserDateFormatPreview()})`}
                        </option>
                        <option value="DD/MM/YYYY">DD/MM/YYYY (25/12/2026)</option>
                        <option value="MM/DD/YYYY">MM/DD/YYYY (12/25/2026)</option>
                        <option value="YYYY-MM-DD">YYYY-MM-DD (2026-12-25)</option>
                        <option value="DD.MM.YYYY">DD.MM.YYYY (25.12.2026)</option>
                        <option value="DD MMM YYYY">DD MMM YYYY (25 Dec 2026)</option>
                      </select>
                    </div>
                    <div className="row" style={{ paddingTop: 22 }}>
                      <button
                        type="button"
                        className="btn primary sm"
                        disabled={savingAccountPrefs}
                        onClick={async () => {
                          if (savingAccountPrefs) return;
                          setActionError(null);
                          setSavingAccountPrefs(true);
                          try {
                            const saved = await updateCustomerAccount({
                              locale: draftLocale,
                              display_currency: draftCurrency,
                              date_format: draftDateFormat,
                            });
                            const nextLocale = (saved?.locale || draftLocale).trim().toLowerCase();
                            const nextCurrency = (saved?.display_currency || draftCurrency)
                              .trim()
                              .toUpperCase();
                            const nextDateFormat = normalizeDateFormat(
                              saved?.date_format || draftDateFormat
                            );
                            setUiLocale(nextLocale);
                            setDraftLocale(nextLocale);
                            setAcctCurrency(nextCurrency);
                            setDraftCurrency(nextCurrency);
                            setAcctDateFormat(nextDateFormat);
                            setDraftDateFormat(nextDateFormat);
                            setActiveDisplayPreferences({
                              locale: nextLocale,
                              displayCurrency: nextCurrency,
                              dateFormat: nextDateFormat,
                              fxRates: accountData?.fx_rates,
                            });
                            if (typeof window !== 'undefined') {
                              window.localStorage.setItem('dyna_ui_locale', nextLocale);
                              window.localStorage.setItem('dyna_display_currency', nextCurrency);
                              window.localStorage.setItem('dyna_date_format', nextDateFormat);
                            }
                            const locLabel =
                              CREATOR_COPY.accountLocales.find(([c]) => c === nextLocale)?.[1] ??
                              nextLocale.toUpperCase();
                            const curLabel =
                              CREATOR_COPY.accountCurrencies.find(([c]) => c === nextCurrency)?.[1] ??
                              nextCurrency;
                            setActionBanner(
                              t('shared.acct.prefs_saved', {
                                locale: locLabel,
                                currency: curLabel,
                              })
                            );
                            await refreshCustomerData(session, activeWorkspaceId || null);
                          } catch (err) {
                            setActionError(err instanceof Error ? err.message : t('common.save'));
                          } finally {
                            setSavingAccountPrefs(false);
                          }
                        }}
                      >
                        {savingAccountPrefs ? t('common.loading') : t('common.save')}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Umbrella Workspace Creation (Brand / Agency accounts) */}
                {!isCreator && (
                  <form
                    className="card raised stack sm"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!newWsName.trim() || creatingWs) return;
                      setActionError(null);
                      setCreatingWs(true);
                      try {
                        const created = await createWorkspace({
                          name: newWsName.trim(),
                          currency: newWsCurrency,
                          industry: newWsIndustry.trim() || undefined,
                        });
                        setNewWsName('');
                        setNewWsIndustry('');
                        setActionBanner(t('v3.acct.ws_created'));
                        const nextMe = await fetchCustomerMe().catch(() => null);
                        if (nextMe) {
                          setSession(nextMe);
                          setSelectedWorkspaceId(created.workspace_id);
                          await refreshCustomerData(nextMe, created.workspace_id);
                        } else {
                          await handleSwitchWorkspace(created.workspace_id);
                        }
                      } catch (err) {
                        setActionError(
                          err instanceof Error ? err.message : t('v3.acct.create_workspace')
                        );
                      } finally {
                        setCreatingWs(false);
                      }
                    }}
                  >
                    <div className="row">
                      <CanopyIcon name="building" size={16} />
                      <h3>{t('v3.acct.create_workspace')}</h3>
                    </div>
                    <p className="tiny muted">{CREATOR_COPY.acctWsDesc}</p>
                    <div className="grid3">
                      <div className="field">
                        <label htmlFor="acct-ws-name">{t('v3.acct.ws_name')}</label>
                        <input
                          id="acct-ws-name"
                          className="inp"
                          required
                          value={newWsName}
                          onChange={(e) => setNewWsName(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="acct-ws-cur">{t('v3.acct.ws_currency')}</label>
                        <select
                          id="acct-ws-cur"
                          className="inp"
                          value={newWsCurrency}
                          onChange={(e) =>
                            setNewWsCurrency(e.target.value as 'EUR' | 'USD' | 'GBP')
                          }
                        >
                          <option value="EUR">{'EUR €'}</option>
                          <option value="USD">{'USD $'}</option>
                          <option value="GBP">{'GBP £'}</option>
                        </select>
                      </div>
                      <div className="field">
                        <label htmlFor="acct-ws-ind">{CREATOR_COPY.acctWsIndustry}</label>
                        <input
                          id="acct-ws-ind"
                          className="inp"
                          placeholder={CREATOR_COPY.acctWsIndustryPlaceholder}
                          value={newWsIndustry}
                          onChange={(e) => setNewWsIndustry(e.target.value)}
                        />
                      </div>
                    </div>
                    <div>
                      <button type="submit" className="btn primary sm" disabled={creatingWs}>
                        <CanopyIcon name="building" size={14} />
                        <span>{CREATOR_COPY.acctWsCreateBtn}</span>
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid2">
                  {/* Change password */}
                  <form
                    className="card stack sm"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setActionError(null);
                      setPwResetCounter((c) => c + 1);
                      try {
                        await changeAccountPassword(curPw, newPw);
                        setCurPw('');
                        setNewPw('');
                        setActionBanner(t('shared.acct.pw_updated'));
                      } catch (err) {
                        setActionError(
                          err instanceof Error ? err.message : t('shared.acct.pw_title')
                        );
                      }
                    }}
                  >
                    <h3>{t('shared.acct.pw_title')}</h3>
                    <div className="field">
                      <label htmlFor="acct-cur-pw">{t('shared.acct.pw_current')}</label>
                      <PasswordInput
                        id="acct-cur-pw"
                        required
                        value={curPw}
                        onChange={setCurPw}
                        resetSignal={pwResetCounter}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="acct-new-pw">{t('shared.acct.pw_new')}</label>
                      <PasswordInput
                        id="acct-new-pw"
                        required
                        minLength={12}
                        placeholder={t('auth.password.placeholder')}
                        value={newPw}
                        onChange={setNewPw}
                        resetSignal={pwResetCounter}
                      />
                    </div>
                    <div>
                      <button type="submit" className="btn primary sm">
                        {t('shared.acct.pw_submit')}
                      </button>
                    </div>
                  </form>

                  {/* 2FA & Browser Push Alerts */}
                  <div className="card stack sm">
                    <div className="between">
                      <h3>{t('shared.acct.mfa_title')}</h3>
                      <StatusPill
                        status={accountData.user.mfa_enrolled ? 'verified' : 'paused'}
                      />
                    </div>
                    {accountData.user.mfa_enrolled ? (
                      <>
                        <p className="small muted">{t('shared.acct.mfa_enabled_note')}</p>
                        <form
                          className="row wrap"
                          style={{ gap: 8, alignItems: 'flex-end' }}
                          onSubmit={async (e) => {
                            e.preventDefault();
                            if (!mfaDisableCode.trim() || mfaBusy) return;
                            setMfaBusy(true);
                            setActionError(null);
                            try {
                              await disableAccount2fa(mfaDisableCode.trim());
                              setRecoveryCodes([]);
                              setMfaSetup(null);
                              setMfaVerifyCode('');
                              setMfaDisableCode('');
                              setActionBanner('Two-factor authentication disabled.');
                              await refreshCustomerData(session, activeWorkspaceId || null);
                            } catch (err) {
                              setActionError(
                                err instanceof Error ? err.message : t('shared.acct.mfa_title')
                              );
                            } finally {
                              setMfaBusy(false);
                            }
                          }}
                        >
                          <div className="field" style={{ flex: '0 1 220px' }}>
                            <label htmlFor="acct-mfa-disable-code">
                              Authenticator or recovery code to disable
                            </label>
                            <input
                              id="acct-mfa-disable-code"
                              className="inp num"
                              type="text"
                              autoComplete="one-time-code"
                              placeholder="000000 or XXXX-XXXX-XXXX"
                              value={mfaDisableCode}
                              onChange={(e) => setMfaDisableCode(e.target.value)}
                            />
                          </div>
                          <button
                            type="submit"
                            className="btn sm"
                            disabled={mfaBusy || mfaDisableCode.trim().length < 6}
                          >
                            {mfaBusy ? t('common.loading') : t('shared.acct.mfa_disable')}
                          </button>
                        </form>
                      </>
                    ) : mfaSetup ? (
                      <div className="stack sm">
                        <p className="small muted">
                          Scan this QR code with Google Authenticator, Authy, 1Password, or Apple Passwords, then enter the 6-digit code to activate 2FA.
                        </p>
                        <div
                          className="well"
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: 16,
                            alignItems: 'center',
                          }}
                        >
                          <div
                            style={{
                              background: '#ffffff',
                              padding: 10,
                              borderRadius: 12,
                              border: '1px solid var(--border, #e5e7eb)',
                              display: 'inline-flex',
                            }}
                          >
                            <img
                              src={mfaSetup.qr_svg_data_uri}
                              alt="Two-factor authenticator QR code"
                              width={180}
                              height={180}
                              style={{ display: 'block', imageRendering: 'pixelated' }}
                            />
                          </div>
                          <div className="stack xs" style={{ flex: '1 1 220px' }}>
                            <span className="tiny muted">Can&apos;t scan? Enter this setup key manually:</span>
                            <code
                              className="num"
                              style={{
                                fontSize: 13,
                                letterSpacing: '0.08em',
                                padding: '6px 10px',
                                background: 'var(--bg, #f9fafb)',
                                borderRadius: 8,
                                border: '1px solid var(--border, #e5e7eb)',
                                wordBreak: 'break-all',
                              }}
                            >
                              {mfaSetup.secret_base32.replace(/(.{4})/g, '$1 ').trim()}
                            </code>
                            <div>
                              <button
                                type="button"
                                className="btn xs"
                                onClick={async () => {
                                  try {
                                    await navigator.clipboard.writeText(mfaSetup.secret_base32);
                                    setActionBanner('Authenticator setup key copied.');
                                  } catch {
                                    setActionBanner('Copy the setup key above into your authenticator app.');
                                  }
                                }}
                              >
                                Copy setup key
                              </button>
                            </div>
                          </div>
                        </div>

                        <form
                          className="row wrap"
                          style={{ gap: 8, alignItems: 'flex-end' }}
                          onSubmit={async (e) => {
                            e.preventDefault();
                            const clean = mfaVerifyCode.replace(/\D/g, '').slice(0, 6);
                            if (clean.length !== 6 || mfaBusy) return;
                            setMfaBusy(true);
                            setActionError(null);
                            try {
                              const verified = await verifyAccount2fa(clean);
                              setRecoveryCodes(verified.recovery_codes);
                              setMfaSetup(null);
                              setMfaVerifyCode('');
                              setActionBanner(t('shared.acct.mfa_enabled_note'));
                              await refreshCustomerData(session, activeWorkspaceId || null);
                            } catch (err) {
                              setActionError(
                                err instanceof Error ? err.message : t('shared.acct.mfa_title')
                              );
                            } finally {
                              setMfaBusy(false);
                            }
                          }}
                        >
                          <div className="field" style={{ flex: '0 1 200px' }}>
                            <label htmlFor="acct-mfa-code">6-digit authenticator code</label>
                            <input
                              id="acct-mfa-code"
                              className="inp num"
                              type="text"
                              inputMode="numeric"
                              autoComplete="one-time-code"
                              placeholder="000000"
                              maxLength={6}
                              value={mfaVerifyCode}
                              onChange={(e) =>
                                setMfaVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                              }
                            />
                          </div>
                          <button
                            type="submit"
                            className="btn primary sm"
                            disabled={mfaBusy || mfaVerifyCode.replace(/\D/g, '').length !== 6}
                          >
                            {mfaBusy ? t('common.loading') : 'Verify & activate 2FA'}
                          </button>
                          <button
                            type="button"
                            className="btn sm"
                            disabled={mfaBusy}
                            onClick={() => {
                              setMfaSetup(null);
                              setMfaVerifyCode('');
                              setActionError(null);
                            }}
                          >
                            {t('common.cancel')}
                          </button>
                        </form>
                      </div>
                    ) : (
                      <div>
                        <button
                          type="button"
                          className="btn primary sm"
                          disabled={mfaBusy}
                          onClick={async () => {
                            setMfaBusy(true);
                            setActionError(null);
                            try {
                              const out = await enrollAccount2fa();
                              if (out.qr_svg_data_uri && out.secret_base32) {
                                setMfaSetup({
                                  secret_base32: out.secret_base32,
                                  otpauth_uri: out.otpauth_uri || '',
                                  qr_svg_data_uri: out.qr_svg_data_uri,
                                });
                                setMfaVerifyCode('');
                              } else {
                                setRecoveryCodes(out.recovery_codes);
                                await refreshCustomerData(session, activeWorkspaceId || null);
                              }
                            } catch (err) {
                              setActionError(
                                err instanceof Error ? err.message : t('shared.acct.mfa_title')
                              );
                            } finally {
                              setMfaBusy(false);
                            }
                          }}
                        >
                          {mfaBusy ? t('common.loading') : t('shared.acct.mfa_enable')}
                        </button>
                      </div>
                    )}

                    {recoveryCodes.length > 0 && (
                      <div className="stack xs">
                        <span className="tiny muted">
                          Save these 10 single-use recovery codes in a safe place:
                        </span>
                        <div className="well row wrap tiny num">
                          {recoveryCodes.map((code) => (
                            <span className="tag" key={code}>
                              {code}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <hr />
                    <div className="between">
                      <div>
                        <strong>{t('notif.push_title')}</strong>
                        <p className="tiny muted">{t('notif.push_desc')}</p>
                      </div>
                      <button
                        type="button"
                        className={`btn sm ${pushEnabled ? 'primary' : ''}`}
                        onClick={async () => {
                          const next = !pushEnabled;
                          setActionError(null);
                          try {
                            if (next && typeof window !== 'undefined' && 'Notification' in window) {
                              const perm = await Notification.requestPermission().catch(
                                () => 'default' as NotificationPermission
                              );
                              if (perm === 'denied') {
                                setActionError(CREATOR_COPY.acctPushBlocked);
                                return;
                              }
                            }
                            await togglePushNotifications(next);
                            setPushEnabled(next);
                            setActionBanner(
                              next ? t('v3.acct.push_enabled') : t('v3.acct.push_disabled')
                            );
                          } catch (err) {
                            setActionError(
                              err instanceof Error ? err.message : t('notif.push_title')
                            );
                          }
                        }}
                      >
                        {pushEnabled ? t('notif.push_enabled') : t('notif.push_disabled')}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Active Devices & Live FX */}
                <div className="grid2">
                  <div className="card stack sm">
                    <h3>{t('shared.acct.sessions_title')}</h3>
                    {accountData.sessions.map((sess) => (
                      <div className="well between small" key={sess.id}>
                        <div>
                          <strong>{sess.surface}</strong>
                          <div className="tiny muted">
                            {formatFriendlyDate(sess.last_active_at, 'datetime')}
                          </div>
                        </div>
                        {sess.is_current ? (
                          <StatusPill status="active" />
                        ) : (
                          <button
                            type="button"
                            className="btn sm"
                            onClick={async () => {
                              try {
                                await revokeAccountSession(sess.id);
                                setActionBanner(t('shared.acct.session_revoked'));
                                await refreshCustomerData(session, activeWorkspaceId || null);
                              } catch (err) {
                                setActionError(
                                  err instanceof Error
                                    ? err.message
                                    : t('shared.acct.sessions_title')
                                );
                              }
                            }}
                          >
                            {t('shared.acct.revoke_session')}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="card stack sm">
                    <h3>{t('shared.acct.fx_title')}</h3>
                    {accountData.fx_rates.map((fx) => (
                      <div
                        className="well between small"
                        key={`${fx.base_currency}-${fx.quote_currency}`}
                      >
                        <span>{`${fx.base_currency} -> ${fx.quote_currency}`}</span>
                        <span className="num">{fx.rate_numeric.toFixed(4)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Privacy transparency log & GDPR Export / Delete */}
                <div className="grid2">
                  <div className="card stack sm">
                    <div className="row">
                      <CanopyIcon name="shield" size={16} />
                      <h3>{t('creator.privacy.title')}</h3>
                    </div>
                    <p className="tiny muted">{t('creator.privacy.notice')}</p>
                    {accountData.privacy_access_log.length === 0 ? (
                      <div className="well small">{t('creator.privacy.empty')}</div>
                    ) : (
                      accountData.privacy_access_log.map((pl) => (
                        <div className="well between small" key={pl.id}>
                          <span>{`${pl.field_group} (${pl.reason_code})`}</span>
                          <span className="num">
                            {formatFriendlyDate(pl.created_at, 'detail')}
                          </span>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="card stack sm">
                    <h3>{t('shared.acct.gdpr_title')}</h3>
                    <div>
                      <button
                        type="button"
                        className="btn sm primary"
                        onClick={async () => {
                          setActionError(null);
                          try {
                            const out = await requestGdprExport();
                            setGdprRequestReceipt(
                              `${out.message || CREATOR_COPY.acctGdprRequestedDetail}${out.due_at ? ` (${formatFriendlyDate(out.due_at, 'detail')})` : ''}`
                            );
                            setActionBanner(t('v3.acct.gdpr_request_sent'));
                          } catch (err) {
                            setActionError(
                              err instanceof Error ? err.message : t('v3.acct.gdpr_request_btn')
                            );
                          }
                        }}
                      >
                        {t('v3.acct.gdpr_request_btn')}
                      </button>
                    </div>
                    {gdprRequestReceipt && (
                      <div className="note info tiny">{gdprRequestReceipt}</div>
                    )}
                    <hr />
                    <div className="note info stack sm">
                      <strong className="small">{'GDPR Data Erasure & Account Closure'}</strong>
                      <p className="tiny muted">
                        {'Self-service account closure is disabled. To request data removal or account closure in compliance with GDPR, please open a Support Request and our team will process it manually.'}
                      </p>
                      <div className="row wrap" style={{ gap: 8 }}>
                        <button
                          type="button"
                          className="btn sm primary"
                          onClick={() => {
                            setQuickTicketSubject('GDPR Data Removal / Account Closure Request');
                            setQuickTicketPage('Account Settings');
                            navigateHash('#/support');
                          }}
                        >
                          <CanopyIcon name="inbox" size={14} />
                          <span>{'Open GDPR Support Request'}</span>
                        </button>
                        <a
                          href="#/terms"
                          className="btn ghost sm"
                          onClick={(e) => onHashAnchorClick(e, '#/terms')}
                        >
                          {'Policies & Terms (Pending final legal review)'}
                        </a>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Live Creator Reference Rate (GET/PUT /api/v1/creator/reference-rate) */}
                {isCreator && (
                  <form
                    className="card raised stack sm"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (refRateSaving) return;
                      setActionError(null);
                      setRefRateSaving(true);
                      try {
                        const parsedMajor = Math.max(0, Math.round(Number(refRateMajor) || 0));
                        const res = await fetch('/api/v1/creator/reference-rate', {
                          method: 'PUT',
                          credentials: 'include',
                          headers: { 'content-type': 'application/json' },
                          body: JSON.stringify({
                            reference_rate_minor: parsedMajor * 100,
                            currency: refRateCurrency,
                            notes: refRateNotes.trim() || undefined,
                          }),
                        });
                        if (!res.ok) throw new Error('Could not save reference rate');
                        setActionBanner('Reference rate saved.');
                        await refreshCustomerData(session, activeWorkspaceId || null);
                      } catch (err) {
                        setActionError(
                          err instanceof Error ? err.message : 'Could not save reference rate'
                        );
                      } finally {
                        setRefRateSaving(false);
                      }
                    }}
                  >
                    <div className="between">
                      <div>
                        <h3>{'Reference Rate'}</h3>
                        <p className="tiny muted">
                          {'Your live starting reference rate synced across your Creator Profile and campaign matching.'}
                        </p>
                      </div>
                      <span className="tag sky">{`${refRateCurrency} ${refRateMajor || '0'}`}</span>
                    </div>
                    <div className="grid3">
                      <div className="field">
                        <label htmlFor="acct-ref-rate">{'Reference rate (whole amount)'}</label>
                        <input
                          id="acct-ref-rate"
                          type="number"
                          min={0}
                          className="inp"
                          value={refRateMajor}
                          onChange={(e) => setRefRateMajor(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="acct-ref-cur">{'Currency'}</label>
                        <select
                          id="acct-ref-cur"
                          className="inp"
                          value={refRateCurrency}
                          onChange={(e) => setRefRateCurrency(e.target.value)}
                        >
                          <option value="EUR">{'EUR €'}</option>
                          <option value="USD">{'USD $'}</option>
                          <option value="GBP">{'GBP £'}</option>
                        </select>
                      </div>
                      <div className="field">
                        <label htmlFor="acct-ref-notes">{'Rate notes (optional)'}</label>
                        <input
                          id="acct-ref-notes"
                          className="inp"
                          placeholder="e.g. Includes 1 hook variation & raw cuts"
                          value={refRateNotes}
                          onChange={(e) => setRefRateNotes(e.target.value)}
                        />
                      </div>
                    </div>
                    <div>
                      <button type="submit" className="btn primary sm" disabled={refRateSaving}>
                        {refRateSaving ? 'Saving…' : 'Save Reference Rate'}
                      </button>
                    </div>
                  </form>
                )}
              </section>
            )}

            {/* SHARED `#/support` (Subject + Page / Location where the problem occurs) */}
            {effectiveCleanRoute === '/support' && accountData && (
              <section className="stack">
                <div className="stack sm">
                  <h2>{t('shared.sup.title')}</h2>
                  <p className="small muted">{t('creator.support.sla_note')}</p>
                </div>

                <form
                  className="card raised stack sm"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setActionError(null);
                    try {
                      await createSharedSupportTicket({
                        subject: quickTicketSubject,
                        body: quickTicketBody,
                        page_location: quickTicketPage.trim() || undefined,
                      });
                      setQuickTicketSubject('');
                      setQuickTicketBody('');
                      setQuickTicketPage('');
                      setActionBanner(t('creator.support.created_notice'));
                      await refreshCustomerData(session, activeWorkspaceId || null);
                    } catch (err) {
                      setActionError(err instanceof Error ? err.message : t('shared.sup.title'));
                    }
                  }}
                >
                  <h3>{t('shared.sup.new_ticket')}</h3>
                  <div className="grid2">
                    <div className="field">
                      <label htmlFor="sup-subj">{t('creator.support.subject_label')}</label>
                      <input
                        id="sup-subj"
                        className="inp"
                        required
                        value={quickTicketSubject}
                        onChange={(e) => setQuickTicketSubject(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="sup-page">{t('v3.support.page_label')}</label>
                      <input
                        id="sup-page"
                        className="inp"
                        placeholder={t('v3.support.page_placeholder')}
                        value={quickTicketPage}
                        onChange={(e) => setQuickTicketPage(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="sup-body">{t('shared.sup.details')}</label>
                    <VoiceTextArea
                      id="sup-body"
                      rows={3}
                      value={quickTicketBody}
                      onChange={setQuickTicketBody}
                    />
                  </div>
                  <div>
                    <button type="submit" className="btn primary sm">
                      {t('creator.support.open_btn')}
                    </button>
                  </div>
                </form>

                {accountData.tickets.length === 0 ? (
                  <EmptyState
                    title={t('shared.sup.title')}
                    body={t('creator.support.sla_note')}
                  />
                ) : (
                  <div className="card stack">
                    <table className="tbl">
                      <thead>
                        <tr>
                          <th>{t('shared.sup.col_ticket')}</th>
                          <th>{CREATOR_COPY.supportPageCol}</th>
                          <th>{t('shared.sup.col_sent')}</th>
                          <th>{t('shared.sup.col_status')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {accountData.tickets.map((tk) => (
                          <tr key={tk.id}>
                            <td>
                              <strong>{tk.subject}</strong>
                            </td>
                            <td className="muted">{tk.page_location || '-'}</td>
                            <td>{formatFriendlyDate(tk.created_at, 'detail')}</td>
                            <td>
                              <StatusPill status={tk.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {accountData.tickets.map((tk) => (
                      <div className="well stack sm" key={`thread-${tk.id}`}>
                        <div className="between">
                          <div>
                            <strong>{tk.subject}</strong>
                            {tk.page_location && (
                              <span className="tiny muted">{` · ${tk.page_location}`}</span>
                            )}
                          </div>
                          <StatusPill status={tk.status} />
                        </div>
                        {tk.replies.map((rp) => (
                          <div className="small" key={rp.id}>
                            <strong>{`${rp.author_name}: `}</strong>
                            <span>{rp.body}</span>
                          </div>
                        ))}
                        <div className="row">
                          <div style={{ flex: 1 }}>
                            <VoiceTextArea
                              rows={2}
                              placeholder={t('shared.sup.reply_placeholder')}
                              value={ticketReplyById[tk.id] ?? ''}
                              onChange={(val) =>
                                setTicketReplyById((prev) => ({ ...prev, [tk.id]: val }))
                              }
                            />
                          </div>
                          <button
                            type="button"
                            className="btn sm primary"
                            onClick={async () => {
                              const msg = ticketReplyById[tk.id] ?? '';
                              if (!msg.trim()) return;
                              try {
                                await replySharedSupportTicket(tk.id, msg);
                                setTicketReplyById((prev) => ({ ...prev, [tk.id]: '' }));
                                await refreshCustomerData(session, activeWorkspaceId || null);
                              } catch (err) {
                                setActionError(
                                  err instanceof Error ? err.message : t('shared.sup.title')
                                );
                              }
                            }}
                          >
                            {t('shared.sup.send_reply')}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* ROLE WORKSPACES */}
            {effectiveCleanRoute !== '/account' &&
              effectiveCleanRoute !== '/support' &&
              (!isCreator ? (
                <BrandAgencyWorkspace
                  route={effectiveRoute}
                  session={session}
                  workspaceId={activeWorkspaceId}
                  bootstrap={brandBootstrap}
                  insights={brandInsights}
                  resultsData={resultsData}
                  onNavigateHash={navigateHash}
                  onSwitchWorkspace={handleSwitchWorkspace}
                  onRefresh={() => refreshCustomerData(session, activeWorkspaceId || null)}
                  onBanner={setActionBanner}
                  onError={setActionError}
                  onOpenAskDyna={() => {
                    setAskDynaTab('team');
                    setAskDynaOpen(true);
                  }}
                  t={t}
                />
              ) : (
                <CreatorWorkspace
                  route={effectiveRoute}
                  onNavigateHash={navigateHash}
                  workspace={creatorWorkspace}
                  opportunities={opportunities}
                  stats={creatorStats}
                  displayName={session.first_name || session.display_name}
                  t={t}
                  onRefresh={() => refreshCustomerData(session, activeWorkspaceId || null)}
                  onBanner={setActionBanner}
                  onError={setActionError}
                  onOpenAskDyna={() => {
                    setAskDynaTab('team');
                    setAskDynaOpen(true);
                  }}
                />
              ))}
          </>
        )}
      </main>

      {/* Mobile Bottom Dock below 900px (`D-31`) */}
      <nav className="dock" aria-label={t('app.brand.name')}>
        {isCreator ? (
          <>
            <a
              href="#/c/dash"
              className={creatorHomeOn ? 'on' : ''}
              aria-current={creatorHomeOn ? 'page' : undefined}
              onClick={(e) => onHashAnchorClick(e, '#/c/dash')}
            >
              <CanopyIcon name="home" size={18} />
              <span>{t('nav.home')}</span>
            </a>
            <a
              href="#/c/opps"
              className={creatorOppsOn ? 'on' : ''}
              aria-current={creatorOppsOn ? 'page' : undefined}
              onClick={(e) => onHashAnchorClick(e, '#/c/opps')}
            >
              <CanopyIcon name="spark" size={18} />
              <span>{t('nav.opportunities')}</span>
            </a>
            <a
              href="#/c/jobs"
              className={creatorJobsOn ? 'on' : ''}
              aria-current={creatorJobsOn ? 'page' : undefined}
              onClick={(e) => onHashAnchorClick(e, '#/c/jobs')}
            >
              <CanopyIcon name="film" size={18} />
              <span>{t('nav.my_campaigns')}</span>
              {activeCreatorJobsCount > 0 && (
                <span className="cnt">{activeCreatorJobsCount}</span>
              )}
            </a>
            <a
              href="#/c/messages"
              className={creatorMessagesOn ? 'on' : ''}
              aria-current={creatorMessagesOn ? 'page' : undefined}
              onClick={(e) => onHashAnchorClick(e, '#/c/messages')}
            >
              <CanopyIcon name="msg" size={18} />
              <span>{t('nav.messages')}</span>
              {creatorMessagesBadge > 0 && <span className="cnt">{creatorMessagesBadge}</span>}
            </a>
            <button
              type="button"
              aria-haspopup="dialog"
              className={
                moreSheetOpen ||
                (!creatorHomeOn && !creatorOppsOn && !creatorJobsOn && !creatorMessagesOn)
                  ? 'on'
                  : ''
              }
              onClick={() => setMoreSheetOpen(true)}
            >
              <CanopyIcon name="more" size={18} />
              <span>{t('shell.more_menu')}</span>
            </button>
          </>
        ) : (
          <>
            <a
              href="#/b/dash"
              className={brandHomeOn ? 'on' : ''}
              aria-current={brandHomeOn ? 'page' : undefined}
              onClick={(e) => onHashAnchorClick(e, '#/b/dash')}
            >
              <CanopyIcon name="home" size={18} />
              <span>{t('brand.nav.home')}</span>
            </a>
            <a
              href="#/b/campaigns"
              className={brandCampaignsOn ? 'on' : ''}
              aria-current={brandCampaignsOn ? 'page' : undefined}
              onClick={(e) => onHashAnchorClick(e, '#/b/campaigns')}
            >
              <CanopyIcon name="camp" size={18} />
              <span>{t('brand.nav.campaigns')}</span>
              {brandCampaignsBadge > 0 && <span className="cnt">{brandCampaignsBadge}</span>}
            </a>
            <a
              href="#/b/find"
              className={brandCreatorsOn ? 'on' : ''}
              aria-current={brandCreatorsOn ? 'page' : undefined}
              onClick={(e) => onHashAnchorClick(e, '#/b/find')}
            >
              <CanopyIcon name="users" size={18} />
              <span>{t('brand.nav.creators')}</span>
              {brandCreatorsBadge > 0 && <span className="cnt">{brandCreatorsBadge}</span>}
            </a>
            <a
              href="#/b/messages"
              className={brandMessagesOn ? 'on' : ''}
              aria-current={brandMessagesOn ? 'page' : undefined}
              onClick={(e) => onHashAnchorClick(e, '#/b/messages')}
            >
              <CanopyIcon name="msg" size={18} />
              <span>{t('brand.nav.messages')}</span>
              {brandMessagesBadge > 0 && <span className="cnt">{brandMessagesBadge}</span>}
            </a>
            <button
              type="button"
              aria-haspopup="dialog"
              className={
                moreSheetOpen ||
                (!brandHomeOn && !brandCampaignsOn && !brandCreatorsOn && !brandMessagesOn)
                  ? 'on'
                  : ''
              }
              onClick={() => setMoreSheetOpen(true)}
            >
              <CanopyIcon name="more" size={18} />
              <span>{t('shell.more_menu')}</span>
            </button>
          </>
        )}
      </nav>

      {/* Mobile "More" Modal Sheet (`D-31`, `test.dynamisia.com` `moreSheet()`) */}
      {moreSheetOpen && (
        <div
          className="scrim"
          role="dialog"
          aria-modal="true"
          aria-label={t('shell.menu_title')}
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreSheetOpen(false);
          }}
        >
          <div className="modal stack">
            <div className="between">
              <h2 style={{ fontSize: 22 }}>{t('shell.menu_title')}</h2>
              <button
                type="button"
                className="icon-btn"
                aria-label={t('shell.close_menu')}
                onClick={() => setMoreSheetOpen(false)}
              >
                <CanopyIcon name="x" size={15} />
              </button>
            </div>

            {!isCreator && (session.workspaces?.length ?? 0) > 0 && (
              <div className="ws-sw">
                <select
                  aria-label={t('brand.sub.workspace')}
                  value={activeWorkspaceId}
                  onChange={(e) => handleSwitchWorkspace(e.target.value)}
                >
                  {(session.workspaces ?? []).map((ws) => (
                    <option value={ws.workspace_id} key={ws.workspace_id}>
                      {ws.workspace_name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {isCreator ? (
              <div className="stack sm">
                <h3 className="sheet-h">{CREATOR_COPY.navSectionHome}</h3>
                <nav className="sheet-nav" aria-label={CREATOR_COPY.navSectionHome}>
                  {(
                    [
                      ['#/c/dash', t('creator.sub.dashboard'), 'home'],
                      ['#/c/stats', t('creator.sub.stats'), 'chart'],
                      ['#/c/calendar', t('creator.sub.calendar'), 'cal'],
                      ['#/c/applications', t('creator.opp.sub_apps'), 'inbox'],
                    ] as const
                  ).map(([h, lbl, icoName]) => (
                    <a
                      href={h}
                      key={h}
                      className={cleanRoute === h.slice(1) ? 'on' : ''}
                      onClick={(e) => onHashAnchorClick(e, h)}
                    >
                      <CanopyIcon name={icoName} size={15} />
                      <span>{lbl}</span>
                    </a>
                  ))}
                </nav>

                <h3 className="sheet-h">{CREATOR_COPY.navSectionGrow}</h3>
                <nav className="sheet-nav" aria-label={CREATOR_COPY.navSectionGrow}>
                  {(
                    [
                      ['#/c/grow', t('creator.grow.sub_overview'), 'plant'],
                      ['#/c/grow/goals', t('creator.grow.sub_goals'), 'chart'],
                      ['#/c/diary', t('v4.creator.diary.nav'), 'book'],
                      ['#/c/grow/challenges', t('creator.grow.sub_challenges'), 'star'],
                      ['#/c/grow/academy', t('creator.grow.sub_academy'), 'grid'],
                      ['#/c/grow/studio', t('creator.grow.sub_studio'), 'film'],
                      ['#/c/guide', t('nav.ask_dyna'), 'spark'],
                    ] as const
                  ).map(([h, lbl, icoName]) => (
                    <a
                      href={h}
                      key={h}
                      className={cleanRoute === h.slice(1) ? 'on' : ''}
                      onClick={(e) => onHashAnchorClick(e, h)}
                    >
                      <CanopyIcon name={icoName} size={15} />
                      <span>{lbl}</span>
                    </a>
                  ))}
                </nav>

                <h3 className="sheet-h">{CREATOR_COPY.navSectionCommunity}</h3>
                <nav className="sheet-nav" aria-label={CREATOR_COPY.navSectionCommunity}>
                  {(
                    [
                      ['#/c/community', t('nav.community'), 'users'],
                      ['#/c/community/guidelines', t('creator.community.sub_guidelines'), 'shield'],
                      ['#/c/shop', t('creator.community.sub_shop'), 'bag'],
                      ['#/c/shop/purchases', t('creator.shop.sub_purchases'), 'bag'],
                    ] as const
                  ).map(([h, lbl, icoName]) => (
                    <a
                      href={h}
                      key={h}
                      className={cleanRoute === h.slice(1) ? 'on' : ''}
                      onClick={(e) => onHashAnchorClick(e, h)}
                    >
                      <CanopyIcon name={icoName} size={15} />
                      <span>{lbl}</span>
                    </a>
                  ))}
                </nav>

                <h3 className="sheet-h">{CREATOR_COPY.navSectionAccount}</h3>
                <nav className="sheet-nav" aria-label={CREATOR_COPY.navSectionAccount}>
                  {(
                    [
                      ['#/c/wallet', t('nav.wallet'), 'wallet'],
                      ['#/c/profile', t('creator.account.sub_profile'), 'user'],
                      ['#/c/portfolio', t('creator.account.sub_portfolio'), 'grid'],
                      ['#/c/diary', t('v4.creator.diary.nav'), 'book'],
                      ['#/c/onboarding', t('creator.onboarding.title'), 'check'],
                      ['#/c/notifications', t('shell.notifications'), 'bell'],
                      ['#/account', t('shell.account_menu'), 'gear'],
                      ['#/support', t('shell.open_full_support'), 'inbox'],
                      ['#/terms', CREATOR_COPY.navPolicies, 'shield'],
                    ] as const
                  ).map(([h, lbl, icoName]) => (
                    <a
                      href={h}
                      key={h}
                      className={cleanRoute === h.slice(1) ? 'on' : ''}
                      onClick={(e) => onHashAnchorClick(e, h)}
                    >
                      <CanopyIcon name={icoName} size={15} />
                      <span>{lbl}</span>
                    </a>
                  ))}
                </nav>
              </div>
            ) : (
              <div className="stack sm">
                <h3 className="sheet-h">{CREATOR_COPY.navSectionHome}</h3>
                <nav className="sheet-nav" aria-label={CREATOR_COPY.navSectionHome}>
                  {(
                    [
                      ['#/b/dash', t('brand.sub.dash'), 'home'],
                      ['#/b/insights', t('brand.sub.insights'), 'chart'],
                      ['#/b/calendar', t('brand.sub.calendar'), 'cal'],
                      ['#/b/new', t('brand.sub.new_campaign'), 'spark'],
                      ['#/b/qualify', t('brand.sub.qualifier'), 'compass'],
                      ['#/b/applications', t('brand.sub.applications'), 'inbox'],
                      ['#/b/saved', t('brand.sub.saved_creators'), 'bookmark'],
                      ['#/b/assets', t('brand.sub.assets'), 'film'],
                      ['#/b/shipping', t('brand.sub.shipping'), 'box'],
                    ] as const
                  ).map(([h, lbl, icoName]) => (
                    <a
                      href={h}
                      key={h}
                      className={cleanRoute === h.slice(1) ? 'on' : ''}
                      onClick={(e) => onHashAnchorClick(e, h)}
                    >
                      <CanopyIcon name={icoName} size={15} />
                      <span>{lbl}</span>
                    </a>
                  ))}
                </nav>

                {hasAgency && (
                  <>
                    <h3 className="sheet-h">{t('brand.nav.agency')}</h3>
                    <nav className="sheet-nav" aria-label={t('brand.nav.agency')}>
                      {(
                        [
                          ['#/g/portfolio', t('agency.portfolio.title'), 'building'],
                          ['#/g/clients/new', t('agency.clients.new_title'), 'spark'],
                          ['#/g/team', t('agency.team.title'), 'users'],
                          ['#/g/billing', t('agency.billing.title'), 'pay'],
                        ] as const
                      ).map(([h, lbl, icoName]) => (
                        <a
                          href={h}
                          key={h}
                          className={cleanRoute === h.slice(1) ? 'on' : ''}
                          onClick={(e) => onHashAnchorClick(e, h)}
                        >
                          <CanopyIcon name={icoName} size={15} />
                          <span>{lbl}</span>
                        </a>
                      ))}
                    </nav>
                  </>
                )}

                <h3 className="sheet-h">{CREATOR_COPY.navSectionSettings}</h3>
                <nav className="sheet-nav" aria-label={CREATOR_COPY.navSectionSettings}>
                  {(
                    [
                      ['#/b/workspace', t('brand.sub.workspace'), 'gear'],
                      ['#/b/brain', t('v4.brand.brain.title'), 'spark'],
                      ['#/b/goals', t('v3.brand.goals_merged_title'), 'chart'],
                      ['#/b/people', t('brand.sub.people'), 'users'],
                      ['#/b/settings', t('brand.sub.settings'), 'euro'],
                      ['#/b/billing', t('brand.sub.billing'), 'pay'],
                      ['#/b/payments', t('brand.sub.payments'), 'pay'],
                    ] as const
                  ).map(([h, lbl, icoName]) => (
                    <a
                      href={h}
                      key={h}
                      className={cleanRoute === h.slice(1) ? 'on' : ''}
                      onClick={(e) => onHashAnchorClick(e, h)}
                    >
                      <CanopyIcon name={icoName} size={15} />
                      <span>{lbl}</span>
                    </a>
                  ))}
                </nav>

                <h3 className="sheet-h">{CREATOR_COPY.navSectionAccount}</h3>
                <nav className="sheet-nav" aria-label={CREATOR_COPY.navSectionAccount}>
                  {(
                    [
                      ['#/account', t('shell.account_menu'), 'gear'],
                      ['#/b/notifications', t('shell.notifications'), 'bell'],
                      ['#/support', t('shell.open_full_support'), 'inbox'],
                      ['#/terms', CREATOR_COPY.navPolicies, 'shield'],
                    ] as const
                  ).map(([h, lbl, icoName]) => (
                    <a
                      href={h}
                      key={h}
                      className={cleanRoute === h.slice(1) ? 'on' : ''}
                      onClick={(e) => onHashAnchorClick(e, h)}
                    >
                      <CanopyIcon name={icoName} size={15} />
                      <span>{lbl}</span>
                    </a>
                  ))}
                </nav>
              </div>
            )}

            <div className="between">
              <button type="button" className="btn sm" onClick={handleLogout}>
                <CanopyIcon name="logout" size={14} />
                <span>{t('auth.logout')}</span>
              </button>
              <button
                type="button"
                className="btn primary sm"
                onClick={() => setMoreSheetOpen(false)}
              >
                {t('shell.close_menu')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unified Ask Dyna Modal (D-13: Dyna (AI) + Ask the Dynamisia team) */}
      {askDynaOpen && (
        <div className="scrim" role="dialog" aria-modal="true" aria-label={t('creator.dyna.title')}>
          <div className="modal stack">
            <div className="between">
              <div className="row">
                <CanopyIcon name="spark" size={18} />
                <h3>{t('creator.dyna.title')}</h3>
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label={t('common.close')}
                onClick={() => setAskDynaOpen(false)}
              >
                <CanopyIcon name="x" size={15} />
              </button>
            </div>
            <p className="tiny muted">{t('creator.dyna.subtitle')}</p>

            <div className="tabs">
              <button
                type="button"
                className={askDynaTab === 'ai' ? 'on' : ''}
                onClick={() => setAskDynaTab('ai')}
              >
                <span>{t('creator.dyna.tab_ai')}</span>{' '}
                {isCreator && <ComingSoonPill label={t('common.coming_soon')} />}
              </button>
              <button
                type="button"
                className={askDynaTab === 'team' ? 'on' : ''}
                onClick={() => {
                  setAskDynaTab('team');
                  setTeamSent(false);
                }}
              >
                {t('creator.dyna.tab_team')}
              </button>
            </div>

            {askDynaTab === 'ai' ? (
              isCreator ? (
                <div className="well stack sm">
                  <div className="between">
                    <strong>{t('v3.coming_soon.ask_dyna_title')}</strong>
                    <ComingSoonPill label={t('common.coming_soon')} />
                  </div>
                  <p className="small muted">{t('v3.coming_soon.ask_dyna_desc')}</p>
                  <div className="row wrap">
                    <button
                      type="button"
                      className="btn primary sm"
                      onClick={() => {
                        setAskDynaTab('team');
                        setTeamSent(false);
                      }}
                    >
                      {t('creator.dyna.tab_team')}
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  className="stack sm"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!dynaPrompt.trim()) return;
                    setDynaAnswer(t('brand.msg.dyna_helper'));
                  }}
                >
                  <div className="row wrap">
                    {(
                      [
                        'creator.dyna.q_rights',
                        'creator.dyna.q_milestones',
                        'creator.dyna.q_shipping',
                      ] as const
                    ).map((qk) => (
                      <button
                        type="button"
                        key={qk}
                        className="btn sm"
                        onClick={() => setDynaPrompt(t(qk))}
                      >
                        {t(qk)}
                      </button>
                    ))}
                  </div>
                  <VoiceTextArea
                    rows={3}
                    placeholder={t('creator.dyna.prompt_placeholder')}
                    value={dynaPrompt}
                    onChange={setDynaPrompt}
                  />
                  {dynaAnswer && (
                    <div className="note info stack sm">
                      <strong>{t('creator.dyna.tab_ai')}</strong>
                      <span>{dynaAnswer}</span>
                    </div>
                  )}
                  <p className="tiny muted">{t('creator.dyna.disclaimer')}</p>
                  <div className="row">
                    <button type="submit" className="btn primary sm">
                      {t('creator.dyna.ask_btn')}
                    </button>
                  </div>
                </form>
              )
            ) : (
              <form
                className="stack sm"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!teamMsg.trim()) return;
                  try {
                    if (!isCreator && activeWorkspaceId) {
                      await openBrandAskDynamisia(activeWorkspaceId, teamMsg.trim());
                    } else {
                      await createSharedSupportTicket({
                        subject: t('creator.dyna.tab_team'),
                        body: teamMsg.trim(),
                      });
                    }
                    setTeamMsg('');
                    setTeamSent(true);
                    await refreshCustomerData(session, activeWorkspaceId || null);
                  } catch (err) {
                    setActionError(
                      err instanceof Error ? err.message : t('creator.dyna.tab_team')
                    );
                  }
                }}
              >
                <p className="small muted">
                  {'Our support team responds within 24 hours. Your message is logged directly into Support Requests.'}
                </p>
                <VoiceTextArea
                  rows={3}
                  placeholder={t('shared.sup.details')}
                  value={teamMsg}
                  onChange={setTeamMsg}
                />
                {teamSent && (
                  <div className="note info">
                    {'Inquiry received! Our team will respond within 24 hours. You can track this ticket in Support Requests.'}
                  </div>
                )}
                <div className="between">
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => {
                      setAskDynaOpen(false);
                      navigateHash('#/support');
                    }}
                  >
                    {t('shell.open_full_support')}
                  </button>
                  <button type="submit" className="btn primary sm">
                    {t('creator.dyna.team_btn')}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Support Quick Modal */}
      {supportModalOpen && (
        <div className="scrim" role="dialog" aria-modal="true">
          <form
            className="modal"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await createSharedSupportTicket({
                  subject: quickTicketSubject,
                  body: quickTicketBody,
                  page_location: quickTicketPage.trim() || undefined,
                });
                setQuickTicketSubject('');
                setQuickTicketBody('');
                setQuickTicketPage('');
                setSupportModalOpen(false);
                setActionBanner(t('creator.support.created_notice'));
                await refreshCustomerData(session, activeWorkspaceId || null);
              } catch (err) {
                setActionError(err instanceof Error ? err.message : t('shared.sup.title'));
              }
            }}
          >
            <div className="between">
              <h3>{t('shell.support_modal_title')}</h3>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setSupportModalOpen(false)}
              >
                <CanopyIcon name="x" size={15} />
              </button>
            </div>
            <input
              className="inp"
              required
              placeholder={t('creator.support.subject_label')}
              value={quickTicketSubject}
              onChange={(e) => setQuickTicketSubject(e.target.value)}
            />
            <input
              className="inp"
              placeholder={t('v3.support.page_placeholder')}
              aria-label={t('v3.support.page_label')}
              value={quickTicketPage}
              onChange={(e) => setQuickTicketPage(e.target.value)}
            />
            <VoiceTextArea
              rows={3}
              placeholder={t('shared.sup.details')}
              value={quickTicketBody}
              onChange={setQuickTicketBody}
            />
            <div className="between">
              <button
                type="button"
                className="btn sm"
                onClick={() => {
                  setSupportModalOpen(false);
                  navigateHash('#/support');
                }}
              >
                {t('shell.open_full_support')}
              </button>
              <button type="submit" className="btn primary sm">
                {t('creator.support.open_btn')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Floating Bottom-Right Help & Dyna Guides FAB */}
      <div className="helpw">
        {guideOpen && (
          <div className="helpw-panel">
            <div className="between">
              <div className="row" style={{ gap: 8 }}>
                <UserAvatar
                  name={CREATOR_COPY.helpAssistantBadge}
                  size="sm"
                  tone={isCreator ? 'creator' : 'brand'}
                />
                <strong>{t('pub.help.title')}</strong>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <button
                  type="button"
                  className="btn primary sm"
                  onClick={() => {
                    setGuideOpen(false);
                    navigateHash('#/help');
                  }}
                >
                  <CanopyIcon name="info" size={13} />
                  <span>{t('v3.help.dyna_guides')}</span>
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={t('common.close')}
                  onClick={() => setGuideOpen(false)}
                >
                  <CanopyIcon name="x" size={14} />
                </button>
              </div>
            </div>
            <p className="tiny muted">{t('v3.help.dyna_guides_desc')}</p>
            <input
              className="inp"
              placeholder={t('pub.help.search_placeholder')}
              value={guideQuery}
              onChange={(e) => setGuideQuery(e.target.value)}
            />
            {guideItems.map((gi) => (
              <div className="well small" key={gi.slug}>
                <strong>{gi.title}</strong>
                <p className="tiny muted">{gi.summary}</p>
              </div>
            ))}
            <div className="between" style={{ paddingTop: 4 }}>
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => {
                  setGuideOpen(false);
                  navigateHash('#/support');
                }}
              >
                <CanopyIcon name="inbox" size={13} />
                <span>{CREATOR_COPY.helpOpenSupport}</span>
              </button>
              <button
                type="button"
                className="btn sm"
                onClick={() => {
                  setGuideOpen(false);
                  setAskDynaTab('team');
                  setAskDynaOpen(true);
                }}
              >
                <CanopyIcon name="spark" size={13} />
                <span>{t('creator.dyna.tab_team')}</span>
              </button>
            </div>
          </div>
        )}
        <button
          type="button"
          className="helpw-fab"
          aria-label={t('shell.guide_fab')}
          onClick={() => setGuideOpen((o) => !o)}
        >
          <UserAvatar
            name={CREATOR_COPY.helpAssistantBadge}
            size="sm"
            tone={isCreator ? 'creator' : 'brand'}
          />
          <CanopyIcon name="info" size={16} />
          <span>{CREATOR_COPY.helpFabLabel}</span>
        </button>
      </div>
    </div>
  );
}
