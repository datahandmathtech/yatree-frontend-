import React, { useMemo } from 'react';
import { Search } from 'lucide-react';
import { Chip, KpiCard, MoneyText, PeriodControl } from './OutsideFleetUI';
import {
    dateFmt,
    formatPeriodLabel,
    getInvoiceDueCents,
    getLinkedToVoucher,
    getVoucherFreeCents,
    money,
    normSymbol
} from './outsideFleetMath';

const BillsPaymentsTab = ({
    workspace,
    creditMap,
    payableMap,
    periodState,
    rangeStart,
    rangeEnd,
    billView,
    setBillView,
    search,
    setSearch,
    vendorFilter,
    setVendorFilter,
    onShiftMonth,
    onOpenRange,
    onOpenBill,
    onOpenPayment,
    onOpenAllocate,
    onShowInvoice,
    onPayInvoice,
    onShowVoucher,
    onExportCSV,
    tableContainerRef
}) => {
    const periodBills = useMemo(
        () => workspace.invoices.filter((i) => i.date >= rangeStart && i.date <= rangeEnd),
        [workspace.invoices, rangeStart, rangeEnd]
    );

    const periodVouchers = useMemo(
        () => workspace.vouchers.filter((v) => v.date >= rangeStart && v.date <= rangeEnd),
        [workspace.vouchers, rangeStart, rangeEnd]
    );

    const grossPostedCents = periodBills.reduce((s, i) => s + i.grossCents, 0);
    const paymentsMadeCents = periodVouchers
        .filter((v) => v.kind === 'payment' || v.kind === 'advance')
        .reduce((s, v) => s + v.amountCents, 0);
    const sellAdjCents = periodVouchers
        .filter((v) => v.kind === 'sell')
        .reduce((s, v) => s + v.amountCents, 0);

    const filteredBills = useMemo(() => {
        const q = normSymbol(search);
        return periodBills
            .filter((i) => {
                if (vendorFilter !== 'all' && i.vendorId !== vendorFilter) return false;
                if (q) {
                    const hay = normSymbol(`${i.payeeName || i.vendorName} ${i.number} ${i.vendorName} ${(i.categories || []).join(' ')}`);
                    if (!hay.includes(q)) return false;
                }
                return true;
            })
            .sort((a, b) => b.date.localeCompare(a.date));
    }, [periodBills, vendorFilter, search]);

    const filteredVouchers = useMemo(() => {
        const q = normSymbol(search);
        return periodVouchers
            .filter((v) => {
                if (vendorFilter !== 'all' && v.vendorId !== vendorFilter) return false;
                if (q) {
                    const hay = normSymbol(`${v.number} ${v.vendorName} ${v.note} ${v.ref}`);
                    if (!hay.includes(q)) return false;
                }
                return true;
            })
            .sort((a, b) => b.date.localeCompare(a.date));
    }, [periodVouchers, vendorFilter, search]);

    return (
        <section className="of-section">
            <div className="of-detail-head">
                <div>
                    <h2>Bills & Payments</h2>
                    <p className="of-sub">Final billing and settlement register · {formatPeriodLabel('bills', periodState)}</p>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button type="button" className="of-btn outline" onClick={() => onOpenAllocate()}>
                        Allocate credit
                    </button>
                    <button type="button" className="of-btn success" onClick={() => onOpenPayment()}>
                        + Record payment
                    </button>
                    <button type="button" className="of-btn primary" onClick={() => onOpenBill()}>
                        + Create final bill
                    </button>
                </div>
            </div>

            <div className="of-kpis">
                <KpiCard label="Finalized bills" value={String(periodBills.length)} hint="Invoice dates in selected period" symbol="▧" />
                <KpiCard label="Gross bill postings" value={money(grossPostedCents)} hint="Including manual adjustments" tone="gold" symbol="↗" />
                <KpiCard label="Payments made" value={money(paymentsMadeCents)} hint="Actual bank / cash payments" tone="green" symbol="↙" />
                <KpiCard label="Sell adjustments" value={money(sellAdjCents)} hint="Non-cash settlements" symbol="↔" />
            </div>

            <div className="of-panel of-toolbar">
                <div className="of-subnav">
                    <button
                        type="button"
                        className={`of-btn sm ${billView === 'bills' ? 'active' : 'ghost'}`}
                        onClick={() => { setBillView('bills'); setSearch(''); }}
                    >
                        Final bills
                    </button>
                    <button
                        type="button"
                        className={`of-btn sm ${billView === 'payments' ? 'active' : 'ghost'}`}
                        onClick={() => { setBillView('payments'); setSearch(''); }}
                    >
                        Payment & settlement vouchers
                    </button>
                </div>
                <div className="of-search">
                    <span className="of-search-icon"><Search size={16} /></span>
                    <input
                        type="search"
                        className="of-input"
                        placeholder="Search vendor or invoice / voucher…"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
                <select
                    className="of-select"
                    aria-label="Vendor"
                    value={vendorFilter}
                    onChange={(e) => setVendorFilter(e.target.value)}
                >
                    <option value="all">All vendors</option>
                    {workspace.vendors.map((v) => (
                        <option key={v.id} value={v.id}>{v.name}</option>
                    ))}
                </select>
                <PeriodControl tab="bills" periodState={periodState} onShiftMonth={onShiftMonth} onOpenRange={onOpenRange} />
            </div>

            <article className="of-panel" ref={tableContainerRef}>
                <div className="of-section-hd">
                    <div>
                        <h3>{billView === 'bills' ? 'Final bill register' : 'Settlement voucher register'}</h3>
                        <p className="of-sub">
                            {billView === 'bills'
                                ? 'Each invoice posts once to the main vendor ledger.'
                                : 'Payments and sell adjustments are separate voucher types.'}
                        </p>
                    </div>
                    <button type="button" className="of-btn sm ghost" onClick={onExportCSV}>↓ CSV</button>
                </div>

                {billView === 'bills' ? (
                    filteredBills.length === 0 ? (
                        <div className="of-empty">
                            <h3>No finalized bills</h3>
                            <p className="of-sub">Select unbilled buy duties to create a vendor bill.</p>
                            <button type="button" className="of-btn primary sm" onClick={() => onOpenBill()}>
                                + Create final bill
                            </button>
                        </div>
                    ) : (
                        <div className="of-table-wrap">
                            <table className="of-table">
                                <thead>
                                    <tr>
                                        <th>Invoice / Vendor</th>
                                        <th>Bill date / Category</th>
                                        <th className="right">Buy value</th>
                                        <th className="right">Adjustment</th>
                                        <th className="right">Gross posting</th>
                                        <th className="right">Settled</th>
                                        <th className="right">Due as at period end</th>
                                        <th>Status / Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredBills.map((i) => {
                                        const due = getInvoiceDueCents(i, workspace.allocations, creditMap, rangeEnd);
                                        const paid = i.grossCents - due;
                                        const fullDue = getInvoiceDueCents(i, workspace.allocations, creditMap);
                                        const statusChip = !due
                                            ? <Chip tone="green">Settled</Chip>
                                            : i.held
                                            ? <Chip tone="red">On hold</Chip>
                                            : due < i.grossCents
                                            ? <Chip tone="gold">Part paid / offset</Chip>
                                            : <Chip tone="gold">Pending</Chip>;
                                        return (
                                            <tr key={i.id}>
                                                <td>
                                                    <div className="name">{i.number}{i.attachment ? ' · File' : ''}</div>
                                                    <div className="secondary">{i.payeeName || i.vendorName}</div>
                                                </td>
                                                <td>
                                                    {dateFmt(i.date)}
                                                    <div className="secondary">{(i.categories || []).join(' · ')} · {i.dutyIds.length} duties</div>
                                                </td>
                                                <td className="right"><MoneyText paise={i.baseCents} /></td>
                                                <td className="right"><MoneyText paise={i.deltaCents} /></td>
                                                <td className="right"><MoneyText paise={i.grossCents} tone="gold" /></td>
                                                <td className="right"><MoneyText paise={paid} tone="green" /></td>
                                                <td className="right"><MoneyText paise={due} tone={due ? 'red' : ''} /></td>
                                                <td>
                                                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                                                        {statusChip}
                                                        <button type="button" className="of-btn sm outline" onClick={() => onShowInvoice(i)}>
                                                            View
                                                        </button>
                                                        {fullDue > 0 && !i.held && (
                                                            <button type="button" className="of-btn sm success" onClick={() => onPayInvoice(i)}>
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
                    )
                ) : filteredVouchers.length === 0 ? (
                    <div className="of-empty">
                        <h3>No settlement vouchers</h3>
                        <p className="of-sub">Record a payment or add a sell duty. A sell duty automatically posts a non-cash adjustment.</p>
                        <button type="button" className="of-btn success sm" onClick={() => onOpenPayment()}>
                            + Record payment
                        </button>
                    </div>
                ) : (
                    <div className="of-table-wrap">
                        <table className="of-table">
                            <thead>
                                <tr>
                                    <th>Voucher / Date</th>
                                    <th>Vendor</th>
                                    <th>Type / Method</th>
                                    <th>Allocation</th>
                                    <th className="right">Amount</th>
                                    <th className="right">Unused as at period end</th>
                                    <th>Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredVouchers.map((vc) => {
                                    const links = getLinkedToVoucher(vc.id, workspace.allocations, payableMap, rangeEnd);
                                    const free = getVoucherFreeCents(vc, workspace.allocations, payableMap, rangeEnd);
                                    const typeLbl =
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
                                            <td>{vc.vendorName}</td>
                                            <td>
                                                <Chip tone={vc.kind === 'sell' ? 'cyan' : 'green'}>{typeLbl}</Chip>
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
        </section>
    );
};

export default BillsPaymentsTab;
