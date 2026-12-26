import React, { useEffect, useMemo, useState } from 'react';
import { ModalShell, Chip } from './OutsideFleetUI';
import {
    cents,
    dateFmt,
    formatPeriodLabel,
    getBillForDuty,
    getInvoiceDueCents,
    getLinkedToInvoice,
    getLinkedToVoucher,
    getVoucherFreeCents,
    money,
    monthFmt,
    rupees
} from './outsideFleetMath';
import BankSelector from '../common/BankSelector';

export const FinalBillModal = ({
    initialVendorId = '',
    initialDutyIds = [],
    defaultDate,
    periodState,
    rangeStart,
    rangeEnd,
    workspace,
    onSubmitBill,
    onClose
}) => {
    const [vendorId, setVendorId] = useState(initialVendorId);
    const [includeEarlier, setIncludeEarlier] = useState(false);
    const [number, setNumber] = useState('');
    const [date, setDate] = useState(defaultDate);
    const [selectedIds, setSelectedIds] = useState(() => new Set(initialDutyIds));
    const [selectedOffsets, setSelectedOffsets] = useState(() => new Set());
    const [delta, setDelta] = useState('0');
    const [reason, setReason] = useState('');
    const [presented, setPresented] = useState('');
    const [note, setNote] = useState('');
    const [held, setHeld] = useState(false);
    const [file, setFile] = useState(null);
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const availableDuties = useMemo(() => {
        if (!vendorId) return [];
        return workspace.duties
            .filter((d) => {
                if (d.vendorId !== vendorId || d.side !== 'buy' || getBillForDuty(d.id, workspace.invoices)) {
                    return false;
                }
                if (includeEarlier) return d.date <= rangeEnd;
                return d.date >= rangeStart && d.date <= rangeEnd;
            })
            .sort((a, b) => a.date.localeCompare(b.date));
    }, [vendorId, includeEarlier, workspace.duties, workspace.invoices, rangeStart, rangeEnd]);

    // Ensure pre-selected duties from past months still appear if needed
    useEffect(() => {
        if (initialDutyIds?.length) {
            const hasOutside = workspace.duties.some(
                (d) => initialDutyIds.includes(d.id) && d.date < rangeStart
            );
            if (hasOutside) setIncludeEarlier(true);
        }
    }, [initialDutyIds, workspace.duties, rangeStart]);

    const selectedDuties = useMemo(
        () => availableDuties.filter((d) => selectedIds.has(d.id)),
        [availableDuties, selectedIds]
    );

    const availableOffsets = useMemo(() => {
        if (!vendorId) return [];
        const creditMap = new Map(workspace.vouchers.map((v) => [v.id, v]));
        const payableMap = new Map(workspace.invoices.map((i) => [i.id, i]));
        return workspace.vouchers
            .filter(
                (v) =>
                    v.vendorId === vendorId &&
                    v.kind === 'sell' &&
                    v.date <= date &&
                    getVoucherFreeCents(v, workspace.allocations, payableMap) > 0
            )
            .map((v) => ({
                ...v,
                freeCents: getVoucherFreeCents(v, workspace.allocations, payableMap)
            }))
            .sort((a, b) => a.date.localeCompare(b.date));
    }, [vendorId, date, workspace.vouchers, workspace.invoices, workspace.allocations]);

    const baseCents = selectedDuties.reduce((s, d) => s + d.amountCents, 0);
    const deltaCents = cents(delta || 0);
    const grossCents = baseCents + deltaCents;
    const offsetSumCents = availableOffsets
        .filter((o) => selectedOffsets.has(o.id))
        .reduce((s, o) => s + o.freeCents, 0);
    const offsetAppliedCents = Math.max(0, Math.min(grossCents, offsetSumCents));
    const dutyById = useMemo(() => new Map(workspace.duties.map((d) => [d.id, d])), [workspace.duties]);

    const handleVendorChange = (nextVid) => {
        setVendorId(nextVid);
        setSelectedIds(new Set());
        setSelectedOffsets(new Set());
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        if (!vendorId || !number.trim() || !date || !selectedDuties.length || baseCents <= 0) {
            setError('Select vendor, at least one unbilled buy duty, invoice number and date.');
            return;
        }
        if (!(grossCents > 0) || (deltaCents !== 0 && !reason.trim())) {
            setError('Check the total and give a reason for the adjustment.');
            return;
        }
        if (selectedDuties.some((d) => d.date > date)) {
            setError('Bill posting date cannot precede a selected duty date.');
            return;
        }
        if (presented !== '' && cents(presented) !== grossCents) {
            setError('Presented invoice total does not match the calculated face amount.');
            return;
        }
        if (file && file.size > 5 * 1024 * 1024) {
            setError('Invoice attachment must be 5 MB or smaller.');
            return;
        }

        setSubmitting(true);
        try {
            const fd = new FormData();
            fd.append('vendorId', vendorId);
            fd.append('number', number.trim());
            fd.append('date', date);
            fd.append('serviceMonth', periodState.month);
            fd.append('serviceRange', formatPeriodLabel('ledger', periodState));
            fd.append('dutyIds', JSON.stringify(selectedDuties.map((d) => d.id)));
            fd.append('offsetVoucherIds', JSON.stringify([...selectedOffsets]));
            fd.append('delta', String(rupees(deltaCents)));
            fd.append('reason', reason.trim());
            if (presented !== '') fd.append('presented', String(presented));
            fd.append('note', note.trim());
            fd.append('held', String(held));
            if (file) fd.append('attachment', file);

            await onSubmitBill(fd);
        } catch (err) {
            setError(err?.response?.data?.message || err.message || 'Unable to finalize bill.');
        } finally {
            setSubmitting(false);
        }
    };

    const presentedMismatch = presented !== '' && cents(presented) !== grossCents;

    return (
        <ModalShell
            title="Create Final Vendor Bill"
            wide
            error={error}
            submitLabel="Finalize & post ledger"
            submitting={submitting}
            onClose={onClose}
            onSubmit={handleSubmit}
        >
            <div className="of-form-grid">
                <div className="of-field">
                    <label>Vendor account *</label>
                    <select className="of-select" required value={vendorId} onChange={(e) => handleVendorChange(e.target.value)}>
                        <option value="">Select vendor</option>
                        {workspace.vendors.map((v) => (
                            <option key={v.id} value={v.id}>{v.name}</option>
                        ))}
                    </select>
                </div>
                <div className="of-field">
                    <label>Service period</label>
                    <div style={{ paddingTop: '6px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                        <span>{formatPeriodLabel('ledger', periodState)}</span>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', cursor: 'pointer', color: '#ffc226' }}>
                            <input
                                type="checkbox"
                                checked={includeEarlier}
                                onChange={(e) => setIncludeEarlier(e.target.checked)}
                            />
                            Include earlier unbilled
                        </label>
                    </div>
                </div>
                <div className="of-field">
                    <label>Vendor invoice number *</label>
                    <input
                        className="of-input"
                        required
                        maxLength={80}
                        placeholder="Enter vendor bill no."
                        value={number}
                        onChange={(e) => setNumber(e.target.value)}
                    />
                </div>
                <div className="of-field">
                    <label>Bill / posting date *</label>
                    <input className="of-input" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
                </div>
            </div>

            <div className="of-form-box">
                <div className="of-form-title">1. Reconcile unbilled buy duties</div>
                {!vendorId ? (
                    <p className="of-sub">Select a vendor account first.</p>
                ) : availableDuties.length === 0 ? (
                    <p className="of-sub">No unbilled buy duties in this period. Try checking "Include earlier unbilled".</p>
                ) : (
                    <>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                            <span className="of-sub">{availableDuties.length} unbilled buy duties</span>
                            <div style={{ display: 'flex', gap: '8px' }}>
                                <button
                                    type="button"
                                    className="of-btn sm outline"
                                    onClick={() => setSelectedIds(new Set(availableDuties.map((d) => d.id)))}
                                >
                                    Select all
                                </button>
                                <button
                                    type="button"
                                    className="of-btn sm ghost"
                                    onClick={() => setSelectedIds(new Set())}
                                >
                                    Clear
                                </button>
                            </div>
                        </div>
                        <div className="of-bill-lines">
                            {availableDuties.map((d) => (
                                <label key={d.id} className="of-select-line">
                                    <input
                                        type="checkbox"
                                        checked={selectedIds.has(d.id)}
                                        onChange={(e) => {
                                            const next = new Set(selectedIds);
                                            if (e.target.checked) next.add(d.id);
                                            else next.delete(d.id);
                                            setSelectedIds(next);
                                        }}
                                    />
                                    <div className="label">
                                        <strong>{(d.provider ? `${d.provider} · ` : '') + d.client} · {d.plate}</strong>
                                        <div className="of-sub">{dateFmt(d.date)} · {d.category || 'Regular supply'}</div>
                                    </div>
                                    <strong>{money(d.amountCents)}</strong>
                                </label>
                            ))}
                        </div>
                    </>
                )}
            </div>

            <div className="of-form-box">
                <div className="of-form-title">2. Apply sell-car settlements</div>
                {availableOffsets.length === 0 ? (
                    <p className="of-sub">No available sell adjustments for this vendor on or before the bill date.</p>
                ) : (
                    <>
                        <p className="of-sub" style={{ marginBottom: '9px' }}>
                            Selected sell vouchers offset this bill. They are already posted as debits and will not post again.
                        </p>
                        <div className="of-bill-lines">
                            {availableOffsets.map((vc) => {
                                const relDuty = vc.dutyId ? dutyById.get(vc.dutyId) : null;
                                return (
                                    <label key={vc.id} className="of-select-line">
                                        <input
                                            type="checkbox"
                                            checked={selectedOffsets.has(vc.id)}
                                            onChange={(e) => {
                                                const next = new Set(selectedOffsets);
                                                if (e.target.checked) next.add(vc.id);
                                                else next.delete(vc.id);
                                                setSelectedOffsets(next);
                                            }}
                                        />
                                        <div className="label">
                                            <strong>{vc.number} · {relDuty?.client || 'Sell duty'}</strong>
                                            <div className="of-sub">{dateFmt(vc.date)} · {relDuty?.category || ''} · {relDuty?.plate || vc.ref}</div>
                                        </div>
                                        <strong className="of-green">{money(vc.freeCents)}</strong>
                                    </label>
                                );
                            })}
                        </div>
                    </>
                )}
            </div>

            <div className="of-form-box">
                <div className="of-form-title">3. Match vendor invoice</div>
                <div className="of-form-grid">
                    <div className="of-field">
                        <label>Invoice difference (₹) · signed</label>
                        <input
                            className="of-input"
                            type="number"
                            step="0.01"
                            value={delta}
                            onChange={(e) => setDelta(e.target.value)}
                        />
                        <div className="help">Enter a surcharge or deduction, before sell offsets.</div>
                    </div>
                    <div className="of-field">
                        <label>Adjustment reason</label>
                        <input className="of-input" maxLength={120} value={reason} onChange={(e) => setReason(e.target.value)} />
                    </div>
                    <div className="of-field">
                        <label>Presented invoice total (₹)</label>
                        <input
                            className="of-input"
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="Leave blank to use calculated total"
                            value={presented}
                            onChange={(e) => setPresented(e.target.value)}
                        />
                    </div>
                    <div className="of-field">
                        <label>Upload vendor bill (optional)</label>
                        <input
                            className="of-input"
                            type="file"
                            accept="application/pdf,image/png,image/jpeg,image/webp"
                            onChange={(e) => setFile(e.target.files?.[0] || null)}
                        />
                        <div className="help">PDF / image, up to 5 MB.</div>
                    </div>
                    <div className="of-field of-span2">
                        <label>Remarks / reconciliation note</label>
                        <textarea className="of-textarea" maxLength={250} value={note} onChange={(e) => setNote(e.target.value)} />
                    </div>
                    <div className="of-field of-span2">
                        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                            <input type="checkbox" checked={held} onChange={(e) => setHeld(e.target.checked)} />
                            Mark bill as payment on hold
                        </label>
                    </div>
                </div>

                <div style={{ marginTop: '12px' }}>
                    {[
                        [`Selected duties · ${selectedDuties.length}`, baseCents],
                        ['Manual invoice difference', deltaCents],
                        ['Invoice total', grossCents],
                        ['Sell settlements applied', -offsetAppliedCents],
                        ['Remaining payable', grossCents - offsetAppliedCents]
                    ].map(([lbl, val]) => (
                        <div key={lbl} className="of-summary-line">
                            <span>{lbl}</span>
                            <strong>{money(val)}</strong>
                        </div>
                    ))}
                    {presentedMismatch && (
                        <p className="of-red" style={{ fontSize: '12px', marginTop: '6px' }}>
                            Enter the difference between the presented invoice and selected duties.
                        </p>
                    )}
                </div>
            </div>
        </ModalShell>
    );
};

