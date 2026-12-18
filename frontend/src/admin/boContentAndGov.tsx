import React, { useState } from 'react';
import { Eye, ShieldCheck, UserCheck } from 'lucide-react';
import { ComingSoonPill, KpiCard, StatusPill, VoiceTextArea } from '@shared/ui/CanopyPrimitives';
import { formatFriendlyDate } from '@shared/lib/format';
import {
  completeDsrRequest,
  createBroadcast,
  createHelpArticle,
  endImpersonation,
  previewTermRename,
  provisionStaffAccount,
  resolveAccessRequest,
  saveContentString,
  updateFeatureFlag,
  updatePlatformConfig,
} from './generated/admin-api/client';
import {
  FIELD_GROUP_LABELS,
  RagPill,
  RevealCountdownPill,
  STAFF_ROLE_LABELS,
  canRevealFieldGroup,
  canStartImpersonation,
} from './boShared';
import { MarketSharedProps } from './boOverviewAndMarket';

const DYNA_AI_CALLS = [
  {
    id: '019357c0-0000-7000-8000-000000000901',
    feature: 'Brand Brief Structurer',
    model: 'gemini-2.5-flash',
    tokens: '640 in / 310 out',
    latencyMs: 820,
    feedback: 'helpful',
  },
  {
    id: '019357c0-0000-7000-8000-000000000902',
    feature: 'Creator Studio Hook Check',
    model: 'gemini-2.5-flash',
    tokens: '420 in / 195 out',
    latencyMs: 640,
    feedback: 'helpful',
  },
  {
    id: '019357c0-0000-7000-8000-000000000903',
    feature: 'Contact-Masked Locale Translation',
    model: 'gemini-2.5-pro',
    tokens: '290 in / 280 out',
    latencyMs: 1120,
    feedback: 'checked',
  },
];

