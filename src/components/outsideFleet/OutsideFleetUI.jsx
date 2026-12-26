import React, { useState } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { money, formatPeriodLabel, computePeriodRange, todayIST } from './outsideFleetMath';

export const CarIcon = ({ size = 20 }) => (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="m3 11 2.1-5A2 2 0 0 1 7 5h10a2 2 0 0 1 1.9 1L21 11m-18 0h18a1 1 0 0 1 1 1v5h-2v2h-3v-2H7v2H4v-2H2v-5a1 1 0 0 1 1-1Z" />
        <path d="M5 14h2m10 0h2" />
    </svg>
);

export const Chip = ({ tone = 'neutral', children }) => (
    <span className={`of-chip ${tone}`}>{children}</span>
);

export const MoneyText = ({ paise, tone = '' }) => (
    <span className={`money ${paise === 0 ? 'of-muted' : tone ? `of-${tone}` : ''}`}>
        {money(paise)}
    </span>
);

export const BalanceText = ({ paise }) => (
    <span className={`balance ${paise > 0 ? 'of-red' : paise < 0 ? 'of-green' : 'of-muted'}`}>
        {money(Math.abs(paise))}{paise ? ` ${paise > 0 ? 'Cr' : 'Dr'}` : ''}
    </span>
);

export const KpiCard = ({ label, value, hint, tone = '', symbol = '▤' }) => (
    <div className={`of-kpi ${tone}`}>
        <div className={`of-square ${tone}`}>{symbol}</div>
        <div>
            <div className="label">{label}</div>
            <div className="value of-num">{value}</div>
            <div className="hint">{hint}</div>
        </div>
    </div>
);

export const PeriodControl = ({ tab, periodState, onMonthChange, onShiftMonth, onOpenRange }) => {
    if (tab === 'daily') {
        return (
            <div className="of-period" style={{ marginLeft: 'auto' }}>
                <button type="button" className="of-btn icononly" onClick={() => onShiftMonth(-1)} aria-label="Previous month">
                    <ChevronLeft size={16} />
                </button>
                <input
                    type="month"
                    aria-label="Selected month"
                    value={periodState.month}
                    onChange={(e) => onMonthChange(e.target.value)}
                />
                <button type="button" className="of-btn icononly" onClick={() => onShiftMonth(1)} aria-label="Next month">
                    <ChevronRight size={16} />
                </button>
            </div>
        );
    }

    const label = formatPeriodLabel(tab, periodState);
    const isMonthSpan = !periodState.span || periodState.span === 'month';
    return (
        <div className="of-period" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="of-btn outline sm" onClick={onOpenRange}>
                {label} ▾
            </button>
            {isMonthSpan && (
                <>
                    <button type="button" className="of-btn icononly sm" onClick={() => onShiftMonth(-1)} aria-label="Previous month">
                        <ChevronLeft size={15} />
                    </button>
                    <button type="button" className="of-btn icononly sm" onClick={() => onShiftMonth(1)} aria-label="Next month">
                        <ChevronRight size={15} />
                    </button>
                </>
            )}
        </div>
    );
};

export const ModalShell = ({
    title,
    wide = false,
    error = '',
    onClose,
    submitLabel = '',
    submitting = false,
    onSubmit,
    children,
    footerExtra = null
}) => (
    <div className="of-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div className={`of-modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true">
            <div className="of-modal-hd">
                <h2>{title}</h2>
                <button type="button" className="of-btn icononly ghost" onClick={onClose} aria-label="Close">
                    <X size={18} />
                </button>
            </div>
            {onSubmit ? (
                <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
                    <div className="of-modal-body">{children}</div>
                    <div className="of-modal-foot">
                        {error && <span className="error-text" role="alert">{error}</span>}
                        {footerExtra}
                        <button type="button" className="of-btn ghost" onClick={onClose} disabled={submitting}>
                            Cancel
                        </button>
                        <button type="submit" className="of-btn primary" disabled={submitting}>
                            {submitting ? 'Saving…' : submitLabel}
                        </button>
                    </div>
                </form>
            ) : (
                <>
                    <div className="of-modal-body">{children}</div>
                    <div className="of-modal-foot">
                        {footerExtra}
                        <button type="button" className="of-btn ghost" onClick={onClose}>Close</button>
                    </div>
                </>
            )}
        </div>
    </div>
);

export const PeriodModal = ({ periodState, onApply, onClose }) => {
    const [span, setSpan] = useState(periodState.span || 'month');
    const [month, setMonth] = useState(periodState.month || todayIST().slice(0, 7));
    const [day, setDay] = useState(periodState.day || todayIST());
    const [initStart, initEnd] = computePeriodRange('ledger', periodState);
    const [from, setFrom] = useState(periodState.from || initStart);
    const [to, setTo] = useState(periodState.to || initEnd);
    const [err, setErr] = useState('');

    const handleSubmit = (e) => {
        e.preventDefault();
        if (span === 'custom' && from > to) {
            setErr('End date must follow start date.');
            return;
        }
        onApply({
            span,
            month: span === 'day' ? day.slice(0, 7) : span === 'custom' ? to.slice(0, 7) : month,
            day,
            from,
            to
        });
    };

    return (
        <ModalShell title="Select period" submitLabel="Apply period" error={err} onClose={onClose} onSubmit={handleSubmit}>
            <div className="of-field">
                <label>Show</label>
                <select className="of-select" value={span} onChange={(e) => setSpan(e.target.value)}>
                    <option value="day">Day</option>
                    <option value="month">Month</option>
                    <option value="quarter">3 months ending in selected month</option>
                    <option value="year">Calendar year</option>
                    <option value="fy">Financial year · April to March</option>
                    <option value="custom">Custom range</option>
                    <option value="all">All Time (Cumulative)</option>
                </select>
            </div>
            {span === 'custom' && (
                <div className="of-form-grid">
                    <div className="of-field">
                        <label>From</label>
                        <input className="of-input" type="date" required value={from} onChange={(e) => setFrom(e.target.value)} />
                    </div>
                    <div className="of-field">
                        <label>Through</label>
                        <input className="of-input" type="date" required value={to} onChange={(e) => setTo(e.target.value)} />
                    </div>
                </div>
            )}
            {span === 'day' && (
                <div className="of-field">
                    <label>Date</label>
                    <input className="of-input" type="date" required value={day} onChange={(e) => setDay(e.target.value)} />
                </div>
            )}
            {['month', 'quarter', 'year', 'fy'].includes(span) && (
                <div className="of-field">
                    <label>Reference month</label>
                    <input className="of-input" type="month" required value={month} onChange={(e) => setMonth(e.target.value)} />
                </div>
            )}
        </ModalShell>
    );
};
