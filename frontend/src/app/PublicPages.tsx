import React, { useEffect, useState } from 'react';
import { CanopyIcon } from '@shared/ui/CanopyIcons';
import {
  CanopyBrandMark,
  MilestoneRibbon,
  PasswordInput,
  StatusPill,
  UserAvatar,
} from '@shared/ui/CanopyPrimitives';
import { computeJobPricing, formatMoneyMinor } from '@shared/lib/format';
import {
  CREATOR_SHOWCASE_CARDS,
  DYNA_GUIDES_WALKTHROUGHS,
  DYNAMISIA_VALUES,
  HERO_BRIEF_LINES,
  HOME_FLOW_STEPS,
  HOW_BRAND_TIMELINE,
  HOW_CREATOR_TIMELINE,
  LEGAL_SECTIONS,
  NO_PROMISE_CROSSES,
  PAY_FOR_TICKS,
  WHO_FOR_PILLS,
} from './copyCatalog';
import {
  CustomerSession,
  HelpArticleItem,
  confirmPasswordReset,
  customerLogin,
  customerRegister,
  fetchPublicHelp,
  requestPasswordReset,
  submitPublicLead,
  voteHelpFeedback,
} from './generated/customer-api/client';

interface PublicPagesProps {
  route: string;
  session?: CustomerSession | null;
  onNavigateHash: (hash: string) => void;
  onAuthenticated: (session: CustomerSession) => Promise<void>;
  t: (key: string, vars?: Record<string, string>) => string;
}

type SignupRole = 'brand' | 'agency' | 'creator';

