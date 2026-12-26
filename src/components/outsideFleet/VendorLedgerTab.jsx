import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import {
    BalanceText,
    CarIcon,
    Chip,
    KpiCard,
    MoneyText,
    PeriodControl
} from './OutsideFleetUI';
import {
    computeVendorAccount,
    dateFmt,
    formatPeriodLabel,
    getBillForDuty,
    getInvoiceDueCents,
    getVoucherFreeCents,
    grossInvoiceDueCents,
    grossUnbilledCents,
    money,
    normSymbol
} from './outsideFleetMath';

export const MarginsTablePanel = ({ duties, invoices, vendorObj, onEditRevenue }) => {
    const buys = useMemo(
        () => duties.filter((d) => d.side === 'buy' && (!vendorObj || d.vendorId === vendorObj.id)),
        [duties, vendorObj]
    );
    const matched = useMemo(() => buys.filter((d) => d.revenueCents !== null && d.revenueCents !== undefined), [buys]);
    const totalMarginCents = useMemo(
        () => matched.reduce((s, d) => s + (d.revenueCents - d.amountCents), 0),
        [matched]
    );

    return (
        <article className="of-panel">
            <div className="of-section-hd">
                <div>
                    <h3>Duty margins · {money(totalMarginCents)}</h3>
                    <p className="of-sub">
                        {matched.length} of {buys.length} duties with customer revenue · agreed rates only, before bill adjustments and overheads.
                    </p>
                </div>
            </div>
            {buys.length === 0 ? (
                <div className="of-empty">
                    <h3>No Buy duties in this period</h3>
                </div>
            ) : (
                <div className="of-table-wrap">
                    <table className="of-table">
                        <thead>
                            <tr>
                                <th>Date</th>
                                <th>Vendor</th>
                                <th>Vehicle</th>
                                <th>Event</th>
                                <th className="right">Buy</th>
                                <th className="right">Revenue</th>
                                <th className="right">Margin</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                            {buys.map((d) => {
                                const hasRev = d.revenueCents !== null && d.revenueCents !== undefined;
                                const margin = hasRev ? d.revenueCents - d.amountCents : null;
                                return (
                                    <tr key={d.id}>
                                        <td className="of-nowrap">{dateFmt(d.date)}</td>
                                        <td>{d.provider || d.vendorName}</td>
                                        <td className="of-strong">{d.plate}</td>
                                        <td>{d.category || 'Regular supply'}</td>
                                        <td className="right">{money(d.amountCents)}</td>
                                        <td className="right">{hasRev ? money(d.revenueCents) : '—'}</td>
                                        <td className="right">
                                            {hasRev ? (
                                                <MoneyText paise={margin} tone={margin < 0 ? 'red' : 'green'} />
                                            ) : (
                                                <span className="of-sub">Pending</span>
                                            )}
                                        </td>
                                        <td>
                                            <button type="button" className="of-btn sm ghost" onClick={() => onEditRevenue(d)}>
                                                Revenue
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </article>
    );
};

export const VendorDetailView = ({
    vendorObj,
    workspace,
    billById,
    creditMap,
    payableMap,
    periodState,
    rangeStart,
    rangeEnd,
    detailTab,
    setDetailTab,
    selectedDutyIds,
    onToggleSelectDuty,
    onSelectAllUnbilled,
    onClearSelected,
    onBillSelected,
    onBack,
    onEditVendor,
    onOpenDuty,
    onOpenPayment,
    onCreateBillForVendor,
    onOpenAllocate,
    onShowDuty,
    onEditDuty,
    onShowInvoice,
    onPayInvoice,
    onShowVoucher,
    onEditRevenue,
    onShiftMonth,
    onOpenRange,
    onExportCSV,
    detailContainerRef
}) => {
    const [rideSearch, setRideSearch] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('');

    const acc = useMemo(
        () => computeVendorAccount(vendorObj, workspace, billById, rangeStart, rangeEnd),
        [vendorObj, workspace, billById, rangeStart, rangeEnd]
    );

    const periodVendorDuties = useMemo(
        () => workspace.duties.filter((d) => d.vendorId === vendorObj.id && d.date >= rangeStart && d.date <= rangeEnd),
        [workspace.duties, vendorObj.id, rangeStart, rangeEnd]
    );

    const categories = useMemo(
        () => [...new Set(['Regular supply', ...periodVendorDuties.map((d) => d.category).filter(Boolean)])],
        [periodVendorDuties]
    );

    const visibleDuties = useMemo(() => {
        const q = normSymbol(rideSearch);
        return periodVendorDuties
            .filter((d) => {
                if (categoryFilter && (d.category || 'Regular supply') !== categoryFilter) return false;
                if (q) {
                    const hay = normSymbol(`${d.plate} ${d.provider} ${d.mobile} ${d.driver} ${d.client} ${d.service} ${d.category}`);
                    if (!hay.includes(q)) return false;
                }
                return true;
            })
            .sort((a, b) => b.date.localeCompare(a.date));
    }, [periodVendorDuties, categoryFilter, rideSearch]);

    const periodBills = useMemo(
        () => workspace.invoices.filter((i) => i.vendorId === vendorObj.id && i.date >= rangeStart && i.date <= rangeEnd),
        [workspace.invoices, vendorObj.id, rangeStart, rangeEnd]
    );

    const periodVouchers = useMemo(
        () => workspace.vouchers.filter((v) => v.vendorId === vendorObj.id && v.date >= rangeStart && v.date <= rangeEnd),
        [workspace.vouchers, vendorObj.id, rangeStart, rangeEnd]
    );

    const selectedDuties = useMemo(
        () => workspace.duties.filter((d) => selectedDutyIds.has(d.id) && d.vendorId === vendorObj.id && !getBillForDuty(d.id, workspace.invoices)),
        [selectedDutyIds, workspace.duties, vendorObj.id, workspace.invoices]
    );

    const selectedSumCents = selectedDuties.reduce((s, d) => s + d.amountCents, 0);
    const periodLabel = formatPeriodLabel('ledger', periodState);
    const pTypeLabel = vendorObj.type === 'casual' ? 'Casual hires' : 'Regular vendor';

    return (
        <section className="of-section" ref={detailContainerRef}>
            <div className="of-detail-head">
                <div>
                    <h2>{vendorObj.name}</h2>
                    <p className="of-sub">
                        {periodLabel} · {pTypeLabel} · {vendorObj.mobile || vendorObj.code}
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button type="button" className="of-btn ghost" onClick={onBack}>‹ Back</button>
                    {vendorObj.type !== 'casual' && (
                        <button type="button" className="of-btn outline" onClick={() => onEditVendor(vendorObj)}>
                            Edit vendor
                        </button>
                    )}
                    <button type="button" className="of-btn primary" onClick={() => onOpenDuty(vendorObj.id)}>
                        + Add duty
                    </button>
                    <button type="button" className="of-btn success" onClick={() => onOpenPayment(vendorObj.id)}>
                        + Payment
                    </button>
                </div>
            </div>

            <div className="of-panel of-toolbar">
                <div className="of-subnav">
                    {[
                        ['duties', 'Duties'],
                        ['statement', 'Main ledger'],
                        ['bills', 'Final bills'],
                        ['payments', 'Payments'],
                        ['profit', 'Margins']
                    ].map(([k, lbl]) => (
                        <button
                            key={k}
                            type="button"
                            className={`of-btn sm ${detailTab === k ? 'active' : 'ghost'}`}
                            onClick={() => setDetailTab(k)}
                        >
                            {lbl}
                        </button>
                    ))}
                </div>
                <div style={{ marginLeft: 'auto' }} />
                <PeriodControl
                    tab="ledger"
                    periodState={periodState}
                    onShiftMonth={onShiftMonth}
                    onOpenRange={onOpenRange}
                />
            </div>

            {detailTab === 'duties' && (
                <>
                    <div className="of-panel of-toolbar">
                        <input
                            type="search"
                            className="of-input"
                            style={{ flex: 1, minWidth: '180px' }}
                            placeholder="Search event, car, provider, client or driver"
                            value={rideSearch}
                            onChange={(e) => {
                                setRideSearch(e.target.value);
                                onClearSelected();
                            }}
                        />
                        <select
                            className="of-select"
                            value={categoryFilter}
                            onChange={(e) => {
                                setCategoryFilter(e.target.value);
                                onClearSelected();
                            }}
                        >
                            <option value="">All categories</option>
                            {categories.map((c) => (
                                <option key={c} value={c}>{c}</option>
                            ))}
                        </select>
                        <button
                            type="button"
                            className="of-btn sm outline"
                            onClick={() => onSelectAllUnbilled(visibleDuties)}
                        >
                            Select all unbilled
                        </button>
                    </div>

                    {selectedDuties.length > 0 && (
                        <div className="of-selection-tray">
                            <div>
                                <strong>{selectedDuties.length} duties selected · {vendorObj.name}</strong>
                                <div className="of-sub">{money(selectedSumCents)} unbilled buy value</div>
                            </div>
                            <div style={{ display: 'flex', gap: '8px' }}>
                                <button type="button" className="of-btn sm ghost" onClick={onClearSelected}>Clear</button>
                                <button type="button" className="of-btn primary sm" onClick={onBillSelected}>
                                    Create final bill
                                </button>
                            </div>
                        </div>
                    )}

                    <article className="of-panel">
                        {visibleDuties.length === 0 ? (
                            <div className="of-empty">
                                <h3>No duties match this period and category</h3>
                            </div>
                        ) : (
                            <div className="of-table-wrap">
                                <table className="of-table">
                                    <thead>
                                        <tr>
                                            <th style={{ width: '40px', textAlign: 'center' }}>Select</th>
                                            <th>Date</th>
                                            <th>Vehicle / Vendor</th>
                                            <th>Client</th>
                                            <th>Category</th>
                                            <th>Service type</th>
                                            <th>Type</th>
                                            <th className="right">Amount</th>
                                            <th>Status</th>
                                            <th>Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {visibleDuties.map((d) => {
                                            const billed = getBillForDuty(d.id, workspace.invoices);
                                            const canBill = d.side === 'buy' && !billed;
                                            return (
                                                <tr key={d.id}>
                                                    <td style={{ textAlign: 'center' }}>
                                                        {canBill ? (
                                                            <input
                                                                type="checkbox"
                                                                checked={selectedDutyIds.has(d.id)}
                                                                onChange={(e) => onToggleSelectDuty(d, e.target.checked)}
                                                                aria-label={`Select duty ${d.plate}`}
                                                            />
                                                        ) : (
                                                            '—'
                                                        )}
                                                    </td>
                                                    <td className="of-strong of-nowrap">{dateFmt(d.date)}</td>
                                                    <td>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                            <div className="of-square cyan"><CarIcon size={18} /></div>
                                                            <div>
                                                                <div className="name">{d.plate}</div>
                                                                <div className="secondary">{d.provider || d.vendorName}{d.model ? ` · ${d.model}` : ''}</div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td><div className="name">{d.client}</div></td>
                                                    <td>{d.category || 'Regular supply'}</td>
                                                    <td>{d.service || '—'}</td>
                                                    <td>
                                                        <Chip tone={d.side === 'buy' ? 'green' : 'cyan'}>
                                                            {d.side === 'buy' ? 'BUY' : 'SELL'}
                                                        </Chip>
                                                    </td>
                                                    <td className="right">
                                                        <MoneyText paise={d.amountCents} tone="gold" />
                                                    </td>
                                                    <td>
                                                        {d.side === 'sell' ? (
                                                            <Chip tone="cyan">Settlement posted</Chip>
                                                        ) : billed ? (
                                                            <Chip tone="green">Billed · {billed.number}</Chip>
                                                        ) : (
                                                            <Chip tone="gold">Unbilled</Chip>
                                                        )}
                                                    </td>
                                                    <td>
                                                        <div style={{ display: 'flex', gap: '6px' }}>
                                                            <button type="button" className="of-btn sm ghost" onClick={() => onShowDuty(d)}>
                                                                View
                                                            </button>
                                                            {canBill && (
                                                                <button type="button" className="of-btn sm ghost" onClick={() => onEditDuty(d)}>
                                                                    Edit
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </article>
                </>
            )}

            {detailTab === 'statement' && (() => {
                let running = acc.openingCents;
                return (
                    <>
                        <div className="of-kpis">
                            <KpiCard
                                label="Opening balance"
                                value={money(Math.abs(acc.openingCents))}
                                hint={acc.openingCents > 0 ? 'Credit · payable' : acc.openingCents < 0 ? 'Debit · advance' : 'No carry forward'}
                            />
                            <KpiCard
                                label="Period debit"
                                value={money(acc.drCents)}
                                hint="Payments & sell adjustments"
                                tone="green"
                                symbol="↙"
                            />
                            <KpiCard
                                label="Period credit"
                                value={money(acc.crCents)}
                                hint="Bills, unbilled buys & receipts"
                                tone="gold"
                                symbol="↗"
                            />
                            <KpiCard
                                label="Closing balance"
                                value={money(Math.abs(acc.closingCents))}
                                hint={acc.closingCents > 0 ? 'Credit · payable' : acc.closingCents < 0 ? 'Debit · advance / receivable' : 'Settled'}
                                tone={acc.closingCents > 0 ? 'red' : 'green'}
                                symbol="⚖"
                            />
                        </div>

                        <article className="of-panel">
                            <div className="of-section-hd">
                                <div>
                                    <h3>Voucher ledger</h3>
                                    <p className="of-sub">{dateFmt(rangeStart)} – {dateFmt(rangeEnd)}</p>
                                </div>
                                <div style={{ display: 'flex', gap: '8px' }}>
                                    <button type="button" className="of-btn sm ghost" onClick={onExportCSV}>↓ CSV</button>
                                    <button type="button" className="of-btn sm ghost" onClick={() => window.print()}>Print</button>
                                </div>
                            </div>
                            <div className="of-table-wrap">
                                <table className="of-table">
                                    <thead>
                                        <tr>
                                            <th>Date</th>
                                            <th>Particulars</th>
                                            <th>Voucher / invoice</th>
                                            <th className="right">Debit</th>
                                            <th className="right">Credit</th>
                                            <th className="right">Running balance</th>
                                            <th>Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr>
                                            <td className="of-nowrap">{rangeStart === '2000-01-01' ? 'Start' : dateFmt(rangeStart)}</td>
                                            <td><strong>Opening balance</strong></td>
                                            <td>—</td>
                                            <td className="right">—</td>
                                            <td className="right">—</td>
                                            <td className="right"><BalanceText paise={running} /></td>
                                            <td>—</td>
                                        </tr>
                                        {acc.period.map((entry) => {
                                            running += entry.crCents - entry.drCents;
                                            return (
                                                <tr key={entry.id}>
                                                    <td className="of-nowrap">{dateFmt(entry.date)}</td>
                                                    <td>
                                                        <div className="name">{entry.type}</div>
                                                        <div className="secondary">{entry.desc}</div>
                                                    </td>
                                                    <td>{entry.number}</td>
                                                    <td className="right"><MoneyText paise={entry.drCents} /></td>
                                                    <td className="right"><MoneyText paise={entry.crCents} /></td>
                                                    <td className="right"><BalanceText paise={running} /></td>
                                                    <td>
                                                        {entry.kind === 'invoice' ? (
                                                            <button
                                                                type="button"
                                                                className="of-btn sm ghost"
                                                                onClick={() => onShowInvoice(billById.get(entry.refId))}
                                                            >
                                                                View bill
                                                            </button>
                                                        ) : entry.kind === 'voucher' ? (
                                                            <button
                                                                type="button"
                                                                className="of-btn sm ghost"
                                                                onClick={() => onShowVoucher(creditMap.get(entry.refId) || workspace.vouchers.find((v) => v.id === entry.refId))}
                                                            >
                                                                Voucher
                                                            </button>
                                                        ) : entry.kind === 'unbilled_buy' ? (
                                                            <button
                                                                type="button"
                                                                className="of-btn sm ghost"
                                                                onClick={() => onShowDuty(workspace.duties.find((d) => d.id === entry.refId))}
                                                            >
                                                                View duty
                                                            </button>
                                                        ) : (
                                                            '—'
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                    <tfoot>
                                        <tr>
                                            <td></td>
                                            <td>Period total</td>
                                            <td></td>
                                            <td className="right"><MoneyText paise={acc.drCents} /></td>
                                            <td className="right"><MoneyText paise={acc.crCents} /></td>
                                            <td className="right"><BalanceText paise={acc.closingCents} /></td>
                                            <td></td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                        </article>

                        <div className="of-callout info">
                            Opening balances carry forward all earlier bills, unbilled Buy duties, payments, and settlements. Once unbilled Buy duties are bundled into a Final Vendor Bill, the Final Bill replaces those provisional Buy credits cleanly with zero double-counting.
                        </div>
                    </>
                );
            })()}

            {detailTab === 'bills' && (
                <article className="of-panel">
                    <div className="of-section-hd">
                        <div>
                            <h3>Final bills</h3>
                            <p className="of-sub">Invoice date in selected period; older invoices remain available for payment allocation.</p>
                        </div>
                        <div style={{ display: 'flex', gap: '8px' }}>
                            <button type="button" className="of-btn primary sm" onClick={() => onCreateBillForVendor(vendorObj.id)}>
                                + Create bill
                            </button>
                            <button type="button" className="of-btn sm ghost" onClick={onExportCSV}>↓ CSV</button>
                        </div>
                    </div>
                    {periodBills.length === 0 ? (
                        <div className="of-empty">
                            <h3>No finalized bills in this period</h3>
                            <button type="button" className="of-btn primary sm" onClick={() => onCreateBillForVendor(vendorObj.id)}>
                                + Create final bill
                            </button>
                        </div>
                    ) : (
                        <div className="of-table-wrap">
                            <table className="of-table">
                                <thead>
                                    <tr>
                                        <th>Invoice</th>
                                        <th>Bill date / Category</th>
                                        <th className="right">Buy value</th>
                                        <th className="right">Adjustment</th>
                                        <th className="right">Gross posting</th>
                                        <th className="right">Settled</th>
                                        <th className="right">Due</th>
                                        <th>Status / Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {periodBills.map((inv) => {
                                        const due = getInvoiceDueCents(inv, workspace.allocations, creditMap, rangeEnd);
                                        const paid = inv.grossCents - due;
                                        const statusChip = !due
                                            ? <Chip tone="green">Settled</Chip>
                                            : inv.held
                                            ? <Chip tone="red">On hold</Chip>
                                            : due < inv.grossCents
                                            ? <Chip tone="gold">Part paid / offset</Chip>
                                            : <Chip tone="gold">Pending</Chip>;
                                        return (
                                            <tr key={inv.id}>
                                                <td>
                                                    <div className="name">{inv.number}{inv.attachment ? ' · File' : ''}</div>
                                                    <div className="secondary">{inv.payeeName || inv.vendorName}</div>
                                                </td>
                                                <td>
                                                    {dateFmt(inv.date)}
                                                    <div className="secondary">{(inv.categories || []).join(' · ')} · {inv.dutyIds.length} duties</div>
                                                </td>
                                                <td className="right"><MoneyText paise={inv.baseCents} /></td>
                                                <td className="right"><MoneyText paise={inv.deltaCents} /></td>
                                                <td className="right"><MoneyText paise={inv.grossCents} tone="gold" /></td>
                                                <td className="right"><MoneyText paise={paid} tone="green" /></td>
                                                <td className="right"><MoneyText paise={due} tone={due ? 'red' : ''} /></td>
                                                <td>
                                                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                                                        {statusChip}
                                                        <button type="button" className="of-btn sm outline" onClick={() => onShowInvoice(inv)}>
                                                            View
                                                        </button>
                                                        {due > 0 && !inv.held && (
                                                            <button type="button" className="of-btn sm success" onClick={() => onPayInvoice(inv)}>
                                                                Pay
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </article>
            )}

            {detailTab === 'payments' && (
                <article className="of-panel">
                    <div className="of-section-hd">
                        <div>
                            <h3>Settlement vouchers</h3>
                            <p className="of-sub">Voucher date in selected period.</p>
                        </div>
                        <div style={{ display: 'flex', gap: '8px' }}>
                            <button type="button" className="of-btn sm outline" onClick={() => onOpenAllocate(vendorObj.id)}>
                                Allocate existing credit
                            </button>
                            <button type="button" className="of-btn sm ghost" onClick={onExportCSV}>↓ CSV</button>
                        </div>
                    </div>
                    {periodVouchers.length === 0 ? (
                        <div className="of-empty">
                            <h3>No settlement vouchers in this period</h3>
                            <button type="button" className="of-btn success sm" onClick={() => onOpenPayment(vendorObj.id)}>
                                + Record payment
                            </button>
                        </div>
                    ) : (
                        <div className="of-table-wrap">
                            <table className="of-table">
                                <thead>
                                    <tr>
                                        <th>Voucher / Date</th>
                                        <th>Type / Method</th>
                                        <th>Allocation</th>
                                        <th className="right">Amount</th>
                                        <th className="right">Unused credit</th>
                                        <th>Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {periodVouchers.map((vc) => {
                                        const free = getVoucherFreeCents(vc, workspace.allocations, payableMap, rangeEnd);
                                        const links = workspace.allocations.filter((a) => a.voucherId === vc.id && a.date <= rangeEnd);
                                        const chipLabel =
                                            vc.kind === 'sell'
                                                ? 'Sell adjustment'
                                                : vc.kind === 'advance'
                                                ? 'Advance'
                                                : vc.kind === 'receipt'
                                                ? 'Receipt'
                                                : 'Payment';
                                        return (
                                            <tr key={vc.id}>
                                                <td>
                                                    <div className="name">{vc.number}</div>
                                                    <div className="secondary">{dateFmt(vc.date)}</div>
                                                </td>
                                                <td>
                                                    <Chip tone={vc.kind === 'sell' ? 'cyan' : 'green'}>{chipLabel}</Chip>
                                                    <div className="secondary">{vc.method}</div>
                                                </td>
                                                <td>
                                                    {links.length ? (
                                                        links.map((a) => (
                                                            <div key={a.id} className="secondary">
                                                                {payableMap.get(a.invoiceId)?.number || 'Bill'} · {money(a.amountCents)}
                                                            </div>
                                                        ))
                                                    ) : (
                                                        <span className="of-sub">Unallocated</span>
                                                    )}
                                                </td>
                                                <td className="right"><MoneyText paise={vc.amountCents} tone="gold" /></td>
                                                <td className="right"><MoneyText paise={vc.kind === 'receipt' ? 0 : free} tone="green" /></td>
                                                <td>
                                                    <button type="button" className="of-btn sm ghost" onClick={() => onShowVoucher(vc)}>
                                                        View
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </article>
            )}

            {detailTab === 'profit' && (
                <MarginsTablePanel
                    duties={periodVendorDuties}
                    invoices={workspace.invoices}
                    vendorObj={vendorObj}
                    onEditRevenue={onEditRevenue}
                />
            )}
        </section>
    );
};

const VendorLedgerTab = ({
    workspace,
    billById,
    creditMap,
    periodState,
    rangeStart,
    rangeEnd,
    search,
    setSearch,
    onShiftMonth,
    onOpenRange,
    onOpenVendorAccount,
    onOpenDirectory,
    onOpenAllMargins,
    onExportCSV,
    tableContainerRef
}) => {
    const vendorRows = useMemo(() => {
        const q = normSymbol(search);
        return workspace.vendors
            .map((v) => {
                const acc = computeVendorAccount(v, workspace, billById, rangeStart, rangeEnd);
                const periodDuties = workspace.duties.filter(
                    (d) => d.vendorId === v.id && d.date >= rangeStart && d.date <= rangeEnd
                );
                const unbilledCents = grossUnbilledCents(v.id, workspace.duties, billById, rangeEnd);
                const dueCents = grossInvoiceDueCents(v.id, workspace.invoices, workspace.allocations, creditMap, rangeStart, rangeEnd);
                return { vendor: v, acc, periodDuties, unbilledCents, dueCents };
            })
            .filter(({ vendor, acc, periodDuties }) => {
                const matchesSearch =
                    !q ||
                    normSymbol(`${vendor.name} ${vendor.mobile} ${vendor.gstin}`).includes(q) ||
                    workspace.duties.some(
                        (d) =>
                            d.vendorId === vendor.id &&
                            normSymbol(`${d.plate} ${d.driver} ${d.mobile} ${d.provider} ${d.client}`).includes(q)
                    );
                if (!matchesSearch) return false;
                return acc.openingCents !== 0 || acc.period.length > 0 || periodDuties.length > 0;
            })
            .sort((a, b) => Math.abs(b.acc.closingCents) - Math.abs(a.acc.closingCents) || a.vendor.name.localeCompare(b.vendor.name));
    }, [workspace, billById, creditMap, rangeStart, rangeEnd, search]);

    const totals = useMemo(
        () =>
            vendorRows.reduce(
                (t, r) => ({
                    unbilledCents: t.unbilledCents + r.unbilledCents,
                    openingCents: t.openingCents + r.acc.openingCents,
                    drCents: t.drCents + r.acc.drCents,
                    crCents: t.crCents + r.acc.crCents,
                    dueCents: t.dueCents + r.dueCents,
                    closingCents: t.closingCents + r.acc.closingCents
                }),
                { unbilledCents: 0, openingCents: 0, drCents: 0, crCents: 0, dueCents: 0, closingCents: 0 }
            ),
        [vendorRows]
    );

    return (
        <section className="of-section">
            <div className="of-panel of-toolbar">
                <div className="of-search">
                    <span className="of-search-icon"><Search size={16} /></span>
                    <input
                        type="search"
                        className="of-input"
                        placeholder="Search vendor, car, driver or mobile…"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
                <PeriodControl
                    tab="ledger"
                    periodState={periodState}
                    onShiftMonth={onShiftMonth}
                    onOpenRange={onOpenRange}
                />
                <button type="button" className="of-btn ghost" onClick={onOpenAllMargins}>
                    Duty margins
                </button>
            </div>

            <article className="of-panel" ref={tableContainerRef}>
                {vendorRows.length === 0 ? (
                    <div className="of-empty">
                        <h3>No matching accounts</h3>
                        <p className="of-sub">Register a vendor or select a period with activity.</p>
                        <button type="button" className="of-btn outline sm" onClick={onOpenDirectory}>
                            Vendor Directory
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="of-ledger-summary">
                            <div>
                                <small className="of-sub">Period bills due</small>
                                <span className="value of-red">{money(totals.dueCents)}</span>
                            </div>
                            <div>
                                <small className="of-sub">Unbilled buys (to period end)</small>
                                <span className="value of-gold">{money(totals.unbilledCents)}</span>
                            </div>
                            <div>
                                <small className="of-sub">Net Closing Balance</small>
                                <span className={`value ${totals.closingCents > 0 ? 'of-red' : 'of-green'}`}>
                                    {money(Math.abs(totals.closingCents))} {totals.closingCents > 0 ? 'Cr' : totals.closingCents < 0 ? 'Dr' : ''}
                                </span>
                            </div>
                            <div style={{ marginLeft: 'auto' }} />
                            <button type="button" className="of-btn sm ghost" onClick={onExportCSV}>
                                ↓ CSV
                            </button>
                        </div>

                        <div className="of-table-wrap">
                            <table className="of-table">
                                <thead>
                                    <tr>
                                        <th>Vendor</th>
                                        <th className="right">Unbilled</th>
                                        <th className="right">Opening</th>
                                        <th className="right">Debit</th>
                                        <th className="right">Credit</th>
                                        <th className="right">Period bills due</th>
                                        <th className="right">Closing</th>
                                        <th></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {vendorRows.map(({ vendor, acc, periodDuties, unbilledCents, dueCents }) => (
                                        <tr key={vendor.id}>
                                            <td>
                                                <div className="name">{vendor.name}</div>
                                                <div className="secondary">{periodDuties.length} duties</div>
                                            </td>
                                            <td className="right"><MoneyText paise={unbilledCents} tone="gold" /></td>
                                            <td className="right"><BalanceText paise={acc.openingCents} /></td>
                                            <td className="right"><MoneyText paise={acc.drCents} /></td>
                                            <td className="right"><MoneyText paise={acc.crCents} /></td>
                                            <td className="right"><MoneyText paise={dueCents} tone="red" /></td>
                                            <td className="right"><BalanceText paise={acc.closingCents} /></td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className="of-btn sm outline"
                                                    onClick={() => onOpenVendorAccount(vendor.id)}
                                                >
                                                    Open ›
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr>
                                        <td>Total</td>
                                        <td className="right"><MoneyText paise={totals.unbilledCents} /></td>
                                        <td className="right"><BalanceText paise={totals.openingCents} /></td>
                                        <td className="right"><MoneyText paise={totals.drCents} /></td>
                                        <td className="right"><MoneyText paise={totals.crCents} /></td>
                                        <td className="right"><MoneyText paise={totals.dueCents} /></td>
                                        <td className="right"><BalanceText paise={totals.closingCents} /></td>
                                        <td></td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                        <div className="of-table-footer">
                            Period dues cover finalized bills dated in this period after allocations through {dateFmt(rangeEnd)}. Closing carries forward unbilled buys & earlier balances.
                        </div>
                    </>
                )}
            </article>
        </section>
    );
};

export default VendorLedgerTab;
