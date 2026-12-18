import React, { useEffect, useState } from 'react';
import { CanopyIcon } from '@shared/ui/CanopyIcons';
import {
  CanopyBrandMark,
  PasswordInput,
  StatusPill,
  VoiceTextArea,
} from '@shared/ui/CanopyPrimitives';
import {
  computeUsageRightsTierPrices,
  formatFriendlyDate,
  formatMoneyMinor,
} from '@shared/lib/format';
import {
  CREATOR_CAPABILITIES,
  CREATOR_FORMATS,
  ISO_COUNTRY_OPTIONS,
  ONBOARDING_LANGUAGE_OPTIONS,
  ONBOARDING_NICHE_OPTIONS,
} from './copyCatalog';
import { CREATOR_COPY } from './creatorParityCopy';
import {
  CustomerSession,
  PayoutSchedule,
  acceptInvitation,
  customerLogin,
  customerRegister,
  fetchInvitationPreview,
  resendVerificationCode,
  submitAgencyOnboarding,
  submitBrandOnboarding,
  submitCreatorOnboardingProfile,
  updateCreatorPayoutSchedule,
  verifyEmailCode,
} from './generated/customer-api/client';

interface OnboardingPagesProps {
  route: string;
  session: CustomerSession | null;
  pendingGroupInvite?: string | null;
  onDismissGroupInvite?: () => void;
  onNavigateHash: (hash: string) => void;
  onAuthenticated: (session: CustomerSession) => Promise<void>;
  onRefreshSession: () => Promise<CustomerSession | null>;
  onLogout?: () => Promise<void> | void;
  t: (key: string, vars?: Record<string, string>) => string;
}

