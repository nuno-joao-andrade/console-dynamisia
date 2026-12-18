import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  DonutChart,
  FunnelChart,
  GaugeChart,
  KpiCard,
  LineChart,
  StatusPill,
} from '@shared/ui/CanopyPrimitives';
import {
  MetricGroupSummary,
  MetricGroupsPayload,
  fetchMetricGroups,
  fetchMetricSeries,
} from './generated/admin-api/client';
import { RagPill } from './boShared';

export function MetricGroupCardsGrid({
  groups,
  sortAlertsFirst = false,
  onSelectGroup,
}: {
  groups: MetricGroupSummary[];
  sortAlertsFirst?: boolean;
  onSelectGroup: (groupNumber: number) => void;
}) {
  const ordered = useMemo(() => {
    if (!sortAlertsFirst) return groups;
    const rank = (rag: string) => (rag === 'red' ? 0 : rag === 'amber' ? 1 : rag === 'green' ? 2 : 3);
    return [...groups].sort((a, b) => rank(a.rag_status) - rank(b.rag_status) || a.group_number - b.group_number);
  }, [groups, sortAlertsFirst]);

  return (
    <div className="grid3">
      {ordered.map((g) => (
        <button
          key={g.metric_group}
          type="button"
          className="group-card"
          style={{ borderLeftColor: g.hex_colour }}
          onClick={() => onSelectGroup(g.group_number)}
        >
          <div className="between" style={{ width: '100%' }}>
            <span
              className="tag"
              style={{
                background: `${g.hex_colour}20`,
                color: g.hex_colour,
                borderColor: `${g.hex_colour}55`,
                fontWeight: 700,
              }}
            >
              Group {g.group_number} · {g.short_title}
            </span>
            <RagPill status={g.rag_status} />
          </div>
          <div style={{ fontWeight: 650, fontSize: 15, color: 'var(--ink)' }}>{g.question}</div>
          <div className="grid2" style={{ width: '100%', gap: 8 }}>
            {g.headlines.slice(0, 2).map((h) => (
              <div key={h.label} className="well" style={{ padding: '8px 10px' }}>
                <div className="tiny muted">{h.label}</div>
                <div className="num" style={{ fontWeight: 700, fontSize: 16 }}>
                  {h.value}
                </div>
              </div>
            ))}
          </div>
          <div className="between tiny muted" style={{ width: '100%' }}>
            <span>
              <b>{g.metric_count}</b> metrics ({g.live_count} live)
            </span>
            <span>
              {g.today_count} Today · {g.sub_groups.length} sub-groups
            </span>
          </div>
        </button>
      ))}
    </div>
  );
}

