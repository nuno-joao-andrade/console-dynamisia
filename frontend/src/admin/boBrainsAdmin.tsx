import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Globe,
  MousePointerClick,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  User,
} from 'lucide-react';
import { KpiCard, StatusPill } from '@shared/ui/CanopyPrimitives';
import { formatFriendlyDate } from '@shared/lib/format';
import { fetchAdminMe } from './generated/admin-api/client';

export interface BrainDirectoryItem {
  entity_type: 'brand' | 'creator';
  entity_id: string;
  brain_label: string;
  name: string;
  email?: string | null;
  handle?: string | null;
  country?: string | null;
  status?: string | null;
  notes_count: number;
  documents_count: number;
  enrichments_count: number;
  dyna_stars_balance?: number | null;
  total_clicks: number;
  brain_dwell_ms: number;
  performance_dwell_ms: number;
  last_activity_at?: string | null;
}

export interface PublicLinkEnrichmentItem {
  id: string;
  platform: string;
  url?: string | null;
  handle?: string | null;
  title?: string | null;
  summary?: string | null;
  positioning_hint?: string | null;
  fetched_at?: string | null;
  status?: string | null;
}

export interface BrainDocumentItem {
  id: string;
  title: string;
  doc_type?: string | null;
  file_name?: string | null;
  url?: string | null;
  uploaded_at?: string | null;
  source?: string | null;
  notes?: string | null;
}

export interface BrainNoteItem {
  id: string;
  title?: string | null;
  body: string;
  kind?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  author?: string | null;
}

export interface DynaStarLedgerEntry {
  id: string;
  source_type: string;
  source_id?: string | null;
  label: string;
  stars_delta: number;
  remaining_stars?: number | null;
  earned_at?: string | null;
  expires_at?: string | null;
  status: string;
  reason?: string | null;
  created_at?: string | null;
}

export interface TelemetryEventRow {
  id: string;
  event_name: string;
  route?: string | null;
  target_element?: string | null;
  duration_ms?: number | null;
  timestamp?: string | null;
}

export interface BrainTelemetrySummary {
  total_clicks: number;
  diary_or_brain_dwell_ms: number;
  performance_dwell_ms: number;
  total_events: number;
  recent_events: TelemetryEventRow[];
}

export interface BrainEntityDetail {
  entity_type: 'brand' | 'creator';
  entity_id: string;
  brain_label: string;
  profile: {
    name: string;
    email?: string | null;
    handle?: string | null;
    country?: string | null;
    status?: string | null;
    positioning?: string | null;
    bio?: string | null;
    niche?: string | null;
    languages?: string[];
    created_at?: string | null;
    website?: string | null;
  };
  public_link_enrichments: PublicLinkEnrichmentItem[];
  documents: BrainDocumentItem[];
  notes: BrainNoteItem[];
  dyna_stars?: {
    active_balance: number;
    expired_total: number;
    expiring_soon: number;
    ledger: DynaStarLedgerEntry[];
  } | null;
  telemetry: BrainTelemetrySummary;
}

export interface GdprRequestRow {
  id: string;
  ticket_id: string;
  ticket_no?: string | null;
  user_id?: string | null;
  requester_name: string;
  requester_email: string;
  account_type?: string | null;
  request_type: string;
  subject?: string | null;
  details?: string | null;
  status: string;
  created_at?: string | null;
  resolved_at?: string | null;
  resolved_by?: string | null;
  resolution_note?: string | null;
}

function asRecord(val: unknown): Record<string, unknown> {
  return val && typeof val === 'object' && !Array.isArray(val) ? (val as Record<string, unknown>) : {};
}

function asArray(val: unknown): unknown[] {
  return Array.isArray(val) ? val : [];
}

function asString(val: unknown, fallback = ''): string {
  if (typeof val === 'string') return val;
  if (typeof val === 'number') return String(val);
  return fallback;
}