export const BillDetailModal = ({
    bill,
    workspace,
    creditMap,
    onToggleHold,
    onReplaceAttachment,
    onPayInvoice,
    onAllocateInvoice,
    onClose
}) => {
    const links = getLinkedToInvoice(bill.id, workspace.allocations, creditMap);
    const sellApplied = links
        .filter((a) => creditMap.get(a.voucherId)?.kind === 'sell')
        .reduce((s, a) => s + a.amountCents, 0);
    const paidApplied = links
        .filter((a) => creditMap.get(a.voucherId)?.kind !== 'sell')
        .reduce((s, a) => s + a.amountCents, 0);
    const due = getInvoiceDueCents(bill, workspace.allocations, creditMap);
    const dutyMap = new Map(workspace.duties.map((d) => [d.id, d]));

    const statusChip = !due
        ? <Chip tone="green">Settled</Chip>
        : bill.held
        ? <Chip tone="red">On hold</Chip>
        : due < bill.grossCents
        ? <Chip tone="gold">Part paid / offset</Chip>
        : <Chip tone="gold">Pending</Chip>;

    const handleFileSelect = async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        const fd = new FormData();
        fd.append('file', f);
        await onReplaceAttachment(bill.id, fd);
    };

    return (
        <ModalShell title={`Final bill · ${bill.number}`} wide onClose={onClose}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <div>
                    <h2 style={{ margin: 0 }}>{bill.payeeName || bill.vendorName}</h2>
                    <p className="of-sub">
                        {dateFmt(bill.date)} · Service {bill.serviceRange || monthFmt(bill.serviceMonth)} · {(bill.categories || []).join(' · ')}
                    </p>
                </div>
                {statusChip}
            </div>

            <div className="of-form-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <strong>{bill.attachment?.name || 'No vendor file attached'}</strong>
                    <label className="of-btn sm outline" style={{ cursor: 'pointer' }}>
                        {bill.attachment?.url ? 'Replace file' : 'Attach bill'}
                        <input
                            type="file"
                            hidden
                            accept="application/pdf,image/png,image/jpeg,image/webp"
                            onChange={handleFileSelect}
                        />
                    </label>
                </div>
                {bill.attachment?.url && (
                    <div style={{ marginTop: '12px' }}>
                        {bill.attachment.mimeType === 'application/pdf' ? (
                            <object type="application/pdf" width="100%" height="280" data={bill.attachment.url}>
                                Download PDF below to view.
                            </object>
                        ) : (
                            <img alt="Vendor invoice" src={bill.attachment.url} style={{ maxWidth: '100%', maxHeight: '360px', borderRadius: '8px' }} />
                        )}
                    </div>
                )}
            </div>

            <div className="of-form-box">
                <div className="of-summary-line"><span>Purchase duty value</span><strong>{money(bill.baseCents)}</strong></div>
                <div className="of-summary-line"><span>Manual difference</span><strong>{money(bill.deltaCents)}</strong></div>
                {bill.reason && <p className="of-sub">{bill.reason}</p>}
                <div className="of-summary-line"><span>Vendor presented invoice</span><strong>{money(bill.faceCents)}</strong></div>
                <div className="of-summary-line"><strong>Gross posting (Cr)</strong><strong>{money(bill.grossCents)}</strong></div>
                <div className="of-summary-line"><span>Sell-car adjustments allocated</span><strong className="of-green">− {money(sellApplied)}</strong></div>
                <div className="of-summary-line"><span>Bank / cash or advance allocated</span><strong className="of-green">− {money(paidApplied)}</strong></div>
                <div className="of-summary-line">
                    <strong>Remaining payable · all dates</strong>
                    <h2 className="of-gold" style={{ margin: 0 }}>{money(due)}</h2>
                </div>
            </div>

            <div className="of-form-box">
                <div className="of-form-title">Linked duties · {bill.dutyIds.length}</div>
                <div className="of-bill-lines">
                    {bill.dutyIds.map((id) => dutyMap.get(id)).filter(Boolean).map((d) => (
                        <div key={d.id} className="of-select-line">
                            <div className="label">
                                <strong>{d.plate} · {d.client}</strong>
                                <div className="of-sub">{dateFmt(d.date)} · {d.category || 'Regular supply'}</div>
                            </div>
                            <strong>{money(d.amountCents)}</strong>
                        </div>
                    ))}
                </div>
            </div>

            <div className="of-form-box">
                <div className="of-form-title">Linked payments / settlements</div>
                {links.length === 0 ? (
                    <p className="of-sub">No settlements yet.</p>
                ) : (
                    links.map((a) => {
                        const vc = creditMap.get(a.voucherId);
                        return (
                            <div key={a.id} className="of-summary-line">
                                <div>
                                    <strong>{vc?.number}</strong>
                                    <div className="of-sub">{dateFmt(vc?.date)} · {vc?.method}</div>
                                </div>
                                <strong>{money(a.amountCents)}</strong>
                            </div>
                        );
                    })
                )}
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {bill.attachment?.url ? (
                    <a className="of-btn outline" href={bill.attachment.url} download={bill.attachment.name}>
                        ↓ {bill.attachment.name}
                    </a>
                ) : (
                    <span className="of-sub">No attachment</span>
                )}
                {due > 0 && (
                    <>
                        {!bill.held && (
                            <>
                                <button type="button" className="of-btn success" onClick={() => onPayInvoice(bill)}>
                                    + Pay invoice
                                </button>
                                <button type="button" className="of-btn outline" onClick={() => onAllocateInvoice(bill)}>
                                    Apply existing credit
                                </button>
                            </>
                        )}
                        <button type="button" className="of-btn ghost" onClick={() => onToggleHold(bill.id)}>
                            {bill.held ? 'Release hold' : 'Hold payment'}
                        </button>
                    </>
                )}
            </div>
            {bill.note && <p className="of-sub">{bill.note}</p>}
        </ModalShell>
    );
};