export function OnboardingPages({
  route,
  session,
  pendingGroupInvite,
  onDismissGroupInvite,
  onNavigateHash,
  onAuthenticated,
  onRefreshSession,
  onLogout,
  t,
}: OnboardingPagesProps) {
  const cleanRoute = route.split('?')[0] || '/';
  const inviteToken = cleanRoute.startsWith('/invite/')
    ? decodeURIComponent(cleanRoute.slice('/invite/'.length))
    : null;

  // Verify Email state
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyErr, setVerifyErr] = useState<string | null>(null);
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [busy, setBusy] = useState(false);

  // Invite preview state
  const [inviteInfo, setInviteInfo] = useState<{
    token: string;
    email: string;
    role: string;
    workspace_name: string;
    inviter_name: string;
    expires_at: string;
  } | null>(null);
  const [inviteErr, setInviteErr] = useState<string | null>(null);
  const [inviteName, setInviteName] = useState('');
  const [invitePassword, setInvitePassword] = useState('');
  const [invitePwReset, setInvitePwReset] = useState(0);
  const [inviteTerms, setInviteTerms] = useState(false);
  const [inviteDeclined, setInviteDeclined] = useState(false);

  // Brand onboarding state
  const [brandName, setBrandName] = useState(session?.workspace_name ?? '');
  const [brandWebsite, setBrandWebsite] = useState('');
  const [brandIndustry, setBrandIndustry] = useState('SaaS');
  const [brandStage, setBrandStage] = useState('growth');
  const [brandCountry, setBrandCountry] = useState('PT');
  const [brandCurrency, setBrandCurrency] = useState('EUR');
  const [brandVat, setBrandVat] = useState('');

  // Agency onboarding state
  const [agencyName, setAgencyName] = useState(session?.agency_name ?? '');
  const [agencyWebsite, setAgencyWebsite] = useState('');
  const [agencyTeamSize, setAgencyTeamSize] = useState('2-5');
  const [agencyClientsBand, setAgencyClientsBand] = useState('3-10');
  const [agencyNiches, setAgencyNiches] = useState('SaaS, Ecommerce, Wellness');
  const [agencyCountry, setAgencyCountry] = useState('PT');
  const [agencyCurrency, setAgencyCurrency] = useState('EUR');

  // Creator onboarding state (3-step flow, no pre-filled niches or languages)
  const [crStep, setCrStep] = useState<1 | 2 | 3>(1);
  const [crShortName, setCrShortName] = useState(session?.display_name ?? '');
  const [crLegalFirst, setCrLegalFirst] = useState(session?.first_name ?? '');
  const [crLegalSurname, setCrLegalSurname] = useState('');
  const [crHandle, setCrHandle] = useState('');
  const [crCity, setCrCity] = useState('');
  const [crCountry, setCrCountry] = useState('');
  const [crBio, setCrBio] = useState('');
  const [crLanguages, setCrLanguages] = useState<string[]>([]);
  const [crNiches, setCrNiches] = useState<string[]>([]);
  const [crFormats, setCrFormats] = useState<string[]>(['9:16 vertical video']);
  const [crCaps, setCrCaps] = useState<string[]>(['Natural lighting']);
  const [crRate12mEur, setCrRate12mEur] = useState(20);
  const [crPayoutSchedule, setCrPayoutSchedule] = useState<PayoutSchedule>('immediate');
  const [crSocialUrl, setCrSocialUrl] = useState('');
  const [crSocialPlatform, setCrSocialPlatform] = useState('tiktok');
  const [crStreet, setCrStreet] = useState('');
  const [crPostal, setCrPostal] = useState('');
  const [crPhone, setCrPhone] = useState('');

  const [formErr, setFormErr] = useState(null as string | null);

  // Private Creator Community Group Invite Auth state (pre-selected role = creator)
  const [groupAuthMode, setGroupAuthMode] = useState(() => {
    return (cleanRoute === '/login' ? 'login' : 'signup') as 'signup' | 'login';
  });
  const [groupAuthName, setGroupAuthName] = useState('');
  const [groupAuthEmail, setGroupAuthEmail] = useState('');
  const [groupAuthPassword, setGroupAuthPassword] = useState('');
  const [groupAuthPwReset, setGroupAuthPwReset] = useState(0);
  const [groupAuthTerms, setGroupAuthTerms] = useState(false);
  const [groupAuthAge, setGroupAuthAge] = useState(false);
  const [groupAuthErr, setGroupAuthErr] = useState(null as string | null);

  useEffect(() => {
    if (cleanRoute === '/login') setGroupAuthMode('login');
    else if (cleanRoute === '/signup') setGroupAuthMode('signup');
  }, [cleanRoute]);

  const showCreatorGroupInviteAuth = Boolean(
    !session &&
      pendingGroupInvite &&
      !inviteToken &&
      cleanRoute !== '/verify-email' &&
      !cleanRoute.startsWith('/onboarding/')
  );

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (!inviteToken) return;
    setInviteErr(null);
    fetchInvitationPreview(inviteToken)
      .then((info) => setInviteInfo(info))
      .catch((err) =>
        setInviteErr(err instanceof Error ? err.message : t('auth.invite.title'))
      );
  }, [inviteToken, t]);

  const roleMode: 'brand' | 'creator' =
    showCreatorGroupInviteAuth ||
    cleanRoute === '/onboarding/creator' ||
    session?.account_type === 'creator'
      ? 'creator'
      : 'brand';

  const nextRouteAfterVerify = (me: CustomerSession | null) => {
    if (!me) return '#/login';
    if (me.onboarding_completed) {
      if (me.account_type === 'creator') return '#/c/dash';
      if (me.agency_id) return '#/g/portfolio';
      return '#/b/dash';
    }
    if (me.account_type === 'creator') return '#/onboarding/creator';
    if (me.agency_id) return '#/onboarding/agency';
    return '#/onboarding/brand';
  };

  const toggleArr = (list: string[], value: string): string[] => {
    return list.includes(value) ? list.filter((x) => { return x !== value; }) : [...list, value];
  };

  const rightsPreview = computeUsageRightsTierPrices(Math.max(0, crRate12mEur) * 100);

  return (
    <div className="shellA" data-role={roleMode}>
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
          <CanopyBrandMark mode={roleMode} />
        </a>
        <div className="end">
          {session && !session.email_verified ? (
            onLogout ? (
              <button type="button" className="btn sm" onClick={() => onLogout()}>
                {t('auth.logout')}
              </button>
            ) : null
          ) : (
            <>
              <button
                type="button"
                className="btn sm"
                onClick={() => onNavigateHash(session ? nextRouteAfterVerify(session) : '#/login')}
              >
                {session ? t('access.denied.home') : t('pub.nav.login')}
              </button>
              {session && onLogout && (
                <button type="button" className="btn sm" onClick={() => onLogout()}>
                  {t('auth.logout')}
                </button>
              )}
            </>
          )}
        </div>
      </header>

      <main className="page" style={{ maxWidth: 680 }}>
        {/* PRIVATE CREATOR GROUP INVITE REGISTER / SIGN IN (role pre-selected: creator) */}
        {showCreatorGroupInviteAuth && pendingGroupInvite && (
          <div className="card raised stack">
            <div className="note info stack sm" role="status">
              <div className="between wrap">
                <div className="row" style={{ gap: 8 }}>
                  <CanopyIcon name="users" size={18} />
                  <strong>{CREATOR_COPY.commInviteBannerTitle}</strong>
                </div>
                <span className="tag peach">{CREATOR_COPY.commInviteRoleBadge}</span>
              </div>
              <p className="small ink2">{CREATOR_COPY.commInviteBannerBody}</p>
              <div className="row wrap tiny">
                <span className="muted">{CREATOR_COPY.commInviteCodeLabel}</span>
                <span className="tag num">{pendingGroupInvite}</span>
              </div>
            </div>

            <div className="tabs" role="tablist">
              <button
                type="button"
                className={groupAuthMode === 'signup' ? 'on' : ''}
                onClick={() => {
                  setGroupAuthErr(null);
                  setGroupAuthMode('signup');
                }}
              >
                {t('auth.signup.title')}
              </button>
              <button
                type="button"
                className={groupAuthMode === 'login' ? 'on' : ''}
                onClick={() => {
                  setGroupAuthErr(null);
                  setGroupAuthMode('login');
                }}
              >
                {t('auth.login.title')}
              </button>
            </div>

            <form
              className="stack"
              onSubmit={async (e) => {
                e.preventDefault();
                setGroupAuthErr(null);
                setGroupAuthPwReset((n) => n + 1);
                setBusy(true);
                try {
                  const next =
                    groupAuthMode === 'login'
                      ? await customerLogin(groupAuthEmail.trim(), groupAuthPassword)
                      : await customerRegister({
                          email: groupAuthEmail.trim(),
                          password: groupAuthPassword,
                          display_name: groupAuthName.trim(),
                          role: 'creator',
                          terms_accepted: groupAuthTerms,
                          age_confirmed_18_plus: groupAuthAge,
                        });
                  setGroupAuthPassword('');
                  await onAuthenticated(next);
                } catch (err) {
                  setGroupAuthErr(
                    err instanceof Error
                      ? err.message
                      : groupAuthMode === 'login'
                        ? t('auth.login.title')
                        : t('auth.signup.title')
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              {groupAuthMode === 'signup' && (
                <>
                  <div className="well between small">
                    <div className="row" style={{ gap: 8 }}>
                      <CanopyIcon name="user" size={16} />
                      <div>
                        <strong>{t('auth.signup.role_creator')}</strong>
                        <div className="tiny muted">{t('auth.signup.role_creator_sub')}</div>
                      </div>
                    </div>
                    <StatusPill status="active" labelOverride={CREATOR_COPY.roleCreatorAccount} />
                  </div>
                  <div className="field">
                    <label htmlFor="grp-auth-name">{t('auth.signup.name')}</label>
                    <input
                      id="grp-auth-name"
                      className="inp"
                      required
                      value={groupAuthName}
                      onChange={(e) => setGroupAuthName(e.target.value)}
                    />
                  </div>
                </>
              )}

              <div className="field">
                <label htmlFor="grp-auth-email">{t('auth.login.email')}</label>
                <input
                  id="grp-auth-email"
                  className="inp"
                  type="email"
                  autoComplete="username"
                  required
                  value={groupAuthEmail}
                  onChange={(e) => setGroupAuthEmail(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="grp-auth-pw">{t('auth.login.password')}</label>
                <PasswordInput
                  id="grp-auth-pw"
                  autoComplete={groupAuthMode === 'signup' ? 'new-password' : 'current-password'}
                  minLength={12}
                  required
                  placeholder={t('auth.password.placeholder')}
                  value={groupAuthPassword}
                  onChange={setGroupAuthPassword}
                  resetSignal={groupAuthPwReset}
                />
              </div>

              {groupAuthMode === 'signup' && (
                <div className="stack sm small">
                  <label className="row">
                    <input
                      type="checkbox"
                      required
                      checked={groupAuthTerms}
                      onChange={(e) => setGroupAuthTerms(e.target.checked)}
                    />
                    <span>{t('auth.signup.terms_check')}</span>
                  </label>
                  <label className="row">
                    <input
                      type="checkbox"
                      required
                      checked={groupAuthAge}
                      onChange={(e) => setGroupAuthAge(e.target.checked)}
                    />
                    <span>{t('auth.signup.age_check')}</span>
                  </label>
                </div>
              )}

              {groupAuthErr && (
                <div className="note bad" role="alert">
                  {groupAuthErr}
                </div>
              )}

              <div className="row wrap">
                <button type="submit" className="btn primary" disabled={busy}>
                  {groupAuthMode === 'signup' ? t('auth.signup.submit') : t('auth.login.submit')}
                </button>
                {onDismissGroupInvite && (
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => {
                      onDismissGroupInvite();
                      onNavigateHash('#/');
                    }}
                  >
                    {CREATOR_COPY.commInviteBrowsePublic}
                  </button>
                )}
              </div>
            </form>
          </div>
        )}

        {/* VERIFY EMAIL */}
        {cleanRoute === '/verify-email' && (
          <form
            className="card raised stack"
            onSubmit={async (e) => {
              e.preventDefault();
              setVerifyErr(null);
              setBusy(true);
              try {
                await verifyEmailCode(verifyCode.trim());
                setVerifyNotice(t('auth.verify.verified'));
                const refreshed = await onRefreshSession();
                onNavigateHash(nextRouteAfterVerify(refreshed ?? session));
              } catch (err) {
                setVerifyErr(err instanceof Error ? err.message : t('auth.verify.title'));
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="row">
              <CanopyIcon name="shield" size={20} />
              <h1>{t('auth.verify.title')}</h1>
            </div>
            <p className="muted small">{t('auth.verify.subtitle')}</p>
            {session?.email && (
              <div className="well between small">
                <span>{session.email}</span>
                <StatusPill status={session.email_verified ? 'verified' : 'pending'} />
              </div>
            )}
            <div className="field">
              <label htmlFor="verify-code">{t('auth.verify.code_label')}</label>
              <input
                id="verify-code"
                className="inp"
                required
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value)}
                placeholder="123456"
              />
            </div>
            {verifyNotice && <div className="note info">{verifyNotice}</div>}
            {verifyErr && (
              <div className="note bad" role="alert">
                {verifyErr}
              </div>
            )}
            <div className="row wrap">
              <button type="submit" className="btn primary" disabled={busy}>
                {t('auth.verify.submit')}
              </button>
              <button
                type="button"
                className="btn"
                disabled={resendCooldown > 0 || busy}
                onClick={async () => {
                  setVerifyErr(null);
                  try {
                    const out = await resendVerificationCode();
                    setResendCooldown(60);
                    const devCode = out.dev_code || out.verification_hint;
                    setVerifyNotice(
                      devCode
                        ? `${t('auth.verify.resent')} (${devCode})`
                        : t('auth.verify.resent')
                    );
                  } catch (err) {
                    setVerifyErr(err instanceof Error ? err.message : t('auth.verify.resend'));
                  }
                }}
              >
                {resendCooldown > 0
                  ? `${t('auth.verify.resend')} (${resendCooldown}s)`
                  : t('auth.verify.resend')}
              </button>
              {session && onLogout && (
                <button type="button" className="btn ghost" onClick={() => onLogout()}>
                  {t('auth.logout')}
                </button>
              )}
            </div>
          </form>
        )}

        {/* WORKSPACE / AGENCY INVITATION ACCEPT */}
        {inviteToken && (
          <div className="card raised stack">
            <div className="row">
              <CanopyIcon name="users" size={20} />
              <h1>{t('auth.invite.title')}</h1>
            </div>
            <p className="muted small">{t('auth.invite.subtitle')}</p>

            {inviteErr && (
              <div className="note bad" role="alert">
                {inviteErr}
              </div>
            )}
            {inviteDeclined && <div className="note info">{t('auth.invite.declined')}</div>}

            {inviteInfo && !inviteDeclined && (
              <form
                className="stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setInviteErr(null);
                  setInvitePwReset((c) => c + 1);
                  setBusy(true);
                  try {
                    const nextSession = await acceptInvitation({
                      token: inviteToken,
                      display_name: inviteName || undefined,
                      password: invitePassword || undefined,
                      terms_accepted: inviteTerms,
                    });
                    setInvitePassword('');
                    await onAuthenticated(nextSession);
                  } catch (err) {
                    setInviteErr(err instanceof Error ? err.message : t('auth.invite.title'));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <div className="well stack sm small">
                  <div className="between">
                    <strong>{inviteInfo.workspace_name}</strong>
                    <StatusPill status="invited" labelOverride={inviteInfo.role} />
                  </div>
                  <div className="muted">
                    {`${inviteInfo.inviter_name} · ${inviteInfo.email}`}
                  </div>
                  <div className="tiny muted">
                    {formatFriendlyDate(inviteInfo.expires_at, 'detail')}
                  </div>
                </div>

                {!session && (
                  <>
                    <div className="field">
                      <label htmlFor="inv-name">{t('auth.signup.name')}</label>
                      <input
                        id="inv-name"
                        className="inp"
                        required
                        value={inviteName}
                        onChange={(e) => setInviteName(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="inv-pw">{t('auth.login.password')}</label>
                      <PasswordInput
                        id="inv-pw"
                        required
                        minLength={12}
                        placeholder={t('auth.password.placeholder')}
                        value={invitePassword}
                        onChange={setInvitePassword}
                        resetSignal={invitePwReset}
                      />
                    </div>
                    <label className="row small">
                      <input
                        type="checkbox"
                        required
                        checked={inviteTerms}
                        onChange={(e) => setInviteTerms(e.target.checked)}
                      />
                      <span>{t('auth.signup.terms_check')}</span>
                    </label>
                  </>
                )}

                <div className="row wrap">
                  <button type="submit" className="btn primary" disabled={busy}>
                    {t('auth.invite.accept')}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setInviteDeclined(true)}
                  >
                    {t('auth.invite.decline')}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* BRAND ONBOARDING */}
        {cleanRoute === '/onboarding/brand' && (
          <form
            className="card raised stack"
            onSubmit={async (e) => {
              e.preventDefault();
              setFormErr(null);
              setBusy(true);
              try {
                await submitBrandOnboarding({
                  name: brandName,
                  website_url: brandWebsite || undefined,
                  industry: brandIndustry,
                  company_stage: brandStage,
                  country: brandCountry,
                  currency: brandCurrency,
                  vat_id: brandVat || undefined,
                });
                await onRefreshSession();
                onNavigateHash('#/b/dash');
              } catch (err) {
                setFormErr(err instanceof Error ? err.message : t('onb.brand.title'));
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="row">
              <CanopyIcon name="building" size={20} />
              <h1>{t('onb.brand.title')}</h1>
            </div>
            <p className="muted small">{t('onb.brand.subtitle')}</p>

            <div className="grid2">
              <div className="field">
                <label htmlFor="ob-brand-name">{t('auth.signup.company')}</label>
                <input
                  id="ob-brand-name"
                  className="inp"
                  required
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="ob-brand-web">{t('brand.set.website')}</label>
                <input
                  id="ob-brand-web"
                  className="inp"
                  type="url"
                  placeholder="https://"
                  value={brandWebsite}
                  onChange={(e) => setBrandWebsite(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="ob-brand-ind">{t('campaigns.niche_label')}</label>
                <input
                  id="ob-brand-ind"
                  className="inp"
                  required
                  value={brandIndustry}
                  onChange={(e) => setBrandIndustry(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="ob-brand-stage">{t('onb.brand.stage')}</label>
                <select
                  id="ob-brand-stage"
                  className="inp"
                  value={brandStage}
                  onChange={(e) => setBrandStage(e.target.value)}
                >
                  <option value="seed">{'Seed'}</option>
                  <option value="growth">{'Growth'}</option>
                  <option value="scaleup">{'Scale-up'}</option>
                  <option value="enterprise">{'Enterprise'}</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="ob-brand-ctry">{t('onb.brand.country')}</label>
                <select
                  id="ob-brand-ctry"
                  className="inp"
                  required
                  value={brandCountry}
                  onChange={(e) => setBrandCountry(e.target.value)}
                >
                  <option value="">{'Select country'}</option>
                  {ISO_COUNTRY_OPTIONS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="ob-brand-cur">{t('onb.brand.currency')}</label>
                <select
                  id="ob-brand-cur"
                  className="inp"
                  value={brandCurrency}
                  onChange={(e) => setBrandCurrency(e.target.value)}
                >
                  <option value="EUR">{'EUR'}</option>
                  <option value="USD">{'USD'}</option>
                  <option value="GBP">{'GBP'}</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label htmlFor="ob-brand-vat">{t('brand.set.vat_label')}</label>
              <input
                id="ob-brand-vat"
                className="inp"
                value={brandVat}
                onChange={(e) => setBrandVat(e.target.value)}
              />
            </div>

            {formErr && (
              <div className="note bad" role="alert">
                {formErr}
              </div>
            )}
            <div className="row">
              <button type="submit" className="btn primary" disabled={busy}>
                {t('onb.brand.save')}
              </button>
            </div>
          </form>
        )}

        {/* AGENCY ONBOARDING */}
        {cleanRoute === '/onboarding/agency' && (
          <form
            className="card raised stack"
            onSubmit={async (e) => {
              e.preventDefault();
              setFormErr(null);
              setBusy(true);
              try {
                await submitAgencyOnboarding({
                  name: agencyName,
                  website: agencyWebsite || undefined,
                  team_size: agencyTeamSize,
                  typical_clients_band: agencyClientsBand,
                  focus_niches: agencyNiches
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                  country: agencyCountry,
                  currency: agencyCurrency,
                });
                await onRefreshSession();
                onNavigateHash('#/g/portfolio');
              } catch (err) {
                setFormErr(err instanceof Error ? err.message : t('onb.agency.title'));
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="row">
              <CanopyIcon name="building" size={20} />
              <h1>{t('onb.agency.title')}</h1>
            </div>
            <p className="muted small">{t('onb.agency.subtitle')}</p>

            <div className="grid2">
              <div className="field">
                <label htmlFor="ob-ag-name">{t('auth.signup.agency_name')}</label>
                <input
                  id="ob-ag-name"
                  className="inp"
                  required
                  value={agencyName}
                  onChange={(e) => setAgencyName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="ob-ag-web">{t('onb.agency.website')}</label>
                <input
                  id="ob-ag-web"
                  className="inp"
                  type="url"
                  placeholder="https://"
                  value={agencyWebsite}
                  onChange={(e) => setAgencyWebsite(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="ob-ag-size">{t('onb.agency.team_size')}</label>
                <select
                  id="ob-ag-size"
                  className="inp"
                  value={agencyTeamSize}
                  onChange={(e) => setAgencyTeamSize(e.target.value)}
                >
                  <option value="1">{'1'}</option>
                  <option value="2-5">{'2-5'}</option>
                  <option value="6-20">{'6-20'}</option>
                  <option value="20+">{'20+'}</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="ob-ag-clients">{t('onb.agency.clients_band')}</label>
                <select
                  id="ob-ag-clients"
                  className="inp"
                  value={agencyClientsBand}
                  onChange={(e) => setAgencyClientsBand(e.target.value)}
                >
                  <option value="1-3">{'1-3'}</option>
                  <option value="3-10">{'3-10'}</option>
                  <option value="10-25">{'10-25'}</option>
                  <option value="25+">{'25+'}</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="ob-ag-ctry">{t('onb.brand.country')}</label>
                <select
                  id="ob-ag-ctry"
                  className="inp"
                  required
                  value={agencyCountry}
                  onChange={(e) => setAgencyCountry(e.target.value)}
                >
                  <option value="">{'Select country'}</option>
                  {ISO_COUNTRY_OPTIONS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="ob-ag-cur">{t('onb.brand.currency')}</label>
                <select
                  id="ob-ag-cur"
                  className="inp"
                  value={agencyCurrency}
                  onChange={(e) => setAgencyCurrency(e.target.value)}
                >
                  <option value="EUR">{'EUR'}</option>
                  <option value="USD">{'USD'}</option>
                  <option value="GBP">{'GBP'}</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label htmlFor="ob-ag-niches">{t('onb.agency.focus_niches')}</label>
              <input
                id="ob-ag-niches"
                className="inp"
                value={agencyNiches}
                onChange={(e) => setAgencyNiches(e.target.value)}
              />
            </div>

            {formErr && (
              <div className="note bad" role="alert">
                {formErr}
              </div>
            )}
            <div className="row">
              <button type="submit" className="btn primary" disabled={busy}>
                {t('onb.agency.save')}
              </button>
            </div>
          </form>
        )}

        {/* CREATOR ONBOARDING (3 clear steps) */}
        {cleanRoute === '/onboarding/creator' && (
          <form
            className="card raised stack"
            onSubmit={async (e) => {
              e.preventDefault();
              setFormErr(null);
              if (crStep === 1) {
                if (!crShortName.trim() || !crHandle.trim() || !crLegalFirst.trim() || !crLegalSurname.trim() || !crCity.trim() || !crCountry) {
                  setFormErr('Please complete all required fields and select your country.');
                  return;
                }
                if (!/^[a-zA-Z0-9._-]+$/.test(crHandle.trim())) {
                  setFormErr('Handle can only contain letters, numbers, dots, underscores, and hyphens.');
                  return;
                }
                if (crBio.trim().length < 40) {
                  setFormErr('Please write a bio of at least 40 characters so brands know your filming style.');
                  return;
                }
                setCrStep(2);
                return;
              }
              if (crStep === 2) {
                if (crLanguages.length === 0) {
                  setFormErr('Select at least one spoken language.');
                  return;
                }
                if (crNiches.length === 0) {
                  setFormErr('Select at least one content niche.');
                  return;
                }
                setCrStep(3);
                return;
              }
              setBusy(true);
              try {
                await submitCreatorOnboardingProfile({
                  short_name: crShortName.trim(),
                  legal_first_name: crLegalFirst.trim(),
                  legal_surname: crLegalSurname.trim(),
                  handle: crHandle.trim(),
                  bio: crBio.trim(),
                  city: crCity.trim(),
                  country: crCountry,
                  languages: crLanguages,
                  niches: crNiches,
                  formats: crFormats,
                  capabilities: crCaps,
                  usage_rights_12m_minor: Math.max(0, crRate12mEur) * 100,
                  payout_schedule: crPayoutSchedule,
                  social_links: crSocialUrl.trim()
                    ? [{ platform: crSocialPlatform, handle: crHandle.trim() || crShortName.trim(), url: crSocialUrl.trim() }]
                    : undefined,
                  shipping_address: crStreet.trim()
                    ? {
                        recipient_name: `${crLegalFirst} ${crLegalSurname}`.trim() || crShortName.trim(),
                        street_line1: crStreet.trim(),
                        city: crCity.trim(),
                        postal_code: crPostal.trim(),
                        country: crCountry,
                        phone: crPhone.trim(),
                      }
                    : undefined,
                });
                await updateCreatorPayoutSchedule(crPayoutSchedule).catch(() => {});
                await onRefreshSession();
                onNavigateHash('#/c/dash');
              } catch (err) {
                setFormErr(err instanceof Error ? err.message : t('onb.creator.title'));
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="between wrap">
              <div className="row">
                <CanopyIcon name="user" size={20} />
                <h1>{t('onb.creator.title')}</h1>
              </div>
              <span className="tag peach">{`Step ${crStep} of 3`}</span>
            </div>
            <p className="muted small">{t('onb.creator.subtitle')}</p>

            <div className="steps" role="tablist" aria-label="Creator onboarding steps">
              {(
                [
                  [1, '1. Basics & country'],
                  [2, '2. Languages & niches'],
                  [3, '3. Rates & payouts'],
                ] as const
              ).map(([stepNum, label]) => (
                <button
                  key={stepNum}
                  type="button"
                  className={crStep === stepNum ? 'cur' : crStep > stepNum ? 'on' : ''}
                  onClick={() => {
                    if (stepNum < crStep) {
                      setFormErr(null);
                      setCrStep(stepNum);
                    }
                  }}
                >
                  <div className="bar" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {crStep === 1 && (
              <div className="stack">
                <div className="grid2">
                  <div className="field">
                    <label htmlFor="ob-cr-short">{t('creator.profile.short_name')}</label>
                    <input
                      id="ob-cr-short"
                      className="inp"
                      required
                      value={crShortName}
                      onChange={(e) => setCrShortName(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="ob-cr-handle">{t('onb.creator.handle')}</label>
                    <input
                      id="ob-cr-handle"
                      className="inp"
                      required
                      placeholder="your.handle"
                      value={crHandle}
                      onChange={(e) => setCrHandle(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="ob-cr-lfirst">{t('onb.creator.legal_first')}</label>
                    <input
                      id="ob-cr-lfirst"
                      className="inp"
                      required
                      value={crLegalFirst}
                      onChange={(e) => setCrLegalFirst(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="ob-cr-lsur">{t('onb.creator.legal_surname')}</label>
                    <input
                      id="ob-cr-lsur"
                      className="inp"
                      required
                      value={crLegalSurname}
                      onChange={(e) => setCrLegalSurname(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="ob-cr-city">{t('onb.creator.city')}</label>
                    <input
                      id="ob-cr-city"
                      className="inp"
                      required
                      value={crCity}
                      onChange={(e) => setCrCity(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="ob-cr-ctry">{t('onb.brand.country')}</label>
                    <select
                      id="ob-cr-ctry"
                      className="inp"
                      required
                      value={crCountry}
                      onChange={(e) => setCrCountry(e.target.value)}
                    >
                      <option value="">{'Select country'}</option>
                      {ISO_COUNTRY_OPTIONS.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="ob-cr-bio">{`${t('creator.profile.bio')} (40+ characters)`}</label>
                  <VoiceTextArea id="ob-cr-bio" rows={3} value={crBio} onChange={setCrBio} />
                  <span className="tiny muted">{`${crBio.trim().length} / 40 characters minimum`}</span>
                </div>
              </div>
            )}

            {crStep === 2 && (
              <div className="stack">
                <div className="field">
                  <label>{`${t('creator.profile.languages')} (select all you film in)`}</label>
                  <div className="chips">
                    {ONBOARDING_LANGUAGE_OPTIONS.map((lang) => {
                      const active = crLanguages.includes(lang.code);
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          className={`chip ${active ? 'on' : ''}`}
                          onClick={() => setCrLanguages((prev) => toggleArr(prev, lang.code))}
                        >
                          {lang.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="field">
                  <label>{`${t('creator.profile.niches')} (choose your focus areas)`}</label>
                  <div className="chips">
                    {ONBOARDING_NICHE_OPTIONS.map((niche) => {
                      const active = crNiches.includes(niche);
                      return (
                        <button
                          key={niche}
                          type="button"
                          className={`chip ${active ? 'on' : ''}`}
                          onClick={() => setCrNiches((prev) => toggleArr(prev, niche))}
                        >
                          {niche}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="field">
                  <label>{t('onb.creator.formats')}</label>
                  <div className="row wrap">
                    {CREATOR_FORMATS.map((fmt) => (
                      <label key={fmt} className="tag">
                        <input
                          type="checkbox"
                          checked={crFormats.includes(fmt)}
                          onChange={() => setCrFormats((prev) => toggleArr(prev, fmt))}
                        />
                        <span>{fmt}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="field">
                  <label>{t('onb.creator.capabilities')}</label>
                  <div className="row wrap">
                    {CREATOR_CAPABILITIES.map((cap) => (
                      <label key={cap} className="tag">
                        <input
                          type="checkbox"
                          checked={crCaps.includes(cap)}
                          onChange={() => setCrCaps((prev) => toggleArr(prev, cap))}
                        />
                        <span>{cap}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {crStep === 3 && (
              <div className="stack">
                <div className="well stack sm">
                  <div className="field">
                    <label htmlFor="ob-cr-payout">{'Payout schedule'}</label>
                    <select
                      id="ob-cr-payout"
                      className="inp"
                      value={crPayoutSchedule}
                      onChange={(e) => setCrPayoutSchedule(e.target.value as PayoutSchedule)}
                    >
                      <option value="immediate">{'Immediately (on brand approval)'}</option>
                      <option value="weekly">{'Weekly'}</option>
                      <option value="per_project">{'Per project'}</option>
                    </select>
                  </div>
                  <p className="tiny muted">
                    {'You can change your payout schedule anytime in Wallet settings.'}
                  </p>
                </div>

                <div className="well stack sm">
                  <div className="field">
                    <label htmlFor="ob-cr-rate12">{`${t('onb.creator.rate_12m')} (default €20 for Organic social, 12 months)`}</label>
                    <input
                      id="ob-cr-rate12"
                      className="inp"
                      type="number"
                      min={0}
                      value={crRate12mEur}
                      onChange={(e) => setCrRate12mEur(Math.max(0, Number(e.target.value)))}
                    />
                  </div>
                  <p className="tiny muted">{t('creator.profile.rights_auto_hint')}</p>
                  <div className="grid4 small">
                    <div>
                      <span className="tiny muted">{t('creator.profile.col_rate_3m')}</span>
                      <div className="num">{formatMoneyMinor(rightsPreview.months3Minor, 'EUR')}</div>
                    </div>
                    <div>
                      <span className="tiny muted">{t('creator.profile.col_rate_6m')}</span>
                      <div className="num">{formatMoneyMinor(rightsPreview.months6Minor, 'EUR')}</div>
                    </div>
                    <div>
                      <span className="tiny muted">{t('creator.profile.col_rate_eur')}</span>
                      <div className="num">{formatMoneyMinor(rightsPreview.months12Minor, 'EUR')}</div>
                    </div>
                    <div>
                      <span className="tiny muted">{t('creator.profile.col_rate_perp')}</span>
                      <div className="num">{formatMoneyMinor(rightsPreview.perpetualMinor, 'EUR')}</div>
                    </div>
                  </div>
                </div>

                <div className="well stack sm">
                  <strong>{t('creator.profile.private_block_title')}</strong>
                  <p className="tiny muted">{t('creator.profile.address_notice')}</p>
                  <div className="grid2">
                    <div className="field">
                      <label htmlFor="ob-cr-soc-plat">{t('brand.detail.pub_platform')}</label>
                      <select
                        id="ob-cr-soc-plat"
                        className="inp"
                        value={crSocialPlatform}
                        onChange={(e) => setCrSocialPlatform(e.target.value)}
                      >
                        <option value="tiktok">{'TikTok'}</option>
                        <option value="instagram">{'Instagram'}</option>
                        <option value="youtube">{'YouTube'}</option>
                        <option value="linkedin">{'LinkedIn'}</option>
                        <option value="x">{'X'}</option>
                        <option value="bluesky">{'BlueSky'}</option>
                        <option value="pinterest">{'Pinterest'}</option>
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="ob-cr-soc-url">{t('onb.creator.socials_private')}</label>
                      <input
                        id="ob-cr-soc-url"
                        className="inp"
                        type="url"
                        placeholder="https://"
                        value={crSocialUrl}
                        onChange={(e) => setCrSocialUrl(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="ob-cr-street">{t('onb.creator.address_private')}</label>
                      <input
                        id="ob-cr-street"
                        className="inp"
                        value={crStreet}
                        onChange={(e) => setCrStreet(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="ob-cr-postal">{t('onb.creator.postal_private')}</label>
                      <input
                        id="ob-cr-postal"
                        className="inp"
                        value={crPostal}
                        onChange={(e) => setCrPostal(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="ob-cr-phone">{t('onb.creator.phone_private')}</label>
                      <input
                        id="ob-cr-phone"
                        className="inp"
                        placeholder="+351..."
                        value={crPhone}
                        onChange={(e) => setCrPhone(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {formErr && (
              <div className="note bad" role="alert">
                {formErr}
              </div>
            )}
            <div className="between">
              {crStep > 1 ? (
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={() => {
                    setFormErr(null);
                    setCrStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : 1));
                  }}
                >
                  {t('common.back')}
                </button>
              ) : (
                <span />
              )}
              <button type="submit" className="btn primary" disabled={busy}>
                {crStep < 3 ? 'Continue' : t('onb.creator.save')}
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