function asNumber(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

export function formatDurationMs(ms: number | null | undefined): string {
  const safe = Math.max(0, Math.round(Number(ms || 0)));
  if (safe === 0) return '0s';
  const totalSeconds = Math.floor(safe / 1000);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
}

function formatDateTimeShort(iso?: string | null): string {
  if (!iso) return '—';
  const clean = iso.trim();
  if (!clean) return '—';
  if (clean.length >= 16 && clean.includes('T')) {
    return clean.slice(0, 16).replace('T', ' ');
  }
  return formatFriendlyDate(clean);
}

async function resolveCsrfToken(provided?: string): Promise<string> {
  if (provided && provided.trim()) return provided.trim();
  try {
    const me = await fetchAdminMe();
    return me?.csrf_token ?? '';
  } catch {
    return '';
  }
}

async function readErrorBody(res: Response): Promise<string> {
  const data = await res.json().catch(() => null);
  const rec = asRecord(data);
  return asString(rec.detail || rec.message || rec.title || rec.error, `HTTP ${res.status}`);
}

function normalizeDirectoryItem(raw: unknown): BrainDirectoryItem {
  const r = asRecord(raw);
  const rawType = asString(r.entity_type || r.type || r.kind, 'brand').toLowerCase();
  const entity_type: 'brand' | 'creator' = rawType === 'creator' ? 'creator' : 'brand';
  const entity_id = asString(r.entity_id || r.id || r.workspace_id || r.creator_id);
  const name = asString(r.name || r.display_name || r.workspace_name || r.creator_name || entity_id, 'Unnamed');
  const defaultLabel = `${entity_type === 'brand' ? 'Brand Brain' : 'Creator Diary'}: ${name}`;
  const telemetry = asRecord(r.telemetry);

  return {
    entity_type,
    entity_id,
    brain_label: asString(r.brain_label || r.label || r.title, defaultLabel),
    name,
    email: asString(r.email) || null,
    handle: asString(r.handle) || null,
    country: asString(r.country) || null,
    status: asString(r.status) || null,
    notes_count: asNumber(r.notes_count ?? r.diary_notes_count ?? r.brain_notes_count, 0),
    documents_count: asNumber(r.documents_count ?? r.docs_count, 0),
    enrichments_count: asNumber(r.enrichments_count ?? r.public_enrichments_count ?? r.social_count, 0),
    dyna_stars_balance:
      r.dyna_stars_balance !== undefined && r.dyna_stars_balance !== null
        ? asNumber(r.dyna_stars_balance, 0)
        : r.stars_balance !== undefined && r.stars_balance !== null
          ? asNumber(r.stars_balance, 0)
          : null,
    total_clicks: asNumber(r.total_clicks ?? r.click_count ?? telemetry.total_clicks ?? telemetry.click_count, 0),
    brain_dwell_ms: asNumber(
      r.brain_dwell_ms ??
        r.diary_dwell_ms ??
        r.diary_or_brain_dwell_ms ??
        telemetry.diary_or_brain_dwell_ms ??
        telemetry.brain_dwell_ms ??
        telemetry.diary_dwell_ms,
      0
    ),
    performance_dwell_ms: asNumber(
      r.performance_dwell_ms ??
        r.insights_dwell_ms ??
        telemetry.performance_dwell_ms ??
        telemetry.insights_dwell_ms,
      0
    ),
    last_activity_at: asString(r.last_activity_at || r.updated_at || r.last_seen_at) || null,
  };
}

function normalizeBrainDetail(
  raw: unknown,
  fallbackType: 'brand' | 'creator',
  fallbackId: string
): BrainEntityDetail {
  const r = asRecord(raw);
  const rawType = asString(r.entity_type || r.type, fallbackType).toLowerCase();
  const entity_type: 'brand' | 'creator' = rawType === 'creator' ? 'creator' : 'brand';
  const entity_id = asString(r.entity_id || r.id, fallbackId);
  const prof = asRecord(r.profile || r.entity || r.overview || r);
  const name = asString(
    prof.name || prof.display_name || prof.workspace_name || prof.creator_name || r.name || entity_id,
    'Entity'
  );
  const defaultLabel = `${entity_type === 'brand' ? 'Brand Brain' : 'Creator Diary'}: ${name}`;

  const enrichmentsRaw = asArray(
    r.public_link_enrichments ?? r.enrichments ?? r.social_summaries ?? r.public_links
  );
  const public_link_enrichments: PublicLinkEnrichmentItem[] = enrichmentsRaw.map((item, idx) => {
    const e = asRecord(item);
    return {
      id: asString(e.id, `enr-${idx}`),
      platform: asString(e.platform || e.source_type || e.kind, 'website'),
      url: asString(e.url || e.source_url || e.link) || null,
      handle: asString(e.handle) || null,
      title: asString(e.title || e.page_title) || null,
      summary: asString(e.summary || e.description || e.enriched_summary) || null,
      positioning_hint: asString(e.positioning_hint || e.positioning) || null,
      fetched_at: asString(e.fetched_at || e.updated_at || e.created_at) || null,
      status: asString(e.status, 'synced') || null,
    };
  });

  const docsRaw = asArray(r.documents ?? r.third_party_documents ?? r.uploaded_documents);
  const documents: BrainDocumentItem[] = docsRaw.map((item, idx) => {
    const d = asRecord(item);
    return {
      id: asString(d.id, `doc-${idx}`),
      title: asString(d.title || d.name || d.file_name, `Document ${idx + 1}`),
      doc_type: asString(d.doc_type || d.document_type || d.category || d.kind) || null,
      file_name: asString(d.file_name || d.filename) || null,
      url: asString(d.url || d.file_url || d.download_url) || null,
      uploaded_at: asString(d.uploaded_at || d.created_at) || null,
      source: asString(d.source) || null,
      notes: asString(d.notes || d.summary) || null,
    };
  });

  const notesRaw = asArray(r.notes ?? r.diary_notes ?? r.brain_notes ?? r.entries);
  const notes: BrainNoteItem[] = notesRaw.map((item, idx) => {
    const n = asRecord(item);
    return {
      id: asString(n.id, `note-${idx}`),
      title: asString(n.title || n.heading) || null,
      body: asString(n.body || n.content || n.text || n.note, ''),
      kind: asString(n.kind || n.entry_type || n.note_type || n.category, 'note') || null,
      created_at: asString(n.created_at) || null,
      updated_at: asString(n.updated_at) || null,
      author: asString(n.author || n.author_name) || null,
    };
  });

  const dsRaw = r.dyna_stars ? asRecord(r.dyna_stars) : null;
  const ledgerArr = asArray(dsRaw?.ledger ?? dsRaw?.entries ?? r.dyna_stars_ledger);
  const ledger: DynaStarLedgerEntry[] = ledgerArr.map((item, idx) => {
    const l = asRecord(item);
    return {
      id: asString(l.id, `ds-${idx}`),
      source_type: asString(l.source_type || l.kind, 'activity'),
      source_id: asString(l.source_id) || null,
      label: asString(l.label || l.description || l.title || l.reason, 'Dyna Stars entry'),
      stars_delta: asNumber(l.stars_delta ?? l.delta ?? l.amount, 0),
      remaining_stars:
        l.remaining_stars !== undefined && l.remaining_stars !== null
          ? asNumber(l.remaining_stars, 0)
          : null,
      earned_at: asString(l.earned_at || l.created_at) || null,
      expires_at: asString(l.expires_at) || null,
      status: asString(l.status, 'active'),
      reason: asString(l.reason || l.audit_reason) || null,
      created_at: asString(l.created_at) || null,
    };
  });

  const now = Date.now();
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  const computedExpiringSoon = ledger.reduce((sum, entry) => {
    if (entry.status !== 'active' || entry.stars_delta <= 0 || !entry.expires_at) return sum;
    const exp = new Date(entry.expires_at).getTime();
    if (Number.isFinite(exp) && exp > now && exp - now <= thirtyDaysMs) {
      return sum + (entry.remaining_stars ?? entry.stars_delta);
    }
    return sum;
  }, 0);
  const computedExpired = ledger.reduce((sum, entry) => {
    if (entry.status === 'expired' && entry.stars_delta > 0) return sum + entry.stars_delta;
    if (entry.source_type === 'expiration') return sum + Math.abs(entry.stars_delta);
    return sum;
  }, 0);

  const dyna_stars =
    entity_type === 'creator' || dsRaw || ledger.length > 0
      ? {
          active_balance: asNumber(
            dsRaw?.active_balance ?? dsRaw?.balance ?? r.dyna_stars_balance,
            ledger.reduce((acc, e) => (e.status === 'active' ? acc + e.stars_delta : acc), 0)
          ),
          expired_total: asNumber(dsRaw?.expired_total, computedExpired),
          expiring_soon: asNumber(dsRaw?.expiring_soon, computedExpiringSoon),
          ledger,
        }
      : null;

  const telRaw = asRecord(r.telemetry ?? r.behavioral_metrics ?? r.usage_metrics);
  const eventsRaw = asArray(telRaw.recent_events ?? telRaw.events ?? r.recent_telemetry_events);
  const recent_events: TelemetryEventRow[] = eventsRaw.map((item, idx) => {
    const ev = asRecord(item);
    return {
      id: asString(ev.id, `ev-${idx}`),
      event_name: asString(ev.event_name || ev.name || ev.action, 'event'),
      route: asString(ev.route || ev.path) || null,
      target_element: asString(ev.target_element || ev.element || ev.target) || null,
      duration_ms:
        ev.duration_ms !== undefined && ev.duration_ms !== null ? asNumber(ev.duration_ms, 0) : null,
      timestamp: asString(ev.timestamp || ev.created_at) || null,
    };
  });

  const telemetry: BrainTelemetrySummary = {
    total_clicks: asNumber(telRaw.total_clicks ?? telRaw.click_count ?? telRaw.clicks, 0),
    diary_or_brain_dwell_ms: asNumber(
      telRaw.diary_or_brain_dwell_ms ??
        telRaw.brain_dwell_ms ??
        telRaw.diary_dwell_ms ??
        telRaw.time_in_brain_ms ??
        telRaw.time_in_diary_ms,
      0
    ),
    performance_dwell_ms: asNumber(
      telRaw.performance_dwell_ms ??
        telRaw.insights_dwell_ms ??
        telRaw.kpi_dwell_ms ??
        telRaw.time_measuring_performance_ms,
      0
    ),
    total_events: asNumber(telRaw.total_events, recent_events.length),
    recent_events,
  };

  return {
    entity_type,
    entity_id,
    brain_label: asString(r.brain_label || r.label, defaultLabel),
    profile: {
      name,
      email: asString(prof.email) || null,
      handle: asString(prof.handle) || null,
      country: asString(prof.country) || null,
      status: asString(prof.status) || null,
      positioning: asString(prof.positioning || r.positioning) || null,
      bio: asString(prof.bio || prof.description || prof.summary) || null,
      niche: asString(prof.niche || prof.category) || null,
      languages: asArray(prof.languages).map((x) => asString(x)).filter(Boolean),
      created_at: asString(prof.created_at) || null,
      website: asString(prof.website || prof.website_url) || null,
    },
    public_link_enrichments,
    documents,
    notes,
    dyna_stars,
    telemetry,
  };
}

function normalizeGdprRequest(raw: unknown, idx: number): GdprRequestRow {
  const r = asRecord(raw);
  const ticketId = asString(r.ticket_id || r.id, `gdpr-${idx}`);
  return {
    id: asString(r.id, ticketId),
    ticket_id: ticketId,
    ticket_no: asString(r.ticket_no || r.reference) || null,
    user_id: asString(r.user_id) || null,
    requester_name: asString(r.requester_name || r.user_name || r.name, 'User'),
    requester_email: asString(r.requester_email || r.user_email || r.email, '—'),
    account_type: asString(r.account_type || r.role) || null,
    request_type: asString(r.request_type || r.kind || r.category, 'account_closure'),
    subject: asString(r.subject || r.title) || null,
    details: asString(r.details || r.body || r.message || r.reason) || null,
    status: asString(r.status, 'open'),
    created_at: asString(r.created_at || r.submitted_at) || null,
    resolved_at: asString(r.resolved_at || r.completed_at) || null,
    resolved_by: asString(r.resolved_by || r.handled_by) || null,
    resolution_note: asString(r.resolution_note || r.action_note) || null,
  };
}

export async function fetchBrainsDirectory(
  entityType: 'all' | 'brand' | 'creator',
  q: string
): Promise<BrainDirectoryItem[]> {
  const params = new URLSearchParams();
  params.set('entity_type', entityType);
  if (q.trim()) params.set('q', q.trim());
  const res = await fetch(`/admin/api/brains?${params.toString()}`, {
    credentials: 'include',
  });
  if (!res.ok) throw new Error(await readErrorBody(res));
  const data = await res.json();
  const list = Array.isArray(data)
    ? data
    : asArray(asRecord(data).items ?? asRecord(data).brains ?? asRecord(data).results);
  return list.map(normalizeDirectoryItem);
}

export async function fetchBrainDetail(
  entityType: 'brand' | 'creator',
  entityId: string
): Promise<BrainEntityDetail> {
  const res = await fetch(
    `/admin/api/brains/${encodeURIComponent(entityType)}/${encodeURIComponent(entityId)}`,
    { credentials: 'include' }
  );
  if (!res.ok) throw new Error(await readErrorBody(res));
  const data = await res.json();
  return normalizeBrainDetail(data, entityType, entityId);
}

export async function adjustCreatorDynaStars(
  creatorId: string,
  starsDelta: number,
  reason: string,
  csrfToken?: string
): Promise<unknown> {
  const cleanReason = reason.trim();
  const token = await resolveCsrfToken(csrfToken);
  const res = await fetch(
    `/admin/api/brains/creator/${encodeURIComponent(creatorId)}/dyna-stars/adjust`,
    {
      method: 'POST',
      credentials: 'include',
      headers: {
        'content-type': 'application/json',
        'x-csrf-token': token,
        'x-audit-reason': cleanReason,
      },
      body: JSON.stringify({
        stars_delta: starsDelta,
        delta: starsDelta,
        reason: cleanReason,
        audit_reason: cleanReason,
      }),
    }
  );
  if (!res.ok) throw new Error(await readErrorBody(res));
  return res.json().catch(() => ({ ok: true }));
}

export async function fetchGdprRequests(): Promise<GdprRequestRow[]> {
  const res = await fetch('/admin/api/gdpr-requests', {
    credentials: 'include',
  });
  if (!res.ok) throw new Error(await readErrorBody(res));
  const data = await res.json();
  const list = Array.isArray(data)
    ? data
    : asArray(asRecord(data).items ?? asRecord(data).requests ?? asRecord(data).gdpr_requests);
  return list.map(normalizeGdprRequest);
}

export async function resolveGdprRequest(
  ticketId: string,
  actionNote: string,
  csrfToken?: string
): Promise<unknown> {
  const cleanNote = actionNote.trim();
  const token = await resolveCsrfToken(csrfToken);
  const res = await fetch(`/admin/api/gdpr-requests/${encodeURIComponent(ticketId)}/resolve`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'content-type': 'application/json',
      'x-csrf-token': token,
      'x-audit-reason': cleanNote,
    },
    body: JSON.stringify({
      action_note: cleanNote,
      resolution_note: cleanNote,
      audit_reason: cleanNote,
      status: 'resolved',
    }),
  });
  if (!res.ok) throw new Error(await readErrorBody(res));
  return res.json().catch(() => ({ ok: true }));
}