export function ContentAndGovView({
  sec,
  shared,
  contentStrings,
  auditEvents,
  auditInfo,
}: {
  sec: string;
  shared: MarketSharedProps;
  contentStrings: Record<string, string>;
  auditEvents: Array<{
    id: string;
    event_date: string;
    seq_in_day: number;
    actor_name?: string;
    actor_roles_snapshot?: string[];
    action: string;
    target_type: string;
    target_id: string;
    reason_code?: string | null;
    audit_reason?: string | null;
    prev_hash?: string;
    row_hash: string;
    created_at?: string;
  }>;
  auditInfo: { date: string; row_count: number; chain_head_hash: string; valid: boolean } | null;
}) {
  const b = shared.bootstrap;
  const gov = b?.governance;

  const [strSearch, setStrSearch] = useState('');
  const [strDrafts, setStrDrafts] = useState<Record<string, string>>({});
  const [oldTerm, setOldTerm] = useState('Dynamisia');
  const [newTerm, setNewTerm] = useState('Dynamisia Studio');
  const [renameImpacts, setRenameImpacts] = useState<Array<{ key: string; before: string; after: string }>>([]);

  const [helpTitle, setHelpTitle] = useState('');
  const [helpCat, setHelpCat] = useState('brands');
  const [helpAud, setHelpAud] = useState('public');
  const [helpSum, setHelpSum] = useState('');
  const [helpBody, setHelpBody] = useState('');

  const [brcTitle, setBrcTitle] = useState('');
  const [brcAudience, setBrcAudience] = useState('all_creators');
  const [brcBody, setBrcBody] = useState('');

  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffRoleNew, setStaffRoleNew] = useState('operations');

  const [brandFeeEur, setBrandFeeEur] = useState('20');
  const [commPct, setCommPct] = useState('15');
  const [twoPersonEur, setTwoPersonEur] = useState('1000');

  const isSa = shared.roles.includes('super_admin');
  const canCms = shared.roles.some((r) => ['super_admin', 'operations', 'support'].includes(r));
  const canBroadcast = shared.roles.some((r) => ['super_admin', 'operations'].includes(r));
  const canConfigMoney = shared.roles.some((r) => ['super_admin', 'finance'].includes(r));

  if (sec === 'content') {
    const entries = Object.entries(contentStrings).filter(
      ([k, v]) =>
        !strSearch.trim() || `${k} ${v}`.toLowerCase().includes(strSearch.trim().toLowerCase())
    );

    return (
      <div className="stack">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Content &amp; AI · FD-20</span>
          </span>
          <h2>Editable Product Text CMS &amp; Protected Glossary</h2>
          <p className="small muted">
            {Object.keys(contentStrings).length} keyed customer strings with automated house-copy hygiene validation (blocks em-dashes and banned payment phrasing).
          </p>
        </div>

        <section className="card stack sm">
          <h3>1. Atomic Glossary Term Rename Preview (BKO-API-131)</h3>
          <div className="grid3">
            <div className="field">
              <label>Existing term</label>
              <input className="inp" value={oldTerm} onChange={(e) => setOldTerm(e.target.value)} />
            </div>
            <div className="field">
              <label>Replacement term</label>
              <input className="inp" value={newTerm} onChange={(e) => setNewTerm(e.target.value)} />
            </div>
            <div className="field" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn primary sm"
                onClick={() =>
                  shared.openModal({
                    title: `Preview glossary rename (${oldTerm} -> ${newTerm})`,
                    reasonCategory: 'config',
                    stepUpFamily: 'config_content',
                    defaultAuditReason: `Dry-run impact check for renaming ${oldTerm} to ${newTerm}.`,
                    submitLabel: 'Run dry-run preview',
                    onConfirm: async ({ auditReason }) => {
                      const out = await previewTermRename(oldTerm, newTerm, auditReason);
                      setRenameImpacts(out.impacts);
                      shared.notifyBanner(
                        `Dry-run glossary preview: ${out.affected_count} keyed strings affected.`
                      );
                    },
                  })
                }
              >
                Preview rename impact
              </button>
            </div>
          </div>

          {renameImpacts.length > 0 && (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Key</th>
                    <th>Before</th>
                    <th>After</th>
                  </tr>
                </thead>
                <tbody>
                  {renameImpacts.slice(0, 12).map((imp) => (
                    <tr key={imp.key}>
                      <td>
                        <code>{imp.key}</code>
                      </td>
                      <td className="small">{imp.before}</td>
                      <td className="small">
                        <b>{imp.after}</b>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card stack sm">
          <div className="between">
            <h3>2. Keyed Customer Copy ({entries.length})</h3>
            <input
              className="inp"
              style={{ maxWidth: 260 }}
              placeholder="Search string key or text..."
              value={strSearch}
              onChange={(e) => setStrSearch(e.target.value)}
            />
          </div>
          <div className="stack sm">
            {entries.slice(0, 25).map(([k, val]) => {
              const cur = strDrafts[k] ?? val;
              return (
                <div className="well stack sm" key={k}>
                  <div className="between">
                    <code>{k}</code>
                    {canCms && (
                      <button
                        type="button"
                        className="btn primary sm"
                        onClick={() =>
                          shared.openModal({
                            title: `Publish product copy · ${k}`,
                            reasonCategory: 'config',
                            defaultAuditReason: `Updated English UI string ${k} after copy hygiene check.`,
                            submitLabel: 'Publish string',
                            onConfirm: async ({ auditReason }) => {
                              await saveContentString(k, cur, 'en', auditReason);
                              shared.notifyBanner(`Published updated string ${k}.`);
                              await shared.onRefresh();
                            },
                          })
                        }
                      >
                        Publish string
                      </button>
                    )}
                  </div>
                  <input
                    className="inp"
                    value={cur}
                    onChange={(e) => setStrDrafts((p) => ({ ...p, [k]: e.target.value }))}
                  />
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  if (sec === 'help') {
    const articles = gov?.help_articles ?? [];
    return (
      <div className="stack">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Content &amp; AI · HLP-004</span>
          </span>
          <h2>Help Guide CMS ({articles.length} articles)</h2>
          <p className="small muted">
            Audience-scoped articles (`public`, `brands`, `creators`, `staff`). Dyna never retrieves `staff` SOPs for customer roles.
          </p>
        </div>

        {canCms && (
          <section className="card stack sm">
            <h3>Publish or Update Help Article</h3>
            <div className="grid3">
              <div className="field">
                <label>Title</label>
                <input
                  className="inp"
                  value={helpTitle}
                  onChange={(e) => setHelpTitle(e.target.value)}
                  placeholder="Preparing vertical 9:16 deliverables"
                />
              </div>
              <div className="field">
                <label>Category</label>
                <select className="inp" value={helpCat} onChange={(e) => setHelpCat(e.target.value)}>
                  {['brands', 'agencies', 'creators', 'payments', 'account'].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Audience</label>
                <select className="inp" value={helpAud} onChange={(e) => setHelpAud(e.target.value)}>
                  {['public', 'brands', 'creators', 'staff'].map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="field">
              <label>Short summary</label>
              <input
                className="inp"
                value={helpSum}
                onChange={(e) => setHelpSum(e.target.value)}
                placeholder="One-sentence summary shown on Help Guide cards..."
              />
            </div>
            <div className="field">
              <label>Markdown body</label>
              <VoiceTextArea
                rows={3}
                value={helpBody}
                onChange={setHelpBody}
                placeholder="Write clear guidance..."
                ariaLabel="Help article body"
              />
            </div>
            <button
              type="button"
              className="btn primary sm"
              style={{ alignSelf: 'flex-start' }}
              disabled={!helpTitle.trim() || !helpBody.trim()}
              onClick={() =>
                shared.openModal({
                  title: `Publish Help Guide article · ${helpTitle}`,
                  reasonCategory: 'config',
                  defaultAuditReason: `Published Help Guide article (${helpAud} audience).`,
                  submitLabel: 'Publish article',
                  onConfirm: async ({ auditReason }) => {
                    await createHelpArticle(
                      {
                        title: helpTitle,
                        category: helpCat,
                        audience: helpAud,
                        summary: helpSum || helpTitle,
                        body_markdown: helpBody,
                        status: 'published',
                      },
                      auditReason
                    );
                    setHelpTitle('');
                    setHelpSum('');
                    setHelpBody('');
                    shared.notifyBanner('Help Guide article saved to PostgreSQL.');
                    await shared.onRefresh();
                  },
                })
              }
            >
              Publish article
            </button>
          </section>
        )}

        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Title &amp; Summary</th>
                <th>Category</th>
                <th>Audience</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {articles.map((a) => (
                <tr key={a.id}>
                  <td>
                    <b>{a.title}</b>
                    <div className="tiny muted">{a.summary}</div>
                  </td>
                  <td className="small">{a.category}</td>
                  <td>
                    <span className={`tag ${a.audience === 'staff' ? 'peach' : 'sky'}`}>
                      {a.audience}
                    </span>
                  </td>
                  <td className="small">{a.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (sec === 'broadcasts') {
    const list = gov?.broadcasts ?? [];
    return (
      <div className="stack">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Content &amp; AI · B.3.25</span>
          </span>
          <h2>Audience Broadcasts ({list.length})</h2>
          <p className="small muted">
            Targeted announcements schedule with a 5-minute undo window and mandatory recipient footer.
          </p>
        </div>

        {canBroadcast && (
          <section className="card stack sm">
            <h3>Compose Broadcast</h3>
            <div className="grid2">
              <div className="field">
                <label>Broadcast title</label>
                <input
                  className="inp"
                  value={brcTitle}
                  onChange={(e) => setBrcTitle(e.target.value)}
                  placeholder="Pilot update: CSV Results import live"
                />
              </div>
              <div className="field">
                <label>Audience segment</label>
                <select
                  className="inp"
                  value={brcAudience}
                  onChange={(e) => setBrcAudience(e.target.value)}
                >
                  <option value="all_creators">Approved creators (12)</option>
                  <option value="brand_owners">Active brand owners (6)</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label>Announcement body</label>
              <VoiceTextArea
                rows={2}
                value={brcBody}
                onChange={setBrcBody}
                placeholder="Plain-language update..."
                ariaLabel="Broadcast body"
              />
            </div>
            <button
              type="button"
              className="btn primary sm"
              style={{ alignSelf: 'flex-start' }}
              disabled={!brcTitle.trim() || !brcBody.trim()}
              onClick={() =>
                shared.openModal({
                  title: `Schedule broadcast · ${brcTitle}`,
                  reasonCategory: 'config',
                  defaultAuditReason: `Scheduled announcement to ${brcAudience}.`,
                  submitLabel: 'Schedule (5m undo window)',
                  onConfirm: async ({ auditReason }) => {
                    await createBroadcast(
                      {
                        title: brcTitle,
                        body: brcBody,
                        audience_filter: brcAudience,
                        recipient_count: brcAudience === 'all_creators' ? 12 : 6,
                      },
                      auditReason
                    );
                    setBrcTitle('');
                    setBrcBody('');
                    shared.notifyBanner('Broadcast scheduled with 5-minute undo window.');
                    await shared.onRefresh();
                  },
                })
              }
            >
              Send broadcast
            </button>
          </section>
        )}

        <div className="stack sm">
          {list.map((br) => (
            <div className="card between small" key={br.id}>
              <div>
                <b>{br.title}</b> · {br.audience_filter} ({br.recipient_count} recipients)
                <div className="tiny muted">{br.body}</div>
              </div>
              <span className="tag sky">{br.status}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (sec === 'ai-review') {
    return (
      <div className="stack">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Content &amp; AI · B.3.26</span>
          </span>
          <h2>Dyna AI Quality, Cost &amp; Prompt Review</h2>
          <p className="small muted">
            Restricted to Super admin and Operations + <code>ai_review</code>. Prompts remain redacted until a 5-minute logged reveal.
          </p>
        </div>

        <div className="grid3">
          <KpiCard label="Light model" value="gemini-2.5-flash" detail="Briefs & hooks" />
          <KpiCard label="Reasoning model" value="gemini-2.5-pro" detail="Translations & checks" />
          <KpiCard label="Sampled Dyna calls" value={DYNA_AI_CALLS.length} detail="Zero PII training" />
        </div>

        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Feature &amp; Model</th>
                <th>Tokens &amp; Latency</th>
                <th>Feedback</th>
                <th>Prompt / Output (5m Reveal)</th>
              </tr>
            </thead>
            <tbody>
              {DYNA_AI_CALLS.map((call) => {
                const rev = shared.reveals[`ai_request:${call.id}:ai_prompt`];
                return (
                  <tr key={call.id}>
                    <td>
                      <b>{call.feature}</b>
                      <div className="tiny muted">{call.model}</div>
                    </td>
                    <td className="small">
                      {call.tokens} · {call.latencyMs}ms
                    </td>
                    <td>
                      <span className="tag sky">{call.feedback}</span>
                    </td>
                    <td className="small">
                      {rev ? (
                        <div className="stack sm">
                          <RevealCountdownPill reveal={rev} nowMs={shared.nowMs} />
                          <span className="tiny">{rev.value}</span>
                        </div>
                      ) : canRevealFieldGroup('ai_prompt', shared.roles, shared.extraPerms) ? (
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() => shared.onTriggerReveal('ai_request', call.id, 'ai_prompt')}
                        >
                          <Eye size={13} />
                          <span>Reveal prompt (5m)</span>
                        </button>
                      ) : (
                        <span className="muted">Restricted</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (sec === 'staff') {
    const staffUsers = gov?.staff_users ?? [];
    const accessRequests = gov?.access_requests ?? b?.access_requests ?? [];
    return (
      <div className="stack">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Governance · B.1.3 · FD-30</span>
          </span>
          <h2>Staff Accounts, 6-Role RBAC &amp; Access Requests</h2>
          <p className="small muted">
            Super-admin directory. Enforces mandatory TOTP 2FA, 8-hour max / 45-minute idle timeout, and 10-minute per-family step-up.
          </p>
        </div>

        <section className="card stack sm">
          <div className="between">
            <h3>Incoming Access Requests ({accessRequests.filter((r) => r.status === 'pending').length} pending)</h3>
            <span className="tiny muted">Submitted from Access Denied screens (D-50, FD-30)</span>
          </div>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Requester</th>
                  <th>Requested Route</th>
                  <th>Reason</th>
                  <th>Submitted</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {accessRequests.map((ar) => (
                  <tr key={ar.id}>
                    <td className="small">
                      <b>{ar.user_name}</b>
                      <div className="tiny muted">{ar.user_email}</div>
                    </td>
                    <td>
                      <code>{ar.requested_route}</code>
                    </td>
                    <td className="small">{ar.reason || '-'}</td>
                    <td className="tiny muted">{formatFriendlyDate(ar.created_at, 'datetime')}</td>
                    <td>
                      <StatusPill status={ar.status} />
                    </td>
                    <td>
                      {isSa && ar.status === 'pending' ? (
                        <div className="row wrap">
                          <button
                            type="button"
                            className="btn good sm"
                            onClick={() =>
                              shared.openModal({
                                title: `Approve access request · ${ar.user_name}`,
                                summaryText: `Route: ${ar.requested_route}`,
                                reasonCategory: 'config',
                                defaultAuditReason: `Approved access request to ${ar.requested_route} for ${ar.user_email}.`,
                                submitLabel: 'Approve request',
                                onConfirm: async ({ auditReason }) => {
                                  await resolveAccessRequest(ar.id, 'approved', auditReason);
                                  shared.notifyBanner(`Approved access request from ${ar.user_name}.`);
                                  await shared.onRefresh();
                                },
                              })
                            }
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            className="btn sm"
                            onClick={() =>
                              shared.openModal({
                                title: `Dismiss access request · ${ar.user_name}`,
                                summaryText: `Route: ${ar.requested_route}`,
                                reasonCategory: 'config',
                                defaultAuditReason: `Dismissed access request to ${ar.requested_route} outside role scope.`,
                                submitLabel: 'Dismiss',
                                onConfirm: async ({ auditReason }) => {
                                  await resolveAccessRequest(ar.id, 'declined', auditReason);
                                  shared.notifyBanner(`Dismissed access request from ${ar.user_name}.`);
                                  await shared.onRefresh();
                                },
                              })
                            }
                          >
                            Dismiss
                          </button>
                        </div>
                      ) : (
                        <span className="tiny muted">Resolved</span>
                      )}
                    </td>
                  </tr>
                ))}
                {accessRequests.length === 0 && (
                  <tr>
                    <td colSpan={6} className="small muted">
                      No pending access requests.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Staff Member</th>
                <th>Assigned Roles</th>
                <th>MFA Policy</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {staffUsers.map((su) => (
                <tr key={su.id}>
                  <td>
                    <b>{su.display_name}</b>
                    <div className="tiny muted">{su.email}</div>
                  </td>
                  <td>
                    <div className="row wrap">
                      {su.roles.map((r) => (
                        <span key={r} className="tag sky">
                          {STAFF_ROLE_LABELS[r] ?? r}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="tiny">Mandatory TOTP · 8h / 45m idle</td>
                  <td>
                    <span className="tag sky">{su.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {isSa && (
          <section className="card stack sm" style={{ maxWidth: 760 }}>
            <h3>Provision Internal Staff Account</h3>
            <div className="grid3">
              <div className="field">
                <label>Full name</label>
                <input
                  className="inp"
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="Beatriz Lopes"
                />
              </div>
              <div className="field">
                <label>Dynamisia email</label>
                <input
                  className="inp"
                  type="email"
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  placeholder="beatriz@dynamisia.com"
                />
              </div>
              <div className="field">
                <label>Primary role</label>
                <select
                  className="inp"
                  value={staffRoleNew}
                  onChange={(e) => setStaffRoleNew(e.target.value)}
                >
                  {Object.entries(STAFF_ROLE_LABELS).map(([k, l]) => (
                    <option key={k} value={k}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <button
              type="button"
              className="btn primary sm"
              style={{ alignSelf: 'flex-start' }}
              disabled={!staffName.trim() || !staffEmail.trim()}
              onClick={() =>
                shared.openModal({
                  title: `Provision staff account · ${staffEmail}`,
                  reasonCategory: 'config',
                  stepUpFamily: 'roles_security',
                  defaultAuditReason: `Provisioned ${staffRoleNew} account for ${staffName}.`,
                  submitLabel: 'Create staff account',
                  onConfirm: async ({ auditReason }) => {
                    await provisionStaffAccount(
                      { email: staffEmail, display_name: staffName, role: staffRoleNew },
                      auditReason
                    );
                    setStaffName('');
                    setStaffEmail('');
                    shared.notifyBanner(`Provisioned staff account ${staffEmail}.`);
                    await shared.onRefresh();
                  },
                })
              }
            >
              Create staff account
            </button>
          </section>
        )}
      </div>
    );
  }

  if (sec === 'config') {
    const flags = gov?.feature_flags ?? [];
    const eqs = gov?.niche_equivalences ?? [];
    const comingSoonFlags = new Set([
      'feature_academy_lessons',
      'feature_shop_selling',
      'feature_studio',
      'feature_managed_funds',
      'feature_dyna_support',
    ]);
    return (
      <div className="stack">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Governance · B.5 · FD-26, FD-27</span>
          </span>
          <h2>Platform Configuration, {flags.length} Feature Flags &amp; Niche Equivalences</h2>
          <p className="small muted">
            Prospective ruleset with SSE broadcast. Finance may edit money parameters only; Super admin controls all feature flags. Disabled post-pilot flags display a &ldquo;Coming soon&rdquo; preview in the customer app.
          </p>
        </div>

        <section className="card stack sm">
          <div className="between">
            <h3>1. Commercial, Matching &amp; Money Parameters</h3>
            <div className="row wrap">
              <span className="fit-badge">
                Approved match label: {b?.config_defaults?.approved_match_fit_label ?? 'Matched by Dynamisia'} (D-59)
              </span>
              <span className="tag sky">0% commission on creator usage rights (locked · BR-15)</span>
            </div>
          </div>
          <div className="grid3">
            <div className="field">
              <label>Flat brand fee (€)</label>
              <div className="row">
                <input
                  className="inp"
                  type="number"
                  value={brandFeeEur}
                  onChange={(e) => setBrandFeeEur(e.target.value)}
                  disabled={!canConfigMoney}
                />
                {canConfigMoney && (
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() =>
                      shared.openModal({
                        title: 'Update flat brand_fee_minor',
                        reasonCategory: 'config',
                        stepUpFamily: 'config_content',
                        defaultAuditReason: `Updated brand_fee_minor to EUR ${brandFeeEur}.`,
                        submitLabel: 'Save brand fee',
                        onConfirm: async ({ auditReason }) => {
                          await updatePlatformConfig(
                            'brand_fee_minor',
                            Math.round(Number(brandFeeEur || 20) * 100),
                            auditReason
                          );
                          shared.notifyBanner('Updated brand_fee_minor in platform config.');
                          await shared.onRefresh();
                        },
                      })
                    }
                  >
                    Save
                  </button>
                )}
              </div>
            </div>

            <div className="field">
              <label>Production commission (%)</label>
              <div className="row">
                <input
                  className="inp"
                  type="number"
                  step="0.5"
                  value={commPct}
                  onChange={(e) => setCommPct(e.target.value)}
                  disabled={!canConfigMoney}
                />
                {canConfigMoney && (
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() =>
                      shared.openModal({
                        title: 'Update creator_commission_bps',
                        reasonCategory: 'config',
                        stepUpFamily: 'config_content',
                        defaultAuditReason: `Updated creator_commission_bps to ${commPct}%.`,
                        submitLabel: 'Save commission',
                        onConfirm: async ({ auditReason }) => {
                          await updatePlatformConfig(
                            'creator_commission_bps',
                            Math.round(Number(commPct || 15) * 100),
                            auditReason
                          );
                          shared.notifyBanner('Updated creator_commission_bps.');
                          await shared.onRefresh();
                        },
                      })
                    }
                  >
                    Save
                  </button>
                )}
              </div>
            </div>

            <div className="field">
              <label>2-Person threshold (€)</label>
              <div className="row">
                <input
                  className="inp"
                  type="number"
                  value={twoPersonEur}
                  onChange={(e) => setTwoPersonEur(e.target.value)}
                  disabled={!canConfigMoney}
                />
                {canConfigMoney && (
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() =>
                      shared.openModal({
                        title: 'Update two_person_threshold_minor',
                        reasonCategory: 'config',
                        stepUpFamily: 'config_content',
                        defaultAuditReason: `Updated two-person approval threshold to EUR ${twoPersonEur}.`,
                        submitLabel: 'Save threshold',
                        onConfirm: async ({ auditReason }) => {
                          await updatePlatformConfig(
                            'two_person_threshold_minor',
                            Math.round(Number(twoPersonEur || 1000) * 100),
                            auditReason
                          );
                          shared.notifyBanner('Updated two_person_threshold_minor.');
                          await shared.onRefresh();
                        },
                      })
                    }
                  >
                    Save
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="card stack sm">
          <h3>2. Pilot Feature Flags ({flags.length})</h3>
          <div className="grid2">
            {flags.map((fl) => (
              <div className="well between small" key={fl.key}>
                <div>
                  <div className="row wrap">
                    <code>{fl.key}</code>
                    {!fl.enabled && comingSoonFlags.has(fl.key) ? <ComingSoonPill /> : null}
                  </div>
                  <div className="tiny muted">{fl.description}</div>
                </div>
                {isSa ? (
                  <button
                    type="button"
                    className={`btn sm ${fl.enabled ? 'primary' : ''}`}
                    onClick={() =>
                      shared.openModal({
                        title: `Toggle ${fl.key} -> ${!fl.enabled}`,
                        reasonCategory: 'config',
                        stepUpFamily: 'config_content',
                        defaultAuditReason: `Set ${fl.key} enabled=${!fl.enabled} for pilot cohort.`,
                        submitLabel: !fl.enabled ? 'Enable flag' : 'Disable flag',
                        onConfirm: async ({ auditReason }) => {
                          await updateFeatureFlag(fl.key, !fl.enabled, fl.rollout_percentage, auditReason);
                          shared.notifyBanner(`Feature flag ${fl.key} set to ${!fl.enabled}.`);
                          await shared.onRefresh();
                        },
                      })
                    }
                  >
                    {fl.enabled ? 'ON' : 'OFF'}
                  </button>
                ) : (
                  <span className={`tag ${fl.enabled ? 'sky' : ''}`}>{fl.enabled ? 'ON' : 'OFF'}</span>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="card stack sm">
          <h3>3. Symmetric Niche Equivalences ({eqs.length})</h3>
          <div className="row wrap">
            {eqs.map((eq) => (
              <span className="tag sky" key={`${eq.niche_a}-${eq.niche_b}`}>
                {eq.niche_a} &harr; {eq.niche_b}
              </span>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (sec === 'audit') {
    const revealsLog = gov?.sensitive_reveals ?? [];
    const impLog = gov?.impersonation_sessions ?? [];
    const manifests = gov?.audit_manifests ?? [];

    return (
      <div className="stack">
        <div className="between">
          <div>
            <span className="eyebrow">
              <i />
              <span>Back Office · Governance · BKO-006</span>
            </span>
            <h2>Hash-Chained Audit Log, Reveals, Impersonations &amp; WORM</h2>
            <p className="small muted">
              Append-only <code>audit_events</code> protected by PostgreSQL immutability trigger and daily SHA-256 chain verification.
            </p>
          </div>
          {auditInfo && (
            <RagPill status={auditInfo.valid ? 'green' : 'red'} />
          )}
        </div>

        {auditInfo && (
          <div className="note info">
            <ShieldCheck size={18} />
            <div>
              <b>SHA-256 Chain Integrity ({auditInfo.date}):</b> {auditInfo.valid ? 'Verified' : 'Broken'} ·{' '}
              {auditInfo.row_count} events · Head hash <code>{auditInfo.chain_head_hash.slice(0, 20)}...</code>
            </div>
          </div>
        )}

        <section className="card stack sm">
          <h3>1. Immutable audit_events ({auditEvents.length})</h3>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Date &amp; Seq</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Reason</th>
                  <th>Chain Hash</th>
                </tr>
              </thead>
              <tbody>
                {auditEvents.map((ev) => (
                  <tr key={ev.id}>
                    <td className="small num">
                      {ev.event_date} #{ev.seq_in_day}
                    </td>
                    <td className="small">
                      <b>{ev.actor_name ?? 'System'}</b>
                    </td>
                    <td>
                      <code>{ev.action}</code>
                    </td>
                    <td className="small">
                      {ev.target_type}:{ev.target_id.slice(0, 12)}
                    </td>
                    <td className="small">{ev.audit_reason ?? ev.reason_code ?? '-'}</td>
                    <td className="tiny">
                      <code>
                        {(ev.prev_hash ?? '000000').slice(0, 6)}&rarr;{ev.row_hash.slice(0, 8)}
                      </code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="grid2">
          <section className="card stack sm">
            <h3>2. Logged 5-Minute Sensitive Reveals ({revealsLog.length})</h3>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Staff</th>
                    <th>Field Group</th>
                    <th>Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {revealsLog.map((rv) => (
                    <tr key={rv.id}>
                      <td className="small">{rv.staff_name}</td>
                      <td className="small">
                        <b>{FIELD_GROUP_LABELS[rv.field_group] ?? rv.field_group}</b>
                      </td>
                      <td className="small">{rv.audit_reason}</td>
                    </tr>
                  ))}
                  {revealsLog.length === 0 && (
                    <tr>
                      <td colSpan={3} className="small muted">
                        Zero reveals logged.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card stack sm">
            <h3>3. 30-Minute View-as Impersonations ({impLog.length})</h3>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Staff &rarr; Target</th>
                    <th>Reason</th>
                    <th>Session</th>
                  </tr>
                </thead>
                <tbody>
                  {impLog.map((im) => (
                    <tr key={im.id}>
                      <td className="small">
                        <b>{im.staff_name}</b> &rarr; {im.target_name}
                      </td>
                      <td className="small">{im.audit_reason}</td>
                      <td>
                        {im.ended_at ? (
                          <span className="tag">Ended</span>
                        ) : (
                          <button
                            type="button"
                            className="btn sm"
                            onClick={async () => {
                              await endImpersonation(im.id, 'Ended active View-as session from Audit console');
                              shared.notifyBanner('Impersonation session ended.');
                              await shared.onRefresh();
                            }}
                          >
                            End session
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {impLog.length === 0 && (
                    <tr>
                      <td colSpan={3} className="small muted">
                        Zero impersonation sessions logged.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <section className="card stack sm">
          <h3>4. Daily Signed WORM Export Manifests ({manifests.length})</h3>
          {manifests.length === 0 ? (
            <p className="small muted">
              Nightly <code>audit-export</code> job signs daily NDJSON manifests into Object-Lock WORM archive.
            </p>
          ) : (
            manifests.map((mf) => (
              <div className="well between small" key={mf.export_date}>
                <code>{mf.object_path}</code>
                <span>{mf.row_count} rows · Verified</span>
              </div>
            ))
          )}
        </section>
      </div>
    );
  }

  // privacy
  const dsrs = gov?.dsr_requests ?? [];
  const leads = gov?.public_leads ?? [];
  const qTerm = (shared.query.get('q') ?? '').toLowerCase();

  return (
    <div className="stack">
      <div>
        <span className="eyebrow">
          <i />
          <span>Back Office · Governance · B.3.30</span>
        </span>
        <h2>GDPR Data Subject Requests &amp; Public Leads</h2>
        <p className="small muted">
          Manage 30-day GDPR export/erasure requests, statutory ledger retention checks, and public interest leads.
        </p>
      </div>

      <section className="card stack sm">
        <h3>1. GDPR Data Subject Requests ({dsrs.length})</h3>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Account</th>
                <th>Type</th>
                <th>30-Day Due</th>
                <th>Notes</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {dsrs
                .filter((d) => !qTerm || d.user_email.toLowerCase().includes(qTerm))
                .map((d) => (
                  <tr key={d.id}>
                    <td className="small">
                      <b>{d.user_name}</b>
                      <div className="tiny muted">{d.user_email}</div>
                    </td>
                    <td>
                      <span className="tag">{d.request_type}</span>
                    </td>
                    <td className="small num">{d.due_at.slice(0, 10)}</td>
                    <td className="small">{d.notes}</td>
                    <td>
                      <span className={`tag ${d.status === 'completed' ? 'sky' : 'peach'}`}>
                        {d.status}
                      </span>
                    </td>
                    <td>
                      <div className="row wrap">
                        {d.status !== 'completed' && (
                          <button
                            type="button"
                            className="btn primary sm"
                            onClick={() =>
                              shared.openModal({
                                title: `Complete GDPR ${d.request_type} request · ${d.user_email}`,
                                reasonCategory: 'reveal',
                                defaultAuditReason: `Verified zero statutory blockers and completed ${d.request_type} DSR.`,
                                submitLabel: 'Complete DSR',
                                onConfirm: async ({ auditReason }) => {
                                  await completeDsrRequest(d.id, auditReason);
                                  shared.notifyBanner(`Completed DSR for ${d.user_email}.`);
                                  await shared.onRefresh();
                                },
                              })
                            }
                          >
                            Close DSR
                          </button>
                        )}
                        {canStartImpersonation(shared.roles) && (
                          <button
                            type="button"
                            className="btn sm"
                            onClick={() => shared.onTriggerViewAs(d.user_id, d.user_name)}
                          >
                            <UserCheck size={13} />
                            <span>View as</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card stack sm">
        <h3>2. Public Marketing Leads ({leads.length})</h3>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Company / Niche</th>
                <th>Consent</th>
              </tr>
            </thead>
            <tbody>
              {leads.map((ld) => (
                <tr key={ld.id}>
                  <td>
                    <b>{ld.name}</b>
                  </td>
                  <td className="small">{ld.email}</td>
                  <td>
                    <span className="tag">{ld.role}</span>
                  </td>
                  <td className="small">{ld.company_or_niche ?? '-'}</td>
                  <td className="small">{ld.marketing_consent ? 'Yes' : 'No'}</td>
                </tr>
              ))}
              {leads.length === 0 && (
                <tr>
                  <td colSpan={5} className="small muted">
                    Zero public marketing leads submitted yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