export function PublicPages({
  route,
  session,
  onNavigateHash,
  onAuthenticated,
  t,
}: PublicPagesProps) {
  const [cookieAccepted, setCookieAccepted] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('dyna_cookie_ok') === '1';
    } catch {
      return false;
    }
  });

  // Pricing calculator state
  const [calcBudget, setCalcBudget] = useState(300);
  const [calcRights, setCalcRights] = useState(100);
  const [calcMode, setCalcMode] = useState<'add_on' | 'included'>('add_on');
  const [calcShip, setCalcShip] = useState(true);

  // Separate Brand pilot form & Creator waitlist form (D-01)
  const [brandLeadName, setBrandLeadName] = useState('');
  const [brandLeadEmail, setBrandLeadEmail] = useState('');
  const [brandLeadCompany, setBrandLeadCompany] = useState('');
  const [brandLeadConsent, setBrandLeadConsent] = useState(false);
  const [brandLeadSent, setBrandLeadSent] = useState(false);
  const [brandLeadErr, setBrandLeadErr] = useState<string | null>(null);

  const [creatorLeadName, setCreatorLeadName] = useState('');
  const [creatorLeadEmail, setCreatorLeadEmail] = useState('');
  const [creatorLeadNiche, setCreatorLeadNiche] = useState('');
  const [creatorLeadConsent, setCreatorLeadConsent] = useState(false);
  const [creatorLeadSent, setCreatorLeadSent] = useState(false);
  const [creatorLeadErr, setCreatorLeadErr] = useState<string | null>(null);

  // Help Guide state (scoped to active session role when logged in)
  const [helpArticles, setHelpArticles] = useState<HelpArticleItem[]>([]);
  const [helpCat, setHelpCat] = useState(() => {
    if (session?.account_type === 'creator') return 'creators';
    if (session?.agency_id) return 'agencies';
    if (session?.account_type === 'brand_user') return 'brands';
    return 'all';
  });
  const [helpQuery, setHelpQuery] = useState('');

  // Auth state (B3: empty email & unchecked Terms/18+ checkboxes by default; B7: ZERO demo passwords)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginMfaRequired, setLoginMfaRequired] = useState(false);
  const [loginTotpCode, setLoginTotpCode] = useState('');
  const [pwResetSignal, setPwResetSignal] = useState(0);
  const [displayName, setDisplayName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [signupRole, setSignupRole] = useState<SignupRole>('brand');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [submittingAuth, setSubmittingAuth] = useState(false);

  // 2-step Password reset state (D-53)
  const [resetSent, setResetSent] = useState(false);
  const [resetDevHint, setResetDevHint] = useState<string | null>(null);
  const [resetCode, setResetCode] = useState('');
  const [resetNewPw, setResetNewPw] = useState('');
  const [resetDone, setResetDone] = useState(false);

  const cleanRoute = route.split('?')[0] || '/';
  const helpSlug = cleanRoute.startsWith('/help/')
    ? cleanRoute.slice('/help/'.length)
    : cleanRoute.startsWith('/guide/')
      ? cleanRoute.slice('/guide/'.length)
      : null;

  useEffect(() => {
    if (
      cleanRoute === '/help' ||
      cleanRoute.startsWith('/help/') ||
      cleanRoute === '/guide' ||
      cleanRoute.startsWith('/guide/')
    ) {
      fetchPublicHelp({ category: helpCat, q: helpQuery })
        .then((res) => setHelpArticles(res.items))
        .catch(() => {});
    }
  }, [cleanRoute, helpCat, helpQuery]);

  const calcPricing = computeJobPricing(
    calcBudget * 100,
    calcRights * 100,
    calcMode,
    2000,
    calcShip ? 1290 : 0,
    1500
  );

  const acceptCookies = () => {
    setCookieAccepted(true);
    try {
      window.localStorage.setItem('dyna_cookie_ok', '1');
    } catch {
      // ignore storage errors
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setPwResetSignal((n) => n + 1);
    setSubmittingAuth(true);
    try {
      const next =
        cleanRoute === '/login'
          ? await customerLogin(email, password, loginMfaRequired ? loginTotpCode : undefined)
          : await customerRegister({
              email,
              password,
              display_name: displayName,
              role: signupRole,
              company_name: signupRole !== 'creator' ? companyName : undefined,
              terms_accepted: termsAccepted,
              age_confirmed_18_plus: signupRole === 'creator' ? ageConfirmed : undefined,
            });
      setPassword('');
      setLoginMfaRequired(false);
      setLoginTotpCode('');
      await onAuthenticated(next);
    } catch (err) {
      const code = (err as Error & { code?: string })?.code;
      if (code === 'mfa_required') {
        setLoginMfaRequired(true);
      }
      setAuthError(err instanceof Error ? err.message : t('auth.login.title'));
    } finally {
      setSubmittingAuth(false);
    }
  };

  // Dedicated Auth routes: #/login, #/signup, #/reset, #/reset-password
  if (
    cleanRoute === '/login' ||
    cleanRoute === '/signup' ||
    cleanRoute === '/reset' ||
    cleanRoute === '/reset-password'
  ) {
    const isSignup = cleanRoute === '/signup';
    const isReset = cleanRoute === '/reset' || cleanRoute === '/reset-password';
    const queryRole = (() => {
      const qIdx = route.indexOf('?');
      if (qIdx < 0) return null;
      try {
        return new URLSearchParams(route.slice(qIdx + 1)).get('role');
      } catch {
        return null;
      }
    })();
    const authRole: 'brand' | 'creator' =
      (isSignup && signupRole === 'creator') || queryRole === 'creator' ? 'creator' : 'brand';

    return (
      <div className="shellA" data-role={authRole}>
        <div className="bloom b1" aria-hidden="true" />
        <div className="bloom b2" aria-hidden="true" />
        <div className="auth">
          <aside className="aside">
            <div className="between">
              <a href="https://dynamisia.com" style={{ textDecoration: 'none' }}>
                <CanopyBrandMark mode={authRole} />
              </a>
              <a href="https://dynamisia.com" className="btn sm">
                {t('auth.back_public')}
              </a>
            </div>
            <div className="stack">
              <h2 style={{ maxWidth: '18ch' }}>
                {authRole === 'creator'
                  ? t('auth.aside.creator_headline')
                  : t('auth.aside.headline')}
              </h2>
              <p className="muted" style={{ maxWidth: '44ch' }}>
                {authRole === 'creator'
                  ? t('auth.aside.creator_body')
                  : t('auth.aside.body')}
              </p>
            </div>
            <StatusPill status="matched_by_dynamisia" />
          </aside>

          <div className="form">
            {isReset ? (
              <div className="stack" style={{ width: '100%', maxWidth: 440 }}>
                <h1>{t('auth.reset.title')}</h1>
                <p className="small muted">{t('auth.reset.subtitle')}</p>

                {!resetSent ? (
                  <form
                    className="stack"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setAuthError(null);
                      setSubmittingAuth(true);
                      try {
                        const out = await requestPasswordReset(email);
                        setResetSent(true);
                        if (out.dev_reset_code) setResetDevHint(out.dev_reset_code);
                      } catch (err) {
                        setAuthError(err instanceof Error ? err.message : t('auth.reset.title'));
                      } finally {
                        setSubmittingAuth(false);
                      }
                    }}
                  >
                    <div className="field">
                      <label htmlFor="reset-email">{t('auth.login.email')}</label>
                      <input
                        id="reset-email"
                        className="inp"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>
                    {authError && (
                      <div className="note bad" role="alert">
                        {authError}
                      </div>
                    )}
                    <button type="submit" className="btn primary" disabled={submittingAuth}>
                      {t('auth.reset.submit')}
                    </button>
                  </form>
                ) : (
                  <form
                    className="stack"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setAuthError(null);
                      setPwResetSignal((n) => n + 1);
                      setSubmittingAuth(true);
                      try {
                        await confirmPasswordReset({
                          email,
                          code: resetCode,
                          new_password: resetNewPw,
                        });
                        setResetDone(true);
                        setResetNewPw('');
                      } catch (err) {
                        setAuthError(err instanceof Error ? err.message : t('auth.reset.title'));
                      } finally {
                        setSubmittingAuth(false);
                      }
                    }}
                  >
                    <div className="note info">
                      {resetDevHint
                        ? `${t('auth.reset.sent')} (${resetDevHint})`
                        : t('auth.reset.sent')}
                    </div>
                    <div className="field">
                      <label htmlFor="reset-code">{t('auth.reset.token_label')}</label>
                      <input
                        id="reset-code"
                        className="inp"
                        required
                        value={resetCode}
                        onChange={(e) => setResetCode(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="reset-new-pw">{t('auth.reset.new_password')}</label>
                      <PasswordInput
                        id="reset-new-pw"
                        required
                        minLength={12}
                        autoComplete="new-password"
                        placeholder={t('auth.password.placeholder')}
                        value={resetNewPw}
                        onChange={setResetNewPw}
                        resetSignal={pwResetSignal}
                      />
                    </div>
                    {resetDone && <div className="note info">{t('auth.reset.done')}</div>}
                    {authError && (
                      <div className="note bad" role="alert">
                        {authError}
                      </div>
                    )}
                    <button type="submit" className="btn primary" disabled={submittingAuth}>
                      {t('auth.reset.confirm_btn')}
                    </button>
                  </form>
                )}

                <button type="button" className="btn" onClick={() => onNavigateHash('#/login')}>
                  {t('auth.login.title')}
                </button>
              </div>
            ) : (
              <div className="stack" style={{ width: '100%', maxWidth: 460 }}>
                <div className="between">
                  <h1>{isSignup ? t('auth.signup.title') : t('auth.login.title')}</h1>
                  <a href="https://dynamisia.com" className="btn sm">
                    {t('auth.back_public')}
                  </a>
                </div>

                <form className="stack" onSubmit={handleAuthSubmit}>

                  {isSignup && (
                    <>
                      <div
                        className="role-pick"
                        style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}
                      >
                        <label className={signupRole === 'brand' ? 'on' : ''}>
                          <input
                            type="radio"
                            name="role"
                            value="brand"
                            checked={signupRole === 'brand'}
                            onChange={() => setSignupRole('brand')}
                          />
                          <strong>{t('auth.signup.role_brand')}</strong>
                          <span className="tiny muted">{t('auth.signup.role_brand_sub')}</span>
                        </label>
                        <label className={signupRole === 'agency' ? 'on' : ''}>
                          <input
                            type="radio"
                            name="role"
                            value="agency"
                            checked={signupRole === 'agency'}
                            onChange={() => setSignupRole('agency')}
                          />
                          <strong>{t('auth.signup.role_agency')}</strong>
                          <span className="tiny muted">{t('auth.signup.role_agency_sub')}</span>
                        </label>
                        <label className={signupRole === 'creator' ? 'on' : ''}>
                          <input
                            type="radio"
                            name="role"
                            value="creator"
                            checked={signupRole === 'creator'}
                            onChange={() => setSignupRole('creator')}
                          />
                          <strong>{t('auth.signup.role_creator')}</strong>
                          <span className="tiny muted">{t('auth.signup.role_creator_sub')}</span>
                        </label>
                      </div>

                      <div className="field">
                        <label htmlFor="auth-name">{t('auth.signup.name')}</label>
                        <input
                          id="auth-name"
                          className="inp"
                          required
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                        />
                      </div>

                      {signupRole !== 'creator' && (
                        <div className="field">
                          <label htmlFor="auth-company">
                            {signupRole === 'agency'
                              ? t('auth.signup.agency_name')
                              : t('auth.signup.company')}
                          </label>
                          <input
                            id="auth-company"
                            className="inp"
                            required
                            value={companyName}
                            onChange={(e) => setCompanyName(e.target.value)}
                          />
                        </div>
                      )}
                    </>
                  )}

                  <div className="field">
                    <label htmlFor="auth-email">{t('auth.login.email')}</label>
                    <input
                      id="auth-email"
                      className="inp"
                      type="email"
                      autoComplete="username"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>

                  <div className="field">
                    <div className="between">
                      <label htmlFor="auth-password">{t('auth.login.password')}</label>
                      {!isSignup && (
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() => onNavigateHash('#/reset-password')}
                        >
                          {t('auth.forgot_link')}
                        </button>
                      )}
                    </div>
                    <PasswordInput
                      id="auth-password"
                      autoComplete={isSignup ? 'new-password' : 'current-password'}
                      minLength={12}
                      required
                      placeholder={t('auth.password.placeholder')}
                      value={password}
                      onChange={setPassword}
                      resetSignal={pwResetSignal}
                    />
                  </div>

                  {!isSignup && loginMfaRequired && (
                    <div className="field">
                      <label htmlFor="auth-totp">
                        6-digit authenticator code (or recovery code)
                      </label>
                      <input
                        id="auth-totp"
                        className="inp num"
                        type="text"
                        autoComplete="one-time-code"
                        required
                        placeholder="000000 or XXXX-XXXX-XXXX"
                        value={loginTotpCode}
                        onChange={(e) => setLoginTotpCode(e.target.value)}
                      />
                    </div>
                  )}

                  {isSignup && (
                    <div className="stack sm small">
                      <label className="row">
                        <input
                          type="checkbox"
                          required
                          checked={termsAccepted}
                          onChange={(e) => setTermsAccepted(e.target.checked)}
                        />
                        <span>{t('auth.signup.terms_check')}</span>
                      </label>
                      {signupRole === 'creator' && (
                        <label className="row">
                          <input
                            type="checkbox"
                            required
                            checked={ageConfirmed}
                            onChange={(e) => setAgeConfirmed(e.target.checked)}
                          />
                          <span>{t('auth.signup.age_check')}</span>
                        </label>
                      )}
                    </div>
                  )}

                  {authError && (
                    <div className="note bad" role="alert">
                      <span>{authError}</span>
                    </div>
                  )}

                  <button type="submit" className="btn primary" disabled={submittingAuth}>
                    {isSignup ? t('auth.signup.submit') : t('auth.login.submit')}
                  </button>

                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setAuthError(null);
                      onNavigateHash(isSignup ? '#/login' : '#/signup');
                    }}
                  >
                    {isSignup ? t('auth.signup.switch_login') : t('auth.login.switch_signup')}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const activeArticle = helpSlug
    ? helpArticles.find((a) => {
        return a.slug === helpSlug;
      }) ?? null
    : null;

  const isLegalRoute =
    cleanRoute === '/terms' ||
    cleanRoute === '/privacy' ||
    cleanRoute === '/cookies' ||
    cleanRoute === '/usage-rights';
  const legalKey: 'terms' | 'privacy' | 'cookies' | 'usage_rights' =
    cleanRoute === '/privacy'
      ? 'privacy'
      : cleanRoute === '/cookies'
        ? 'cookies'
        : cleanRoute === '/usage-rights'
          ? 'usage_rights'
          : 'terms';

  return (
    <div className="pubA">
      <div className="bloom b1" aria-hidden="true" />
      <div className="bloom b2" aria-hidden="true" />

      <header className="pubnav">
        <a
          href="#/"
          onClick={(e) => {
            e.preventDefault();
            onNavigateHash('#/');
          }}
          style={{ textDecoration: 'none' }}
        >
          <CanopyBrandMark mode={cleanRoute === '/for-creators' ? 'creator' : 'brand'} />
        </a>
        <nav aria-label={t('app.brand.name')}>
          <button
            type="button"
            className={cleanRoute === '/brands' || cleanRoute === '/for-brands' ? 'on' : ''}
            onClick={() => onNavigateHash('#/brands')}
          >
            {t('pub.nav.brands')}
          </button>
          <button
            type="button"
            className={cleanRoute === '/for-creators' ? 'on' : ''}
            onClick={() => onNavigateHash('#/for-creators')}
          >
            {t('pub.nav.creators')}
          </button>
          <button
            type="button"
            className={cleanRoute === '/how' || cleanRoute === '/how-it-works' ? 'on' : ''}
            onClick={() => onNavigateHash('#/how')}
          >
            {t('pub.nav.how')}
          </button>
          <button
            type="button"
            className={
              cleanRoute.startsWith('/help') || cleanRoute.startsWith('/guide') ? 'on' : ''
            }
            onClick={() => onNavigateHash('#/help')}
          >
            {t('pub.nav.help')}
          </button>
        </nav>
        <div className="end">
          {session ? (
            <button
              type="button"
              className="btn primary sm"
              onClick={() => {
                if (!session.email_verified) {
                  onNavigateHash('#/verify-email');
                } else if (session.account_type === 'creator') {
                  onNavigateHash('#/c/dash');
                } else if (session.agency_id) {
                  onNavigateHash('#/g/portfolio');
                } else {
                  onNavigateHash('#/b/dash');
                }
              }}
            >
              <span>{t('access.denied.home')}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                className="btn sm"
                onClick={() =>
                  onNavigateHash(
                    cleanRoute === '/for-creators' ? '#/login?role=creator' : '#/login'
                  )
                }
              >
                {t('pub.nav.login')}
              </button>
              <button
                type="button"
                className="btn primary sm"
                onClick={() => {
                  setSignupRole(cleanRoute === '/for-creators' ? 'creator' : 'brand');
                  onNavigateHash('#/signup');
                }}
              >
                {cleanRoute === '/for-creators'
                  ? t('pub.nav.join_creator')
                  : t('pub.nav.launch_campaign')}
              </button>
            </>
          )}
        </div>
      </header>

      {/* PUB-01: Home #/ (D-01, Q-07) */}
      {cleanRoute === '/' && (
        <main>
          <section className="heroA">
            <span className="eyebrow">
              <i />
              <span>{t('pub.hero.eyebrow')}</span>
            </span>
            <h1>{t('pub.hero.title')}</h1>
            <p className="lede">{t('pub.hero.lede')}</p>
            <div className="row wrap">
              <button
                type="button"
                className="btn primary"
                onClick={() => {
                  setSignupRole('brand');
                  onNavigateHash('#/signup');
                }}
              >
                {t('pub.nav.launch_campaign')}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setSignupRole('creator');
                  onNavigateHash('#/signup');
                }}
              >
                {t('pub.nav.join_creator')}
              </button>
            </div>
            <ul className="who-for">
              {WHO_FOR_PILLS.map((pill) => (
                <li key={pill}>{pill}</li>
              ))}
            </ul>
          </section>

          <section className="stageA">
            <div className="orb" aria-hidden="true" />
            <div className="demo-card">
              <div className="between">
                <span className="tag sky">
                  <CanopyIcon name="spark" size={13} />
                  <span>{t('pub.hero.demo_tag')}</span>
                </span>
                <StatusPill status="matched_by_dynamisia" />
              </div>
              <div className="idea">{t('pub.hero.demo_idea')}</div>
              <div>
                {HERO_BRIEF_LINES.map((line) => (
                  <div className="brief-line" key={line.label}>
                    <b>{line.label}</b>
                    <span>{line.value}</span>
                  </div>
                ))}
              </div>
              <MilestoneRibbon fundedThirds={3} />
              <p className="tiny muted">{t('pub.hero.funding_pill')}</p>
            </div>
          </section>

          {/* Who we are, Mission, Values (D-01) */}
          <section className="sec tight container stack">
            <div className="grid2">
              <div className="card raised stack sm">
                <h2>{t('pub.who.title')}</h2>
                <p className="muted">{t('pub.who.body')}</p>
              </div>
              <div className="card raised stack sm">
                <h2>{t('pub.mission.title')}</h2>
                <p className="muted">{t('pub.mission.body')}</p>
              </div>
            </div>
            <div className="stack sm">
              <h2>{t('pub.values.title')}</h2>
              <div className="grid4">
                {DYNAMISIA_VALUES.map((val) => (
                  <div className="card stack sm" key={val.title}>
                    <h3>{val.title}</h3>
                    <p className="small muted">{val.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="sec container">
            <div className="lanes">
              <div className="lane cool">
                <span className="side-label cool">
                  <i />
                  <span>{t('pub.lanes.cool_label')}</span>
                </span>
                <h2>{t('pub.lanes.cool_title')}</h2>
                <p>{t('pub.lanes.cool_body')}</p>
                <div className="row">
                  <button
                    type="button"
                    className="btn sm primary"
                    onClick={() => onNavigateHash('#/brands')}
                  >
                    {t('pub.nav.brands')}
                  </button>
                </div>
              </div>

              <div className="bridge-mid">
                <div className="bar" />
                <span>{t('pub.lanes.bridge')}</span>
              </div>

              <div className="lane warm">
                <span className="side-label warm">
                  <i />
                  <span>{t('pub.lanes.warm_label')}</span>
                </span>
                <h2>{t('pub.lanes.warm_title')}</h2>
                <p>{t('pub.lanes.warm_body')}</p>
                <div className="row">
                  <button
                    type="button"
                    className="btn sm primary"
                    onClick={() => onNavigateHash('#/for-creators')}
                  >
                    {t('pub.nav.creators')}
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section className="sec tight container">
            <div className="grid2">
              <div className="card raised stack">
                <h3>{t('pub.payfor.title')}</h3>
                <ul className="ticks">
                  {PAY_FOR_TICKS.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="card stack">
                <h3>{t('pub.nopromise.title')}</h3>
                <ul className="crosses">
                  {NO_PROMISE_CROSSES.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          <section className="sec tight container">
            <h2>{t('pub.flow.heading')}</h2>
            <ol className="flow">
              {HOME_FLOW_STEPS.map((st) => (
                <li key={st.title}>
                  <h3>{st.title}</h3>
                  <p className="small muted">{st.body}</p>
                </li>
              ))}
            </ol>
          </section>

          {/* Real Creator Examples & Typical Net Earnings */}
          <section className="sec tight container stack">
            <div>
              <h2>{'Real creator examples & transparent net payouts'}</h2>
              <p className="muted small">
                {'Every brief shows exact creator net pay upfront (15% production commission, 0% on usage rights) with payouts released immediately on approval.'}
              </p>
            </div>
            <div className="grid3">
              {CREATOR_SHOWCASE_CARDS.map((card) => (
                <div className="card raised stack sm" key={card.name}>
                  <div className="between">
                    <div className="row" style={{ gap: 10 }}>
                      <UserAvatar name={card.name} tone="creator" />
                      <div>
                        <strong>{card.name}</strong>
                        <div className="tiny muted">{card.location}</div>
                      </div>
                    </div>
                    <span className="tag peach">{card.niche}</span>
                  </div>
                  <p className="small">{card.deliverable}</p>
                  <div className="tiny muted">{card.languages}</div>
                  <div className="well stack sm tiny">
                    <div className="between">
                      <span className="muted">{'Production net'}</span>
                      <strong className="num">{formatMoneyMinor(card.productionNetEur * 100, 'EUR')}</strong>
                    </div>
                    <div className="between">
                      <span className="muted">{'Usage rights (100% kept)'}</span>
                      <strong className="num">{formatMoneyMinor(card.usageRightsEur * 100, 'EUR')}</strong>
                    </div>
                    <div className="between" style={{ borderTop: '1px solid var(--line)', paddingTop: 6 }}>
                      <strong>{'Creator net payout'}</strong>
                      <StatusPill
                        status="paid"
                        labelOverride={formatMoneyMinor(card.totalNetEur * 100, 'EUR')}
                      />
                    </div>
                  </div>
                  <p className="tiny muted">{card.payoutNote}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Interactive Milestone & Usage-Rights Calculator */}
          <section className="sec tight container">
            <div className="card raised stack">
              <div>
                <h2>{t('pub.calc.title')}</h2>
                <p className="muted small">{t('pub.calc.subtitle')}</p>
              </div>
              <div className="grid4">
                <div className="field">
                  <label htmlFor="calc-b">{t('pub.calc.budget')}</label>
                  <input
                    id="calc-b"
                    className="inp"
                    type="number"
                    min={150}
                    max={5000}
                    value={calcBudget}
                    onChange={(e) => setCalcBudget(Math.max(150, Number(e.target.value)))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="calc-r">{t('pub.calc.rights_fee')}</label>
                  <input
                    id="calc-r"
                    className="inp"
                    type="number"
                    min={0}
                    max={calcMode === 'included' ? Math.max(0, calcBudget - 20) : 5000}
                    value={calcRights}
                    onChange={(e) => setCalcRights(Math.max(0, Number(e.target.value)))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="calc-m">{t('pub.calc.rights_mode')}</label>
                  <select
                    id="calc-m"
                    className="inp"
                    value={calcMode}
                    onChange={(e) => setCalcMode(e.target.value as 'add_on' | 'included')}
                  >
                    <option value="add_on">{'Paid separately (add-on)'}</option>
                    <option value="included">{'Included in budget'}</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="calc-s">{t('pub.calc.shipping')}</label>
                  <label className="row small" style={{ paddingTop: 10 }}>
                    <input
                      id="calc-s"
                      type="checkbox"
                      checked={calcShip}
                      onChange={(e) => setCalcShip(e.target.checked)}
                    />
                    <span>{t('nav.shipping')}</span>
                  </label>
                </div>
              </div>

              <div className="funding">
                <div className="fstep">
                  <span className="frac">{'1st'}</span>
                  <span className="tiny muted">{t('pub.calc.m1_label')}</span>
                  <span className="num">
                    {formatMoneyMinor(calcPricing.m1PlusBrandFeeMinor, 'EUR')}
                  </span>
                </div>
                <span className="farrow">{'->'}</span>
                <div className="fstep">
                  <span className="frac">{'2nd'}</span>
                  <span className="tiny muted">{t('pub.calc.m2_label')}</span>
                  <span className="num">
                    {formatMoneyMinor(calcPricing.m2PlusShippingMinor, 'EUR')}
                  </span>
                </div>
                <span className="farrow">{'->'}</span>
                <div className="fstep">
                  <span className="frac">{'3rd'}</span>
                  <span className="tiny muted">{t('pub.calc.m3_label')}</span>
                  <span className="num">
                    {formatMoneyMinor(calcPricing.m3SettlementMinor, 'EUR')}
                  </span>
                </div>
              </div>

              <div className="between well">
                <div>
                  <span className="tiny muted">{t('pub.calc.payer_total')}</span>
                  <div className="num">
                    {formatMoneyMinor(calcPricing.payerTotalMinor, 'EUR')}
                  </div>
                </div>
                <div>
                  <span className="tiny muted">{t('pub.calc.creator_net')}</span>
                  <StatusPill
                    status="paid"
                    labelOverride={formatMoneyMinor(calcPricing.creatorNetMinor, 'EUR')}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Brand Pilot & Creator Waitlist Forms (D-01) */}
          <section className="sec tight container">
            <div className="grid2">
              <form
                className="card raised stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setBrandLeadErr(null);
                  try {
                    await submitPublicLead({
                      name: brandLeadName,
                      email: brandLeadEmail,
                      role: 'brand',
                      company_or_niche: brandLeadCompany || undefined,
                      marketing_consent: brandLeadConsent,
                    });
                    setBrandLeadSent(true);
                    setBrandLeadName('');
                    setBrandLeadEmail('');
                    setBrandLeadCompany('');
                  } catch (err) {
                    setBrandLeadErr(
                      err instanceof Error ? err.message : t('pub.lead.brand_title')
                    );
                  }
                }}
              >
                <div>
                  <h2>{t('pub.lead.brand_title')}</h2>
                  <p className="muted small">{t('pub.lead.brand_sub')}</p>
                </div>
                <div className="field">
                  <label htmlFor="bld-name">{t('pub.lead.name')}</label>
                  <input
                    id="bld-name"
                    className="inp"
                    required
                    value={brandLeadName}
                    onChange={(e) => setBrandLeadName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="bld-email">{t('pub.lead.email')}</label>
                  <input
                    id="bld-email"
                    className="inp"
                    type="email"
                    required
                    value={brandLeadEmail}
                    onChange={(e) => setBrandLeadEmail(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="bld-co">{t('auth.signup.company')}</label>
                  <input
                    id="bld-co"
                    className="inp"
                    value={brandLeadCompany}
                    onChange={(e) => setBrandLeadCompany(e.target.value)}
                  />
                </div>
                <label className="row small">
                  <input
                    type="checkbox"
                    checked={brandLeadConsent}
                    onChange={(e) => setBrandLeadConsent(e.target.checked)}
                  />
                  <span>{t('pub.lead.consent')}</span>
                </label>
                {brandLeadSent && (
                  <div className="note info">
                    <CanopyIcon name="check" size={15} />
                    <span>{t('pub.lead.sent')}</span>
                  </div>
                )}
                {brandLeadErr && <div className="note bad">{brandLeadErr}</div>}
                <div className="row wrap">
                  <button type="submit" className="btn primary">
                    {t('pub.lead.submit')}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setSignupRole('brand');
                      onNavigateHash('#/signup');
                    }}
                  >
                    {t('pub.nav.launch_campaign')}
                  </button>
                </div>
              </form>

              <form
                className="card raised stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setCreatorLeadErr(null);
                  try {
                    await submitPublicLead({
                      name: creatorLeadName,
                      email: creatorLeadEmail,
                      role: 'creator',
                      company_or_niche: creatorLeadNiche || undefined,
                      marketing_consent: creatorLeadConsent,
                    });
                    setCreatorLeadSent(true);
                    setCreatorLeadName('');
                    setCreatorLeadEmail('');
                    setCreatorLeadNiche('');
                  } catch (err) {
                    setCreatorLeadErr(
                      err instanceof Error ? err.message : t('pub.lead.creator_title')
                    );
                  }
                }}
              >
                <div>
                  <h2>{t('pub.lead.creator_title')}</h2>
                  <p className="muted small">{t('pub.lead.creator_sub')}</p>
                </div>
                <div className="field">
                  <label htmlFor="cld-name">{t('pub.lead.name')}</label>
                  <input
                    id="cld-name"
                    className="inp"
                    required
                    value={creatorLeadName}
                    onChange={(e) => setCreatorLeadName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="cld-email">{t('pub.lead.email')}</label>
                  <input
                    id="cld-email"
                    className="inp"
                    type="email"
                    required
                    value={creatorLeadEmail}
                    onChange={(e) => setCreatorLeadEmail(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="cld-niche">{t('pub.lead.company_niche')}</label>
                  <input
                    id="cld-niche"
                    className="inp"
                    value={creatorLeadNiche}
                    onChange={(e) => setCreatorLeadNiche(e.target.value)}
                  />
                </div>
                <label className="row small">
                  <input
                    type="checkbox"
                    checked={creatorLeadConsent}
                    onChange={(e) => setCreatorLeadConsent(e.target.checked)}
                  />
                  <span>{t('pub.lead.consent')}</span>
                </label>
                {creatorLeadSent && (
                  <div className="note info">
                    <CanopyIcon name="check" size={15} />
                    <span>{t('pub.lead.sent')}</span>
                  </div>
                )}
                {creatorLeadErr && <div className="note bad">{creatorLeadErr}</div>}
                <div className="row wrap">
                  <button type="submit" className="btn primary">
                    {t('pub.lead.submit')}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setSignupRole('creator');
                      onNavigateHash('#/signup');
                    }}
                  >
                    {t('pub.nav.join_creator')}
                  </button>
                </div>
              </form>
            </div>
          </section>
        </main>
      )}

      {/* PUB-02: For brands (#/brands & /for-brands, D-51) */}
      {(cleanRoute === '/brands' || cleanRoute === '/for-brands') && (
        <main className="sec container stack">
          <div className="card raised stack">
            <span className="side-label cool">
              <i />
              <span>{t('pub.lanes.cool_label')}</span>
            </span>
            <h1>{t('pub.brands.title')}</h1>
            <p className="lede">{t('pub.brands.subtitle')}</p>
            <div className="row wrap">
              <a
                className="btn primary"
                href="https://dynamisia.com"
                target="_blank"
                rel="noopener noreferrer"
              >
                <CanopyIcon name="globe" size={15} />
                <span>{t('pub.external_site')}</span>
              </a>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setSignupRole('brand');
                  onNavigateHash('#/signup');
                }}
              >
                {t('pub.nav.launch_campaign')}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setSignupRole('agency');
                  onNavigateHash('#/signup');
                }}
              >
                {t('auth.signup.role_agency')}
              </button>
            </div>
          </div>
          <div className="grid2">
            <div className="card stack">
              <h3>{t('pub.payfor.title')}</h3>
              <ul className="ticks">
                {PAY_FOR_TICKS.map((tk) => (
                  <li key={tk}>{tk}</li>
                ))}
              </ul>
            </div>
            <div className="card stack">
              <h3>{t('pub.nopromise.title')}</h3>
              <ul className="crosses">
                {NO_PROMISE_CROSSES.map((cr) => (
                  <li key={cr}>{cr}</li>
                ))}
              </ul>
            </div>
          </div>
        </main>
      )}

      {/* PUB-03: For creators #/for-creators */}
      {cleanRoute === '/for-creators' && (
        <main className="sec container stack">
          <div className="lane warm">
            <span className="side-label warm">
              <i />
              <span>{t('pub.lanes.warm_label')}</span>
            </span>
            <h1>{t('pub.creators.title')}</h1>
            <p className="lede">{t('pub.creators.subtitle')}</p>
            <div className="row wrap">
              <button
                type="button"
                className="btn primary"
                onClick={() => {
                  setSignupRole('creator');
                  onNavigateHash('#/signup');
                }}
              >
                {t('pub.nav.join_creator')}
              </button>
              <a
                className="btn"
                href="https://dynamisia.com"
                target="_blank"
                rel="noopener noreferrer"
              >
                {t('pub.external_site')}
              </a>
            </div>
          </div>
          <div className="stack">
            <div>
              <h2>{'Typical creator earnings examples'}</h2>
              <p className="muted small">
                {'See what vetted creators earn per deliverable. You keep 100% of usage-rights fees and get paid immediately on approval (or choose weekly or per project in Wallet).'}
              </p>
            </div>
            <div className="grid3">
              {CREATOR_SHOWCASE_CARDS.map((card) => (
                <div className="card raised stack sm" key={card.name}>
                  <div className="between">
                    <div className="row" style={{ gap: 10 }}>
                      <UserAvatar name={card.name} tone="creator" />
                      <div>
                        <strong>{card.name}</strong>
                        <div className="tiny muted">{card.location}</div>
                      </div>
                    </div>
                    <span className="tag peach">{card.niche}</span>
                  </div>
                  <p className="small">{card.deliverable}</p>
                  <div className="well stack sm tiny">
                    <div className="between">
                      <span className="muted">{'Production net'}</span>
                      <strong className="num">{formatMoneyMinor(card.productionNetEur * 100, 'EUR')}</strong>
                    </div>
                    <div className="between">
                      <span className="muted">{'Usage rights (100% kept)'}</span>
                      <strong className="num">{formatMoneyMinor(card.usageRightsEur * 100, 'EUR')}</strong>
                    </div>
                    <div className="between" style={{ borderTop: '1px solid var(--line)', paddingTop: 6 }}>
                      <strong>{'Creator net payout'}</strong>
                      <StatusPill
                        status="paid"
                        labelOverride={formatMoneyMinor(card.totalNetEur * 100, 'EUR')}
                      />
                    </div>
                  </div>
                  <p className="tiny muted">{card.payoutNote}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="guide-card">
            <div className="row">
              <CanopyIcon name="star" size={18} />
              <h3>{t('pub.creators.stars_title')}</h3>
            </div>
            <p>{t('pub.creators.stars_body')}</p>
          </div>
        </main>
      )}

      {/* PUB-04: How it works (#/how & /how-it-works, D-51) */}
      {(cleanRoute === '/how' || cleanRoute === '/how-it-works') && (
        <main className="sec container stack">
          <div className="between">
            <div className="stack sm">
              <h1>{t('pub.how.title')}</h1>
              <p className="muted">{t('pub.how.subtitle')}</p>
            </div>
            <a
              className="btn sm primary"
              href="https://dynamisia.com"
              target="_blank"
              rel="noopener noreferrer"
            >
              <CanopyIcon name="globe" size={14} />
              <span>{t('pub.external_site')}</span>
            </a>
          </div>
          <div className="grid2">
            <div className="card raised stack">
              <h3>{t('pub.how.brand_col')}</h3>
              <ol className="tl">
                {HOW_BRAND_TIMELINE.map((item, idx) => (
                  <li key={item.step}>
                    <span className="dot">{idx + 1}</span>
                    <div>
                      <strong>{item.step}</strong>
                      <p className="small muted">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <div className="card raised stack">
              <h3>{t('pub.how.creator_col')}</h3>
              <ol className="tl">
                {HOW_CREATOR_TIMELINE.map((item, idx) => (
                  <li key={item.step}>
                    <span className="dot">{idx + 1}</span>
                    <div>
                      <strong>{item.step}</strong>
                      <p className="small muted">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </main>
      )}

      {/* PUB-05..08: Legal pages (#/terms, #/privacy, #/cookies, #/usage-rights, D-54 & corrections_v3: no white card backing) */}
      {isLegalRoute && (
        <main className="sec container">
          <article className="legal legal-clean stack">
            <div className="note info">{t('pub.legal.draft_notice')}</div>
            <h1>
              {legalKey === 'terms'
                ? t('pub.terms.title')
                : legalKey === 'privacy'
                  ? t('pub.privacy.title')
                  : legalKey === 'cookies'
                    ? t('pub.cookies.title')
                    : t('pub.usage_rights.title')}
            </h1>
            {LEGAL_SECTIONS[legalKey].map((sec) => (
              <div key={sec.heading}>
                <h2>{sec.heading}</h2>
                <p>{sec.body}</p>
              </div>
            ))}
          </article>
        </main>
      )}

      {/* PUB-13: Dynamisia Guide #/help & #/guide */}
      {(cleanRoute === '/help' ||
        cleanRoute.startsWith('/help/') ||
        cleanRoute === '/guide' ||
        cleanRoute.startsWith('/guide/')) && (
        <main className="sec container stack">
          <div className="card raised stack">
            <div className="between">
              <div>
                <h1>{t('pub.help.title')}</h1>
                <p className="muted small">{t('pub.help.subtitle')}</p>
              </div>
              {helpSlug && (
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => onNavigateHash('#/help')}
                >
                  {t('pub.help.back')}
                </button>
              )}
            </div>

            <div className="row wrap">
              <div className="field" style={{ flex: 1, minWidth: 240 }}>
                <div className="row">
                  <CanopyIcon name="search" size={16} />
                  <input
                    className="inp"
                    placeholder={t('pub.help.search_placeholder')}
                    value={helpQuery}
                    onChange={(e) => setHelpQuery(e.target.value)}
                  />
                </div>
              </div>
              <div className="tabs">
                {(
                  [
                    ['all', 'pub.help.cat_all'],
                    ['brands', 'pub.help.cat_brands'],
                    ['agencies', 'pub.help.cat_agencies'],
                    ['creators', 'pub.help.cat_creators'],
                    ['payments', 'pub.help.cat_payments'],
                    ['account', 'pub.help.cat_account'],
                  ] as const
                ).map(([cat, labelKey]) => (
                  <button
                    type="button"
                    key={cat}
                    className={helpCat === cat ? 'on' : ''}
                    onClick={() => {
                      setHelpCat(cat);
                      if (helpSlug) onNavigateHash('#/help');
                    }}
                  >
                    {t(labelKey)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {activeArticle ? (
            <article className="card raised stack">
              <span className="tag sky">{activeArticle.category}</span>
              <h2>{activeArticle.title}</h2>
              <p className="muted">{activeArticle.summary}</p>
              <div className="well">{activeArticle.body_markdown}</div>
              <div className="between">
                <span className="small muted">{t('pub.help.helpful_q')}</span>
                <div className="row">
                  <button
                    type="button"
                    className="btn sm"
                    onClick={async () => {
                      const out = await voteHelpFeedback(activeArticle.slug, true);
                      setHelpArticles((prev) =>
                        prev.map((a) =>
                          a.slug === out.slug
                            ? { ...a, helpful_yes: out.helpful_yes, helpful_no: out.helpful_no }
                            : a
                        )
                      );
                    }}
                  >
                    <CanopyIcon name="check" size={14} />
                    <span>{`${t('pub.help.vote_yes')} (${activeArticle.helpful_yes})`}</span>
                  </button>
                  <button
                    type="button"
                    className="btn sm"
                    onClick={async () => {
                      const out = await voteHelpFeedback(activeArticle.slug, false);
                      setHelpArticles((prev) =>
                        prev.map((a) =>
                          a.slug === out.slug
                            ? { ...a, helpful_yes: out.helpful_yes, helpful_no: out.helpful_no }
                            : a
                        )
                      );
                    }}
                  >
                    <CanopyIcon name="flag" size={14} />
                    <span>{`${t('pub.help.vote_no')} (${activeArticle.helpful_no})`}</span>
                  </button>
                </div>
              </div>
            </article>
          ) : (
            <div className="stack">
              <div className="card raised stack sm">
                <div className="between">
                  <div>
                    <h2>{t('v3.help.dyna_guides')}</h2>
                    <p className="small muted">{t('v3.help.dyna_guides_desc')}</p>
                  </div>
                  <span className="ai-badge">DYNA</span>
                </div>
                <div className="grid2">
                  {DYNA_GUIDES_WALKTHROUGHS.map((g) => (
                    <div className="well stack sm" key={g.id}>
                      <span className="tag sky" style={{ alignSelf: 'flex-start' }}>
                        {g.audience}
                      </span>
                      <h4>{g.title}</h4>
                      <ol className="plain small">
                        {g.steps.map((st) => (
                          <li key={st}>{st}</li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </div>
              </div>
              <div className="grid2">
                {helpArticles.map((art) => (
                  <div className="card raised stack sm" key={art.slug}>
                    <div className="between">
                      <span className="tag sky">{art.category}</span>
                      <span className="tiny muted">{`+${art.helpful_yes}`}</span>
                    </div>
                    <h3>{art.title}</h3>
                    <p className="small muted">{art.summary}</p>
                    <div className="row">
                      <button
                        type="button"
                        className="btn sm"
                        onClick={() => onNavigateHash(`#/help/${art.slug}`)}
                      >
                        {t('pub.nav.help')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      )}

      <footer className="footA between">
        <div className="stack sm">
          <CanopyBrandMark />
          <p className="small muted">{t('pub.foot.tagline')}</p>
        </div>
        <div className="row wrap small">
          <span className="muted">{t('pub.foot.legal')}</span>
          <button type="button" className="btn sm" onClick={() => onNavigateHash('#/terms')}>
            {t('pub.terms.title')}
          </button>
          <button type="button" className="btn sm" onClick={() => onNavigateHash('#/privacy')}>
            {t('pub.privacy.title')}
          </button>
          <button
            type="button"
            className="btn sm"
            onClick={() => onNavigateHash('#/usage-rights')}
          >
            {t('pub.usage_rights.title')}
          </button>
          <button type="button" className="btn sm" onClick={() => onNavigateHash('#/cookies')}>
            {t('pub.cookies.title')}
          </button>
          <button type="button" className="btn sm" onClick={() => onNavigateHash('#/help')}>
            {t('pub.help.title')}
          </button>
        </div>
      </footer>

      {!cookieAccepted && (
        <div className="cookie-bar" role="region" aria-label={t('pub.cookies.title')}>
          <p className="small">{t('pub.cookie.text')}</p>
          <div className="row">
            <button type="button" className="btn sm" onClick={() => onNavigateHash('#/cookies')}>
              {t('pub.cookie.learn')}
            </button>
            <button type="button" className="btn primary sm" onClick={acceptCookies}>
              {t('pub.cookie.accept')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