export function GdprRequestsPanel({
  roles,
  csrfToken,
  notifyBanner,
  notifyError,
}: {
  roles: string[];
  csrfToken?: string;
  notifyBanner: (msg: string) => void;
  notifyError: (msg: string) => void;
}) {
  const [requests, setRequests] = useState<GdprRequestRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [actionNotes, setActionNotes] = useState<Record<string, string>>({});
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const canResolve = roles.some((r) =>
    ['super_admin', 'founder', 'support', 'operations', 'trust_safety'].includes(r)
  );

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const items = await fetchGdprRequests();
      setRequests(items);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load GDPR requests');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return requests;
    if (statusFilter === 'resolved') {
      return requests.filter((r) => ['resolved', 'completed', 'closed'].includes(r.status.toLowerCase()));
    }
    return requests.filter((r) => !['resolved', 'completed', 'closed'].includes(r.status.toLowerCase()));
  }, [requests, statusFilter]);

  const openCount = useMemo(
    () =>
      requests.filter((r) => !['resolved', 'completed', 'closed'].includes(r.status.toLowerCase()))
        .length,
    [requests]
  );

  const handleResolve = async (row: GdprRequestRow) => {
    const note = (actionNotes[row.ticket_id] ?? '').trim();
    if (note.length < 8) {
      notifyError('Enter a clear GDPR resolution action note (at least 8 characters) for the audit log.');
      return;
    }
    setResolvingId(row.ticket_id);
    try {
      await resolveGdprRequest(row.ticket_id, note, csrfToken);
      setActionNotes((prev) => ({ ...prev, [row.ticket_id]: '' }));
      notifyBanner(
        `Resolved GDPR request ${row.ticket_no || row.ticket_id} for ${row.requester_email} and recorded audit entry.`
      );
      await loadRequests();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to resolve GDPR request');
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="stack">
      <div className="between">
        <div>
          <h3>GDPR Manual Data Removal &amp; Account Closure Queue</h3>
          <p className="small muted">
            Requests routed from Account Settings when users request data erasure or account closure. Handled manually by authorized staff with immutable audit logging.
          </p>
        </div>
        <div className="row wrap">
          <nav className="tabs">
            <button
              type="button"
              className={statusFilter === 'all' ? 'on' : ''}
              onClick={() => setStatusFilter('all')}
            >
              All ({requests.length})
            </button>
            <button
              type="button"
              className={statusFilter === 'open' ? 'on' : ''}
              onClick={() => setStatusFilter('open')}
            >
              Open ({openCount})
            </button>
            <button
              type="button"
              className={statusFilter === 'resolved' ? 'on' : ''}
              onClick={() => setStatusFilter('resolved')}
            >
              Resolved ({requests.length - openCount})
            </button>
          </nav>
          <button type="button" className="btn sm" onClick={loadRequests} disabled={loading}>
            <RefreshCw size={13} />
            <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {loadError && <div className="note bad">{loadError}</div>}

      <div className="stack sm">
        {filtered.map((req) => {
          const isResolved = ['resolved', 'completed', 'closed'].includes(req.status.toLowerCase());
          return (
            <section className="card stack sm" key={req.ticket_id}>
              <div className="between">
                <div>
                  <div className="row wrap" style={{ gap: 8 }}>
                    <b>{req.ticket_no || req.ticket_id}</b>
                    <span className="tag blush">{req.request_type.replace(/_/g, ' ')}</span>
                    {req.account_type && <span className="tag">{req.account_type}</span>}
                  </div>
                  <div className="tiny muted" style={{ marginTop: 4 }}>
                    Requester: <b>{req.requester_name}</b> ({req.requester_email}) · Submitted:{' '}
                    {formatDateTimeShort(req.created_at)}
                  </div>
                </div>
                <StatusPill status={isResolved ? 'resolved' : req.status} />
              </div>

              {req.subject && <div className="small"><b>{req.subject}</b></div>}
              {req.details && <div className="well small">{req.details}</div>}

              {isResolved ? (
                <div className="well small">
                  <div className="row wrap" style={{ gap: 6 }}>
                    <CheckCircle2 size={14} />
                    <b>Resolved</b>
                    {req.resolved_by ? <span>by {req.resolved_by}</span> : null}
                    {req.resolved_at ? (
                      <span className="muted">· {formatDateTimeShort(req.resolved_at)}</span>
                    ) : null}
                  </div>
                  {req.resolution_note && (
                    <div className="tiny muted" style={{ marginTop: 4 }}>
                      Action note: {req.resolution_note}
                    </div>
                  )}
                </div>
              ) : canResolve ? (
                <form
                  className="stack sm"
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleResolve(req);
                  }}
                >
                  <div className="field">
                    <label htmlFor={`gdpr-note-${req.ticket_id}`}>
                      GDPR resolution action note (mandatory, logged to audit trail)
                    </label>
                    <input
                      id={`gdpr-note-${req.ticket_id}`}
                      className="inp"
                      placeholder="e.g. Verified identity, purged personal profile data per GDPR Art. 17, retained statutory ledger..."
                      value={actionNotes[req.ticket_id] ?? ''}
                      onChange={(e) =>
                        setActionNotes((prev) => ({ ...prev, [req.ticket_id]: e.target.value }))
                      }
                      minLength={8}
                      required
                    />
                  </div>
                  <div className="row" style={{ justifyContent: 'flex-end' }}>
                    <button
                      type="submit"
                      className="btn primary sm"
                      disabled={resolvingId === req.ticket_id}
                    >
                      <ShieldAlert size={13} />
                      <span>
                        {resolvingId === req.ticket_id
                          ? 'Resolving...'
                          : 'Resolve GDPR request (audited)'}
                      </span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="tiny muted">
                  Read-only: GDPR resolution requires Support, Operations, Trust &amp; Safety, Founder, or Super Admin role.
                </div>
              )}
            </section>
          );
        })}

        {!loading && filtered.length === 0 && (
          <div className="card small muted">
            No GDPR data-removal or account-closure requests match this filter.
          </div>
        )}
      </div>
    </div>
  );
}