export const PaymentFormModal = ({
    editingVoucher = null,
    initialVendorId = '',
    initialBill = null,
    defaultDate,
    workspace,
    payableList,
    creditMap,
    bankAccounts,
    onSavePayment,
    onClose
}) => {
    const isEdit = Boolean(editingVoucher);
    const [vendorId, setVendorId] = useState(editingVoucher?.vendorId || initialBill?.vendorId || initialVendorId || '');
    const [date, setDate] = useState(
        editingVoucher?.date || (initialBill && initialBill.date > defaultDate ? initialBill.date : defaultDate)
    );
    const initAmt = editingVoucher
        ? String(rupees(editingVoucher.amountCents))
        : initialBill
        ? String(rupees(getInvoiceDueCents(initialBill, workspace.allocations, creditMap)))
        : '';
    const [amount, setAmount] = useState(initAmt);
    const [payKind, setPayKind] = useState(editingVoucher?.kind || 'payment');
    const [method, setMethod] = useState(editingVoucher?.method || 'Bank transfer');
    const [bankAccountId, setBankAccountId] = useState(editingVoucher?.bankAccountId || bankAccounts?.[0]?._id || '');
    const [paidBy, setPaidBy] = useState(editingVoucher?.paidBy || 'Company');
    const [ref, setRef] = useState(editingVoucher?.ref || '');
    const [note, setNote] = useState(editingVoucher?.note || '');
    const [selectedBillIds, setSelectedBillIds] = useState(() => new Set(initialBill ? [initialBill.id] : []));
    const [touched, setTouched] = useState(Boolean(initialBill));
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const selectedVendor = workspace.vendors.find((v) => v.id === vendorId);

    const eligibleBills = useMemo(() => {
        if (!vendorId) return [];
        return payableList
            .filter(
                (i) =>
                    i.vendorId === vendorId &&
                    i.date <= date &&
                    getInvoiceDueCents(i, workspace.allocations, creditMap) > 0
            )
            .sort((a, b) => a.date.localeCompare(b.date));
    }, [vendorId, date, payableList, workspace.allocations, creditMap]);

    useEffect(() => {
        if (!isEdit && !touched && payKind === 'payment' && selectedVendor?.type !== 'casual') {
            setSelectedBillIds(new Set(eligibleBills.filter((b) => !b.held).map((b) => b.id)));
        }
    }, [isEdit, touched, payKind, selectedVendor, eligibleBills]);

    const selectedPayables = eligibleBills.filter((b) => selectedBillIds.has(b.id));
    const amountCents = cents(amount || 0);

    const plan = useMemo(() => {
        const max = selectedPayables.reduce((s, b) => s + getInvoiceDueCents(b, workspace.allocations, creditMap), 0);
        let remaining = amountCents;
        const alloc = [];
        for (const b of selectedPayables) {
            const due = getInvoiceDueCents(b, workspace.allocations, creditMap);
            const take = Math.min(Math.max(0, remaining), due);
            if (take > 0) {
                alloc.push({ bill: b, amountCents: take });
                remaining -= take;
            }
        }
        return { max, remaining, alloc };
    }, [selectedPayables, amountCents, workspace.allocations, creditMap]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        if (!vendorId || !date || !Number.isFinite(amountCents) || amountCents <= 0) {
            setError('Select vendor, date and positive payment amount.');
            return;
        }
        if (!isEdit && payKind === 'payment') {
            if (selectedVendor?.type === 'casual' && plan.alloc.length !== 1) {
                setError('Select one casual bill for this payment.');
                return;
            }
            if (!plan.alloc.length || plan.remaining !== 0) {
                setError('Select invoices with sufficient due amounts, or record an Advance.');
                return;
            }
            if (plan.alloc.some((a) => a.bill.held)) {
                setError('Release the hold in bill details first.');
                return;
            }
        }

        setSubmitting(true);
        try {
            await onSavePayment({
                id: editingVoucher?.id,
                vendorId,
                date,
                amount: Number(amount),
                kind: payKind,
                method,
                bankAccountId: paidBy === 'Company' && method !== 'Cash' && method !== 'Other' ? bankAccountId : null,
                paidBy: method === 'Other' ? 'Others' : paidBy,
                ref: ref.trim(),
                note: note.trim(),
                allocations:
                    !isEdit && payKind === 'payment'
                        ? plan.alloc.map((a) => ({
                              targetKind: a.bill.targetKind || 'bill',
                              targetId: a.bill.id,
                              amount: rupees(a.amountCents)
                          }))
                        : []
            });
        } catch (err) {
            setError(err?.response?.data?.message || err.message || 'Unable to save payment voucher.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <ModalShell
            title={isEdit ? 'Edit Payment Voucher' : 'Record Vendor Payment'}
            wide
            error={error}
            submitLabel={isEdit ? 'Update voucher' : 'Save payment voucher'}
            submitting={submitting}
            onClose={onClose}
            onSubmit={handleSubmit}
        >
            <div className="of-form-grid">
                <div className="of-field">
                    <label>Vendor account *</label>
                    <select
                        className="of-select"
                        required
                        disabled={isEdit}
                        value={vendorId}
                        onChange={(e) => {
                            setVendorId(e.target.value);
                            setSelectedBillIds(new Set());
                            setTouched(false);
                        }}
                    >
                        <option value="">Select vendor</option>
                        {workspace.vendors.map((v) => (
                            <option key={v.id} value={v.id}>{v.name}</option>
                        ))}
                    </select>
                </div>
                <div className="of-field">
                    <label>Payment date *</label>
                    <input className="of-input" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
                </div>
                <div className="of-field">
                    <label>Payment amount (₹) *</label>
                    <input
                        className="of-input"
                        type="number"
                        required
                        min="0.01"
                        step="0.01"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                    />
                </div>
                <div className="of-field">
                    <label>Payment method</label>
                    <select className="of-select" value={method} onChange={(e) => setMethod(e.target.value)}>
                        {['Bank transfer', 'UPI', 'Cash', 'Cheque', 'Other'].map((m) => (
                            <option key={m} value={m}>{m}</option>
                        ))}
                    </select>
                </div>
                <div className="of-field">
                    <label>Transaction reference</label>
                    <input
                        className="of-input"
                        maxLength={100}
                        placeholder="Bank / UPI reference"
                        value={ref}
                        onChange={(e) => setRef(e.target.value)}
                    />
                </div>
                <div className="of-field">
                    <label>Allocation / Voucher type</label>
                    <select className="of-select" disabled={isEdit} value={payKind} onChange={(e) => setPayKind(e.target.value)}>
                        <option value="payment">Invoices / opening balance</option>
                        <option value="advance">Advance / unallocated payment</option>
                        <option value="receipt">Receipt from vendor (IN)</option>
                    </select>
                </div>

                {method !== 'Other' && (
                    <div className="of-field">
                        <label>Paid / Received By</label>
                        <select className="of-select" value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
                            <option value="Company">Company (Syncs to Bank / Cash Book)</option>
                            <option value="Others">Others / Personal (No Company Book hit)</option>
                        </select>
                    </div>
                )}

                {paidBy === 'Company' && method !== 'Cash' && method !== 'Other' && (
                    <div className="of-field">
                        <BankSelector
                            bankAccounts={bankAccounts}
                            value={bankAccountId}
                            amount={amount}
                            onChange={setBankAccountId}
                            type={payKind === 'receipt' ? 'IN' : 'OUT'}
                            label={payKind === 'receipt' ? 'Deposit into Bank Account' : 'Deduct from Bank Account'}
                        />
                    </div>
                )}

                {!isEdit && (
                    <div className="of-span2 of-form-box">
                        <div className="of-form-title">Choose bills or opening balance</div>
                        {payKind === 'advance' ? (
                            <p className="of-sub">
                                This creates an unallocated advance debit in this vendor's ledger. It can be applied to an invoice later.
                            </p>
                        ) : payKind === 'receipt' ? (
                            <p className="of-sub">
                                This records cash/bank received back from the vendor (Credit entry in Vendor Ledger).
                            </p>
                        ) : eligibleBills.length === 0 ? (
                            <p className="of-sub">No outstanding invoices as at this payment date. Select Advance if applicable.</p>
                        ) : (
                            <>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                                    <span className="of-sub">All outstanding invoices as of voucher date</span>
                                    <button
                                        type="button"
                                        className="of-btn sm outline"
                                        onClick={() => {
                                            setTouched(true);
                                            setSelectedBillIds(new Set(eligibleBills.filter((b) => !b.held).map((b) => b.id)));
                                        }}
                                    >
                                        Select all
                                    </button>
                                </div>
                                <div className="of-bill-lines">
                                    {eligibleBills.map((b) => {
                                        const due = getInvoiceDueCents(b, workspace.allocations, creditMap);
                                        return (
                                            <label key={b.id} className="of-select-line">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedBillIds.has(b.id)}
                                                    onChange={(e) => {
                                                        setTouched(true);
                                                        const next = new Set(selectedBillIds);
                                                        if (e.target.checked) next.add(b.id);
                                                        else next.delete(b.id);
                                                        setSelectedBillIds(next);
                                                    }}
                                                />
                                                <div className="label">
                                                    <strong>
                                                        {b.number} · {b.payeeName || b.vendorName}
                                                        {b.categories?.length ? ` · ${b.categories.join(' · ')}` : ''}
                                                    </strong>
                                                    <div className="of-sub">
                                                        {dateFmt(b.date)} · {monthFmt(b.serviceMonth)}
                                                        {b.held ? ' · ON HOLD' : ''}
                                                    </div>
                                                </div>
                                                <strong className="of-gold">{money(due)}</strong>
                                            </label>
                                        );
                                    })}
                                </div>
                            </>
                        )}

                        {payKind === 'payment' && (
                            <div style={{ marginTop: '12px' }}>
                                <div className="of-summary-line">
                                    <span>Selected invoice outstanding</span>
                                    <strong>{money(plan.max)}</strong>
                                </div>
                                {plan.alloc.map((a) => (
                                    <div key={a.bill.id} className="of-summary-line">
                                        <span>{a.bill.number}</span>
                                        <strong>{money(a.amountCents)}</strong>
                                    </div>
                                ))}
                                {plan.remaining > 0 ? (
                                    <div className="of-callout error">
                                        Amount exceeds selected dues by {money(plan.remaining)}. Reduce payment or use a separate Advance voucher.
                                    </div>
                                ) : (
                                    <div className="of-summary-line">
                                        <strong>Remaining selected balance</strong>
                                        <h3 className="of-gold" style={{ margin: 0 }}>{money(plan.max - amountCents)}</h3>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}

                <div className="of-field of-span2">
                    <label>Payment remarks</label>
                    <textarea className="of-textarea" maxLength={250} value={note} onChange={(e) => setNote(e.target.value)} />
                </div>
            </div>

            <div className="of-callout info">
                {paidBy === 'Company' && method !== 'Other'
                    ? `Company ${method} vouchers sync live with ${method === 'Cash' ? 'Cash Book' : 'Bank Book'}. Held bills require Hold Release before settlement.`
                    : 'Paid by Others/Personal updates the Vendor Ledger without altering Company Bank or Cash balances.'}
            </div>
        </ModalShell>
    );
};

export const AllocateCreditModal = ({
    initialVendorId = '',
    initialBill = null,
    initialVoucher = null,
    defaultDate,
    workspace,
    creditList,
    payableList,
    creditMap,
    payableMap,
    onAllocate,
    onClose
}) => {
    const [vendorId, setVendorId] = useState(initialBill?.vendorId || initialVoucher?.vendorId || initialVendorId || '');
    const [date, setDate] = useState(initialBill && initialBill.date > defaultDate ? initialBill.date : defaultDate);
    const [fromVoucherId, setFromVoucherId] = useState(initialVoucher?.id || '');
    const [toInvoiceId, setToInvoiceId] = useState(initialBill?.id || '');
    const [amount, setAmount] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const unusedVouchers = useMemo(
        () =>
            creditList.filter(
                (v) =>
                    v.vendorId === vendorId &&
                    v.kind !== 'receipt' &&
                    v.date <= date &&
                    getVoucherFreeCents(v, workspace.allocations, payableMap) > 0
            ),
        [creditList, vendorId, date, workspace.allocations, payableMap]
    );

    const outstandingBills = useMemo(
        () =>
            payableList.filter(
                (i) =>
                    !i.held &&
                    i.vendorId === vendorId &&
                    i.date <= date &&
                    getInvoiceDueCents(i, workspace.allocations, creditMap) > 0
            ),
        [payableList, vendorId, date, workspace.allocations, creditMap]
    );

    const selectedVoucher = unusedVouchers.find((v) => v.id === fromVoucherId);
    const selectedBill = outstandingBills.find((b) => b.id === toInvoiceId);
    const maxCents =
        selectedVoucher && selectedBill
            ? Math.min(
                  getVoucherFreeCents(selectedVoucher, workspace.allocations, payableMap),
                  getInvoiceDueCents(selectedBill, workspace.allocations, creditMap)
              )
            : 0;

    useEffect(() => {
        if (maxCents > 0) setAmount(String(rupees(maxCents)));
    }, [maxCents]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        const amtCents = cents(amount);
        if (!selectedVoucher || !selectedBill || amtCents <= 0 || amtCents > maxCents) {
            setError('Choose compatible existing credit and invoice; amount cannot exceed remaining balances.');
            return;
        }
        setSubmitting(true);
        try {
            await onAllocate({
                vendorId,
                date,
                voucherKind: selectedVoucher.kind,
                voucherId: selectedVoucher.id,
                targetKind: selectedBill.targetKind || 'bill',
                targetId: selectedBill.id,
                amount: Number(amount)
            });
        } catch (err) {
            setError(err?.response?.data?.message || err.message || 'Allocation failed.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <ModalShell
            title="Allocate existing settlement / advance"
            submitLabel="Apply allocation"
            submitting={submitting}
            error={error}
            onClose={onClose}
            onSubmit={handleSubmit}
        >
            <div className="of-callout info">
                Applying an existing sell adjustment or advance only links the existing debit voucher to a bill. It does not create another financial entry.
            </div>
            <div className="of-form-grid">
                <div className="of-field">
                    <label>Vendor account *</label>
                    <select className="of-select" required value={vendorId} onChange={(e) => { setVendorId(e.target.value); setFromVoucherId(''); setToInvoiceId(''); }}>
                        <option value="">Select vendor</option>
                        {workspace.vendors.map((v) => (
                            <option key={v.id} value={v.id}>{v.name}</option>
                        ))}
                    </select>
                </div>
                <div className="of-field">
                    <label>Allocation date *</label>
                    <input className="of-input" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
                </div>
                <div className="of-field of-span2">
                    <label>Unused sell adjustment / advance *</label>
                    <select className="of-select" required value={fromVoucherId} onChange={(e) => setFromVoucherId(e.target.value)}>
                        <option value="">Select debit voucher</option>
                        {unusedVouchers.map((v) => (
                            <option key={v.id} value={v.id}>
                                {v.number} · {v.method} · {money(getVoucherFreeCents(v, workspace.allocations, payableMap))} unused
                            </option>
                        ))}
                    </select>
                </div>
                <div className="of-field of-span2">
                    <label>Outstanding invoice *</label>
                    <select className="of-select" required value={toInvoiceId} onChange={(e) => setToInvoiceId(e.target.value)}>
                        <option value="">Select invoice</option>
                        {outstandingBills.map((i) => (
                            <option key={i.id} value={i.id}>
                                {i.number} · {money(getInvoiceDueCents(i, workspace.allocations, creditMap))} due
                            </option>
                        ))}
                    </select>
                </div>
                <div className="of-field">
                    <label>Amount to allocate (₹) *</label>
                    <input
                        className="of-input"
                        type="number"
                        required
                        min="0.01"
                        step="0.01"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                    />
                </div>
                <div className="of-field">
                    <label>Maximum allocation</label>
                    <h3 className="of-gold" style={{ margin: '6px 0 0' }}>{money(maxCents)}</h3>
                </div>
            </div>
        </ModalShell>
    );
};

export const VoucherDetailModal = ({
    voucher,
    workspace,
    payableMap,
    onAllocate,
    onShowDuty,
    onShowInvoice,
    onEditPayment,
    onDeletePayment,
    onClose
}) => {
    const links = getLinkedToVoucher(voucher.id, workspace.allocations, payableMap);
    const free = getVoucherFreeCents(voucher, workspace.allocations, payableMap);
    const titleType =
        voucher.kind === 'sell'
            ? 'Sell settlement'
            : voucher.kind === 'advance'
            ? 'Advance payment'
            : voucher.kind === 'receipt'
            ? 'Receipt'
            : 'Payment voucher';

    return (
        <ModalShell title={`${voucher.number} · ${titleType}`} onClose={onClose}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                <div>
                    <h2 style={{ margin: 0 }}>{voucher.vendorName}</h2>
                    <p className="of-sub">{dateFmt(voucher.date)} · {voucher.method}</p>
                </div>
                <h2 className="of-gold" style={{ margin: 0 }}>{money(voucher.amountCents)}</h2>
            </div>

            <div className="of-form-box">
                <div className="of-summary-line"><span>Voucher reference</span><strong>{voucher.ref || '—'}</strong></div>
                <div className="of-summary-line"><span>Particulars</span><strong>{voucher.note || '—'}</strong></div>
                <div className="of-summary-line"><strong>Unallocated debit</strong><strong>{money(free)}</strong></div>
            </div>

            <div className="of-form-box">
                <div className="of-form-title">Invoice allocations</div>
                {links.length === 0 ? (
                    <p className="of-sub">No invoice allocation yet.</p>
                ) : (
                    links.map((a) => {
                        const target = payableMap.get(a.invoiceId);
                        return (
                            <div key={a.id} className="of-summary-line">
                                <div>
                                    <strong>{target?.number || 'Bill'}</strong>
                                    <div className="of-sub">{dateFmt(a.date)}</div>
                                </div>
                                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                    <strong>{money(a.amountCents)}</strong>
                                    {target && target.targetKind !== 'opening_cr' && (
                                        <button type="button" className="of-btn sm ghost" onClick={() => onShowInvoice(target)}>
                                            View
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {free > 0 && voucher.kind !== 'receipt' && (
                    <button type="button" className="of-btn outline" onClick={() => onAllocate(voucher)}>
                        Allocate to invoice
                    </button>
                )}
                {voucher.dutyId && (
                    <button
                        type="button"
                        className="of-btn ghost"
                        onClick={() => {
                            const d = workspace.duties.find((x) => x.id === voucher.dutyId);
                            if (d) onShowDuty(d);
                        }}
                    >
                        View original sell duty
                    </button>
                )}
                {voucher.editable && (
                    <>
                        <button type="button" className="of-btn outline" onClick={() => onEditPayment(voucher)}>
                            Edit voucher
                        </button>
                        <button type="button" className="of-btn danger" onClick={() => onDeletePayment(voucher.id)}>
                            Delete voucher
                        </button>
                    </>
                )}
            </div>

            <div className="of-callout info">
                {voucher.kind === 'sell'
                    ? 'This is a non-cash debit, not a bank or cash payment.'
                    : 'Payment records sync cleanly with your company Bank / Cash Book.'}
            </div>
        </ModalShell>
    );
};
