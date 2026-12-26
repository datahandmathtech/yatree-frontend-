import React, { useMemo } from 'react';
import { Search } from 'lucide-react';
import { CarIcon, Chip, MoneyText, PeriodControl } from './OutsideFleetUI';
import {
    dateFmt,
    monthFmt,
    money,
    normSymbol,
    getBillForDuty
} from './outsideFleetMath';

const DAILY_COLS = [
    { key: 'date', label: 'Date', placeholder: 'All dates' },
    { key: 'plate', label: 'Vehicle / Vendor', placeholder: 'All vehicles' },
    { key: 'client', label: 'Client / Property', placeholder: 'All clients' },
    { key: 'category', label: 'Category', placeholder: 'All categories' },
    { key: 'service', label: 'Service type', placeholder: 'All services' },
    { key: 'amount', label: 'Amount', placeholder: 'All amounts' }
];

const getColumnVal = (d, key) => {
    if (key === 'amount') return String(d.amountCents);
    if (key === 'category') return d.category || 'Regular supply';
    return String(d[key] || '');
};

const DailyDutiesTab = ({
    workspace,
    periodState,
    rangeStart,
    rangeEnd,
    search,
    setSearch,
    vendorFilter,
    setVendorFilter,
    propertyFilter,
    setPropertyFilter,
    sideFilter,
    setSideFilter,
    colFilters,
    setColFilters,
    onMonthChange,
    onShiftMonth,
    onOpenDuty,
    onEditDuty,
    onDeleteDuty,
    onShowDuty,
    tableContainerRef
}) => {
    const periodDuties = useMemo(
        () => workspace.duties.filter((d) => d.date >= rangeStart && d.date <= rangeEnd),
        [workspace.duties, rangeStart, rangeEnd]
    );

    const buyCount = useMemo(() => periodDuties.filter((d) => d.side === 'buy').length, [periodDuties]);
    const sellCount = useMemo(() => periodDuties.filter((d) => d.side === 'sell').length, [periodDuties]);

    const properties = useMemo(
        () => [...new Set(periodDuties.map((d) => d.client).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
        [periodDuties]
    );

    const colChoices = useMemo(() => {
        const result = {};
        for (const col of DAILY_COLS) {
            const set = new Set(periodDuties.map((d) => getColumnVal(d, col.key)).filter(Boolean));
            if (colFilters[col.key]) set.add(colFilters[col.key]);
            const arr = Array.from(set);
            arr.sort((a, b) => {
                if (col.key === 'amount') return Number(a) - Number(b);
                if (col.key === 'date') return b.localeCompare(a);
                return a.localeCompare(b);
            });
            result[col.key] = arr;
        }
        return result;
    }, [periodDuties, colFilters]);

    const filtered = useMemo(() => {
        const q = normSymbol(search);
        return periodDuties
            .filter((d) => {
                if (vendorFilter !== 'all' && d.vendorId !== vendorFilter) return false;
                if (sideFilter !== 'all' && d.side !== sideFilter) return false;
                if (propertyFilter !== 'all' && d.client !== propertyFilter) return false;
                for (const col of DAILY_COLS) {
                    if (colFilters[col.key] && getColumnVal(d, col.key) !== colFilters[col.key]) {
                        return false;
                    }
                }
                if (q) {
                    const hay = normSymbol(
                        `${d.plate} ${d.driver} ${d.mobile} ${d.client} ${d.service} ${d.category} ${d.provider} ${d.vendorName} ${d.model}`
                    );
                    if (!hay.includes(q)) return false;
                }
                return true;
            })
            .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
    }, [periodDuties, vendorFilter, sideFilter, propertyFilter, colFilters, search]);

    const clearAll = () => {
        setColFilters({});
        setSearch('');
        setVendorFilter('all');
        setPropertyFilter('all');
        setSideFilter('all');
    };

    const formatChoice = (key, val) => {
        if (key === 'amount') return money(Number(val));
        if (key === 'date') return dateFmt(val);
        return val;
    };

    return (
        <section className="of-section">
            <div className="of-panel of-simple-filters">
                <div className="of-filter-top">
                    <div className="of-search">
                        <span className="of-search-icon"><Search size={16} /></span>
                        <input
                            type="search"
                            className="of-input"
                            aria-label="Search duties"
                            placeholder="Search vehicle, owner or property…"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    <select
                        className="of-select"
                        aria-label="Vendor filter"
                        value={vendorFilter}
                        onChange={(e) => setVendorFilter(e.target.value)}
                    >
                        <option value="all">All vendors</option>
                        {workspace.vendors.map((v) => (
                            <option key={v.id} value={v.id}>{v.name}</option>
                        ))}
                    </select>
                    <select
                        className="of-select"
                        aria-label="Property filter"
                        value={propertyFilter}
                        onChange={(e) => setPropertyFilter(e.target.value)}
                    >
                        <option value="all">All properties</option>
                        {properties.map((p) => (
                            <option key={p} value={p}>{p}</option>
                        ))}
                    </select>
                </div>

                <div className="of-filter-bottom">
                    <button
                        type="button"
                        className={`of-btn sm side-pill ${sideFilter === 'all' ? 'active' : ''}`}
                        onClick={() => setSideFilter('all')}
                    >
                        All cars ({periodDuties.length})
                    </button>
                    <button
                        type="button"
                        className={`of-btn sm side-pill buy ${sideFilter === 'buy' ? 'active' : ''}`}
                        onClick={() => setSideFilter('buy')}
                    >
                        Buy ({buyCount})
                    </button>
                    <button
                        type="button"
                        className={`of-btn sm side-pill sell ${sideFilter === 'sell' ? 'active' : ''}`}
                        onClick={() => setSideFilter('sell')}
                    >
                        Sell ({sellCount})
                    </button>
                    <PeriodControl
                        tab="daily"
                        periodState={periodState}
                        onMonthChange={onMonthChange}
                        onShiftMonth={onShiftMonth}
                    />
                </div>
            </div>

            <article className="of-panel" ref={tableContainerRef}>
                {!periodDuties.length ? (
                    <div className="of-empty">
                        <div className="of-square"><CarIcon size={28} /></div>
                        <h3>No duty entries</h3>
                        <p className="of-sub">
                            {workspace.vendors.length
                                ? 'Add a duty for this month or switch months using the arrows above.'
                                : 'Use + Add Duty to register your first vendor or record a one-time hire.'}
                        </p>
                        <button type="button" className="of-btn primary sm" onClick={() => onOpenDuty()}>
                            + Add Duty
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="of-table-wrap">
                            <table className="of-table of-daily-grid">
                                <thead>
                                    <tr>
                                        <th>Date</th>
                                        <th>Vehicle / Vendor</th>
                                        <th>Client / Property</th>
                                        <th>Category</th>
                                        <th>Service type</th>
                                        <th className="right">Amount</th>
                                        <th>Actions</th>
                                    </tr>
                                    <tr className="of-column-filters">
                                        {DAILY_COLS.map((col) => (
                                            <th key={col.key}>
                                                <select
                                                    aria-label={`Filter ${col.label}`}
                                                    className={colFilters[col.key] ? 'applied' : ''}
                                                    value={colFilters[col.key] || ''}
                                                    onChange={(e) =>
                                                        setColFilters((prev) => ({
                                                            ...prev,
                                                            [col.key]: e.target.value
                                                        }))
                                                    }
                                                >
                                                    <option value="">{col.placeholder}</option>
                                                    {(colChoices[col.key] || []).map((val) => (
                                                        <option key={val} value={val}>
                                                            {formatChoice(col.key, val)}
                                                        </option>
                                                    ))}
                                                </select>
                                            </th>
                                        ))}
                                        <th>
                                            <button type="button" className="of-btn sm ghost" onClick={clearAll}>
                                                Clear filters
                                            </button>
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filtered.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} style={{ textAlign: 'center', color: '#93a3ba', padding: '26px' }}>
                                                No matching duties. Try clearing filters.
                                            </td>
                                        </tr>
                                    ) : (
                                        filtered.map((d) => {
                                            const billed = getBillForDuty(d.id, workspace.invoices);
                                            const isEditableBuy = d.side === 'buy' && !billed;
                                            return (
                                                <tr key={d.id}>
                                                    <td>
                                                        <div className="of-strong of-nowrap">{dateFmt(d.date)}</div>
                                                    </td>
                                                    <td>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                            <div className="of-square cyan"><CarIcon size={18} /></div>
                                                            <div>
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                                                    <span className="name">{d.plate}</span>
                                                                    <Chip tone={d.side === 'buy' ? 'green' : 'cyan'}>
                                                                        {d.side === 'buy' ? 'BUY' : 'SELL'}
                                                                    </Chip>
                                                                </div>
                                                                <div className="secondary">
                                                                    {d.provider || d.vendorName}{d.model ? ` · ${d.model}` : ''}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td><div className="name">{d.client}</div></td>
                                                    <td>{d.category || 'Regular supply'}</td>
                                                    <td>{d.service || '—'}</td>
                                                    <td className="right of-nowrap">
                                                        <MoneyText paise={d.amountCents} tone={d.side === 'buy' ? 'green' : 'cyan'} />
                                                    </td>
                                                    <td>
                                                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                                            {isEditableBuy ? (
                                                                <>
                                                                    <button type="button" className="of-btn sm ghost" onClick={() => onEditDuty(d)}>
                                                                        Edit
                                                                    </button>
                                                                    <button type="button" className="of-btn sm danger" onClick={() => onDeleteDuty(d)}>
                                                                        Delete
                                                                    </button>
                                                                </>
                                                            ) : (
                                                                <button type="button" className="of-btn sm ghost" onClick={() => onShowDuty(d)}>
                                                                    View
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <div className="of-table-footer">
                            <span>{monthFmt(periodState.month)} · Newest first</span>
                            <span>{filtered.length} entries</span>
                        </div>
                    </>
                )}
            </article>
        </section>
    );
};

export default DailyDutiesTab;