export function AnalyticsGroupsView({
  initialGroupNumber,
  initialSearch,
  contentResults,
  onNavigate,
  onNotifyError,
}: {
  initialGroupNumber: number | null;
  initialSearch: string;
  contentResults: {
    total_result_versions: number;
    items?: Array<{
      workspace_name: string;
      campaign_title: string;
      platform: string;
      placement: string;
      as_of_date: string;
      views: number | null;
      likes: number | null;
      impressions: number | null;
      spend_minor: number | null;
      currency: string | null;
    }>;
  } | null;
  onNavigate: (hash: string) => void;
  onNotifyError: (msg: string) => void;
}) {
  const [payload, setPayload] = useState<MetricGroupsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedGroupNum, setSelectedGroupNum] = useState<number | null>(initialGroupNumber);
  const [selectedSubGroup, setSelectedSubGroup] = useState<string>('');
  const [northStarOnly, setNorthStarOnly] = useState(false);
  const [todayOnly, setTodayOnly] = useState(false);
  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [series, setSeries] = useState<{
    catalogue_id: string;
    name: string;
    unit: string;
    points: Array<{ date: string; value: number | null; sample_size: number; small_sample: boolean }>;
  } | null>(null);

  useEffect(() => {
    setSelectedGroupNum(initialGroupNumber);
    setSelectedSubGroup('');
  }, [initialGroupNumber]);

  useEffect(() => {
    setLoading(true);
    fetchMetricGroups()
      .then((res) => setPayload(res))
      .catch((err) => onNotifyError(err instanceof Error ? err.message : 'Failed to load metric groups'))
      .finally(() => setLoading(false));
  }, [onNotifyError]);

  const groups = payload?.groups ?? [];
  const activeGroup = selectedGroupNum ? groups.find((g) => g.group_number === selectedGroupNum) ?? null : null;

  const handleSelectGroup = (gnum: number | null) => {
    setSelectedGroupNum(gnum);
    setSelectedSubGroup('');
    setSeries(null);
    onNavigate(gnum ? `#/admin/analytics?group=${gnum}` : '#/admin/analytics');
  };

  const handleInspectMetric = async (metricKey: string) => {
    try {
      const s = await fetchMetricSeries(metricKey);
      setSeries(s);
    } catch (err) {
      onNotifyError(err instanceof Error ? err.message : 'Failed to query metric series');
    }
  };

  const allMetrics = useMemo(() => groups.flatMap((g) => g.metrics), [groups]);

  const visibleMetrics = useMemo(() => {
    const source = activeGroup ? activeGroup.metrics : allMetrics;
    const q = searchTerm.trim().toLowerCase();
    return source.filter((m) => {
      if (selectedSubGroup && m.sub_group !== selectedSubGroup) return false;
      if (northStarOnly && !m.is_north_star) return false;
      if (todayOnly && !m.daily_review_group) return false;
      if (!q) return true;
      return `${m.catalogue_id} ${m.metric_key} ${m.name} ${m.sub_group} ${m.metric_group}`.toLowerCase().includes(q);
    });
  }, [activeGroup, allMetrics, selectedSubGroup, northStarOnly, todayOnly, searchTerm]);

  if (loading && !payload) {
    return <div className="card">Loading 530-metric catalogue across 11 colour-coded groups...</div>;
  }

  return (
    <div className="stack">
      <div className="between">
        <div>
          <span className="eyebrow">
            <i />
            <span>Back Office · Analytics · B.6.5 (530 Metrics · 11 Groups)</span>
          </span>
          <h2>
            {activeGroup
              ? `Group ${activeGroup.group_number}: ${activeGroup.short_title}`
              : 'Analytics Explorer · 11 Colour-Coded Metric Groups'}
          </h2>
          <p className="small muted">
            {activeGroup
              ? activeGroup.question
              : 'Each group answers one operational question in a dedicated colour palette with visual charts, sub-group chips, and live PostgreSQL v_kpi_* views.'}
          </p>
        </div>
        {activeGroup ? (
          <button type="button" className="btn sm" onClick={() => handleSelectGroup(null)}>
            All 11 metric groups
          </button>
        ) : null}
      </div>

      {!activeGroup ? (
        <>
          <div className="grid4">
            <KpiCard label="Visible catalogue" value={payload?.total_metrics ?? 0} detail="Role-scoped across 530 metrics" />
            <KpiCard label="Colour-coded groups" value={groups.length} detail="Groups 1 to 11 (B.6.5)" />
            <KpiCard
              label="Live in pilot"
              value={allMetrics.filter((m) => m.status === 'live').length}
              detail="Backed by v_kpi_* SQL views"
            />
            <KpiCard
              label="Logged content results"
              value={contentResults?.total_result_versions ?? 0}
              detail="7d & 30d checkpoints"
            />
          </div>

          <MetricGroupCardsGrid groups={groups} onSelectGroup={(num) => handleSelectGroup(num)} />

          <section className="card stack sm">
            <div className="between">
              <h3>Search across all {payload?.total_metrics ?? 0} metrics</h3>
              <div className="row wrap">
                <input
                  className="inp"
                  style={{ width: 260 }}
                  placeholder="Search M-001..M-530, name, sub-group..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                <label className="row small">
                  <input
                    type="checkbox"
                    checked={todayOnly}
                    onChange={(e) => setTodayOnly(e.target.checked)}
                  />
                  <span>Today only</span>
                </label>
                <label className="row small">
                  <input
                    type="checkbox"
                    checked={northStarOnly}
                    onChange={(e) => setNorthStarOnly(e.target.checked)}
                  />
                  <span>North-Star</span>
                </label>
              </div>
            </div>
            {searchTerm.trim() || todayOnly || northStarOnly ? (
              <div className="tbl-wrap">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Metric</th>
                      <th>Group &amp; Sub-group</th>
                      <th>Chart</th>
                      <th>Target</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleMetrics.slice(0, 120).map((m) => (
                      <tr
                        key={m.metric_key}
                        style={{ cursor: 'pointer' }}
                        onClick={() => handleInspectMetric(m.metric_key)}
                      >
                        <td className="num">
                          <b>{m.catalogue_id}</b>
                        </td>
                        <td className="small">
                          <b>{m.name}</b>
                          <div className="tiny muted">
                            <code>{m.metric_key}</code>
                          </div>
                        </td>
                        <td className="small">
                          <b>{m.metric_group}</b>
                          <div className="tiny muted">{m.sub_group}</div>
                        </td>
                        <td className="tiny muted">{m.chart_type}</td>
                        <td className="tiny">{m.target_label ?? 'Monitor'}</td>
                        <td>
                          <StatusPill status={m.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="small muted">
                Select any of the 11 group cards above to open its colour-coded dashboard and charts, or type a metric ID (e.g. M-511) to search across the full 530-metric registry.
              </p>
            )}
          </section>
        </>
      ) : (
        <>
          <div
            className="card stack sm"
            style={{ borderLeft: `6px solid ${activeGroup.hex_colour}` }}
          >
            <div className="between">
              <div className="row wrap">
                <span
                  className="tag"
                  style={{
                    background: `${activeGroup.hex_colour}20`,
                    color: activeGroup.hex_colour,
                    borderColor: `${activeGroup.hex_colour}55`,
                    fontWeight: 700,
                  }}
                >
                  {activeGroup.group_colour}
                </span>
                <span className="tag">{activeGroup.metric_count} metrics</span>
                <span className="tag sky">{activeGroup.live_count} live</span>
                <span className="tag">{activeGroup.today_count} Today</span>
              </div>
              <RagPill status={activeGroup.rag_status} />
            </div>

            <div className="grid4">
              {activeGroup.headlines.map((h) => (
                <KpiCard key={h.label} label={h.label} value={h.value} detail={h.detail} />
              ))}
            </div>
          </div>

          <div className="grid2">
            {activeGroup.charts.bar && (
              <section className="card">
                <BarChart
                  title={activeGroup.charts.bar.title}
                  items={activeGroup.charts.bar.items}
                  colour={activeGroup.hex_colour}
                />
              </section>
            )}
            {activeGroup.charts.line && (
              <section className="card">
                <LineChart
                  title={activeGroup.charts.line.title}
                  points={activeGroup.charts.line.points}
                  colour={activeGroup.hex_colour}
                  target={activeGroup.charts.line.target}
                  targetLabel={activeGroup.charts.line.target_label}
                  unit={activeGroup.charts.line.unit}
                />
              </section>
            )}
            {activeGroup.charts.donut && (
              <section className="card">
                <DonutChart
                  title={activeGroup.charts.donut.title}
                  slices={activeGroup.charts.donut.slices}
                />
              </section>
            )}
            {activeGroup.charts.gauge && (
              <section className="card">
                <GaugeChart
                  title={activeGroup.charts.gauge.title}
                  value={activeGroup.charts.gauge.value}
                  max={activeGroup.charts.gauge.max ?? 100}
                  colour={activeGroup.hex_colour}
                  display={activeGroup.charts.gauge.display}
                />
              </section>
            )}
            {activeGroup.charts.funnel && (
              <section className="card">
                <FunnelChart
                  title={activeGroup.charts.funnel.title}
                  steps={activeGroup.charts.funnel.steps}
                  colour={activeGroup.hex_colour}
                />
              </section>
            )}
          </div>

          <section className="card stack sm">
            <div className="between">
              <h3>Sub-groups &amp; Metric Registry ({visibleMetrics.length})</h3>
              <div className="row wrap">
                <input
                  className="inp"
                  style={{ width: 220 }}
                  placeholder="Filter metrics in group..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                <label className="row small">
                  <input
                    type="checkbox"
                    checked={todayOnly}
                    onChange={(e) => setTodayOnly(e.target.checked)}
                  />
                  <span>Today ({activeGroup.today_count})</span>
                </label>
                <label className="row small">
                  <input
                    type="checkbox"
                    checked={northStarOnly}
                    onChange={(e) => setNorthStarOnly(e.target.checked)}
                  />
                  <span>North-Star</span>
                </label>
              </div>
            </div>

            <div className="row wrap">
              <button
                type="button"
                className={`btn sm ${selectedSubGroup === '' ? 'primary' : ''}`}
                onClick={() => setSelectedSubGroup('')}
              >
                All sub-groups ({activeGroup.metric_count})
              </button>
              {activeGroup.sub_groups.map((sg) => (
                <button
                  key={sg.name}
                  type="button"
                  className={`btn sm ${selectedSubGroup === sg.name ? 'primary' : ''}`}
                  style={
                    selectedSubGroup === sg.name
                      ? { background: activeGroup.hex_colour, borderColor: activeGroup.hex_colour, color: '#fff' }
                      : undefined
                  }
                  onClick={() => setSelectedSubGroup(sg.name)}
                >
                  {sg.name} ({sg.count})
                </button>
              ))}
            </div>

            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Metric</th>
                    <th>Sub-group</th>
                    <th>Chart type</th>
                    <th>Value</th>
                    <th>Target</th>
                    <th>RAG</th>
                    <th>Audience</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleMetrics.map((m) => (
                    <tr
                      key={m.metric_key}
                      style={{ cursor: 'pointer' }}
                      onClick={() => handleInspectMetric(m.metric_key)}
                    >
                      <td className="num">
                        <b>{m.catalogue_id}</b>
                      </td>
                      <td className="small">
                        <b>{m.name}</b>
                        <div className="tiny muted">
                          <code>{m.metric_key}</code>
                          {m.small_sample ? ' · small sample' : ''}
                          {m.is_north_star ? ' · North-Star' : ''}
                        </div>
                      </td>
                      <td className="tiny">{m.sub_group}</td>
                      <td className="tiny muted">{m.chart_type}</td>
                      <td className="num small">{m.value !== null && m.value !== undefined ? m.value : '-'}</td>
                      <td className="tiny muted">{m.target_label ?? 'Monitor'}</td>
                      <td>
                        <RagPill status={m.rag_status} />
                      </td>
                      <td className="tiny">
                        {m.customer_audience !== 'staff_only' ? (
                          <span className="tag sky">Also shown to {m.customer_audience}</span>
                        ) : (
                          <span className="muted">Staff only</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {series && (
        <section className="bo-drawer">
          <div className="between">
            <h4>
              {series.catalogue_id} · {series.name} ({series.unit})
            </h4>
            <button type="button" className="btn sm" onClick={() => setSeries(null)}>
              Close series
            </button>
          </div>
          {series.points.length > 0 ? (
            <LineChart
              title={`Live v_kpi series · ${series.catalogue_id}`}
              points={series.points.map((pt) => ({ label: pt.date, value: pt.value ?? 0 }))}
              colour={activeGroup?.hex_colour ?? '#2F6FED'}
            />
          ) : (
            <p className="small muted">Zero rows returned from SQL view yet.</p>
          )}
        </section>
      )}
    </div>
  );
}
