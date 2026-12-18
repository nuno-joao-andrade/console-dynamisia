import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CanopyIcon } from './CanopyIcons';
import { formatUserDate } from '../lib/format';

export interface CanopyDateRangePickerProps {
  fromDate: string;
  toDate: string;
  period: '30d' | '90d' | 'all' | 'custom';
  onApply: (next: { from: string; to: string; period: '30d' | '90d' | 'all' | 'custom' }) => void;
  label?: string;
  fromLabel?: string;
  toLabel?: string;
}

const WEEKDAYS_MON = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseIsoDate(iso: string): Date | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function addDaysIso(base: Date, delta: number): string {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + delta);
  return toIsoDate(d);
}

export const CanopyDateRangePicker: React.FC<CanopyDateRangePickerProps> = ({
  fromDate,
  toDate,
  period,
  onApply,
  label = 'Date range',
  fromLabel = 'From',
  toLabel = 'To',
}) => {
  const [open, setOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(fromDate);
  const [draftTo, setDraftTo] = useState(toDate);
  const [isMobile, setIsMobile] = useState(false);
  const [roleAttr, setRoleAttr] = useState<string>('brand');
  const [desktopPos, setDesktopPos] = useState<{ top: number; left: number; maxHeight: number }>({
    top: 80,
    left: 16,
    maxHeight: 520,
  });
  const [viewMonth, setViewMonth] = useState<Date>(() => {
    const parsed = parseIsoDate(toDate || fromDate);
    const now = parsed ?? new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const computePosition = useCallback(() => {
    if (typeof window === 'undefined') return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const mobile = vw <= 640;
    setIsMobile(mobile);
    if (mobile || !triggerRef.current) return;

    const rect = triggerRef.current.getBoundingClientRect();
    const popW = Math.min(336, vw - 24);
    const estH = 440;
    const margin = 12;

    // Prefer opening DOWNWARD below trigger; clamp safely inside viewport
    let left = rect.right - popW;
    if (left < margin) left = Math.max(margin, rect.left);
    if (left + popW > vw - margin) left = Math.max(margin, vw - popW - margin);

    const spaceBelow = vh - rect.bottom - margin;
    const spaceAbove = rect.top - margin;

    let top = rect.bottom + 8;
    let maxHeight = Math.max(260, spaceBelow - 8);

    if (spaceBelow < estH && spaceAbove > spaceBelow && spaceAbove >= 320) {
      maxHeight = Math.min(estH, spaceAbove - 8);
      top = Math.max(margin, rect.top - maxHeight - 8);
    } else if (top + estH > vh - margin) {
      top = Math.max(margin, vh - Math.min(estH, vh - margin * 2) - margin);
      maxHeight = vh - top - margin;
    }

    setDesktopPos({ top, left, maxHeight });
  }, []);

  useEffect(() => {
    if (!open) return;
    setDraftFrom(fromDate);
    setDraftTo(toDate);
    const parsed = parseIsoDate(toDate || fromDate);
    if (parsed) {
      setViewMonth(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
    }
    const shell = triggerRef.current?.closest('.shellA');
    setRoleAttr(shell?.getAttribute('data-role') || 'brand');
    computePosition();
  }, [open, fromDate, toDate, computePosition]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onReposition = () => computePosition();

    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [open, computePosition]);

  const todayIso = useMemo(() => toIsoDate(new Date()), []);

  const calendarCells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();
    const cells: Array<{ iso: string; day: number; outside: boolean }> = [];

    for (let i = startOffset - 1; i >= 0; i -= 1) {
      const d = new Date(year, month - 1, prevMonthDays - i);
      cells.push({ iso: toIsoDate(d), day: d.getDate(), outside: true });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const d = new Date(year, month, day);
      cells.push({ iso: toIsoDate(d), day, outside: false });
    }
    const remainder = cells.length % 7;
    if (remainder > 0) {
      for (let i = 1; i <= 7 - remainder; i += 1) {
        const d = new Date(year, month + 1, i);
        cells.push({ iso: toIsoDate(d), day: d.getDate(), outside: true });
      }
    }
    return cells;
  }, [viewMonth]);

  const monthHeading = useMemo(() => {
    try {
      return new Intl.DateTimeFormat(undefined, {
        month: 'long',
        year: 'numeric',
      }).format(viewMonth);
    } catch {
      return `${viewMonth.getFullYear()}-${String(viewMonth.getMonth() + 1).padStart(2, '0')}`;
    }
  }, [viewMonth]);

  const handleDayClick = (iso: string) => {
    if (!draftFrom || (draftFrom && draftTo)) {
      setDraftFrom(iso);
      setDraftTo('');
      return;
    }
    if (iso < draftFrom) {
      setDraftTo(draftFrom);
      setDraftFrom(iso);
    } else {
      setDraftTo(iso);
    }
  };

  const applyPreset = (preset: '7d' | '30d' | '90d' | 'month' | 'all') => {
    const now = new Date();
    if (preset === 'all') {
      setDraftFrom('');
      setDraftTo('');
      onApply({ from: '', to: '', period: 'all' });
      setOpen(false);
      return;
    }
    if (preset === '30d') {
      const f = addDaysIso(now, -30);
      const t = toIsoDate(now);
      setDraftFrom(f);
      setDraftTo(t);
      onApply({ from: f, to: t, period: '30d' });
      setOpen(false);
      return;
    }
    if (preset === '90d') {
      const f = addDaysIso(now, -90);
      const t = toIsoDate(now);
      setDraftFrom(f);
      setDraftTo(t);
      onApply({ from: f, to: t, period: '90d' });
      setOpen(false);
      return;
    }
    if (preset === '7d') {
      const f = addDaysIso(now, -7);
      const t = toIsoDate(now);
      setDraftFrom(f);
      setDraftTo(t);
      onApply({ from: f, to: t, period: 'custom' });
      setOpen(false);
      return;
    }
    const f = toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1));
    const t = toIsoDate(now);
    setDraftFrom(f);
    setDraftTo(t);
    onApply({ from: f, to: t, period: 'custom' });
    setOpen(false);
  };

  const summaryText = useMemo(() => {
    if (period === 'all' && !fromDate && !toDate) return 'All time';
    if (fromDate && toDate) return `${formatUserDate(fromDate)} – ${formatUserDate(toDate)}`;
    if (fromDate) return `From ${formatUserDate(fromDate)}`;
    if (toDate) return `Until ${formatUserDate(toDate)}`;
    return label;
  }, [period, fromDate, toDate, label]);

  const portalContent = open && typeof document !== 'undefined' ? (
    <div className="drp-portal-root" data-role={roleAttr}>
      <div className="drp-backdrop" aria-hidden="true" onClick={() => setOpen(false)} />
      <div
        ref={popoverRef}
        className={`drp-popover ${isMobile ? 'drp-mobile-sheet' : 'drp-desktop-pop'}`}
        role="dialog"
        aria-modal={isMobile ? 'true' : undefined}
        aria-label={label}
        style={
          isMobile
            ? undefined
            : {
                top: `${desktopPos.top}px`,
                left: `${desktopPos.left}px`,
                maxHeight: `${desktopPos.maxHeight}px`,
              }
        }
      >
        <div className="drp-presets">
          <button type="button" className="drp-preset" onClick={() => applyPreset('7d')}>
            7d
          </button>
          <button
            type="button"
            className={`drp-preset ${period === '30d' ? 'on' : ''}`}
            onClick={() => applyPreset('30d')}
          >
            30d
          </button>
          <button
            type="button"
            className={`drp-preset ${period === '90d' ? 'on' : ''}`}
            onClick={() => applyPreset('90d')}
          >
            90d
          </button>
          <button type="button" className="drp-preset" onClick={() => applyPreset('month')}>
            This month
          </button>
          <button
            type="button"
            className={`drp-preset ${period === 'all' ? 'on' : ''}`}
            onClick={() => applyPreset('all')}
          >
            All time
          </button>
        </div>

        <div className="drp-head">
          <button
            type="button"
            className="drp-nav-btn"
            aria-label="Previous month"
            onClick={() =>
              setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))
            }
          >
            ‹
          </button>
          <strong className="drp-month">{monthHeading}</strong>
          <button
            type="button"
            className="drp-nav-btn"
            aria-label="Next month"
            onClick={() =>
              setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))
            }
          >
            ›
          </button>
        </div>

        <div className="drp-dow">
          {WEEKDAYS_MON.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>

        <div className="drp-grid">
          {calendarCells.map((cell) => {
            const isStart = Boolean(draftFrom && cell.iso === draftFrom);
            const isEnd = Boolean(draftTo && cell.iso === draftTo);
            const inRange = Boolean(
              draftFrom && draftTo && cell.iso > draftFrom && cell.iso < draftTo
            );
            const isToday = cell.iso === todayIso;
            return (
              <button
                type="button"
                key={cell.iso}
                className={[
                  'drp-day',
                  cell.outside ? 'out' : '',
                  isToday ? 'today' : '',
                  inRange ? 'in-range' : '',
                  isStart || isEnd ? 'edge' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => handleDayClick(cell.iso)}
              >
                {cell.day}
              </button>
            );
          })}
        </div>

        <div className="drp-summary">
          <div className="drp-pill">
            <span className="tiny muted">{fromLabel}</span>
            <strong>{draftFrom ? formatUserDate(draftFrom) : '—'}</strong>
          </div>
          <div className="drp-pill">
            <span className="tiny muted">{toLabel}</span>
            <strong>{draftTo ? formatUserDate(draftTo) : '—'}</strong>
          </div>
        </div>

        <div className="drp-foot">
          <button
            type="button"
            className="btn ghost sm"
            onClick={() => {
              setDraftFrom('');
              setDraftTo('');
              onApply({ from: '', to: '', period: 'all' });
              setOpen(false);
            }}
          >
            Clear
          </button>
          <div className="row" style={{ gap: 6 }}>
            <button type="button" className="btn sm" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn primary sm"
              onClick={() => {
                const finalFrom = draftFrom;
                const finalTo = draftTo || draftFrom;
                onApply({
                  from: finalFrom,
                  to: finalTo,
                  period: finalFrom ? 'custom' : 'all',
                });
                setOpen(false);
              }}
            >
              Apply
            </button>
          </div>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <div className="drp-wrap">
      <button
        ref={triggerRef}
        type="button"
        className={`drp-trigger ${open ? 'on' : ''}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
      >
        <CanopyIcon name="cal" size={15} />
        <span className="drp-trigger-txt">{summaryText}</span>
      </button>
      {portalContent ? createPortal(portalContent, document.body) : null}
    </div>
  );
};
