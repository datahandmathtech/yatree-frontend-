import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from '../api/axios';
import { useCompany } from '../context/CompanyContext';
import SEO from '../components/SEO';
import { todayIST } from '../utils/istUtils';
import '../components/outsideFleet/outsideFleet.css';

import {
    buildCreditVoucherList,
    buildPayableBillList,
    buildVendorEntries,
    clampDefaultDate,
    computePeriodRange,
    exportTableToCSV,
    formatPeriodLabel,
    money,
    shiftMonthStr
} from '../components/outsideFleet/outsideFleetMath';
import { CarIcon, PeriodModal } from '../components/outsideFleet/OutsideFleetUI';
import DailyDutiesTab from '../components/outsideFleet/DailyDutiesTab';
import VendorLedgerTab, { VendorDetailView } from '../components/outsideFleet/VendorLedgerTab';
import BillsPaymentsTab from '../components/outsideFleet/BillsPaymentsTab';
import VendorDirectoryDrawer from '../components/outsideFleet/VendorDirectoryDrawer';
import VendorFormModal from '../components/outsideFleet/VendorFormModal';
import {
    DutyDetailModal,
    DutyFormModal,
    DutyMarginsModal,
    RevenueEditModal,
    SharedEventsModal
} from '../components/outsideFleet/DutyModals';
import {
    AllocateCreditModal,
    BillDetailModal,
    FinalBillModal,
    PaymentFormModal,
    VoucherDetailModal
} from '../components/outsideFleet/BillAndPaymentModals';

const EMPTY_WORKSPACE = {
    vendors: [],
    duties: [],
    invoices: [],
    vouchers: [],
    allocations: [],
    sharedEvents: [],
    companyFleet: []
};