export function BrainsAdminView({
  roles,
  csrfToken,
  notifyBanner,
  notifyError,
}: {
  roles: string[];
  csrfToken?: string;
  notifyBanner: (msg: string) => void;
  notifyError: (msg: string) => void;
}) {
  const [activeTab, setActiveTab] = useState<'brains' | 'gdpr'>('brains');
  const [entityFilter, setEntityFilter] = useState<'all' | 'brand' | 'creator'>('all');
  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');

  const [directory, setDirectory] = useState<BrainDirectoryItem[]>([]);
  const [dirLoading, setDirLoading] = useState(false);
  const [dirError, setDirError] = useState<string | null>(null);

  const [selectedKey, setSelectedKey] = useState<{
    entity_type: 'brand' | 'creator';
    entity_id: string;
  } | null>(null);
  const [detail, setDetail] = useState<BrainEntityDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [starsDeltaInput, setStarsDeltaInput] = useState('15');
  const [starsReasonInput, setStarsReasonInput] = useState('');
  const [adjustingStars, setAdjustingStars] = useState(false);

  const canAdjustStars = roles.some((r) =>
    ['super_admin', 'founder', 'stars_admin', 'operations'].includes(r)
  );

  const loadDirectory = useCallback(async () => {
    setDirLoading(true);
    setDirError(null);
    try {
      const items = await fetchBrainsDirectory(entityFilter, appliedQuery);
      setDirectory(items);
      if (items.length > 0) {
        setSelectedKey((prev) => {
          if (
            prev &&
            items.some(
              (it) => it.entity_type === prev.entity_type && it.entity_id === prev.entity_id
            )
          ) {
            return prev;
          }
          return { entity_type: items[0].entity_type, entity_id: items[0].entity_id };
        });
      } else {
        setSelectedKey(null);
        setDetail(null);
      }
    } catch (err) {
      setDirError(err instanceof Error ? err.message : 'Unable to load scoped entity Brains');
    } finally {
      setDirLoading(false);
    }
  }, [entityFilter, appliedQuery]);

  useEffect(() => {
    if (activeTab === 'brains') {
      loadDirectory();
    }
  }, [activeTab, loadDirectory]);

  const loadDetail = useCallback(
    async (entityType: 'brand' | 'creator', entityId: string) => {
      setDetailLoading(true);
      setDetailError(null);
      try {
        const res = await fetchBrainDetail(entityType, entityId);
        setDetail(res);
      } catch (err) {
        setDetailError(err instanceof Error ? err.message : 'Unable to load entity Brain details');
        setDetail(null);
      } finally {
        setDetailLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (activeTab === 'brains' && selectedKey) {
      loadDetail(selectedKey.entity_type, selectedKey.entity_id);
    }
  }, [activeTab, selectedKey, loadDetail]);

  const summaryStats = useMemo(() => {
    let brands = 0;
    let creators = 0;
    let clicks = 0;
    let brainDwell = 0;
    let perfDwell = 0;
    for (const item of directory) {
      if (item.entity_type === 'brand') brands += 1;
      else creators += 1;
      clicks += item.total_clicks;
      brainDwell += item.brain_dwell_ms;
      perfDwell += item.performance_dwell_ms;
    }
    return { brands, creators, clicks, brainDwell, perfDwell };
  }, [directory]);

  const handleAdjustStars = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || detail.entity_type !== 'creator') return;
    const delta = Math.trunc(Number(starsDeltaInput));
    if (!Number.isFinite(delta) || delta === 0) {
      notifyError('Enter a non-zero whole number for Dyna Stars delta (e.g. 15 or -10).');
      return;
    }
    const cleanReason = starsReasonInput.trim();
    if (cleanReason.length < 8) {
      notifyError('Provide a mandatory adjustment reason (at least 8 characters) for audit logging.');
      return;
    }
    setAdjustingStars(true);
    try {
      await adjustCreatorDynaStars(detail.entity_id, delta, cleanReason, csrfToken);
      setStarsReasonInput('');
      notifyBanner(
        `Applied ${delta > 0 ? `+${delta}` : delta} Dyna Stars adjustment to ${detail.profile.name} (logged to audit trail).`
      );
      await Promise.all([
        loadDetail(detail.entity_type, detail.entity_id),
        loadDirectory(),
      ]);
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Dyna Stars adjustment failed');
    } finally {
      setAdjustingStars(false);
    }
  };

  return (
    <div className="stack">
      <div className="between">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Brand Brain Admin &amp; All Admin</span>
          </span>
          <h2>Scoped Entity Brains, Dyna Stars &amp; Telemetry Console</h2>
          <p className="small muted">
            Inspect individual Brand Brains and Creator Diaries partitioned by entity, review synced public social summaries, uploaded documents, 6-month Dyna Stars ledgers, dwell telemetry, and GDPR account closure requests.
          </p>
        </div>
        <div className="row wrap">
          <nav className="tabs">
            <button
              type="button"
              className={activeTab === 'brains' ? 'on' : ''}
              onClick={() => setActiveTab('brains')}
            >
              All Admin Brains ({directory.length})
            </button>
            <button
              type="button"
              className={activeTab === 'gdpr' ? 'on' : ''}
              onClick={() => setActiveTab('gdpr')}
            >
              GDPR Removal &amp; Closure Queue
            </button>
          </nav>
          {activeTab === 'brains' && (
            <button
              type="button"
              className="btn sm"
              onClick={() => {
                loadDirectory();
                if (selectedKey) loadDetail(selectedKey.entity_type, selectedKey.entity_id);
              }}
              disabled={dirLoading || detailLoading}
            >
              <RefreshCw size={13} />
              <span>Refresh</span>
            </button>
          )}
        </div>
      </div>

      {activeTab === 'gdpr' ? (
        <GdprRequestsPanel
          roles={roles}
          csrfToken={csrfToken}
          notifyBanner={notifyBanner}
          notifyError={notifyError}
        />
      ) : (
        <>
          <div className="grid4">
            <KpiCard
              label="Scoped Brains"
              value={directory.length}
              detail={`${summaryStats.brands} Brand Brains · ${summaryStats.creators} Creator Diaries`}
            />
            <KpiCard
              label="Total Click Counts"
              value={summaryStats.clicks.toLocaleString()}
              detail="Tracked behavioral interactions"
            />
            <KpiCard
              label="Diary / Brain Dwell"
              value={formatDurationMs(summaryStats.brainDwell)}
              detail="Active time in Creator Diary & Brand Brain"
            />
            <KpiCard
              label="Performance Dwell"
              value={formatDurationMs(summaryStats.perfDwell)}
              detail="Active time in Insights & KPIs"
            />
          </div>

          <section className="card">
            <div className="between" style={{ gap: 12, flexWrap: 'wrap' }}>
              <nav className="tabs" aria-label="Filter entity brains">
                <button
                  type="button"
                  className={entityFilter === 'all' ? 'on' : ''}
                  onClick={() => setEntityFilter('all')}
                >
                  All Admin
                </button>
                <button
                  type="button"
                  className={entityFilter === 'brand' ? 'on' : ''}
                  onClick={() => setEntityFilter('brand')}
                >
                  Brand Brains
                </button>
                <button
                  type="button"
                  className={entityFilter === 'creator' ? 'on' : ''}
                  onClick={() => setEntityFilter('creator')}
                >
                  Creator Diaries
                </button>
              </nav>

              <form
                className="row"
                style={{ flex: '1 1 280px', maxWidth: 460 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  setAppliedQuery(searchInput);
                }}
              >
                <input
                  className="inp"
                  placeholder="Search Brand Brain, Creator Diary, name, handle, or email..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
                <button type="submit" className="btn primary sm">
                  <Search size={13} />
                  <span>Search</span>
                </button>
                {appliedQuery && (
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => {
                      setSearchInput('');
                      setAppliedQuery('');
                    }}
                  >
                    Clear
                  </button>
                )}
              </form>
            </div>
          </section>

          {dirError && <div className="note bad">{dirError}</div>}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(280px, 340px) minmax(0, 1fr)',
              gap: 16,
              alignItems: 'start',
            }}
          >
            {/* Left Directory */}
            <section className="card stack sm">
              <div className="between">
                <h3>Entity Directory ({directory.length})</h3>
                {dirLoading && <span className="tiny muted">Loading...</span>}
              </div>

              <div className="stack sm" style={{ maxHeight: 760, overflowY: 'auto' }}>
                {directory.map((item) => {
                  const isSelected =
                    selectedKey?.entity_type === item.entity_type &&
                    selectedKey?.entity_id === item.entity_id;
                  return (
                    <button
                      key={`${item.entity_type}:${item.entity_id}`}
                      type="button"
                      className="well stack sm"
                      style={{
                        textAlign: 'left',
                        cursor: 'pointer',
                        borderColor: isSelected ? 'var(--accent, #2563eb)' : undefined,
                        boxShadow: isSelected ? '0 0 0 1px var(--accent, #2563eb)' : undefined,
                      }}
                      onClick={() =>
                        setSelectedKey({
                          entity_type: item.entity_type,
                          entity_id: item.entity_id,
                        })
                      }
                    >
                      <div className="between" style={{ gap: 6 }}>
                        <span className="row" style={{ gap: 6 }}>
                          {item.entity_type === 'brand' ? (
                            <Building2 size={14} />
                          ) : (
                            <User size={14} />
                          )}
                          <b>{item.brain_label}</b>
                        </span>
                        <span className={`tag ${item.entity_type === 'brand' ? 'sky' : 'peach'}`}>
                          {item.entity_type === 'brand' ? 'Brand' : 'Creator'}
                        </span>
                      </div>
                      <div className="tiny muted">
                        {item.handle ? `${item.handle} · ` : ''}
                        {item.email || item.country || item.entity_id}
                      </div>
                      <div className="row wrap tiny muted" style={{ gap: 8 }}>
                        <span>{item.enrichments_count} links</span>
                        <span>· {item.documents_count} docs</span>
                        <span>· {item.notes_count} notes</span>
                        <span>· {item.total_clicks} clicks</span>
                        {item.entity_type === 'creator' && item.dyna_stars_balance !== null && (
                          <span className="tag" style={{ padding: '1px 6px' }}>
                            ★ {item.dyna_stars_balance}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}

                {!dirLoading && directory.length === 0 && (
                  <div className="small muted">
                    No scoped Brains found for this filter.
                  </div>
                )}
              </div>
            </section>

            {/* Right Full Entity Inspection Panel */}
            <div className="stack">
              {detailLoading && (
                <section className="card small muted">Loading full entity Brain inspection...</section>
              )}
              {detailError && <div className="note bad">{detailError}</div>}

              {!detailLoading && !detail && !detailError && (
                <section className="card small muted">
                  Select a Brand Brain or Creator Diary from the directory to inspect its full operational profile, public enrichments, documents, Dyna Stars ledger, and behavioral telemetry.
                </section>
              )}

              {detail && (
                <>
                  {/* 1. Profile & Operational Overview */}
                  <section className="card stack sm">
                    <div className="between">
                      <div>
                        <div className="row wrap" style={{ gap: 8 }}>
                          <h3>{detail.brain_label}</h3>
                          <span className={`tag ${detail.entity_type === 'brand' ? 'sky' : 'peach'}`}>
                            {detail.entity_type === 'brand' ? 'Brand Brain' : 'Creator Diary'}
                          </span>
                          {detail.profile.status && <StatusPill status={detail.profile.status} />}
                        </div>
                        <div className="tiny muted" style={{ marginTop: 4 }}>
                          Entity ID: <code>{detail.entity_id}</code>
                          {detail.profile.created_at
                            ? ` · Created: ${formatDateTimeShort(detail.profile.created_at)}`
                            : ''}
                        </div>
                      </div>
                    </div>

                    <div className="grid3">
                      <div className="well small">
                        <div className="tiny muted">Name / Handle</div>
                        <b>{detail.profile.name}</b>
                        {detail.profile.handle ? (
                          <div className="tiny muted">{detail.profile.handle}</div>
                        ) : null}
                      </div>
                      <div className="well small">
                        <div className="tiny muted">Contact &amp; Region</div>
                        <div>{detail.profile.email || '—'}</div>
                        <div className="tiny muted">
                          {detail.profile.country || '—'}
                          {detail.profile.languages && detail.profile.languages.length > 0
                            ? ` · ${detail.profile.languages.join(', ')}`
                            : ''}
                        </div>
                      </div>
                      <div className="well small">
                        <div className="tiny muted">Niche / Website</div>
                        <div>{detail.profile.niche || 'General'}</div>
                        {detail.profile.website ? (
                          <a
                            href={detail.profile.website}
                            target="_blank"
                            rel="noreferrer"
                            className="tiny row"
                            style={{ gap: 4 }}
                          >
                            <span>{detail.profile.website}</span>
                            <ExternalLink size={11} />
                          </a>
                        ) : (
                          <span className="tiny muted">No website recorded</span>
                        )}
                      </div>
                    </div>

                    {(detail.profile.positioning || detail.profile.bio) && (
                      <div className="well small stack sm">
                        {detail.profile.positioning && (
                          <div>
                            <div className="tiny muted">Positioning</div>
                            <div>{detail.profile.positioning}</div>
                          </div>
                        )}
                        {detail.profile.bio && (
                          <div>
                            <div className="tiny muted">Operational Overview / Bio</div>
                            <div>{detail.profile.bio}</div>
                          </div>
                        )}
                      </div>
                    )}
                  </section>

                  {/* 2. Synced Public Social Summaries */}
                  <section className="card stack sm">
                    <div className="between">
                      <div className="row" style={{ gap: 8 }}>
                        <Globe size={16} />
                        <h3>
                          Synced Public Social Summaries ({detail.public_link_enrichments.length})
                        </h3>
                      </div>
                      {detail.public_link_enrichments.some((e) => e.url) && (
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() => {
                            for (const enr of detail.public_link_enrichments) {
                              if (enr.url) window.open(enr.url, '_blank', 'noopener,noreferrer');
                            }
                          }}
                        >
                          <ExternalLink size={12} />
                          <span>Open all links</span>
                        </button>
                      )}
                    </div>

                    {detail.public_link_enrichments.length > 0 ? (
                      <div className="grid2">
                        {detail.public_link_enrichments.map((enr) => (
                          <div className="well stack sm" key={enr.id}>
                            <div className="between">
                              <span className="tag sky">{enr.platform}</span>
                              <span className="tiny muted">
                                {enr.fetched_at ? formatDateTimeShort(enr.fetched_at) : enr.status || 'synced'}
                              </span>
                            </div>
                            {enr.url ? (
                              <a
                                href={enr.url}
                                target="_blank"
                                rel="noreferrer"
                                className="small row"
                                style={{ gap: 5, wordBreak: 'break-all' }}
                              >
                                <b>{enr.title || enr.handle || enr.url}</b>
                                <ExternalLink size={12} />
                              </a>
                            ) : (
                              <b className="small">{enr.title || enr.handle || enr.platform}</b>
                            )}
                            <p className="small muted" style={{ margin: 0 }}>
                              {enr.summary || 'Public link synced; summary pending enrichment.'}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="small muted">
                        No public social link enrichments (Website, Instagram, LinkedIn, TikTok, BlueSky) synced yet.
                      </div>
                    )}
                  </section>

                  {/* 3. Uploaded Third-Party Documents & Diary/Brain Notes */}
                  <section className="card stack sm">
                    <div className="row" style={{ gap: 8 }}>
                      <BookOpen size={16} />
                      <h3>
                        Uploaded Third-Party Documents ({detail.documents.length}) &amp;{' '}
                        {detail.entity_type === 'brand' ? 'Brand Brain' : 'Diary'} Notes (
                        {detail.notes.length})
                      </h3>
                    </div>

                    <div className="grid2" style={{ alignItems: 'start' }}>
                      <div className="stack sm">
                        <div className="tiny muted">
                          <b>Third-Party Documents</b>
                        </div>
                        {detail.documents.length > 0 ? (
                          detail.documents.map((doc) => (
                            <div className="well stack sm" key={doc.id}>
                              <div className="between">
                                <span className="row" style={{ gap: 6 }}>
                                  <FileText size={13} />
                                  <b className="small">{doc.title}</b>
                                </span>
                                {doc.doc_type && <span className="tag">{doc.doc_type}</span>}
                              </div>
                              <div className="tiny muted">
                                {doc.file_name ? `${doc.file_name} · ` : ''}
                                {doc.uploaded_at ? formatDateTimeShort(doc.uploaded_at) : 'Uploaded'}
                              </div>
                              {doc.notes && <div className="small">{doc.notes}</div>}
                              {doc.url && (
                                <a
                                  href={doc.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="tiny row"
                                  style={{ gap: 4 }}
                                >
                                  <span>Open document</span>
                                  <ExternalLink size={11} />
                                </a>
                              )}
                            </div>
                          ))
                        ) : (
                          <div className="well small muted">No third-party documents uploaded.</div>
                        )}
                      </div>

                      <div className="stack sm">
                        <div className="tiny muted">
                          <b>{detail.entity_type === 'brand' ? 'Brand Brain' : 'Creator Diary'} Notes</b>
                        </div>
                        {detail.notes.length > 0 ? (
                          detail.notes.map((note) => (
                            <div className="well stack sm" key={note.id}>
                              <div className="between">
                                <b className="small">{note.title || 'Operational note'}</b>
                                {note.kind && <span className="tag">{note.kind}</span>}
                              </div>
                              <div className="small" style={{ whiteSpace: 'pre-wrap' }}>
                                {note.body}
                              </div>
                              <div className="tiny muted">
                                {note.author ? `${note.author} · ` : ''}
                                {formatDateTimeShort(note.updated_at || note.created_at)}
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="well small muted">No Diary / Brain notes recorded yet.</div>
                        )}
                      </div>
                    </div>
                  </section>

                  {/* 4. Dyna Stars Ledger & Admin Adjustment (Creators) */}
                  {detail.entity_type === 'creator' && detail.dyna_stars && (
                    <section className="card stack sm">
                      <div className="between">
                        <div className="row" style={{ gap: 8 }}>
                          <Award size={16} />
                          <h3>Dyna Stars Ledger &amp; Admin Adjustment</h3>
                        </div>
                        <span className="tiny muted">
                          6-month validity per grant · Engagement rewards (no cash conversion rate)
                        </span>
                      </div>

                      <div className="grid3">
                        <KpiCard
                          label="Active Dyna Stars"
                          value={`★ ${detail.dyna_stars.active_balance}`}
                          detail="Current spendable/active balance"
                        />
                        <KpiCard
                          label="Expiring in 30 Days"
                          value={`★ ${detail.dyna_stars.expiring_soon}`}
                          detail="Approaching 6-month expiry"
                        />
                        <KpiCard
                          label="Expired Stars"
                          value={`★ ${detail.dyna_stars.expired_total}`}
                          detail="Auto-expired past 6-month window"
                        />
                      </div>

                      {canAdjustStars ? (
                        <form className="well stack sm" onSubmit={handleAdjustStars}>
                          <div className="row" style={{ gap: 6 }}>
                            <Sparkles size={14} />
                            <b className="small">Authorized Manual Dyna Stars Adjustment</b>
                          </div>
                          <div className="grid2">
                            <div className="field">
                              <label htmlFor="ds-delta">
                                Stars delta (positive to grant, negative to deduct)
                              </label>
                              <input
                                id="ds-delta"
                                type="number"
                                step={1}
                                className="inp"
                                value={starsDeltaInput}
                                onChange={(e) => setStarsDeltaInput(e.target.value)}
                                required
                              />
                            </div>
                            <div className="field">
                              <label htmlFor="ds-reason">
                                Mandatory audit reason (logged to immutable audit trail)
                              </label>
                              <input
                                id="ds-reason"
                                className="inp"
                                placeholder="e.g. Manual challenge completion correction verified by Ops"
                                value={starsReasonInput}
                                onChange={(e) => setStarsReasonInput(e.target.value)}
                                minLength={8}
                                required
                              />
                            </div>
                          </div>
                          <div className="row" style={{ justifyContent: 'flex-end' }}>
                            <button
                              type="submit"
                              className="btn primary sm"
                              disabled={adjustingStars}
                            >
                              {adjustingStars ? 'Applying...' : 'Apply adjustment & log audit'}
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="well tiny muted">
                          Read-only Dyna Stars view: manual adjustments require Super Admin, Founder, Stars Admin, or Operations role.
                        </div>
                      )}

                      <div className="tbl-wrap">
                        <table className="tbl">
                          <thead>
                            <tr>
                              <th>Source</th>
                              <th>Label / Reason</th>
                              <th>Delta</th>
                              <th>Earned At</th>
                              <th>Expires At (6m)</th>
                              <th>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {detail.dyna_stars.ledger.map((entry) => (
                              <tr key={entry.id}>
                                <td>
                                  <span className="tag">{entry.source_type}</span>
                                </td>
                                <td className="small">
                                  <b>{entry.label}</b>
                                  {entry.reason && entry.reason !== entry.label ? (
                                    <div className="tiny muted">{entry.reason}</div>
                                  ) : null}
                                </td>
                                <td className="num">
                                  <b>
                                    {entry.stars_delta > 0
                                      ? `+${entry.stars_delta}`
                                      : entry.stars_delta}
                                  </b>
                                </td>
                                <td className="tiny muted">
                                  {formatDateTimeShort(entry.earned_at || entry.created_at)}
                                </td>
                                <td className="tiny muted">
                                  {formatDateTimeShort(entry.expires_at)}
                                </td>
                                <td>
                                  <span
                                    className={`tag ${
                                      entry.status.toLowerCase() === 'expired' ? 'blush' : 'sky'
                                    }`}
                                  >
                                    {entry.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                            {detail.dyna_stars.ledger.length === 0 && (
                              <tr>
                                <td colSpan={6} className="small muted">
                                  No Dyna Stars ledger entries recorded for this creator yet.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  )}

                  {/* 5. Behavioral & Dwell-Time Telemetry Metrics */}
                  <section className="card stack sm">
                    <div className="row" style={{ gap: 8 }}>
                      <Activity size={16} />
                      <h3>Behavioral &amp; Dwell-Time Telemetry Metrics</h3>
                    </div>

                    <div className="grid3">
                      <div className="well stack sm">
                        <div className="row tiny muted" style={{ gap: 6 }}>
                          <MousePointerClick size={13} />
                          <span>Total Click Counts</span>
                        </div>
                        <b style={{ fontSize: 20 }}>
                          {detail.telemetry.total_clicks.toLocaleString()}
                        </b>
                        <span className="tiny muted">
                          {detail.telemetry.total_events} total events logged
                        </span>
                      </div>

                      <div className="well stack sm">
                        <div className="row tiny muted" style={{ gap: 6 }}>
                          <Clock size={13} />
                          <span>
                            Time Spent in{' '}
                            {detail.entity_type === 'brand' ? 'Brand Brain' : 'Creator Diary'}
                          </span>
                        </div>
                        <b style={{ fontSize: 20 }}>
                          {formatDurationMs(detail.telemetry.diary_or_brain_dwell_ms)}
                        </b>
                        <span className="tiny muted">Active tab dwell duration</span>
                      </div>

                      <div className="well stack sm">
                        <div className="row tiny muted" style={{ gap: 6 }}>
                          <Activity size={13} />
                          <span>Time Measuring Performance</span>
                        </div>
                        <b style={{ fontSize: 20 }}>
                          {formatDurationMs(detail.telemetry.performance_dwell_ms)}
                        </b>
                        <span className="tiny muted">Insights &amp; KPIs active dwell</span>
                      </div>
                    </div>

                    <div className="tbl-wrap">
                      <table className="tbl">
                        <thead>
                          <tr>
                            <th>Event</th>
                            <th>Route</th>
                            <th>Target Element</th>
                            <th>Duration</th>
                            <th>Timestamp</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.telemetry.recent_events.map((ev) => (
                            <tr key={ev.id}>
                              <td className="small">
                                <b>{ev.event_name}</b>
                              </td>
                              <td className="tiny muted">
                                <code>{ev.route || '—'}</code>
                              </td>
                              <td className="tiny muted">{ev.target_element || '—'}</td>
                              <td className="tiny num">
                                {ev.duration_ms ? formatDurationMs(ev.duration_ms) : '—'}
                              </td>
                              <td className="tiny muted">{formatDateTimeShort(ev.timestamp)}</td>
                            </tr>
                          ))}
                          {detail.telemetry.recent_events.length === 0 && (
                            <tr>
                              <td colSpan={5} className="small muted">
                                No recent behavioral telemetry events recorded for this entity yet.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
