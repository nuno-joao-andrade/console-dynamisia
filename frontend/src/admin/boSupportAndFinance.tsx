import React, { useState } from 'react';
import { Eye, Lock, RefreshCw } from 'lucide-react';
import { ComingSoonPill, KpiCard, StatusPill } from '@shared/ui/CanopyPrimitives';
import { formatFriendlyDate, formatMoneyMinor } from '@shared/lib/format';
import {
  addUnder18BlocklistEntry,
  approveTwoPersonRequest,
  confirmDisputeSettlement,
  executeSafetyCaseAction,
  fetchReconciliation,
  processPayoutNow,
  proposeDisputeSplit,
  replySupportTicket,
  sendStaffThreadMessage,
} from './generated/admin-api/client';
import {
  RagPill,
  RevealCountdownPill,
  canRevealFieldGroup,
} from './boShared';
import { MarketSharedProps } from './boOverviewAndMarket';
import { GdprRequestsPanel } from './boBrainsAdmin';

export function SupportAndSafetyView({
  sec,
  shared,
  csrfToken,
}: {
  sec: string;
  shared: MarketSharedProps;
  csrfToken?: string;
}) {
  const b = shared.bootstrap;
  const initialTicketTab =
    shared.query.get('tab') === 'gdpr'
      ? 'gdpr'
      : shared.query.get('tab') === 'relay'
        ? 'relay'
        : shared.query.get('tab') === 'threads'
          ? 'threads'
          : 'tickets';
  const [ticketTab, setTicketTab] = useState<'tickets' | 'relay' | 'threads' | 'gdpr'>(
    initialTicketTab
  );
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [whisperText, setWhisperText] = useState<Record<string, string>>({});
  const [threadMsgText, setThreadMsgText] = useState<Record<string, string>>({});
  const [dispGrossEur, setDispGrossEur] = useState<Record<string, string>>({});
  const [u18Email, setU18Email] = useState('');
  const [u18Phone, setU18Phone] = useState('');
  const [u18Handle, setU18Handle] = useState('');
  const [lastHmac, setLastHmac] = useState<string | null>(null);

  const canSupportReply = shared.roles.some((r) =>
    ['super_admin', 'operations', 'support', 'trust_safety', 'account_manager'].includes(r)
  );
  const canProposeDispute = shared.roles.some((r) => ['super_admin', 'operations'].includes(r));
  const canConfirmDispute = shared.roles.some((r) => ['super_admin', 'finance'].includes(r));
  const canSafetyAct = shared.roles.some((r) => ['super_admin', 'trust_safety'].includes(r));

  if (sec === 'tickets') {
    const tickets = b?.support_tickets ?? [];
    const relays = (b?.threads ?? []).filter((t) => t.kind === 'staff_relay');
    const jobThreads = (b?.threads ?? []).filter((t) => t.kind !== 'staff_relay');

    return (
      <div className="stack">
        <div className="between">
          <div>
            <span className="eyebrow">
              <i />
              <span>Back Office · Support &amp; Safety</span>
            </span>
            <h2>Unified Support Desk &amp; Ask Dynamisia Relay</h2>
            <p className="small muted">
              24-hour human first-reply SLA, staff-only yellow whisper notes, and pre-confirmation Ask Dynamisia relays.
            </p>
          </div>
          <nav className="tabs">
            <button
              type="button"
              className={ticketTab === 'tickets' ? 'on' : ''}
              onClick={() => setTicketTab('tickets')}
            >
              Support tickets ({tickets.length})
            </button>
            <button
              type="button"
              className={ticketTab === 'relay' ? 'on' : ''}
              onClick={() => setTicketTab('relay')}
            >
              Ask Dynamisia relays ({relays.length})
            </button>
            <button
              type="button"
              className={ticketTab === 'threads' ? 'on' : ''}
              onClick={() => setTicketTab('threads')}
            >
              Job threads ({jobThreads.length})
            </button>
            <button
              type="button"
              className={ticketTab === 'gdpr' ? 'on' : ''}
              onClick={() => setTicketTab('gdpr')}
            >
              GDPR removal &amp; closure
            </button>
          </nav>
        </div>

        {ticketTab === 'tickets' && (
          <div className="stack sm">
            {tickets.map((t) => (
              <section className="card stack sm" key={t.id}>
                <div className="between">
                  <div>
                    <b>{t.ticket_no}</b> · {t.subject}
                    <div className="tiny muted">
                      From: {t.requester_name} ({t.requester_email})
                      {t.workspace_name ? ` · ${t.workspace_name}` : ''} · First reply due:{' '}
                      {t.first_reply_due_at.slice(0, 16).replace('T', ' ')}
                    </div>
                  </div>
                  <div className="row wrap">
                    <span className={`tag ${t.priority === 'urgent' || t.priority === 'high' ? 'blush' : ''}`}>
                      {t.priority}
                    </span>
                    <span className="status s-open">{t.status}</span>
                  </div>
                </div>

                {t.replies.map((r) => (
                  <div
                    key={r.id}
                    className={`well small ${r.is_internal_note ? 'whisper-note' : ''}`}
                  >
                    <b>
                      {r.is_internal_note ? `Whisper note (${r.author_name}):` : `${r.author_name}:`}
                    </b>{' '}
                    {r.body}
                  </div>
                ))}

                {canSupportReply && (
                  <div className="grid2">
                    <form
                      className="row"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const txt = (replyText[t.id] ?? '').trim();
                        if (!txt) return;
                        try {
                          await replySupportTicket(
                            t.id,
                            txt,
                            false,
                            `Public support reply on ${t.ticket_no}`,
                            'resolved'
                          );
                          setReplyText((p) => ({ ...p, [t.id]: '' }));
                          shared.notifyBanner(`Sent public reply on ${t.ticket_no}.`);
                          await shared.onRefresh();
                        } catch (err) {
                          shared.notifyError(err instanceof Error ? err.message : 'Reply failed');
                        }
                      }}
                    >
                      <input
                        className="inp"
                        placeholder={`Public reply to ${t.requester_name}...`}
                        value={replyText[t.id] ?? ''}
                        onChange={(e) => setReplyText((p) => ({ ...p, [t.id]: e.target.value }))}
                        required
                      />
                      <button type="submit" className="btn primary sm">
                        Reply
                      </button>
                    </form>

                    <form
                      className="row"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const txt = (whisperText[t.id] ?? '').trim();
                        if (!txt) return;
                        try {
                          await replySupportTicket(
                            t.id,
                            txt,
                            true,
                            `Internal whisper note on ${t.ticket_no}`
                          );
                          setWhisperText((p) => ({ ...p, [t.id]: '' }));
                          shared.notifyBanner(`Added internal whisper note on ${t.ticket_no}.`);
                          await shared.onRefresh();
                        } catch (err) {
                          shared.notifyError(err instanceof Error ? err.message : 'Whisper note failed');
                        }
                      }}
                    >
                      <input
                        className="inp"
                        placeholder="Internal whisper note (staff only)..."
                        value={whisperText[t.id] ?? ''}
                        onChange={(e) => setWhisperText((p) => ({ ...p, [t.id]: e.target.value }))}
                        required
                      />
                      <button type="submit" className="btn sm">
                        Whisper
                      </button>
                    </form>
                  </div>
                )}
              </section>
            ))}
          </div>
        )}

        {(ticketTab === 'relay' || ticketTab === 'threads') && (
          <div className="stack sm">
            {(ticketTab === 'relay' ? relays : jobThreads).map((tr) => (
              <section className="card stack sm" key={tr.id}>
                <div className="between">
                  <div>
                    <b>{tr.subject_title}</b> · {tr.workspace_name}
                    <div className="tiny muted">Kind: {tr.kind}</div>
                  </div>
                  <span className="tag sky">{tr.messages.length} messages</span>
                </div>
                {tr.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`well small ${m.is_internal_note ? 'whisper-note' : ''}`}
                  >
                    <b>{m.sender_name}:</b> {m.body}
                  </div>
                ))}
                {canSupportReply && (
                  <form
                    className="row"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const txt = (threadMsgText[tr.id] ?? '').trim();
                      if (!txt) return;
                      try {
                        await sendStaffThreadMessage(
                          tr.id,
                          txt,
                          false,
                          `Dynamisia staff relay response in ${tr.subject_title}`
                        );
                        setThreadMsgText((p) => ({ ...p, [tr.id]: '' }));
                        shared.notifyBanner('Sent contact-masked relay message.');
                        await shared.onRefresh();
                      } catch (err) {
                        shared.notifyError(err instanceof Error ? err.message : 'Message failed');
                      }
                    }}
                  >
                    <input
                      className="inp"
                      placeholder="Reply as Dynamisia team (contact-masked)..."
                      value={threadMsgText[tr.id] ?? ''}
                      onChange={(e) => setThreadMsgText((p) => ({ ...p, [tr.id]: e.target.value }))}
                      required
                    />
                    <button type="submit" className="btn primary sm">
                      Send relay reply
                    </button>
                  </form>
                )}
              </section>
            ))}
          </div>
        )}

        {ticketTab === 'gdpr' && (
          <GdprRequestsPanel
            roles={shared.roles}
            csrfToken={csrfToken}
            notifyBanner={shared.notifyBanner}
            notifyError={shared.notifyError}
          />
        )}
      </div>
    );
  }

  if (sec === 'disputes') {
    const disputes = b?.disputes ?? [];
    return (
      <div className="stack">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Support &amp; Safety · BR-17</span>
          </span>
          <h2>Pre-Approval Disputes &amp; Cancellations ({disputes.length})</h2>
          <p className="small muted">
            Disputes exist strictly before deliverable approval. Operations proposes a split up to funded milestones; Finance confirms T-07 settlement.
          </p>
        </div>

        <div className="stack sm">
          {disputes.map((d) => {
            const defaultHalf = ((d.creator_gross_minor ?? Math.floor(d.funded_minor / 2)) / 100).toFixed(2);
            const curInput = dispGrossEur[d.id] ?? defaultHalf;
            return (
              <section className="card stack sm" key={d.id}>
                <div className="between">
                  <div>
                    <h3>{d.campaign_title}</h3>
                    <div className="tiny muted">
                      {d.workspace_name} · Opened by {d.opened_by_name} · Funded ceiling:{' '}
                      <b>{formatMoneyMinor(d.funded_minor, d.currency)}</b>
                    </div>
                  </div>
                  <span className={`tag ${d.status === 'resolved' ? 'sky' : 'blush'}`}>{d.status}</span>
                </div>
                <p className="small">{d.reason}</p>

                {d.creator_gross_minor !== null && (
                  <div className="well between small">
                    <span>
                      <b>Proposed split:</b> Creator gross{' '}
                      <b>{formatMoneyMinor(d.creator_gross_minor, d.currency)}</b> · Payer refund{' '}
                      <b>{formatMoneyMinor(d.refund_minor ?? 0, d.currency)}</b>
                    </span>
                    {d.status !== 'resolved' && canConfirmDispute && (
                      <button
                        type="button"
                        className="btn good sm"
                        onClick={() =>
                          shared.openModal({
                            title: `Finance confirm T-07 settlement · ${d.campaign_title}`,
                            reasonCategory: 'refund',
                            stepUpFamily: 'money',
                            defaultAuditReason: 'Confirmed pre-approval dispute split and posted T-07 ledger journal.',
                            submitLabel: 'Confirm & post T-07',
                            onConfirm: async ({ auditReason }) => {
                              await confirmDisputeSettlement(d.id, auditReason);
                              shared.notifyBanner('Dispute settled in double-entry ledger (T-07).');
                              await shared.onRefresh();
                            },
                          })
                        }
                      >
                        Finance: Confirm &amp; settle (T-07)
                      </button>
                    )}
                  </div>
                )}

                {d.status === 'open' && canProposeDispute && (
                  <div className="row wrap">
                    <input
                      className="inp"
                      style={{ maxWidth: 200 }}
                      type="number"
                      step="0.01"
                      min="0"
                      value={curInput}
                      onChange={(e) => setDispGrossEur((p) => ({ ...p, [d.id]: e.target.value }))}
                    />
                    <button
                      type="button"
                      className="btn primary sm"
                      onClick={() => {
                        const grossMinor = Math.round(Number(curInput || 0) * 100);
                        shared.openModal({
                          title: `Propose dispute split · ${d.campaign_title}`,
                          summaryText: `Creator gross: ${formatMoneyMinor(grossMinor, d.currency)} of ${formatMoneyMinor(d.funded_minor, d.currency)}`,
                          reasonCategory: 'refund',
                          defaultAuditReason: 'Proposed pre-approval dispute split based on submitted raw footage and brief.',
                          submitLabel: 'Propose split',
                          onConfirm: async ({ auditReason }) => {
                            await proposeDisputeSplit(d.id, grossMinor, auditReason);
                            shared.notifyBanner('Dispute proposal saved; awaiting Finance confirmation.');
                            await shared.onRefresh();
                          },
                        });
                      }}
                    >
                      Propose creator gross ({d.currency})
                    </button>
                  </div>
                )}
              </section>
            );
          })}
          {disputes.length === 0 && (
            <div className="card small muted">
              Zero open pre-approval disputes right now.
            </div>
          )}
        </div>
      </div>
    );
  }

  if (sec === 'moderation') {
    const cases = b?.safety_cases ?? [];
    const masked = b?.masking_events ?? [];
    return (
      <div className="stack">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Support &amp; Safety</span>
          </span>
          <h2>Trust, Anti-Circumvention &amp; Moderation</h2>
          <p className="small muted">
            Snippets remain redacted until an authorised 5-minute logged reveal. Enforcement actions require TOTP step-up.
          </p>
        </div>

        <div className="grid3">
          <KpiCard
            label="Open safety cases"
            value={cases.filter((c) => c.status === 'open' || c.status === 'investigating').length}
            detail="Trust & Safety queue"
          />
          <KpiCard label="Total safety cases" value={cases.length} detail="Logged incidents" />
          <KpiCard label="Auto-masking events" value={masked.length} detail="Off-platform contact blocks" />
        </div>

        <section className="card stack sm">
          <h3>1. Safety &amp; Anti-Circumvention Cases</h3>
          {cases.map((sc) => {
            const rev = shared.reveals[`safety_case:${sc.id}:original_text`];
            return (
              <div className="well stack sm" key={sc.id}>
                <div className="between">
                  <div>
                    <b>{sc.subject_name}</b> ({sc.subject_role}) ·{' '}
                    <span className={`tag ${sc.severity === 'high' || sc.severity === 'critical' ? 'blush' : 'peach'}`}>
                      {sc.severity}
                    </span>
                  </div>
                  <span className="tag">{sc.status}</span>
                </div>
                <p className="small">{sc.summary}</p>
                {rev ? (
                  <div className="row wrap small">
                    <RevealCountdownPill reveal={rev} nowMs={shared.nowMs} />
                    <span>{rev.value}</span>
                  </div>
                ) : null}
                <div className="row wrap">
                  {!rev && canRevealFieldGroup('original_text', shared.roles, shared.extraPerms) && (
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() => shared.onTriggerReveal('safety_case', sc.id, 'original_text')}
                    >
                      <Eye size={13} />
                      <span>Reveal original text (5m)</span>
                    </button>
                  )}
                  {canSafetyAct && sc.status === 'open' && (
                    <>
                      {(['warn', 'suspend', 'dismiss'] as const).map((act) => (
                        <button
                          key={act}
                          type="button"
                          className="btn sm"
                          onClick={() =>
                            shared.openModal({
                              title: `Safety action (${act}) · ${sc.subject_name}`,
                              reasonCategory: 'safety',
                              stepUpFamily: 'destructive_moderation',
                              defaultAuditReason: `Executed ${act} on safety case after reviewing masking log.`,
                              submitLabel: `Execute ${act}`,
                              onConfirm: async ({ auditReason }) => {
                                await executeSafetyCaseAction(sc.id, act, auditReason);
                                shared.notifyBanner(`Recorded safety action: ${act}.`);
                                await shared.onRefresh();
                              },
                            })
                          }
                        >
                          {act}
                        </button>
                      ))}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </section>

        <section className="card stack sm">
          <h3>2. Contact Auto-Masking Events ({masked.length})</h3>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Sender</th>
                  <th>Surface</th>
                  <th>Detected Kinds</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {masked.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <b>{m.sender_name}</b>
                    </td>
                    <td className="small">{m.surface}</td>
                    <td className="small">{m.detected_kinds.join(', ')}</td>
                    <td className="tiny muted">{m.created_at.slice(0, 16).replace('T', ' ')}</td>
                  </tr>
                ))}
                {masked.length === 0 && (
                  <tr>
                    <td colSpan={4} className="muted small">
                      No off-platform contact leaks detected in recent messages.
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

  // compliance/minors
  const u18 = b?.under_18_entries ?? [];
  return (
    <div className="stack">
      <div>
        <span className="eyebrow">
          <i />
          <span>Back Office · Compliance · BKO-130</span>
        </span>
        <h2>Under-18 Compliance &amp; KMS HMAC-SHA256 Blocklist</h2>
        <p className="small muted">
          Zero-tolerance 18+ age gate. Plaintext minor PII is never stored in the blocklist; canonicalized Gmail/phone/handle identifiers are hashed with KMS pepper.
        </p>
      </div>

      <div className="grid2" style={{ alignItems: 'start' }}>
        {canSafetyAct && (
          <section className="card stack sm">
            <h3>Add Peppered HMAC-SHA256 Blocklist Digest</h3>
            <div className="field">
              <label>Email (canonicalizes Gmail dots &amp; +tags)</label>
              <input
                className="inp"
                value={u18Email}
                onChange={(e) => setU18Email(e.target.value)}
                placeholder="minor.example@gmail.com"
              />
            </div>
            <div className="field">
              <label>Phone (E.164 digits)</label>
              <input
                className="inp"
                value={u18Phone}
                onChange={(e) => setU18Phone(e.target.value)}
                placeholder="+351910000000"
              />
            </div>
            <div className="field">
              <label>Social handle</label>
              <input
                className="inp"
                value={u18Handle}
                onChange={(e) => setU18Handle(e.target.value)}
                placeholder="@handle"
              />
            </div>
            <button
              type="button"
              className="btn primary sm"
              style={{ alignSelf: 'flex-start' }}
              onClick={() =>
                shared.openModal({
                  title: 'Add Under-18 HMAC-SHA256 Blocklist Entry',
                  reasonCategory: 'safety',
                  stepUpFamily: 'destructive_moderation',
                  defaultAuditReason: 'Confirmed minor account during verification; storing HMAC digest only.',
                  submitLabel: 'Hash & blocklist',
                  onConfirm: async ({ auditReason }) => {
                    const res = await addUnder18BlocklistEntry(
                      {
                        email: u18Email || undefined,
                        phone: u18Phone || undefined,
                        handle: u18Handle || undefined,
                        status: 'confirmed',
                      },
                      auditReason
                    );
                    setLastHmac(res.email_hmac ?? res.phone_hmac ?? res.handle_hmac ?? 'stored');
                    setU18Email('');
                    setU18Phone('');
                    setU18Handle('');
                    shared.notifyBanner('Peppered HMAC-SHA256 digest added to under_18_blocklist.');
                    await shared.onRefresh();
                  },
                })
              }
            >
              Compute KMS HMAC &amp; Block
            </button>
            {lastHmac && (
              <div className="well tiny">
                Stored HMAC: <code>{lastHmac}</code>
              </div>
            )}
          </section>
        )}

        <section className="card stack sm">
          <h3>Active HMAC Blocklist ({u18.length} digests)</h3>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Email / Phone HMAC</th>
                  <th>Retain Until</th>
                </tr>
              </thead>
              <tbody>
                {u18.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <span className="tag blush">{row.status}</span>
                    </td>
                    <td className="tiny">
                      <code>{(row.email_hmac ?? row.phone_hmac ?? 'handle_hmac').slice(0, 28)}...</code>
                    </td>
                    <td className="small num">{row.retain_until}</td>
                  </tr>
                ))}
                {u18.length === 0 && (
                  <tr>
                    <td colSpan={3} className="muted small">
                      Zero blocklist entries recorded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

export function FinanceDomainView({
  sec,
  currentUserId,
  shared,
  ledgerEntries,
  recon,
  onReconUpdated,
}: {
  sec: string;
  currentUserId: string;
  shared: MarketSharedProps;
  ledgerEntries: Array<{
    id: string;
    entry_group_id: string;
    template_code: string;
    account_code: number;
    account: string;
    direction: string;
    amount_minor: number;
    currency: string;
    ref_type: string;
  }>;
  recon: { balanced: boolean; discrepancy_count: number } | null;
  onReconUpdated: (r: { balanced: boolean; discrepancy_count: number }) => void;
}) {
  const b = shared.bootstrap;
  const fin = b?.finance;
  const [coaCurrency, setCoaCurrency] = useState<'EUR' | 'USD' | 'GBP'>('EUR');
  const [payoutTab, setPayoutTab] = useState<'approvals' | 'releases' | 'payout_now' | 'manual'>(
    (shared.query.get('tab') as 'approvals' | 'releases' | 'payout_now' | 'manual') || 'approvals'
  );
  const canFin = shared.roles.some((r) => ['super_admin', 'finance'].includes(r));

  if (sec === 'finance') {
    const eurRows = fin?.coa_balances['EUR'] ?? [];
    const getNet = (acc: string) => eurRows.find((x) => x.account === acc)?.net_minor ?? 0;
    const revNet = getNet('platform_fee_revenue') + getNet('platform_commission_revenue');

    return (
      <div className="stack">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Finance</span>
          </span>
          <h2>Finance &amp; Treasury Overview</h2>
          <p className="small muted">
            16-account integer minor-unit double-entry ledger, 9-check reconciliation circuit breaker, 0% commission on usage rights, and absorbed processor fees.
          </p>
        </div>

        <div className="grid4">
          <KpiCard
            label="Payer funds held (EUR)"
            value={formatMoneyMinor(getNet('payer_funds_held'), 'EUR')}
            detail="2100 liability"
          />
          <KpiCard
            label="Platform revenue (EUR)"
            value={formatMoneyMinor(revNet, 'EUR')}
            detail="4100 fees + 4200 comm."
          />
          <KpiCard
            label="Creator payable (EUR)"
            value={formatMoneyMinor(getNet('creator_payable'), 'EUR')}
            detail="2300 net payable"
          />
          <KpiCard
            label="Reconciliation &amp; 2P"
            value={`${recon?.balanced !== false ? '9/9 Green' : 'Paused'} · ${b?.sla_counts.two_person ?? 0} 2P`}
            detail="Circuit breaker status"
          />
        </div>

        <div className="grid3">
          <button
            type="button"
            className="ccard"
            style={{ textAlign: 'left', cursor: 'pointer' }}
            onClick={() => shared.navigate('#/admin/finance/ledger')}
          >
            <b>Ledger &amp; 16-Account CoA</b>
            <span className="small muted">
              Trial balance per currency, append-only T-01..T-18 journal lines, and R-01..R-09 checks.
            </span>
          </button>
          <button
            type="button"
            className="ccard"
            style={{ textAlign: 'left', cursor: 'pointer' }}
            onClick={() => shared.navigate('#/admin/finance/payouts')}
          >
            <b>Payouts &amp; 2-Person Rule</b>
            <span className="small muted">
              Two-person approval queue (approved_by != created_by), Stripe releases, and 5m bank reveals.
            </span>
          </button>
          <button
            type="button"
            className="ccard"
            style={{ textAlign: 'left', cursor: 'pointer' }}
            onClick={() => shared.navigate('#/admin/finance/invoices')}
          >
            <b>Sequential Invoices &amp; FX</b>
            <span className="small muted">
              DYN-2026-* sequential invoices, VAT treatment, and live EUR/USD/GBP FX rates.
            </span>
          </button>
        </div>
      </div>
    );
  }

  if (sec === 'finance/ledger') {
    const coaRows = fin?.coa_balances[coaCurrency] ?? [];
    const checks = fin?.reconciliation_checks ?? [];
    const curEntries = ledgerEntries.filter((e) => e.currency === coaCurrency);

    return (
      <div className="stack">
        <div className="between">
          <div>
            <span className="eyebrow">
              <i />
              <span>Back Office · Finance · B.4</span>
            </span>
            <h2>16-Account Chart of Accounts &amp; R-01..R-09 Reconciliation</h2>
            <p className="small muted">
              Append-only <code>ledger_entries</code> protected by PostgreSQL balanced-group constraint trigger.
            </p>
          </div>
          <div className="row wrap">
            <nav className="tabs">
              {(['EUR', 'USD', 'GBP'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  className={coaCurrency === c ? 'on' : ''}
                  onClick={() => setCoaCurrency(c)}
                >
                  {c}
                </button>
              ))}
            </nav>
            <button
              type="button"
              className="btn primary sm"
              onClick={async () => {
                try {
                  const r = await fetchReconciliation();
                  onReconUpdated(r);
                  shared.notifyBanner(
                    r.balanced
                      ? 'Reconciliation run complete: R-01..R-09 all balanced (0 discrepancies).'
                      : `Reconciliation detected ${r.discrepancy_count} discrepancy!`
                  );
                } catch (err) {
                  shared.notifyError(err instanceof Error ? err.message : 'Reconciliation failed');
                }
              }}
            >
              <RefreshCw size={14} />
              <span>Run R-01..R-09 now</span>
            </button>
          </div>
        </div>

        <section className="card stack sm">
          <h3>1. Automated 9-Check Reconciliation</h3>
          <div className="grid3">
            {checks.map((ck) => (
              <div className="well between small" key={ck.code}>
                <div>
                  <b>
                    {ck.code} · {ck.name}
                  </b>
                  <div className="tiny muted">{ck.description}</div>
                </div>
                <RagPill status={ck.passed ? 'green' : 'red'} />
              </div>
            ))}
          </div>
        </section>

        <section className="card stack sm">
          <h3>2. 16-Account Trial Balance ({coaCurrency})</h3>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Account</th>
                  <th>Type</th>
                  <th>Debit</th>
                  <th>Credit</th>
                  <th>Net Balance</th>
                </tr>
              </thead>
              <tbody>
                {coaRows.map((a) => (
                  <tr key={a.account_code}>
                    <td className="num">
                      <code>{a.account_code}</code>
                    </td>
                    <td>
                      <code>{a.account}</code>
                      <div className="tiny muted">{a.label}</div>
                    </td>
                    <td className="small">{a.type}</td>
                    <td className="num small">{formatMoneyMinor(a.debit_minor, coaCurrency)}</td>
                    <td className="num small">{formatMoneyMinor(a.credit_minor, coaCurrency)}</td>
                    <td className="num small">
                      <b>{formatMoneyMinor(a.net_minor, coaCurrency)}</b>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card stack sm">
          <h3>3. Immutable Journal Lines ({curEntries.length} in {coaCurrency})</h3>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Template</th>
                  <th>Account</th>
                  <th>Direction</th>
                  <th>Amount</th>
                  <th>Ref</th>
                </tr>
              </thead>
              <tbody>
                {curEntries.slice(0, 40).map((e) => (
                  <tr key={e.id}>
                    <td>
                      <span className="tag sky">{e.template_code}</span>
                    </td>
                    <td>
                      <code>
                        {e.account_code} · {e.account}
                      </code>
                    </td>
                    <td className="small">{e.direction}</td>
                    <td className="num small">
                      <b>{formatMoneyMinor(e.amount_minor, e.currency)}</b>
                    </td>
                    <td className="small">{e.ref_type}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }

  if (sec === 'finance/payments') {
    const ms = fin?.milestones ?? [];
    return (
      <div className="stack">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Finance</span>
          </span>
          <h2>Milestone Payments (1/3 · 2/3 + S · 3/3 + R) ({ms.length})</h2>
          <p className="small muted">
            Protected milestone funding rows across campaigns and jobs.
          </p>
        </div>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Workspace &amp; Campaign</th>
                <th>Milestone Kind</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Funded At</th>
              </tr>
            </thead>
            <tbody>
              {ms.map((m) => (
                <tr key={m.id}>
                  <td className="small">
                    <b>{m.campaign_title}</b>
                    <div className="tiny muted">{m.workspace_name}</div>
                  </td>
                  <td>
                    <span className="tag">{m.kind}</span>
                  </td>
                  <td className="num small">
                    <b>{formatMoneyMinor(m.amount_minor, m.currency)}</b>
                  </td>
                  <td>
                    <span className={`status ${m.status === 'released' ? 's-ok' : 's-money'}`}>
                      {m.status}
                    </span>
                  </td>
                  <td className="tiny muted">{m.funded_at ? m.funded_at.slice(0, 10) : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (sec === 'finance/payouts') {
    const aprs = fin?.approval_requests ?? [];
    const rels = fin?.releases ?? [];
    const mps = fin?.manual_payouts ?? [];
    const payoutNows = fin?.payout_now_requests ?? b?.payout_now_requests ?? [];

    return (
      <div className="stack">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Finance · BKO-012 · FD-28</span>
          </span>
          <h2>Creator Payouts, Pay Out Now, 2-Person Approvals &amp; Manual Wires</h2>
          <p className="small muted">
            Requests above threshold (€1,000 / $1,100 / £900) enforce distinct second approver (<code>approved_by != created_by</code>) + Money TOTP step-up. Instant &ldquo;Pay out now&rdquo; fees are absorbed by Dynamisia (BR-19 / Q-08).
          </p>
        </div>

        <nav className="tabs">
          <button
            type="button"
            className={payoutTab === 'approvals' ? 'on' : ''}
            onClick={() => setPayoutTab('approvals')}
          >
            2-Person Approvals ({aprs.filter((a) => a.status === 'pending').length})
          </button>
          <button
            type="button"
            className={payoutTab === 'payout_now' ? 'on' : ''}
            onClick={() => setPayoutTab('payout_now')}
          >
            Pay out now ({payoutNows.filter((p) => p.status === 'queued').length} queued)
          </button>
          <button
            type="button"
            className={payoutTab === 'releases' ? 'on' : ''}
            onClick={() => setPayoutTab('releases')}
          >
            Stripe Releases ({rels.length})
          </button>
          <button
            type="button"
            className={payoutTab === 'manual' ? 'on' : ''}
            onClick={() => setPayoutTab('manual')}
          >
            Manual Bank Wires ({mps.length})
          </button>
        </nav>

        {payoutTab === 'approvals' && (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Action &amp; Target</th>
                  <th>Amount</th>
                  <th>Created By (1st Person)</th>
                  <th>Status</th>
                  <th>2nd-Person Action</th>
                </tr>
              </thead>
              <tbody>
                {aprs.map((r) => {
                  const isSelf = r.created_by === currentUserId;
                  return (
                    <tr key={r.id}>
                      <td className="small">
                        <b>{String(r.payload?.title ?? r.action_kind)}</b>
                        <div className="tiny muted">
                          {r.target_type}:{r.target_id}
                        </div>
                      </td>
                      <td className="num small">
                        {r.amount_minor !== null
                          ? formatMoneyMinor(r.amount_minor, r.currency ?? 'EUR')
                          : '-'}
                      </td>
                      <td className="small">{r.created_by_name}</td>
                      <td>
                        <span className={`tag ${r.status === 'approved' ? 'sky' : 'peach'}`}>
                          {r.status}
                        </span>
                      </td>
                      <td>
                        {r.status === 'pending' && canFin ? (
                          isSelf ? (
                            <span className="tag blush">
                              <Lock size={12} /> Self-approval blocked
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="btn good sm"
                              onClick={() =>
                                shared.openModal({
                                  title: `2nd-Person Approval · ${r.action_kind}`,
                                  summaryText: `Created by ${r.created_by_name}. Approving as distinct second staff user.`,
                                  reasonCategory: 'refund',
                                  stepUpFamily: 'money',
                                  defaultAuditReason: 'Verified beneficiary details and approved two-person payout.',
                                  submitLabel: 'Approve (2nd person)',
                                  onConfirm: async ({ auditReason }) => {
                                    await approveTwoPersonRequest(r.id, r.created_by, auditReason);
                                    shared.notifyBanner('Two-person approval recorded and executed.');
                                    await shared.onRefresh();
                                  },
                                })
                              }
                            >
                              Approve (2nd person)
                            </button>
                          )
                        ) : (
                          <span className="tiny muted">{r.approved_by_name ?? 'Settled'}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {payoutTab === 'payout_now' && (
          <section className="card stack sm">
            <div className="between">
              <h3>Creator &ldquo;Pay out now&rdquo; Instant Payout Requests ({payoutNows.length})</h3>
              <span className="tag sky">Fee absorbed by Dynamisia (BR-19)</span>
            </div>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Creator</th>
                    <th>Amount</th>
                    <th>Fee Policy</th>
                    <th>Requested</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {payoutNows.map((pn) => (
                    <tr key={pn.id}>
                      <td>
                        <b>{pn.creator_name}</b>
                      </td>
                      <td className="num small">
                        <b>{formatMoneyMinor(pn.amount_minor, pn.currency)}</b>
                      </td>
                      <td>
                        <span className="tag sky">
                          {pn.fee_absorbed_by_dynamisia ? 'Fee absorbed by Dynamisia' : pn.fee_absorbed_by}
                        </span>
                      </td>
                      <td className="small">{formatFriendlyDate(pn.requested_at, 'datetime')}</td>
                      <td>
                        <StatusPill status={pn.status} />
                      </td>
                      <td>
                        {canFin && (pn.status === 'queued' || pn.status === 'processing') ? (
                          <button
                            type="button"
                            className="btn good sm"
                            onClick={() =>
                              shared.openModal({
                                title: `Process Pay out now · ${pn.creator_name}`,
                                summaryText: `${formatMoneyMinor(pn.amount_minor, pn.currency)} instant payout (fee absorbed by Dynamisia).`,
                                reasonCategory: 'refund',
                                defaultAuditReason: `Processed Pay out now instant transfer for ${pn.creator_name}.`,
                                submitLabel: 'Process now',
                                onConfirm: async ({ auditReason }) => {
                                  await processPayoutNow(pn.id, 'mark_paid', auditReason);
                                  shared.notifyBanner(`Processed instant payout for ${pn.creator_name}.`);
                                  await shared.onRefresh();
                                },
                              })
                            }
                          >
                            Process now
                          </button>
                        ) : (
                          <span className="tiny muted">
                            {pn.settled_at ? `Paid ${formatFriendlyDate(pn.settled_at, 'card')}` : 'Settled'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {payoutNows.length === 0 && (
                    <tr>
                      <td colSpan={6} className="small muted">
                        No creator &ldquo;Pay out now&rdquo; requests queued right now. Automatic Stripe transfers run on schedule.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {payoutTab === 'releases' && (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Campaign</th>
                  <th>Creator</th>
                  <th>Production Gross</th>
                  <th>Rights (0% Fee)</th>
                  <th>15% Comm.</th>
                  <th>Creator Net</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rels.map((r) => (
                  <tr key={r.id}>
                    <td className="small">
                      <b>{r.campaign_title}</b>
                    </td>
                    <td className="small">{r.creator_name}</td>
                    <td className="num small">{formatMoneyMinor(r.gross_production_minor, r.currency)}</td>
                    <td className="num small">{formatMoneyMinor(r.usage_rights_minor, r.currency)}</td>
                    <td className="num small">{formatMoneyMinor(r.commission_minor, r.currency)}</td>
                    <td className="num small">
                      <b>{formatMoneyMinor(r.creator_net_minor, r.currency)}</b>
                    </td>
                    <td>
                      <span className="tag sky">{r.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {payoutTab === 'manual' && (
          <section className="card stack sm">
            <div className="between">
              <h3>Non-Stripe Manual Bank Payouts</h3>
              {canRevealFieldGroup('bank_details', shared.roles, shared.extraPerms) && (
                <span className="tiny muted">Bank IBAN/account requires 5m logged reveal + Money step-up</span>
              )}
            </div>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Creator</th>
                    <th>Amount</th>
                    <th>Bank Details (5m Reveal)</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {mps.map((mp) => {
                    const rev = shared.reveals[`manual_payout:${mp.id}:bank_details`];
                    return (
                      <tr key={mp.id}>
                        <td className="small">
                          <b>{mp.creator_name}</b> ({mp.country})
                        </td>
                        <td className="num small">{formatMoneyMinor(mp.amount_minor, mp.currency)}</td>
                        <td className="small">
                          {rev ? (
                            <span className="row wrap">
                              <RevealCountdownPill reveal={rev} nowMs={shared.nowMs} />
                              <span>{rev.value}</span>
                            </span>
                          ) : canRevealFieldGroup('bank_details', shared.roles, shared.extraPerms) ? (
                            <button
                              type="button"
                              className="btn sm"
                              onClick={() =>
                                shared.onTriggerReveal('manual_payout', mp.id, 'bank_details')
                              }
                            >
                              <Eye size={13} />
                              <span>Reveal IBAN (5m)</span>
                            </button>
                          ) : (
                            <span className="muted">****Redacted</span>
                          )}
                        </td>
                        <td>
                          <span className="tag">{mp.status}</span>
                        </td>
                      </tr>
                    );
                  })}
                  {mps.length === 0 && (
                    <tr>
                      <td colSpan={4} className="small muted">
                        Zero pending manual bank wires; active creators use Stripe Connect payouts.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    );
  }

  if (sec === 'finance/invoices') {
    const qTerm = (shared.query.get('q') ?? '').toLowerCase();
    const invs = (fin?.invoices ?? []).filter(
      (i) => !qTerm || i.invoice_number.toLowerCase().includes(qTerm)
    );
    const fx = fin?.fx_rates ?? [];
    return (
      <div className="stack">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Finance</span>
          </span>
          <h2>Sequential Invoices, VAT &amp; FX Rates</h2>
          <p className="small muted">
            Gap-free sequential <code>DYN-YYYY-*</code> invoices and credit notes, plus cached ECB display FX rates.
          </p>
        </div>

        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Invoice #</th>
                <th>Kind</th>
                <th>Workspace</th>
                <th>Items &amp; Tax</th>
                <th>Subtotal</th>
                <th>Tax</th>
                <th>Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {invs.map((inv) => (
                <tr key={inv.id}>
                  <td>
                    <code>{inv.invoice_number}</code>
                  </td>
                  <td>
                    <span className="tag">{inv.kind}</span>
                  </td>
                  <td className="small">{inv.workspace_name ?? 'Platform'}</td>
                  <td className="small">{inv.items_summary}</td>
                  <td className="num small">{formatMoneyMinor(inv.subtotal_minor, inv.currency)}</td>
                  <td className="num small">{formatMoneyMinor(inv.tax_minor, inv.currency)}</td>
                  <td className="num small">
                    <b>{formatMoneyMinor(inv.total_minor, inv.currency)}</b>
                  </td>
                  <td>
                    <span className="tag sky">{inv.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <section className="card stack sm">
          <h3>Live FX Display Rates (&lt;24h freshness rule)</h3>
          <div className="row wrap">
            {fx.map((r) => (
              <span className="tag sky" key={`${r.base_currency}-${r.quote_currency}`}>
                1 {r.base_currency} = {r.rate.toFixed(4)} {r.quote_currency}
              </span>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (sec === 'finance/budgets') {
    const managedWs = (b?.workspaces ?? []).filter((w) => w.budget_mode === 'admin_managed_fund');
    const flagEnabled =
      b?.governance.feature_flags.find((f) => f.key === 'feature_managed_funds')?.enabled ?? false;
    return (
      <div className="stack">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Finance · B.3.20</span>
          </span>
          <div className="row wrap">
            <h2>Admin-Managed Funds &amp; Standing Instructions</h2>
            {!flagEnabled && <ComingSoonPill />}
          </div>
          <p className="small muted">
            Prepaid Stripe-held balances unlocking up to 24 recurring cycles (accounts 2110 / 2120).
          </p>
        </div>
        {!flagEnabled && (
          <div className="note">
            <div>
              <b>Feature gated (<code>feature_managed_funds = false</code>):</b> Managed funds are disabled by default for Pilot launch. Super admin can toggle it in Platform config.
            </div>
          </div>
        )}
        <section className="card stack sm">
          <h3>Managed-Fund Workspaces ({managedWs.length})</h3>
          {managedWs.length === 0 ? (
            <p className="small muted">All pilot workspaces currently operate in pay_per_campaign mode.</p>
          ) : (
            managedWs.map((w) => (
              <div className="well between" key={w.id}>
                <b>{w.name}</b>
                <span className="tag sky">{w.currency}</span>
              </div>
            ))
          )}
        </section>
      </div>
    );
  }

  // finance/stripe
  return (
    <div className="stack">
      <div>
        <span className="eyebrow">
          <i />
          <span>Back Office · Finance · B.3.21</span>
        </span>
        <h2>Stripe Chargebacks &amp; Webhook Monitor</h2>
        <p className="small muted">
          Stripe fees are 100% absorbed by Dynamisia (account 5100, T-09). Post-release chargeback losses book to 5250 (T-16).
        </p>
      </div>
      <div className="grid3">
        <KpiCard label="Open chargebacks" value={0} detail="5250 chargeback_losses €0.00" />
        <KpiCard label="Webhook inbox" value="Healthy" detail="Idempotent event dedupe active" />
        <KpiCard label="Processor fee policy" value="Absorbed" detail="BR-19: €0 charged to users" />
      </div>
    </div>
  );
}