const OutsideCars = () => {
    const { selectedCompany } = useCompany();
    const today = todayIST();

    const [workspace, setWorkspace] = useState(EMPTY_WORKSPACE);
    const [bankAccounts, setBankAccounts] = useState([]);
    const [loading, setLoading] = useState(true);

    // Navigation & Period State
    const [tab, setTab] = useState('daily'); // 'daily' | 'ledger' | 'bills'
    const [detailVendorId, setDetailVendorId] = useState(null);
    const [detailSubTab, setDetailSubTab] = useState('duties'); // 'duties' | 'statement' | 'bills' | 'payments' | 'profit'
    const [returnTab, setReturnTab] = useState('ledger');
    const [billView, setBillView] = useState('bills'); // 'bills' | 'payments'

    const [periodState, setPeriodState] = useState({
        month: today.slice(0, 7),
        span: 'month',
        day: today,
        from: '',
        to: ''
    });

    // Filters
    const [search, setSearch] = useState('');
    const [vendorFilter, setVendorFilter] = useState('all');
    const [propertyFilter, setPropertyFilter] = useState('all');
    const [sideFilter, setSideFilter] = useState('all');
    const [colFilters, setColFilters] = useState({});
    const [selectedDutyIds, setSelectedDutyIds] = useState(() => new Set());

    // Drawers, Modals & Toasts
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [modalState, setModalState] = useState(null); // { type, ...props }
    const [toastState, setToastState] = useState(null);
    const toastTimerRef = useRef(null);
    const tableRef = useRef(null);

    const showToast = useCallback((msg, isError = false) => {
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        setToastState({ msg, isError });
        toastTimerRef.current = setTimeout(() => setToastState(null), 5000);
    }, []);

    const getAuthHeaders = () => {
        const userInfo = JSON.parse(localStorage.getItem('userInfo') || '{}');
        return { Authorization: `Bearer ${userInfo?.token}` };
    };

    const fetchWorkspace = useCallback(async () => {
        if (!selectedCompany?._id) return;
        setLoading(true);
        try {
            const headers = getAuthHeaders();
            const [wsRes, banksRes] = await Promise.all([
                axios.get(`/api/outside-fleet/workspace/${selectedCompany._id}`, { headers }),
                axios
                    .get(`/api/banks/company/${selectedCompany._id}`, { headers })
                    .catch(() => axios.get(`/api/admin/bank-accounts/${selectedCompany._id}`, { headers }))
                    .catch(() => ({ data: [] }))
            ]);

            if (wsRes.data?.success) {
                setWorkspace({
                    vendors: wsRes.data.vendors || [],
                    duties: wsRes.data.duties || [],
                    invoices: wsRes.data.invoices || [],
                    vouchers: wsRes.data.vouchers || [],
                    allocations: wsRes.data.allocations || [],
                    sharedEvents: wsRes.data.sharedEvents || [],
                    companyFleet: wsRes.data.companyFleet || []
                });
            }
            const banks = Array.isArray(banksRes.data)
                ? banksRes.data
                : banksRes.data?.bankAccounts || [];
            setBankAccounts(banks);
        } catch (err) {
            showToast(err?.response?.data?.message || 'Error loading Outside Fleet workspace', true);
        } finally {
            setLoading(false);
        }
    }, [selectedCompany?._id, showToast]);

    useEffect(() => {
        fetchWorkspace();
    }, [fetchWorkspace]);

    const [rangeStart, rangeEnd] = useMemo(
        () => computePeriodRange(detailVendorId ? 'ledger' : tab, periodState),
        [detailVendorId, tab, periodState]
    );

    const defaultDate = useMemo(() => clampDefaultDate(rangeStart, rangeEnd), [rangeStart, rangeEnd]);

    const billById = useMemo(
        () => new Map(workspace.invoices.map((b) => [b.id, b])),
        [workspace.invoices]
    );

    const creditList = useMemo(() => buildCreditVoucherList(workspace), [workspace]);
    const payableList = useMemo(() => buildPayableBillList(workspace), [workspace]);
    const creditMap = useMemo(() => new Map(creditList.map((c) => [c.id, c])), [creditList]);
    const payableMap = useMemo(() => new Map(payableList.map((p) => [p.id, p])), [payableList]);

    const monthlyBuyDuties = useMemo(
        () => workspace.duties.filter((d) => d.side === 'buy' && d.date >= rangeStart && d.date <= rangeEnd),
        [workspace.duties, rangeStart, rangeEnd]
    );
    const monthlyBuyValueCents = useMemo(
        () => monthlyBuyDuties.reduce((s, d) => s + d.amountCents, 0),
        [monthlyBuyDuties]
    );

    const detailVendor = useMemo(
        () => (detailVendorId ? workspace.vendors.find((v) => v.id === detailVendorId) || null : null),
        [detailVendorId, workspace.vendors]
    );

    const followDate = (dateStr) => {
        if (!dateStr) return;
        if (tab === 'daily' || dateStr < rangeStart || dateStr > rangeEnd) {
            setPeriodState((prev) => ({
                ...prev,
                span: 'month',
                month: dateStr.slice(0, 7)
            }));
        }
    };

    const navigateTab = (nextTab) => {
        setColFilters({});
        if (tab === 'daily' && nextTab !== 'daily') {
            setPeriodState((prev) => ({ ...prev, span: prev.span || 'month' }));
        }
        setTab(nextTab);
        setDetailVendorId(null);
        setSearch('');
        setVendorFilter('all');
        setPropertyFilter('all');
        setSideFilter('all');
        setSelectedDutyIds(new Set());
    };

    const shiftMonth = (delta) => {
        setColFilters({});
        setPropertyFilter('all');
        setSelectedDutyIds(new Set());
        setPeriodState((prev) => ({
            ...prev,
            month: shiftMonthStr(prev.month, delta)
        }));
    };

    const setMonthDirect = (m) => {
        if (!/^\d{4}-\d{2}$/.test(m)) return;
        setColFilters({});
        setPropertyFilter('all');
        setSelectedDutyIds(new Set());
        setPeriodState((prev) => ({ ...prev, month: m }));
    };

    const handleExportCSV = () => {
        const fname = `LogKaro-Operations-${detailVendor ? detailVendor.name : tab}-${periodState.month}.csv`;
        if (!exportTableToCSV(tableRef.current, fname)) {
            showToast('No records to export.', true);
        } else {
            showToast('CSV exported');
        }
    };

    // ── API MUTATIONS ──
    const companyQuery = `?companyId=${selectedCompany?._id || ''}`;

    const handleSaveVendor = async (payload, returnDutyDraft = null) => {
        const headers = getAuthHeaders();
        let savedVendorId = payload.id;
        if (payload.id) {
            await axios.put(`/api/outside-fleet/vendors/${payload.id}${companyQuery}`, payload, { headers });
            showToast('Vendor details saved');
        } else {
            const res = await axios.post('/api/outside-fleet/vendors', { ...payload, companyId: selectedCompany._id }, { headers });
            savedVendorId = res.data?.vendor?._id;
            showToast(`${payload.name} registered`);
        }
        await fetchWorkspace();
        if (returnDutyDraft && savedVendorId) {
            setModalState({ type: 'dutyForm', initialVendorId: savedVendorId, initialPreset: returnDutyDraft });
        } else {
            setModalState(null);
        }
    };

    const handleSaveDuty = async (payload) => {
        const headers = getAuthHeaders();
        if (payload.id) {
            await axios.put(`/api/outside-fleet/duties/${payload.id}${companyQuery}`, payload, { headers });
            showToast('Unbilled duty updated');
        } else {
            await axios.post('/api/outside-fleet/duties', { ...payload, companyId: selectedCompany._id }, { headers });
            showToast(payload.side === 'sell' ? 'Sell duty saved · settlement posted' : 'Buy duty saved');
        }
        setColFilters({});
        setSearch('');
        setSideFilter('all');
        setPropertyFilter('all');
        setSelectedDutyIds(new Set());
        followDate(payload.date);
        setModalState(null);
        await fetchWorkspace();
    };

    const handleDeleteDuty = async (duty) => {
        const isSell = duty.side === 'sell';
        const ok = window.confirm(
            isSell ? 'Delete this unallocated Sell duty and its settlement voucher?' : 'Delete this unbilled duty?'
        );
        if (!ok) return;
        try {
            await axios.delete(`/api/outside-fleet/duties/${duty.id}${companyQuery}`, { headers: getAuthHeaders() });
            setSelectedDutyIds((prev) => {
                const next = new Set(prev);
                next.delete(duty.id);
                return next;
            });
            setModalState(null);
            showToast(isSell ? 'Sell duty deleted' : 'Unbilled duty deleted');
            await fetchWorkspace();
        } catch (err) {
            showToast(err?.response?.data?.message || 'Unable to delete duty', true);
        }
    };

    const handleSaveRevenue = async (dutyId, revenueVal) => {
        await axios.patch(
            `/api/outside-fleet/duties/${dutyId}/revenue${companyQuery}`,
            { revenue: revenueVal },
            { headers: getAuthHeaders() }
        );
        showToast('Customer revenue updated');
        await fetchWorkspace();
        if (modalState?.returnToAllMargins) {
            setModalState({ type: 'allMargins' });
        } else {
            setModalState(null);
        }
    };

    const handleCreateEvent = async (name) => {
        await axios.post('/api/outside-fleet/events', { companyId: selectedCompany._id, name }, { headers: getAuthHeaders() });
        showToast('Event saved across all vendors');
        await fetchWorkspace();
    };

    const handleToggleEvent = async (eventId) => {
        try {
            await axios.patch(`/api/outside-fleet/events/${eventId}/toggle${companyQuery}`, {}, { headers: getAuthHeaders() });
            showToast('Event visibility changed');
            await fetchWorkspace();
        } catch (err) {
            showToast(err?.response?.data?.message || 'Unable to toggle event', true);
        }
    };

    const handleCreateFinalBill = async (formData) => {
        formData.append('companyId', selectedCompany._id);
        const res = await axios.post('/api/outside-fleet/bills', formData, { headers: getAuthHeaders() });
        const inv = res.data?.bill;
        setSelectedDutyIds(new Set());
        followDate(inv?.date);
        if (detailVendorId && detailVendorId === String(inv?.vendorRef)) {
            setDetailSubTab('bills');
        } else {
            setDetailVendorId(null);
            setTab('bills');
            setBillView('bills');
            setVendorFilter('all');
            setSearch('');
        }
        setModalState(null);
        showToast(`Invoice ${inv?.number || ''} finalized`);
        await fetchWorkspace();
    };

    const handleToggleBillHold = async (billId) => {
        try {
            const res = await axios.patch(`/api/outside-fleet/bills/${billId}/hold${companyQuery}`, {}, { headers: getAuthHeaders() });
            showToast(res.data?.held ? 'Payment hold recorded' : 'Payment hold released');
            await fetchWorkspace();
            setModalState((prev) => (prev?.type === 'billDetail' ? { ...prev, billId } : prev));
        } catch (err) {
            showToast(err?.response?.data?.message || 'Unable to update hold', true);
        }
    };

    const handleReplaceAttachment = async (billId, fd) => {
        fd.append('companyId', selectedCompany._id);
        try {
            await axios.patch(`/api/outside-fleet/bills/${billId}/attachment${companyQuery}`, fd, { headers: getAuthHeaders() });
            showToast('Attachment updated');
            await fetchWorkspace();
        } catch (err) {
            showToast(err?.response?.data?.message || 'Failed to upload attachment', true);
        }
    };

    const handleSavePayment = async (payload) => {
        const headers = getAuthHeaders();
        if (payload.id) {
            await axios.put(`/api/outside-fleet/payments/${payload.id}${companyQuery}`, payload, { headers });
            showToast('Payment voucher updated');
        } else {
            await axios.post('/api/outside-fleet/payments', { ...payload, companyId: selectedCompany._id }, { headers });
            showToast(`Payment recorded · ${money(Math.round(payload.amount * 100))}`);
        }
        followDate(payload.date);
        if (detailVendorId === payload.vendorId) {
            setDetailSubTab('payments');
        } else {
            setDetailVendorId(null);
            setTab('bills');
            setBillView('payments');
            setVendorFilter('all');
            setSearch('');
        }
        setModalState(null);
        await fetchWorkspace();
    };

    const handleDeletePayment = async (voucherId) => {
        if (!window.confirm('Delete this payment record? Linked Bank/Cash entry & bill allocations will also be removed.')) return;
        try {
            await axios.delete(`/api/outside-fleet/payments/${voucherId}${companyQuery}`, { headers: getAuthHeaders() });
            setModalState(null);
            showToast('Payment voucher deleted');
            await fetchWorkspace();
        } catch (err) {
            showToast(err?.response?.data?.message || 'Unable to delete payment', true);
        }
    };

    const handleAllocateCredit = async (payload) => {
        await axios.post('/api/outside-fleet/allocations', { ...payload, companyId: selectedCompany._id }, { headers: getAuthHeaders() });
        setModalState(null);
        showToast(`Existing settlement allocated · ${money(Math.round(payload.amount * 100))}`);
        await fetchWorkspace();
    };

    const openVendorAccount = (vid, subView = 'duties') => {
        setReturnTab(tab);
        setTab('ledger');
        setDetailVendorId(vid);
        setDetailSubTab(subView);
        setSearch('');
        setSelectedDutyIds(new Set());
        window.scrollTo({ top: 0, behavior: 'instant' });
    };

    const toggleSelectDuty = (duty, checked) => {
        if (duty.side !== 'buy' || duty.billId) return;
        setSelectedDutyIds((prev) => {
            const next = new Set(prev);
            if (checked) {
                const firstId = [...next][0];
                const firstDuty = firstId ? workspace.duties.find((d) => d.id === firstId) : null;
                if (firstDuty && firstDuty.vendorId !== duty.vendorId) {
                    showToast('Select rides from one vendor per bill.', true);
                    return prev;
                }
                next.add(duty.id);
            } else {
                next.delete(duty.id);
            }
            return next;
        });
    };

    const activeBillDetail =
        modalState?.type === 'billDetail'
            ? workspace.invoices.find((b) => b.id === modalState.billId)
            : null;
    const activeVoucherDetail =
        modalState?.type === 'voucherDetail'
            ? creditMap.get(modalState.voucherId) || workspace.vouchers.find((v) => v.id === modalState.voucherId)
            : null;

    return (
        <div className="of-wrap">
            <SEO title="Outside Fleet · Vendor Command | LogKaro" description="Daily outside duties, vendor ledger & settlement billing." />

            <header className="of-header">
                <div className="of-header-brand">
                    <div className="of-square">
                        <CarIcon size={28} />
                    </div>
                    <div>
                        <div className="of-eyebrow">BUY / SELL <span className="of-gold">/</span> VENDOR COMMAND</div>
                        <h1>Outside <span className="of-gold">Fleet</span></h1>
                    </div>
                </div>

                {tab === 'daily' && !detailVendor && (
                    <div className="of-header-actions">
                        <div className="of-compact-metric">
                            <span className="of-metric-icon">₹</span>
                            <div>
                                <div className="of-metric-label">Monthly buy value</div>
                                <div className="of-metric-value">{money(monthlyBuyValueCents)}</div>
                            </div>
                        </div>
                        <div className="of-compact-metric teal">
                            <span className="of-metric-icon">◈</span>
                            <div>
                                <div className="of-metric-label">Buy duties</div>
                                <div className="of-metric-value">{monthlyBuyDuties.length}</div>
                            </div>
                        </div>
                    </div>
                )}
            </header>

            <div className="of-tabs-row">
                <nav className="of-tabs" aria-label="Vendor Board screens">
                    {[
                        ['daily', '◈', 'Daily Duties'],
                        ['ledger', '▤', 'Vendor Ledger'],
                        ['bills', '▧', 'Bills & Payments']
                    ].map(([k, sym, label]) => (
                        <button
                            key={k}
                            type="button"
                            className={`of-tab ${tab === k && !detailVendor ? 'active' : ''}`}
                            onClick={() => navigateTab(k)}
                        >
                            <span>{sym}</span> {label}
                        </button>
                    ))}
                </nav>

                <div className="of-page-actions">
                    {tab === 'daily' && !detailVendor && (
                        <>
                            <button
                                type="button"
                                className="of-btn primary"
                                onClick={() => setModalState({ type: 'dutyForm', initialVendorId: vendorFilter !== 'all' ? vendorFilter : '' })}
                            >
                                + Add Duty
                            </button>
                            <button type="button" className="of-btn ghost" onClick={() => setModalState({ type: 'events' })}>
                                Events
                            </button>
                            <button type="button" className="of-btn sm ghost" onClick={handleExportCSV}>
                                ↓ CSV
                            </button>
                        </>
                    )}
                    {tab === 'ledger' && !detailVendor && (
                        <button type="button" className="of-btn primary" onClick={() => setDrawerOpen(true)}>
                            ▣ Vendor Directory
                        </button>
                    )}
                </div>
            </div>

            {loading && workspace.vendors.length === 0 ? (
                <div className="of-panel of-empty">
                    <div className="of-square">◈</div>
                    <h3>Loading Outside Fleet workspace…</h3>
                </div>
            ) : detailVendor ? (
                <VendorDetailView
                    vendorObj={detailVendor}
                    workspace={workspace}
                    billById={billById}
                    creditMap={creditMap}
                    payableMap={payableMap}
                    periodState={periodState}
                    rangeStart={rangeStart}
                    rangeEnd={rangeEnd}
                    detailTab={detailSubTab}
                    setDetailTab={(next) => { setDetailSubTab(next); setSelectedDutyIds(new Set()); }}
                    selectedDutyIds={selectedDutyIds}
                    onToggleSelectDuty={toggleSelectDuty}
                    onSelectAllUnbilled={(list) => {
                        const unbilled = list.filter((d) => d.side === 'buy' && !d.billId).map((d) => d.id);
                        setSelectedDutyIds(new Set(unbilled));
                    }}
                    onClearSelected={() => setSelectedDutyIds(new Set())}
                    onBillSelected={() =>
                        setModalState({
                            type: 'finalBill',
                            initialVendorId: detailVendor.id,
                            initialDutyIds: [...selectedDutyIds]
                        })
                    }
                    onBack={() => { setDetailVendorId(null); setTab(returnTab || 'ledger'); setSelectedDutyIds(new Set()); }}
                    onEditVendor={(v) => setModalState({ type: 'vendorForm', editingVendor: v })}
                    onOpenDuty={(vid) => setModalState({ type: 'dutyForm', initialVendorId: vid })}
                    onOpenPayment={(vid) => setModalState({ type: 'paymentForm', initialVendorId: vid })}
                    onCreateBillForVendor={(vid) => setModalState({ type: 'finalBill', initialVendorId: vid, initialDutyIds: [] })}
                    onOpenAllocate={(vid) => setModalState({ type: 'allocate', initialVendorId: vid })}
                    onShowDuty={(d) => d && setModalState({ type: 'dutyDetail', duty: d })}
                    onEditDuty={(d) => setModalState({ type: 'dutyForm', editingDuty: d })}
                    onShowInvoice={(bill) => bill && setModalState({ type: 'billDetail', billId: bill.id })}
                    onPayInvoice={(bill) => setModalState({ type: 'paymentForm', initialBill: bill })}
                    onShowVoucher={(vc) => vc && setModalState({ type: 'voucherDetail', voucherId: vc.id })}
                    onEditRevenue={(d) => setModalState({ type: 'editRevenue', duty: d })}
                    onShiftMonth={shiftMonth}
                    onOpenRange={() => setModalState({ type: 'period' })}
                    onExportCSV={handleExportCSV}
                    detailContainerRef={tableRef}
                />
            ) : tab === 'daily' ? (
                <DailyDutiesTab
                    workspace={workspace}
                    periodState={periodState}
                    rangeStart={rangeStart}
                    rangeEnd={rangeEnd}
                    search={search}
                    setSearch={setSearch}
                    vendorFilter={vendorFilter}
                    setVendorFilter={setVendorFilter}
                    propertyFilter={propertyFilter}
                    setPropertyFilter={setPropertyFilter}
                    sideFilter={sideFilter}
                    setSideFilter={setSideFilter}
                    colFilters={colFilters}
                    setColFilters={setColFilters}
                    onMonthChange={setMonthDirect}
                    onShiftMonth={shiftMonth}
                    onOpenDuty={() => setModalState({ type: 'dutyForm', initialVendorId: vendorFilter !== 'all' ? vendorFilter : '' })}
                    onEditDuty={(d) => setModalState({ type: 'dutyForm', editingDuty: d })}
                    onDeleteDuty={handleDeleteDuty}
                    onShowDuty={(d) => setModalState({ type: 'dutyDetail', duty: d })}
                    tableContainerRef={tableRef}
                />
            ) : tab === 'ledger' ? (
                <VendorLedgerTab
                    workspace={workspace}
                    billById={billById}
                    creditMap={creditMap}
                    periodState={periodState}
                    rangeStart={rangeStart}
                    rangeEnd={rangeEnd}
                    search={search}
                    setSearch={setSearch}
                    onShiftMonth={shiftMonth}
                    onOpenRange={() => setModalState({ type: 'period' })}
                    onOpenVendorAccount={(vid) => openVendorAccount(vid, 'duties')}
                    onOpenDirectory={() => setDrawerOpen(true)}
                    onOpenAllMargins={() => setModalState({ type: 'allMargins' })}
                    onExportCSV={handleExportCSV}
                    tableContainerRef={tableRef}
                />
            ) : (
                <BillsPaymentsTab
                    workspace={workspace}
                    creditMap={creditMap}
                    payableMap={payableMap}
                    periodState={periodState}
                    rangeStart={rangeStart}
                    rangeEnd={rangeEnd}
                    billView={billView}
                    setBillView={setBillView}
                    search={search}
                    setSearch={setSearch}
                    vendorFilter={vendorFilter}
                    setVendorFilter={setVendorFilter}
                    onShiftMonth={shiftMonth}
                    onOpenRange={() => setModalState({ type: 'period' })}
                    onOpenBill={() => setModalState({ type: 'finalBill' })}
                    onOpenPayment={() => setModalState({ type: 'paymentForm' })}
                    onOpenAllocate={() => setModalState({ type: 'allocate' })}
                    onShowInvoice={(bill) => setModalState({ type: 'billDetail', billId: bill.id })}
                    onPayInvoice={(bill) => setModalState({ type: 'paymentForm', initialBill: bill })}
                    onShowVoucher={(vc) => setModalState({ type: 'voucherDetail', voucherId: vc.id })}
                    onExportCSV={handleExportCSV}
                    tableContainerRef={tableRef}
                />
            )}

            {drawerOpen && (
                <VendorDirectoryDrawer
                    vendors={workspace.vendors}
                    onClose={() => setDrawerOpen(false)}
                    onRegisterNew={() => setModalState({ type: 'vendorForm', editingVendor: null })}
                    onEditVendor={(v) => setModalState({ type: 'vendorForm', editingVendor: v })}
                    onOpenAccount={(vid) => {
                        setDrawerOpen(false);
                        openVendorAccount(vid, 'duties');
                    }}
                />
            )}

            {modalState?.type === 'period' && (
                <PeriodModal
                    periodState={periodState}
                    onApply={(next) => {
                        setPeriodState((prev) => ({ ...prev, ...next }));
                        setSelectedDutyIds(new Set());
                        setModalState(null);
                    }}
                    onClose={() => setModalState(null)}
                />
            )}

            {modalState?.type === 'vendorForm' && (
                <VendorFormModal
                    editingVendor={modalState.editingVendor}
                    vendors={workspace.vendors}
                    defaultDate={defaultDate}
                    hasPriorEntries={
                        modalState.editingVendor
                            ? buildVendorEntries(modalState.editingVendor, workspace, billById).some((e) => e.kind !== 'opening')
                            : false
                    }
                    onSave={(payload) => handleSaveVendor(payload, modalState.returnDutyDraft)}
                    onClose={() => setModalState(null)}
                />
            )}

            {modalState?.type === 'dutyForm' && (
                <DutyFormModal
                    editingDuty={modalState.editingDuty}
                    initialVendorId={modalState.initialVendorId}
                    initialPreset={modalState.initialPreset}
                    defaultDate={defaultDate}
                    vendors={workspace.vendors}
                    duties={workspace.duties}
                    sharedEvents={workspace.sharedEvents}
                    companyFleet={workspace.companyFleet}
                    bankAccounts={bankAccounts}
                    onSave={handleSaveDuty}
                    onRegisterVendorFromDraft={(draftPreset) =>
                        setModalState({ type: 'vendorForm', editingVendor: null, returnDutyDraft: draftPreset })
                    }
                    onClose={() => setModalState(null)}
                />
            )}

            {modalState?.type === 'dutyDetail' && (
                <DutyDetailModal
                    duty={modalState.duty}
                    workspace={workspace}
                    onClose={() => setModalState(null)}
                    onShowInvoice={(bill) => setModalState({ type: 'billDetail', billId: bill.id })}
                    onShowVoucher={(vc) => setModalState({ type: 'voucherDetail', voucherId: vc.id })}
                    onEditDuty={(d) => setModalState({ type: 'dutyForm', editingDuty: d })}
                    onDeleteDuty={handleDeleteDuty}
                />
            )}

            {modalState?.type === 'editRevenue' && (
                <RevenueEditModal
                    duty={modalState.duty}
                    onSave={handleSaveRevenue}
                    onClose={() => setModalState(modalState.returnToAllMargins ? { type: 'allMargins' } : null)}
                />
            )}

            {modalState?.type === 'allMargins' && (
                <DutyMarginsModal
                    periodLabel={formatPeriodLabel('ledger', periodState)}
                    duties={workspace.duties.filter((d) => d.date >= rangeStart && d.date <= rangeEnd)}
                    invoices={workspace.invoices}
                    onEditRevenue={(d) => setModalState({ type: 'editRevenue', duty: d, returnToAllMargins: true })}
                    onClose={() => setModalState(null)}
                />
            )}

            {modalState?.type === 'events' && (
                <SharedEventsModal
                    sharedEvents={workspace.sharedEvents}
                    onCreate={handleCreateEvent}
                    onToggle={handleToggleEvent}
                    onClose={() => setModalState(null)}
                />
            )}

            {modalState?.type === 'finalBill' && (
                <FinalBillModal
                    initialVendorId={modalState.initialVendorId}
                    initialDutyIds={modalState.initialDutyIds}
                    defaultDate={defaultDate}
                    periodState={periodState}
                    rangeStart={rangeStart}
                    rangeEnd={rangeEnd}
                    workspace={workspace}
                    onSubmitBill={handleCreateFinalBill}
                    onClose={() => setModalState(null)}
                />
            )}

            {modalState?.type === 'billDetail' && activeBillDetail && (
                <BillDetailModal
                    bill={activeBillDetail}
                    workspace={workspace}
                    creditMap={creditMap}
                    onToggleHold={handleToggleBillHold}
                    onReplaceAttachment={handleReplaceAttachment}
                    onPayInvoice={(b) => setModalState({ type: 'paymentForm', initialBill: b })}
                    onAllocateInvoice={(b) => setModalState({ type: 'allocate', initialBill: b })}
                    onClose={() => setModalState(null)}
                />
            )}

            {modalState?.type === 'paymentForm' && (
                <PaymentFormModal
                    editingVoucher={modalState.editingVoucher}
                    initialVendorId={modalState.initialVendorId}
                    initialBill={modalState.initialBill}
                    defaultDate={defaultDate}
                    workspace={workspace}
                    payableList={payableList}
                    creditMap={creditMap}
                    bankAccounts={bankAccounts}
                    onSavePayment={handleSavePayment}
                    onClose={() => setModalState(null)}
                />
            )}

            {modalState?.type === 'allocate' && (
                <AllocateCreditModal
                    initialVendorId={modalState.initialVendorId}
                    initialBill={modalState.initialBill}
                    initialVoucher={modalState.initialVoucher}
                    defaultDate={defaultDate}
                    workspace={workspace}
                    creditList={creditList}
                    payableList={payableList}
                    creditMap={creditMap}
                    payableMap={payableMap}
                    onAllocate={handleAllocateCredit}
                    onClose={() => setModalState(null)}
                />
            )}

            {modalState?.type === 'voucherDetail' && activeVoucherDetail && (
                <VoucherDetailModal
                    voucher={activeVoucherDetail}
                    workspace={workspace}
                    payableMap={payableMap}
                    onAllocate={(vc) => setModalState({ type: 'allocate', initialVoucher: vc })}
                    onShowDuty={(d) => setModalState({ type: 'dutyDetail', duty: d })}
                    onShowInvoice={(b) => setModalState({ type: 'billDetail', billId: b.id })}
                    onEditPayment={(vc) => setModalState({ type: 'paymentForm', editingVoucher: vc })}
                    onDeletePayment={handleDeletePayment}
                    onClose={() => setModalState(null)}
                />
            )}

            {toastState && (
                <div className={`of-toast ${toastState.isError ? 'error' : ''}`} role="status">
                    {toastState.msg}
                </div>
            )}
        </div>
    );
};

export default OutsideCars;
