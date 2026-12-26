import { todayIST } from '../../utils/istUtils';

export { todayIST };
export const cents = (v) => Math.round((Number(v) || 0) * 100);
export const rupees = (p) => Math.round(Number(p) || 0) / 100;

export const money = (paise) => {
    const val = Number(paise) || 0;
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: val % 100 !== 0 ? 2 : 0,
        maximumFractionDigits: 2
    }).format(val / 100);
};

export const normSymbol = (str) =>
    String(str || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');

export const normPlate = (str) =>
    String(str || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();

export const dateFmt = (yyyyMmDd) => {
    if (!yyyyMmDd || !/^\d{4}-\d{2}-\d{2}$/.test(String(yyyyMmDd))) return yyyyMmDd || '—';
    const d = new Date(`${yyyyMmDd}T12:00:00`);
    return isNaN(d.getTime())
        ? yyyyMmDd
        : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const monthFmt = (yyyyMm) => {
    if (!yyyyMm || !/^\d{4}-\d{2}$/.test(String(yyyyMm))) return yyyyMm || '';
    const d = new Date(`${yyyyMm}-01T12:00:00`);
    return isNaN(d.getTime())
        ? yyyyMm
        : d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
};

export const monthEnd = (yyyyMm) => {
    const [y, m] = String(yyyyMm).split('-').map(Number);
    if (!y || !m) return `${yyyyMm}-28`;
    return `${yyyyMm}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
};

export const shiftMonthStr = (yyyyMm, delta) => {
    const [y, m] = String(yyyyMm).split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const computePeriodRange = (tab, periodState) => {
    const today = todayIST();
    const m = periodState.month || today.slice(0, 7);
    const y = Number(m.slice(0, 4));
    const n = Number(m.slice(5, 7));
    const fy = y - (n < 4 ? 1 : 0);

    if (tab === 'daily') {
        return [`${m}-01`, monthEnd(m)];
    }

    switch (periodState.span) {
        case 'day': {
            const d = periodState.day || today;
            return [d, d];
        }
        case 'quarter': {
            const startD = new Date(Date.UTC(y, n - 3, 1)).toISOString().slice(0, 10);
            return [startD, monthEnd(m)];
        }
        case 'year':
            return [`${y}-01-01`, `${y}-12-31`];
        case 'fy':
            return [`${fy}-04-01`, `${fy + 1}-03-31`];
        case 'all':
            return ['2000-01-01', '2099-12-31'];
        case 'custom':
            return [periodState.from || `${m}-01`, periodState.to || monthEnd(m)];
        default:
            return [`${m}-01`, monthEnd(m)];
    }
};

export const formatPeriodLabel = (tab, periodState) => {
    if (tab === 'daily' || !periodState.span || periodState.span === 'month') {
        return monthFmt(periodState.month || todayIST().slice(0, 7));
    }
    if (periodState.span === 'all') return 'All Time (Cumulative)';
    const [s, e] = computePeriodRange(tab, periodState);
    return s === e ? dateFmt(s) : `${dateFmt(s)} – ${dateFmt(e)}`;
};

export const clampDefaultDate = (startDate, endDate) => {
    const today = todayIST();
    if (today < startDate) return startDate;
    if (today > endDate) return endDate;
    return today;
};

export const getBillForDuty = (dutyId, invoices) =>
    invoices.find((inv) => inv.dutyIds.includes(dutyId));

export const getSellVoucherForDuty = (dutyId, vouchers) =>
    vouchers.find((v) => v.kind === 'sell' && v.dutyId === dutyId);

export const buildCreditVoucherList = (workspace) => {
    const list = [...(workspace.vouchers || [])];
    for (const v of workspace.vendors || []) {
        if (v.opening?.side === 'dr' && v.opening.amountCents > 0) {
            list.push({
                id: v.id,
                vendorId: v.id,
                vendorName: v.name,
                date: v.opening.date || '2000-01-01',
                kind: 'opening_dr',
                number: 'Opening Dr',
                method: 'Existing advance',
                amountCents: v.opening.amountCents
            });
        }
    }
    return list;
};

export const buildPayableBillList = (workspace) => {
    const list = (workspace.invoices || []).map((inv) => ({
        ...inv,
        targetKind: 'bill'
    }));
    for (const v of workspace.vendors || []) {
        if (v.opening?.side === 'cr' && v.opening.amountCents > 0) {
            list.push({
                id: v.id,
                targetKind: 'opening_cr',
                vendorId: v.id,
                vendorName: v.name,
                payeeName: v.name,
                date: v.opening.date || '2000-01-01',
                grossCents: v.opening.amountCents,
                number: 'Opening balance',
                categories: [],
                serviceMonth: (v.opening.date || '').slice(0, 7),
                held: false
            });
        }
    }
    return list;
};

export const getLinkedToInvoice = (invoiceId, allocations, creditMap, asOf = '9999-12-31') =>
    allocations.filter((a) => {
        if (a.invoiceId !== invoiceId || a.date > asOf) return false;
        const v = creditMap.get(a.voucherId);
        return v ? v.date <= asOf : false;
    });

export const getLinkedToVoucher = (voucherId, allocations, payableMap, asOf = '9999-12-31') =>
    allocations.filter((a) => {
        if (a.voucherId !== voucherId || a.date > asOf) return false;
        const b = payableMap.get(a.invoiceId);
        return b ? b.date <= asOf : false;
    });

export const getInvoiceDueCents = (inv, allocations, creditMap, asOf = '9999-12-31') => {
    if (!inv || inv.date > asOf) return 0;
    const allocated = getLinkedToInvoice(inv.id, allocations, creditMap, asOf).reduce(
        (s, a) => s + a.amountCents,
        0
    );
    return Math.max(0, inv.grossCents - allocated);
};

export const getVoucherFreeCents = (v, allocations, payableMap, asOf = '9999-12-31') => {
    if (!v || v.kind === 'receipt' || v.date > asOf) return 0;
    const allocated = getLinkedToVoucher(v.id, allocations, payableMap, asOf).reduce(
        (s, a) => s + a.amountCents,
        0
    );
    return Math.max(0, v.amountCents - allocated);
};

/**
 * Builds unified chronological accounting entries for a single vendor.
 * Preserves historical Buy balances intact: unbilled Buy duties stay in Ledger as
 * provisional 'Unbilled buy duty' Cr until wrapped in a Final Vendor Bill,
 * guaranteeing zero double counting.
 */
export const buildVendorEntries = (vendorObj, workspace, billById) => {
    const vid = vendorObj.id;
    const rows = [];

    if (vendorObj.opening?.amountCents > 0 && vendorObj.opening.date) {
        const isDr = vendorObj.opening.side === 'dr';
        rows.push({
            id: `ob-${vid}`,
            refId: vid,
            date: vendorObj.opening.date,
            kind: 'opening',
            sortOrder: 0,
            type: 'Opening entry',
            number: 'OB',
            desc: 'Migrated opening balance',
            drCents: isDr ? vendorObj.opening.amountCents : 0,
            crCents: isDr ? 0 : vendorObj.opening.amountCents
        });
    }

    for (const inv of workspace.invoices || []) {
        if (inv.vendorId !== vid) continue;
        rows.push({
            id: `inv-${inv.id}`,
            refId: inv.id,
            date: inv.date,
            kind: 'invoice',
            sortOrder: 1,
            type: 'Final vendor bill',
            number: inv.number,
            desc: (inv.categories || []).join(' · ') || 'Finalized bill',
            drCents: 0,
            crCents: inv.grossCents
        });
    }

    for (const d of workspace.duties || []) {
        if (d.vendorId !== vid || d.side !== 'buy') continue;
        if (d.billId && billById.has(d.billId)) continue; // Already billed -> replaced by Final Vendor Bill
        rows.push({
            id: `ub-${d.id}`,
            refId: d.id,
            date: d.date,
            kind: 'unbilled_buy',
            sortOrder: 2,
            type: 'Unbilled buy duty',
            number: d.plate,
            desc: `${d.client}${d.category ? ` · ${d.category}` : ''}`,
            drCents: 0,
            crCents: d.amountCents
        });
    }

    const dutyById = new Map((workspace.duties || []).map((d) => [d.id, d]));
    for (const v of workspace.vouchers || []) {
        if (v.vendorId !== vid) continue;
        const relDuty = v.dutyId ? dutyById.get(v.dutyId) : null;
        const typeLabel =
            v.kind === 'sell'
                ? 'Sell car settlement'
                : v.kind === 'receipt'
                ? 'Receipt'
                : v.kind === 'advance'
                ? 'Advance payment'
                : 'Payment';
        const desc =
            v.kind === 'sell' && relDuty
                ? `${relDuty.client} · ${relDuty.plate}`
                : `${v.method || ''}${v.note ? ` · ${v.note}` : ''}`.replace(/^ · /, '');

        rows.push({
            id: `vc-${v.id}`,
            refId: v.id,
            date: v.date,
            kind: 'voucher',
            sortOrder: 3,
            type: typeLabel,
            number: v.number,
            desc,
            drCents: v.kind === 'receipt' ? 0 : v.amountCents,
            crCents: v.kind === 'receipt' ? v.amountCents : 0
        });
    }

    return rows.sort(
        (a, b) =>
            a.date.localeCompare(b.date) ||
            a.sortOrder - b.sortOrder ||
            a.id.localeCompare(b.id)
    );
};

export const computeVendorAccount = (vendorObj, workspace, billById, rangeStart, rangeEnd) => {
    const es = buildVendorEntries(vendorObj, workspace, billById);
    const prev = es.filter((r) => r.date < rangeStart);
    const period = es.filter((r) => r.date >= rangeStart && r.date <= rangeEnd);
    const openingCents = prev.reduce((s, r) => s + r.crCents - r.drCents, 0);
    const drCents = period.reduce((s, r) => s + r.drCents, 0);
    const crCents = period.reduce((s, r) => s + r.crCents, 0);
    return {
        openingCents,
        drCents,
        crCents,
        closingCents: openingCents + crCents - drCents,
        period
    };
};

export const grossUnbilledCents = (vendorId, duties, billById, asOf) =>
    duties
        .filter((d) => {
            if (d.vendorId !== vendorId || d.side !== 'buy' || d.date > asOf) return false;
            const bill = d.billId ? billById.get(d.billId) : null;
            return !bill || bill.date > asOf;
        })
        .reduce((s, d) => s + d.amountCents, 0);

export const grossInvoiceDueCents = (vendorId, invoices, allocations, creditMap, rangeStart, asOf) =>
    invoices
        .filter((inv) => inv.vendorId === vendorId && inv.date >= rangeStart && inv.date <= asOf)
        .reduce((s, inv) => s + getInvoiceDueCents(inv, allocations, creditMap, asOf), 0);

export const rateRowMode = (row) => (row?.mode === 'hourly' || Number(row?.hours) > 0 ? 'hourly' : 'fixed');

export const exportTableToCSV = (containerEl, filename) => {
    if (!containerEl) return false;
    const tables = Array.from(containerEl.querySelectorAll('table'));
    if (!tables.length) return false;
    const cleanCell = (txt) => {
        let s = String(txt || '').trim().replace(/\s+/g, ' ');
        if (/^[=+\-@]/.test(s)) s = `'${s}`;
        return `"${s.replaceAll('"', '""')}"`;
    };
    const csv = tables
        .map((t) =>
            Array.from(t.rows)
                .filter((row) => !row.classList.contains('of-column-filters'))
                .map((row) => Array.from(row.cells).map((c) => cleanCell(c.innerText)).join(','))
                .join('\n')
        )
        .join('\n\n');

    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
};
