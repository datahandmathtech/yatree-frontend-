import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Eye, AlertTriangle } from 'lucide-react';
import axios from '../../api/axios';
import { toISTDateString } from '../../utils/istUtils';
import DutySlipModal from './DutySlipModal';

const normalizePlate = (str) => String(str || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
const extractDigits = (str) => {
    const m = String(str || '').match(/\d{3,4}/);
    return m ? m[0] : '';
};

const matchFleetVehicle = (vId, vNum, fleetList) => {
    if (!fleetList || fleetList.length === 0) return null;
    if (vId === 'custom' || vId === '__custom__') return null;
    if (vId) {
        const byId = fleetList.find(v => String(v._id) === String(vId));
        if (byId) return byId;
    }
    if (!vNum) return null;
    const normTarget = normalizePlate(vNum);
    if (!normTarget || normTarget === 'OUTSIDECAR') return null;
    const byNorm = fleetList.find(v => normalizePlate(v.carNumber) === normTarget);
    if (byNorm) return byNorm;
    const targetDigits = extractDigits(vNum);
    if (targetDigits) {
        const candidates = fleetList.filter(v => extractDigits(v.carNumber) === targetDigits);
        if (candidates.length === 1) return candidates[0];
        if (candidates.length > 1) {
            const vUpper = String(vNum).toUpperCase();
            const byModel = candidates.find(v => {
                const m = (v.model || v.carType || '').toUpperCase();
                return m && vUpper.includes(m);
            });
            if (byModel) return byModel;
        }
    }
    return null;
};

const formatMoney = (n, allowDecimals = false) => {
    const num = Number(n) || 0;
    return '₹' + num.toLocaleString('en-IN', allowDecimals ? { maximumFractionDigits: 2 } : { maximumFractionDigits: 0 });
};

const toAssignDateStr = (val) => {
    if (!val) return '';
    return toISTDateString(val) || (typeof val === 'string' && val.length >= 10 ? val.slice(0, 10) : '');
};

const formatShortDayLabel = (dateVal) => {
    if (!dateVal) return 'Pending';
    try {
        const d = new Date(dateVal);
        if (isNaN(d.getTime())) return String(dateVal);
        return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' }).format(d);
    } catch {
        return String(dateVal);
    }
};

const formatDayNumOnly = (dateVal, fallback) => {
    if (!dateVal) return String(fallback || '');
    try {
        const d = new Date(dateVal);
        if (isNaN(d.getTime())) return String(fallback || '');
        return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: 'numeric' }).format(d);
    } catch {
        return String(fallback || '');
    }
};

const formatTripRange = (startVal, endVal) => {
    if (!startVal) return 'Schedule TBD';
    try {
        const s = new Date(startVal);
        const e = endVal ? new Date(endVal) : s;
        if (isNaN(s.getTime())) return String(startVal);
        const fmt = (d, opts) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', ...opts }).format(d);
        const sStr = fmt(s, { day: 'numeric', month: 'short', year: 'numeric' });
        const eStr = fmt(e, { day: 'numeric', month: 'short', year: 'numeric' });
        if (sStr === eStr) return sStr;
        const sMY = fmt(s, { month: 'short', year: 'numeric' });
        const eMY = fmt(e, { month: 'short', year: 'numeric' });
        if (sMY === eMY) {
            return `${fmt(s, { day: 'numeric' })}–${eStr}`;
        }
        return `${fmt(s, { day: 'numeric', month: 'short' })} – ${eStr}`;
    } catch {
        return String(startVal);
    }
};

const getInitials = (name) => {
    const parts = String(name || 'VG').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'VG';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
};

const parseTimeTo24 = (rawStr) => {
    const s = String(rawStr || '').trim();
    if (!s || /^apg$/i.test(s)) return '';
    const m12 = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (m12) {
        let hh = parseInt(m12[1], 10);
        const mm = m12[2];
        const mer = m12[3].toUpperCase();
        if (mer === 'PM' && hh < 12) hh += 12;
        if (mer === 'AM' && hh === 12) hh = 0;
        return `${String(hh).padStart(2, '0')}:${mm}`;
    }
    const m24 = s.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
    if (m24) {
        return `${String(parseInt(m24[1], 10)).padStart(2, '0')}:${m24[2]}`;
    }
    return '';
};

const format24To12 = (hhmm) => {
    const m = String(hhmm || '').trim().match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
    if (!m) return hhmm;
    let hh = parseInt(m[1], 10);
    const mm = m[2];
    const ampm = hh >= 12 ? 'PM' : 'AM';
    hh = hh % 12 || 12;
    return `${String(hh).padStart(2, '0')}:${mm} ${ampm}`;
};

const shortStayLabel = (stayType) => {
    const s = String(stayType || '').toLowerCase();
    if (s.includes('hold')) return 'Hold';
    if (s.includes('local')) return 'Local';
    return 'Return';
};

const isBusModel = (modelStr) => /traveller|tempo|bus|coach|urbania|mini/i.test(String(modelStr || ''));

function VehicleSilhouette({ isBus }) {
    return (
        <svg className="lk-car-svg" viewBox="0 0 64 36" aria-hidden="true">
            <path
                fill="#acc7e1"
                d={isBus
                    ? 'M3 28V8Q3 4 8 4H44Q48 4 50 9L55 18 61 21V28Z'
                    : 'M3 28V20L12 17 22 9H42L53 17 61 20V28Z'}
            />
            <path
                fill="#233853"
                d={isBus
                    ? 'M7 8H18V17H7ZM21 8H32V17H21ZM36 8H45L50 17H36Z'
                    : 'M16 17L24 11H31V17ZM34 11H41L49 17H34Z'}
            />
            <path stroke="#f2b633" strokeWidth="2" d="M3 22H60" />
            <g fill="#0a101c" stroke="#8598ae" strokeWidth="2">
                <circle cx="15" cy="28" r="5" />
                <circle cx="50" cy="28" r="5" />
            </g>
        </svg>
    );
}

export default function AssignDriverModal({ isOpen, onClose, booking, onSaved, companyId }) {
    const [driversList, setDriversList] = useState([]);
    const [vehiclesList, setVehiclesList] = useState([]);
    const [outsideVehiclesList, setOutsideVehiclesList] = useState([]);
    const [sessionOutsideList, setSessionOutsideList] = useState([]);
    const [assignItinerary, setAssignItinerary] = useState([]);
    const [freshBookingState, setFreshBookingState] = useState(null);
    const [companyDrsDuties, setCompanyDrsDuties] = useState([]);
    const [isLoadingData, setIsLoadingData] = useState(false);

    const [panelOpen, setPanelOpen] = useState(() => (typeof window !== 'undefined' ? window.innerWidth > 960 : true));
    const [panelMode, setPanelMode] = useState('list'); // 'list' | 'review' | 'edit' | 'add' | 'add-review' | 'quick-vendor'
    const [fleetTab, setFleetTab] = useState(1); // 1 = Company cars, 2 = Outside vendors
    const [selectedVendorFilter, setSelectedVendorFilter] = useState('');
    const [searchQuery, setSearchQuery] = useState('');

    const [selectedIndices, setSelectedIndices] = useState([]);
    const [reviewVehicle, setReviewVehicle] = useState(null);
    const [reviewDriverId, setReviewDriverId] = useState('');
    const [reviewCustomDriverName, setReviewCustomDriverName] = useState('');
    const [reviewCustomDriverPhone, setReviewCustomDriverPhone] = useState('');
    const [reviewBuyRate, setReviewBuyRate] = useState('');

    const [editingRowIdx, setEditingRowIdx] = useState(null);
    const [editForm, setEditForm] = useState({
        time: '09:00 AM',
        isApg: false,
        duty: '',
        pickupPoint: '',
        stayType: 'Same Day Return',
        amt: '',
        buy: ''
    });

    const [additionDraft, setAdditionDraft] = useState(null); // { date, dayNo, time, duty, pickupPoint, stayType, amt }
    const [quickVendorForm, setQuickVendorForm] = useState({
        existingVendor: false,
        owner: '',
        mobile: '',
        plate: '',
        model: 'Innova Crysta',
        person: '',
        phone: ''
    });

    const [modalDialog, setModalDialog] = useState(null); // null | { type: 'change-driver', idx } | { type: 'history' } | { type: 'drs-preview' }
    const [changeDriverForm, setChangeDriverForm] = useState({ selectVal: '', customName: '', customPhone: '' });
    const [bulkAmtInput, setBulkAmtInput] = useState('');

    const [changeLogs, setChangeLogs] = useState([]);
    const [toastMsg, setToastMsg] = useState('');
    const [conflictWarning, setConflictWarning] = useState(null);
    const [savingAssignment, setSavingAssignment] = useState(false);
    const [viewingDutySlip, setViewingDutySlip] = useState(null);

    const searchInputRef = useRef(null);
    const editBuyInputRef = useRef(null);
    const sideScrollRef = useRef(null);
    const toastTimerRef = useRef(null);

    const activeBooking = freshBookingState || booking;

    const showToast = (msg) => {
        setToastMsg(msg);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => setToastMsg(''), 3200);
    };

    const addLog = (entry) => {
        setChangeLogs(prev => [entry, ...prev]);
    };

    useEffect(() => {
        return () => {
            if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        };
    }, []);

    useEffect(() => {
        if (isOpen && booking) {
            setPanelMode('list');
            setSelectedVendorFilter('');
            setSearchQuery('');
            setAdditionDraft(null);
            setModalDialog(null);
            setChangeLogs([]);
            setConflictWarning(null);
            setSessionOutsideList([]);
            setPanelOpen(typeof window !== 'undefined' ? window.innerWidth > 960 : true);
            loadFleetAndInit();
        }
    }, [isOpen, booking]);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e) => {
            if (e.ctrlKey || e.altKey || e.metaKey) return;
            const tag = e.target?.tagName;
            if (e.key === 'Escape') {
                if (viewingDutySlip) {
                    setViewingDutySlip(null);
                    return;
                }
                if (modalDialog) {
                    setModalDialog(null);
                    return;
                }
                if (panelMode === 'add-review') {
                    setPanelMode('add');
                    return;
                }
                if (panelMode === 'add' || panelMode === 'review' || panelMode === 'quick-vendor' || panelMode === 'edit') {
                    setAdditionDraft(null);
                    setPanelMode('list');
                    return;
                }
                if (panelOpen && typeof window !== 'undefined' && window.innerWidth <= 960) {
                    setPanelOpen(false);
                    return;
                }
                return;
            }
            if (modalDialog || viewingDutySlip) return;
            if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
            if (e.key === '/' && !additionDraft) {
                e.preventDefault();
                setPanelMode('list');
                setPanelOpen(true);
                setTimeout(() => {
                    searchInputRef.current?.focus();
                    searchInputRef.current?.select();
                }, 40);
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [isOpen, modalDialog, viewingDutySlip, panelMode, panelOpen, additionDraft]);

    const scrollSideTop = () => {
        if (sideScrollRef.current) sideScrollRef.current.scrollTop = 0;
    };

    const loadFleetAndInit = async () => {
        setIsLoadingData(true);
        try {
            const compId = companyId || (typeof booking?.company === 'object' ? booking?.company?._id : booking?.company);
            let dList = [];
            let vList = [];
            let outVList = [];
            let freshBkg = booking;

            const bookingPromise = (booking?._id && !String(booking._id).startsWith('bkg-mock'))
                ? axios.get(`/api/bookings/single/${booking._id}`).catch(() => null)
                : Promise.resolve(null);

            if (compId) {
                const [dRes, vRes, outVRes, bRes] = await Promise.all([
                    axios.get(`/api/admin/drivers/${compId}?usePagination=false&status=active`).catch(() => ({ data: [] })),
                    axios.get(`/api/admin/vehicles/${compId}?usePagination=false&lite=true`).catch(() => ({ data: [] })),
                    axios.get(`/api/admin/vehicles/${compId}?usePagination=false&type=outside&includeBlocked=true&lite=true`).catch(() => ({ data: [] })),
                    bookingPromise
                ]);
                dList = Array.isArray(dRes.data) ? dRes.data : (dRes.data?.drivers || []);
                vList = Array.isArray(vRes.data) ? vRes.data : (vRes.data?.vehicles || []);
                outVList = Array.isArray(outVRes.data) ? outVRes.data : (outVRes.data?.vehicles || []);
                if (bRes && bRes.data) {
                    freshBkg = bRes.data;
                }
                setFreshBookingState(freshBkg);
                setDriversList(dList);
                setVehiclesList(vList);
                setOutsideVehiclesList(outVList);

                try {
                    const rawFrom = freshBkg?.travelStartDate || freshBkg?.dates?.from || freshBkg?.startDate || freshBkg?.itinerary?.[0]?.date;
                    const rawTo = freshBkg?.travelEndDate || freshBkg?.dates?.to || freshBkg?.endDate || freshBkg?.itinerary?.[freshBkg?.itinerary?.length - 1]?.date || rawFrom;

                    let fromStr = '';
                    let toStr = '';
                    if (rawFrom) {
                        const s = new Date(rawFrom);
                        s.setDate(s.getDate() - 4);
                        fromStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(s);
                    }
                    if (rawTo) {
                        const e = new Date(rawTo);
                        e.setDate(e.getDate() + 4);
                        toStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(e);
                    }
                    const dateQuery = (fromStr && toStr) ? `from=${fromStr}&to=${toStr}&slim=true` : 'view=all&slim=true';
                    const drsRes = await axios.get(`/api/drs/${compId}?${dateQuery}`);
                    const list = Array.isArray(drsRes.data) ? drsRes.data : (drsRes.data?.data || []);
                    setCompanyDrsDuties(list);
                } catch (dErr) {
                    console.warn('[AssignDriverModal] Failed to fetch DRS duties for conflict check:', dErr);
                }
            }
            initAssignmentItinerary(vList, dList, freshBkg);
        } catch (err) {
            console.error('Error fetching fleet data for driver assignment:', err);
            initAssignmentItinerary([], [], booking);
        } finally {
            setIsLoadingData(false);
        }
    };

    const initAssignmentItinerary = (currentVehicles = vehiclesList, currentDrivers = driversList, targetBkg = booking) => {
        const bkg = targetBkg || booking;
        if (!bkg) return;

        const startStr = toAssignDateStr(bkg.travelStartDate) || toAssignDateStr(new Date());
        const rawEndStr = toAssignDateStr(bkg.travelEndDate) || startStr;
        const endStr = rawEndStr < startStr ? startStr : rawEndStr;

        const [sy, sm, sd] = startStr.split('-').map(Number);
        const [ey, em, ed] = endStr.split('-').map(Number);
        const sMidnight = new Date(sy, sm - 1, sd);
        const eMidnight = new Date(ey, em - 1, ed);
        const dateRangeDays = (!isNaN(sMidnight.getTime()) && !isNaN(eMidnight.getTime()))
            ? Math.max(1, Math.round((eMidnight - sMidnight) / 86400000) + 1)
            : 1;

        const excludedSet = new Set(
            Array.isArray(bkg.excludedDates)
                ? bkg.excludedDates.map(d => toAssignDateStr(d)).filter(Boolean)
                : []
        );

        const allCalendarDates = [];
        for (let dIdx = 0; dIdx < dateRangeDays; dIdx++) {
            const curDate = new Date(sMidnight);
            curDate.setDate(curDate.getDate() + dIdx);
            const y = curDate.getFullYear();
            const m = String(curDate.getMonth() + 1).padStart(2, '0');
            const dNum = String(curDate.getDate()).padStart(2, '0');
            allCalendarDates.push(`${y}-${m}-${dNum}`);
        }

        const activeCalendarDates = allCalendarDates.filter(dStr => !excludedSet.has(dStr));
        const effectiveActiveDates = activeCalendarDates.length > 0 ? activeCalendarDates : allCalendarDates;

        const existingItin = (Array.isArray(bkg.itinerary) ? bkg.itinerary : []).filter(
            it => !it.date || !excludedSet.has(toAssignDateStr(it.date))
        );
        const existingDrs = (Array.isArray(bkg.drsDuties) ? bkg.drsDuties : []).filter(
            dr => typeof dr === 'object' && dr !== null && (!dr.date || !excludedSet.has(toAssignDateStr(dr.date)))
        );

        const usedDrsIds = new Set();
        const days = [];

        const tourDates = effectiveActiveDates.length > 0 ? effectiveActiveDates : (existingItin.map(it => toAssignDateStr(it.date)).filter(Boolean));
        const finalDates = tourDates.length > 0 ? tourDates : [allCalendarDates[0] || toAssignDateStr(new Date())];
        const finalDatesSet = new Set(finalDates);
        const bkgCarsCount = Math.max(1, Number(bkg.numberOfCars) || 1);

        finalDates.forEach((defaultDateStr, dIdx) => {
            const dayNo = dIdx + 1;

            const drsForThisDate = existingDrs.filter(dr => {
                if (usedDrsIds.has(String(dr._id))) return false;
                const dDateStr = toAssignDateStr(dr.date);
                return dDateStr && dDateStr === defaultDateStr;
            }).sort((a, b) => (Number(a.carIndex) || 1) - (Number(b.carIndex) || 1));

            const itinByDate = existingItin.filter(it => toAssignDateStr(it.date) === defaultDateStr);
            const itinForThisDate = itinByDate.length > 0
                ? itinByDate
                : existingItin.filter(it => {
                    const itDateStr = toAssignDateStr(it.date);
                    return (!itDateStr || !finalDatesSet.has(itDateStr)) && Number(it.dayNo) === dayNo;
                });

            const dayItinCars = itinForThisDate.reduce((sum, it) => sum + Math.max(1, Number(it.quantity || it.vehicleCount) || 1), 0);
            const carsCountForDate = drsForThisDate.length > 0
                ? drsForThisDate.length
                : (existingDrs.length > 0
                    ? (dayItinCars > 0 ? dayItinCars : 1)
                    : Math.max(1, dayItinCars > 0 ? dayItinCars : bkgCarsCount));

            for (let cIdx = 0; cIdx < carsCountForDate; cIdx++) {
                let drsItem = drsForThisDate[cIdx];
                if (!drsItem && cIdx === 0) {
                    drsItem = existingDrs.find(dr => {
                        if (usedDrsIds.has(String(dr._id))) return false;
                        const dDateStr = toAssignDateStr(dr.date);
                        return (!dDateStr || !finalDatesSet.has(dDateStr)) && Number(dr.dayNo) === dayNo;
                    });
                }
                if (drsItem) usedDrsIds.add(String(drsItem._id));

                const itinItem = itinForThisDate[cIdx] || (cIdx === 0 ? (itinForThisDate[0] || {}) : {});

                const rawDrvId =
                    (drsItem && (drsItem.driver?._id || drsItem.driver)) ||
                    itinItem.driverId ||
                    itinItem.driver?._id ||
                    itinItem.driver ||
                    '';

                const drvName =
                    drsItem?.driver?.name ||
                    drsItem?.customDriverName ||
                    itinItem.driverName ||
                    itinItem.driver?.name ||
                    itinItem.customDriverName ||
                    '';

                const drvPhone =
                    drsItem?.driver?.mobile ||
                    drsItem?.driver?.phone ||
                    drsItem?.driverMobile ||
                    itinItem.driverPhone ||
                    itinItem.driver?.mobile ||
                    itinItem.driver?.phone ||
                    itinItem.driverMobile ||
                    '';

                const drvId = rawDrvId ? String(rawDrvId) : (drvName ? 'custom' : '');

                const rawVehIdPre = (drsItem && (drsItem.vehicle?._id || drsItem.vehicle)) || itinItem.vehicleId || itinItem.vehicle?._id || itinItem.vehicle || '';
                const vehNumPre = drsItem?.vehicle?.carNumber || drsItem?.customCarNumber || itinItem.vehicleNumber || itinItem.vehicle?.carNumber || itinItem.customCarNumber || '';
                const matchedCompCarPre = matchFleetVehicle(rawVehIdPre, vehNumPre, currentVehicles);
                const rawVendorPre = String(drsItem?.vendorName || itinItem.ownerName || itinItem.vendorName || '').trim();
                const hasRealExternalDetails = Boolean(
                    (rawVendorPre && !/^(outside\s*vendor|company)$/i.test(rawVendorPre)) ||
                    (Number(drsItem?.vendorPayout) > 0) ||
                    (Number(itinItem.buyAmount) > 0)
                );

                const isOutside = (matchedCompCarPre && !hasRealExternalDetails)
                    ? false
                    : Boolean(
                        drsItem?.isOutsideCar ||
                        itinItem.isOutsideCar ||
                        drsItem?.vendorName ||
                        itinItem.ownerName ||
                        (drsItem?.vendorPayout > 0) ||
                        (itinItem.buyAmount > 0) ||
                        drsItem?.customCarNumber === 'OUTSIDE-CAR' ||
                        itinItem.vehicleNumber === 'OUTSIDE-CAR' ||
                        drsItem?.vehicleId === 'custom' ||
                        itinItem.vehicleId === 'custom'
                    );

                let rawVehId = '';
                let vehNum = '';
                let effectiveVehId = '';
                let effectiveVehNum = '';
                let effectiveVehType = bkg.vehicleType || 'Innova Crysta';
                let ownerNameVal = '';
                let buyAmtVal = '';

                if (isOutside) {
                    effectiveVehId = 'custom';
                    const rawPlate = drsItem?.customCarNumber || itinItem.vehicleNumber || '';
                    effectiveVehNum = (rawPlate === 'OUTSIDE-CAR') ? '' : rawPlate;
                    effectiveVehType = drsItem?.carType || itinItem.vehicleType || bkg.vehicleType || 'Innova Crysta';
                    ownerNameVal = drsItem?.vendorName || itinItem.ownerName || itinItem.vendorName || '';
                    if (ownerNameVal === 'Outside Vendor') ownerNameVal = '';
                    buyAmtVal = (drsItem?.vendorPayout !== undefined && drsItem.vendorPayout !== 0) ? drsItem.vendorPayout : (itinItem.buyAmount || '');
                } else {
                    rawVehId = (drsItem && (drsItem.vehicle?._id || drsItem.vehicle)) || itinItem.vehicleId || itinItem.vehicle?._id || itinItem.vehicle || '';
                    vehNum = drsItem?.vehicle?.carNumber || drsItem?.customCarNumber || itinItem.vehicleNumber || itinItem.vehicle?.carNumber || itinItem.customCarNumber || '';
                    const matchedCompCar = matchFleetVehicle(rawVehId, vehNum, currentVehicles);
                    effectiveVehId = matchedCompCar ? String(matchedCompCar._id) : (rawVehId ? String(rawVehId) : '');
                    effectiveVehNum = matchedCompCar ? matchedCompCar.carNumber : vehNum;
                    effectiveVehType = matchedCompCar ? (matchedCompCar.carType || matchedCompCar.model || bkg.vehicleType || 'Innova Crysta') : (drsItem?.carType || itinItem.vehicleType || bkg.vehicleType || 'Innova Crysta');
                }

                const timeVal = drsItem?.pickupTime || drsItem?.time || itinItem.time || (itinForThisDate[0]?.time) || (dayNo === 1 ? '09:00 AM' : '10:00 AM');
                const isApgVal = drsItem?.isApg !== undefined ? Boolean(drsItem.isApg) : Boolean(itinItem.isApg || (cIdx > 0 && itinForThisDate[0]?.isApg) || /^apg$/i.test(String(timeVal || '').trim()));
                const pickupVal = drsItem?.pickupPoint || drsItem?.hotel || drsItem?.hotelName || itinItem.pickupPoint || itinForThisDate[0]?.pickupPoint || bkg.pickupLocation || '';
                const dutyVal =
                    drsItem?.duty ||
                    drsItem?.itinerary ||
                    drsItem?.sightseeing ||
                    drsItem?.route ||
                    itinItem.duty ||
                    itinItem.description ||
                    itinForThisDate[0]?.duty ||
                    itinForThisDate[0]?.description ||
                    (bkg.tripDetails && finalDates.length === 1 ? bkg.tripDetails : '') ||
                    '';

                const dayRate = Number(itinItem.rate || itinForThisDate[0]?.rate) || 0;
                const dayTotalAmt = Number(itinItem.amount || itinForThisDate[0]?.amount) || 0;
                const dayCars = Math.max(1, Number(itinItem.quantity || itinItem.vehicleCount || itinForThisDate[0]?.quantity || itinForThisDate[0]?.vehicleCount) || carsCountForDate);
                const perCarRate = dayRate > 0 ? dayRate : (dayTotalAmt > 0 ? Math.round(dayTotalAmt / dayCars) : 0);

                let amtVal = '';
                if (drsItem?.revenue !== undefined && Number(drsItem.revenue) > 0) {
                    const existingRev = Number(drsItem.revenue);
                    if (drsForThisDate.length <= 1 && dayCars > 1 && dayTotalAmt > 0 && existingRev === dayTotalAmt && perCarRate > 0) {
                        amtVal = perCarRate;
                    } else {
                        amtVal = existingRev;
                    }
                } else if (perCarRate > 0) {
                    amtVal = perCarRate;
                } else if (itinItem.amount !== undefined && Number(itinItem.amount) > 0) {
                    amtVal = Number(itinItem.amount);
                }

                days.push({
                    dayNo,
                    date: defaultDateStr,
                    time: isApgVal ? 'APG' : (timeVal || '09:00 AM'),
                    isApg: isApgVal,
                    pickupPoint: pickupVal,
                    duty: dutyVal,
                    vehicleType: effectiveVehType,
                    driverId: drvId,
                    driverName: drvName,
                    driverPhone: drvPhone,
                    vehicleId: effectiveVehId,
                    vehicleNumber: effectiveVehNum,
                    isOutsideCar: isOutside,
                    ownerName: ownerNameVal,
                    buyAmount: buyAmtVal,
                    amount: amtVal,
                    km: itinItem.km || itinForThisDate[0]?.km || 0,
                    isAdditionalCar: cIdx > 0,
                    drsDutyObj: drsItem || null,
                    stayType: (drsItem?.stayType || itinItem?.stayType || itinForThisDate[0]?.stayType)
                        ? (drsItem?.stayType || itinItem?.stayType || itinForThisDate[0]?.stayType)
                        : (String(dutyVal || '').toLowerCase().includes('local') || String(dutyVal || '').toLowerCase().includes('city') || String(dutyVal || '').toLowerCase().includes('airport') || finalDates.length === 1 ? 'Local' : 'Same Day Return')
                });
            }
        });

        setAssignItinerary(days);
        const pendingIndices = days.flatMap((r, i) => ((!r.vehicleNumber && !r.isOutsideCar) ? [i] : []));
        setSelectedIndices(pendingIndices);
    };

    const companyFleetPool = useMemo(() => {
        return (vehiclesList || [])
            .filter(v => !v.isOutsideCar)
            .map(v => {
                const linkedDriver = (driversList || []).find(d =>
                    (v.currentDriver && String(d._id) === String(v.currentDriver._id || v.currentDriver)) ||
                    (d.vehicleNumber && normalizePlate(d.vehicleNumber) === normalizePlate(v.carNumber))
                );
                const defDriverName = v.currentDriver?.name || linkedDriver?.name || '';
                const defDriverId = v.currentDriver?._id || linkedDriver?._id || '';
                const defDriverPhone = v.currentDriver?.mobile || linkedDriver?.mobile || linkedDriver?.phone || '';
                return {
                    kind: 'company',
                    key: `comp_${v._id}`,
                    _id: v._id,
                    plate: v.carNumber || '',
                    model: v.carType || v.model || 'Cab',
                    defaultDriverName: defDriverName,
                    defaultDriverId: defDriverId,
                    defaultDriverPhone: defDriverPhone,
                    vendorName: '',
                    sampleRate: 0,
                    raw: v
                };
            });
    }, [vehiclesList, driversList]);

    const outsideFleetPool = useMemo(() => {
        const companyPlates = new Set(companyFleetPool.map(c => normalizePlate(c.plate)).filter(Boolean));
        const map = new Map();

        const pushRecord = (v, isSessionAdded = false) => {
            const rawPlate = String(v.carNumber || v.plateNumber || '').split('#')[0].trim().toUpperCase();
            const cleanPlate = (!rawPlate || rawPlate === 'OUTSIDE-CAR') ? '' : rawPlate;
            const normP = normalizePlate(cleanPlate);
            if (normP && companyPlates.has(normP)) return;

            const owner = String(v.ownerName || v.vendorName || '').trim();
            const cleanOwner = (!owner || /^(outside\s*vendor|outside|other)$/i.test(owner)) ? '' : owner;
            if (!cleanPlate && !cleanOwner) return;

            const key = normP ? `plate_${normP}` : `vendor_${cleanOwner.toLowerCase()}`;
            const drvName = v.driverName || v.driver?.name || '';
            const drvPhone = v.driverPhone || v.driver?.mobile || v.ownerPhone || '';
            const model = v.carType || v.model || 'Cab';
            const rate = Number(v.buyAmount || v.dailyRate || v.vendorPayout || v.payout) || 0;
            const ts = isSessionAdded ? Date.now() : (new Date(v.updatedAt || v.createdAt || 0).getTime() || 0);

            if (!map.has(key)) {
                map.set(key, {
                    kind: 'outside',
                    key: `out_${key}`,
                    _id: v._id || key,
                    plate: cleanPlate || 'OUTSIDE-CAR',
                    displayPlate: cleanPlate || `${cleanOwner || 'Outside'} (TBA)`,
                    model,
                    defaultDriverName: drvName,
                    defaultDriverPhone: drvPhone,
                    vendorName: cleanOwner || 'Outside Vendor',
                    vendorPhone: v.ownerPhone || v.vendorMobile || '',
                    sampleRate: rate,
                    usageCount: 1,
                    _ts: ts
                });
            } else {
                const prev = map.get(key);
                prev.usageCount += 1;
                if (ts >= prev._ts) {
                    if (cleanOwner) prev.vendorName = cleanOwner;
                    if (drvName) prev.defaultDriverName = drvName;
                    if (drvPhone) prev.defaultDriverPhone = drvPhone;
                    if (rate > 0) prev.sampleRate = rate;
                    if (model && model !== 'Cab') prev.model = model;
                    prev._ts = ts;
                } else {
                    if (!prev.defaultDriverName && drvName) prev.defaultDriverName = drvName;
                    if (!prev.defaultDriverPhone && drvPhone) prev.defaultDriverPhone = drvPhone;
                    if (!prev.sampleRate && rate > 0) prev.sampleRate = rate;
                }
            }
        };

        (outsideVehiclesList || []).forEach(v => pushRecord(v, false));
        (vehiclesList || []).forEach(v => {
            if (v.ownerName) pushRecord(v, false);
        });
        (sessionOutsideList || []).forEach(v => pushRecord(v, true));

        return Array.from(map.values()).sort((a, b) => (b.usageCount - a.usageCount) || a.displayPlate.localeCompare(b.displayPlate));
    }, [outsideVehiclesList, vehiclesList, sessionOutsideList, companyFleetPool]);

    const outsideVendorGroups = useMemo(() => {
        const map = new Map();
        outsideFleetPool.forEach(item => {
            const vName = item.vendorName || 'Outside Vendor';
            if (!map.has(vName)) {
                map.set(vName, { name: vName, count: 0, usageScore: 0 });
            }
            const g = map.get(vName);
            g.count += 1;
            g.usageScore += item.usageCount || 1;
        });
        return Array.from(map.values()).sort((a, b) => (b.usageScore - a.usageScore) || a.name.localeCompare(b.name));
    }, [outsideFleetPool]);

    const getExternalVehicleConflict = (carNoOrId, targetDateStr) => {
        if (!carNoOrId || !targetDateStr || !companyDrsDuties || companyDrsDuties.length === 0) return null;
        const targetYMD = toAssignDateStr(targetDateStr);
        const targetClean = normalizePlate(carNoOrId);
        if (!targetClean || targetClean === 'OUTSIDECAR') return null;

        const found = companyDrsDuties.find(d => {
            if (activeBooking) {
                if (activeBooking.clientCode && d.bookingId && String(d.bookingId).trim() === String(activeBooking.clientCode).trim()) return false;
                if (activeBooking.bookingId && d.bookingId && String(d.bookingId).trim() === String(activeBooking.bookingId).trim()) return false;
                if (activeBooking._id && d.bookingRef) {
                    const bRefId = typeof d.bookingRef === 'object' ? d.bookingRef._id : d.bookingRef;
                    if (String(bRefId) === String(activeBooking._id)) return false;
                }
            }
            if (toAssignDateStr(d.date) !== targetYMD) return false;
            const dutyVehNo = normalizePlate(d.carNo || d.vehicleNumber || d.customCarNumber || d.vehicle?.carNumber);
            const dutyVehId = d.vehicle && (d.vehicle._id || (typeof d.vehicle === 'string' ? d.vehicle : ''));
            if (dutyVehNo && dutyVehNo === targetClean) return true;
            if (dutyVehId && String(dutyVehId) === String(carNoOrId)) return true;
            return false;
        });

        if (found) {
            return {
                carNumber: found.carNo || found.vehicleNumber || found.customCarNumber || targetClean,
                clientName: found.clientName || found.guestName || found.companyName || 'Another Guest',
                duty: found.duty || found.route || 'Duty',
                bookingId: found.bookingId || '',
                date: targetDateStr
            };
        }
        return null;
    };

    const getExternalDriverConflict = (driverId, driverName, targetDateStr) => {
        if (!targetDateStr || !companyDrsDuties || companyDrsDuties.length === 0) return null;
        const cleanDrv = String(driverName || '').trim().toLowerCase();
        if (!driverId && !cleanDrv) return null;
        const targetYMD = toAssignDateStr(targetDateStr);

        const found = companyDrsDuties.find(d => {
            if (activeBooking) {
                if (activeBooking.clientCode && d.bookingId && String(d.bookingId).trim() === String(activeBooking.clientCode).trim()) return false;
                if (activeBooking.bookingId && d.bookingId && String(d.bookingId).trim() === String(activeBooking.bookingId).trim()) return false;
                if (activeBooking._id && d.bookingRef) {
                    const bRefId = typeof d.bookingRef === 'object' ? d.bookingRef._id : d.bookingRef;
                    if (String(bRefId) === String(activeBooking._id)) return false;
                }
            }
            if (toAssignDateStr(d.date) !== targetYMD) return false;
            const drId = d.driver && (d.driver._id || (typeof d.driver === 'string' ? d.driver : ''));
            const drName = String(d.driver?.name || d.customDriverName || '').trim().toLowerCase();
            if (driverId && driverId !== 'custom' && drId && String(drId) === String(driverId)) return true;
            if (cleanDrv && drName && drName === cleanDrv) return true;
            return false;
        });

        if (found) {
            return {
                clientName: found.clientName || found.guestName || 'Another Guest',
                bookingId: found.bookingId || ''
            };
        }
        return null;
    };

    const checkRowAvailability = (fleetItem, rowIdx, driverNameOverride = null, driverIdOverride = null) => {
        const targetRow = assignItinerary[rowIdx];
        if (!targetRow) return { free: false, reason: 'Invalid row' };
        const dateYMD = toAssignDateStr(targetRow.date);
        const targetPlate = normalizePlate(fleetItem.plate === 'OUTSIDE-CAR' ? '' : fleetItem.plate);
        const effDriver = (driverNameOverride !== null ? driverNameOverride : fleetItem.defaultDriverName) || '';
        const cleanDrv = effDriver.trim().toLowerCase();

        // Check duplicate on same date within THIS booking (other row index)
        for (let j = 0; j < assignItinerary.length; j++) {
            if (j === rowIdx) continue;
            const other = assignItinerary[j];
            if (toAssignDateStr(other.date) !== dateYMD) continue;
            const otherPlate = normalizePlate(other.vehicleNumber === 'OUTSIDE-CAR' ? '' : other.vehicleNumber);
            if (targetPlate && otherPlate && targetPlate === otherPlate) {
                return { free: false, reason: `Already assigned on ${formatShortDayLabel(other.date)}` };
            }
            if (fleetItem.kind === 'company' && fleetItem._id && other.vehicleId && String(fleetItem._id) === String(other.vehicleId)) {
                return { free: false, reason: `Already assigned on ${formatShortDayLabel(other.date)}` };
            }
            if (cleanDrv && other.driverName && other.driverName.trim().toLowerCase() === cleanDrv) {
                return { free: false, reason: `${effDriver} on another cab this day` };
            }
        }

        // Check external company DRS duties
        const extVeh = getExternalVehicleConflict(targetPlate || fleetItem._id, targetRow.date);
        if (extVeh) {
            return { free: false, reason: `Busy · ${extVeh.clientName}${extVeh.bookingId ? ` (#${extVeh.bookingId})` : ''}` };
        }
        if (fleetItem.kind === 'company' && cleanDrv) {
            const extDrv = getExternalDriverConflict(driverIdOverride || fleetItem.defaultDriverId, effDriver, targetRow.date);
            if (extDrv) {
                return { free: false, reason: `${effDriver} busy · ${extDrv.clientName}` };
            }
        }

        return { free: true, reason: '' };
    };

    const checkDateAddAvailability = (fleetItem, targetDateYMD, driverNameOverride = null, driverIdOverride = null) => {
        const targetPlate = normalizePlate(fleetItem.plate === 'OUTSIDE-CAR' ? '' : fleetItem.plate);
        const effDriver = (driverNameOverride !== null ? driverNameOverride : fleetItem.defaultDriverName) || '';
        const cleanDrv = effDriver.trim().toLowerCase();

        for (let j = 0; j < assignItinerary.length; j++) {
            const r = assignItinerary[j];
            if (toAssignDateStr(r.date) !== targetDateYMD) continue;
            const rPlate = normalizePlate(r.vehicleNumber === 'OUTSIDE-CAR' ? '' : r.vehicleNumber);
            if (targetPlate && rPlate && targetPlate === rPlate) {
                return { free: false, reason: 'Vehicle already booked on this day' };
            }
            if (fleetItem.kind === 'company' && fleetItem._id && r.vehicleId && String(fleetItem._id) === String(r.vehicleId)) {
                return { free: false, reason: 'Vehicle already booked on this day' };
            }
            if (cleanDrv && r.driverName && r.driverName.trim().toLowerCase() === cleanDrv) {
                return { free: false, reason: `${effDriver} already booked on this day` };
            }
        }

        const extVeh = getExternalVehicleConflict(targetPlate || fleetItem._id, targetDateYMD);
        if (extVeh) return { free: false, reason: `Busy · ${extVeh.clientName}` };

        if (fleetItem.kind === 'company' && cleanDrv) {
            const extDrv = getExternalDriverConflict(driverIdOverride || fleetItem.defaultDriverId, effDriver, targetDateYMD);
            if (extDrv) return { free: false, reason: `${effDriver} busy · ${extDrv.clientName}` };
        }

        return { free: true, reason: '' };
    };

    const isDriverFreeForSlot = (driverObj, rowIdx) => {
        const targetRow = assignItinerary[rowIdx];
        if (!targetRow || !driverObj) return true;
        const dateYMD = toAssignDateStr(targetRow.date);
        const drvName = (driverObj.name || '').trim().toLowerCase();
        for (let j = 0; j < assignItinerary.length; j++) {
            if (j === rowIdx) continue;
            const other = assignItinerary[j];
            if (toAssignDateStr(other.date) !== dateYMD) continue;
            if ((other.driverId && String(other.driverId) === String(driverObj._id)) || (drvName && other.driverName?.trim().toLowerCase() === drvName)) {
                return false;
            }
        }
        return !getExternalDriverConflict(driverObj._id, driverObj.name, targetRow.date);
    };

    useEffect(() => {
        if (!companyDrsDuties || companyDrsDuties.length === 0 || !assignItinerary || assignItinerary.length === 0) {
            setConflictWarning(null);
            return;
        }
        const conflicts = [];
        assignItinerary.forEach((row) => {
            if (row.vehicleNumber && row.vehicleNumber !== 'OUTSIDE-CAR') {
                const c = getExternalVehicleConflict(row.vehicleNumber, row.date);
                if (c) conflicts.push(c);
            }
        });
        if (conflicts.length > 0) {
            const c0 = conflicts[0];
            setConflictWarning({
                message: `Cab ${c0.carNumber} is already assigned on ${formatShortDayLabel(c0.date)} to ${c0.clientName}${c0.bookingId ? ` (#${c0.bookingId})` : ''}${conflicts.length > 1 ? ` · +${conflicts.length - 1} more conflict(s)` : ''}`
            });
        } else {
            setConflictWarning(null);
        }
    }, [companyDrsDuties, assignItinerary]);

    // Totals & Validation
    const agreedBookingTotal = useMemo(() => {
        return Math.round(Number(activeBooking?.totalAmount || activeBooking?.packagePrice) || 0);
    }, [activeBooking]);

    const assignedRowsTotal = useMemo(() => {
        return Math.round((assignItinerary || []).reduce((acc, d) => acc + (Number(d.amount) || 0), 0));
    }, [assignItinerary]);

    const totalBuyAmount = useMemo(() => {
        return Math.round((assignItinerary || []).reduce((acc, d) => acc + (d.isOutsideCar && Number(d.buyAmount) > 0 ? Number(d.buyAmount) : 0), 0));
    }, [assignItinerary]);

    const missingAmountRows = useMemo(() => {
        return (assignItinerary || [])
            .map((d, idx) => ({ idx, dayNo: d.dayNo || (idx + 1), date: d.date }))
            .filter((_, i) => !(Number(assignItinerary[i]?.amount) > 0));
    }, [assignItinerary]);

    const packageDifference = agreedBookingTotal > 0 ? (agreedBookingTotal - assignedRowsTotal) : 0;
    const isTotalMismatch = agreedBookingTotal > 0 && packageDifference !== 0;

    // Distinct booking dates for "Add another cab" picker
    const distinctBookingDates = useMemo(() => {
        const seen = new Map();
        assignItinerary.forEach(r => {
            const ymd = toAssignDateStr(r.date);
            if (ymd && !seen.has(ymd)) {
                seen.set(ymd, { date: ymd, dayNo: r.dayNo, template: r });
            }
        });
        return Array.from(seen.values());
    }, [assignItinerary]);

    const getCabNoForRow = (rowIdx) => {
        const row = assignItinerary[rowIdx];
        if (!row) return 1;
        const ymd = toAssignDateStr(row.date);
        return assignItinerary.slice(0, rowIdx + 1).filter(r => toAssignDateStr(r.date) === ymd).length;
    };

    const getTotalCarsOnDate = (rowIdx) => {
        const row = assignItinerary[rowIdx];
        if (!row) return 1;
        const ymd = toAssignDateStr(row.date);
        return assignItinerary.filter(r => toAssignDateStr(r.date) === ymd).length;
    };

    // Row Actions
    const toggleRowSelect = (idx) => {
        setSelectedIndices(prev => (prev.includes(idx) ? prev.filter(x => x !== idx) : [...prev, idx].sort((a, b) => a - b)));
    };

    const toggleSelectAll = (checked) => {
        setSelectedIndices(checked ? assignItinerary.map((_, i) => i) : []);
    };

    const handleSelectPending = () => {
        const pending = assignItinerary.flatMap((r, i) => ((!r.vehicleNumber && !r.isOutsideCar) ? [i] : []));
        setSelectedIndices(pending.length > 0 ? pending : assignItinerary.map((_, i) => i));
        setAdditionDraft(null);
        setPanelMode('list');
        setPanelOpen(true);
    };

    const handleClearSelected = () => {
        if (!selectedIndices.some(i => assignItinerary[i]?.vehicleNumber || assignItinerary[i]?.driverName || assignItinerary[i]?.isOutsideCar)) {
            showToast('Selected duties are already unassigned');
            return;
        }
        if (!window.confirm('Clear selected vehicle and driver assignments?')) return;
        const set = new Set(selectedIndices);
        setAssignItinerary(prev => prev.map((r, i) => (set.has(i) ? {
            ...r,
            driverId: '',
            driverName: '',
            driverPhone: '',
            vehicleId: '',
            vehicleNumber: '',
            isOutsideCar: false,
            ownerName: '',
            buyAmount: ''
        } : r)));
        addLog(`Cleared assignments · ${selectedIndices.map(i => formatShortDayLabel(assignItinerary[i]?.date)).join(', ')}`);
        showToast(`Cleared ${selectedIndices.length} selected row(s)`);
    };

    const handleCopyFirstCabToSelectedOrAll = () => {
        const srcIdx = assignItinerary.findIndex(r => r.vehicleNumber || r.driverName || r.isOutsideCar);
        const effIdx = srcIdx >= 0 ? srcIdx : 0;
        const src = assignItinerary[effIdx];
        if (!src) return;
        const targets = selectedIndices.length > 0
            ? selectedIndices.filter(i => i !== effIdx)
            : assignItinerary.map((_, i) => i).filter(i => i !== effIdx);
        if (targets.length === 0) {
            showToast('Select target days to copy cab & driver into');
            return;
        }
        const targetSet = new Set(targets);
        setAssignItinerary(prev => prev.map((r, i) => (targetSet.has(i) ? {
            ...r,
            driverId: src.driverId || '',
            driverName: src.driverName || '',
            driverPhone: src.driverPhone || '',
            vehicleType: src.vehicleType || r.vehicleType,
            vehicleId: src.vehicleId || '',
            vehicleNumber: src.vehicleNumber || '',
            isOutsideCar: Boolean(src.isOutsideCar),
            ownerName: src.ownerName || '',
            buyAmount: src.buyAmount || ''
        } : r)));
        addLog(`Copied ${src.vehicleNumber || 'cab'} · ${src.driverName || 'driver'} to ${targets.length} duty row(s)`);
        showToast(`Copied Driver & Cab to ${targets.length} row(s)`);
    };

    const handleApplyBulkAmount = () => {
        const num = Number(bulkAmtInput);
        if (!Number.isFinite(num) || num <= 0 || selectedIndices.length === 0) {
            showToast('Enter a valid amount (> 0)');
            return;
        }
        const targetSet = new Set(selectedIndices);
        setAssignItinerary(prev => prev.map((r, i) => (targetSet.has(i) ? { ...r, amount: num } : r)));
        addLog(`Applied ${formatMoney(num)} · ${selectedIndices.map(i => formatShortDayLabel(assignItinerary[i]?.date)).join(', ')}`);
        setBulkAmtInput('');
        showToast(`Applied ${formatMoney(num)} to ${selectedIndices.length} row(s)`);
    };

    const handleRowTimeChange = (idx, hhmm) => {
        if (!hhmm) return;
        const formatted = format24To12(hhmm);
        const prevTime = assignItinerary[idx]?.time || '';
        if (prevTime !== formatted) {
            addLog(`${formatShortDayLabel(assignItinerary[idx]?.date)} · Pickup ${prevTime} → ${formatted}`);
            setAssignItinerary(prev => prev.map((r, i) => (i === idx ? { ...r, time: formatted, isApg: false } : r)));
        }
    };

    const openRowAssign = (idx) => {
        setSelectedIndices([idx]);
        setAdditionDraft(null);
        setPanelOpen(true);
        scrollSideTop();
        const r = assignItinerary[idx];
        if (r && (r.isOutsideCar || r.ownerName)) {
            setFleetTab(2);
            setSelectedVendorFilter('');
            setSearchQuery('');
            const matchedOut = outsideFleetPool.find(item =>
                (r.vehicleNumber && item.plate === r.vehicleNumber) ||
                (r.ownerName && item.vendorName === r.ownerName)
            );
            if (matchedOut) {
                openVehicleReview(matchedOut, [idx]);
                return;
            }
        }
        setPanelMode('list');
    };

    const resolveSelectedDriver = (fleetItem, driverIdVal, customNameVal, customPhoneVal) => {
        const isOutside = fleetItem?.kind === 'outside';
        if (isOutside || driverIdVal === 'custom') {
            const name = String(customNameVal || '').trim();
            return {
                driverId: name ? 'custom' : '',
                driverName: name,
                driverPhone: name ? String(customPhoneVal || '').trim() : ''
            };
        }
        if (!driverIdVal) {
            return { driverId: '', driverName: '', driverPhone: '' };
        }
        const drvObj = (driversList || []).find(d => String(d._id) === String(driverIdVal));
        if (!drvObj) {
            return { driverId: '', driverName: '', driverPhone: '' };
        }
        return {
            driverId: String(drvObj._id),
            driverName: drvObj.name || '',
            driverPhone: drvObj.mobile || drvObj.phone || ''
        };
    };

    const openVehicleReview = (fleetItem, indicesOverride = null, options = {}) => {
        const preferCarOnly = Boolean(options?.carOnly);
        const targetIndices = indicesOverride || selectedIndices;
        if (additionDraft) {
            if (!additionDraft.time && !additionDraft.isApg) {
                showToast('Choose a pickup time first');
                return;
            }
            setReviewVehicle(fleetItem);
            setReviewDriverId(preferCarOnly ? '' : (fleetItem.kind === 'company' ? (fleetItem.defaultDriverId || '') : 'custom'));
            setReviewCustomDriverName(preferCarOnly ? '' : (fleetItem.defaultDriverName || ''));
            setReviewCustomDriverPhone(preferCarOnly ? '' : (fleetItem.defaultDriverPhone || ''));
            setReviewBuyRate(fleetItem.sampleRate > 0 ? String(fleetItem.sampleRate) : '');
            setPanelMode('add-review');
            setPanelOpen(true);
            scrollSideTop();
            return;
        }
        if (targetIndices.length === 0) {
            showToast('Select one or more days first');
            return;
        }
        setReviewVehicle(fleetItem);

        // Pre-fill from existing selected row if same vehicle is already on that row
        let initialDriverId = preferCarOnly ? '' : (fleetItem.kind === 'company' ? (fleetItem.defaultDriverId || '') : 'custom');
        let initialDriverName = preferCarOnly ? '' : (fleetItem.defaultDriverName || '');
        let initialDriverPhone = preferCarOnly ? '' : (fleetItem.defaultDriverPhone || '');
        let initialBuyRate = '';

        if (!preferCarOnly && targetIndices.length === 1) {
            const row = assignItinerary[targetIndices[0]];
            if (row && ((fleetItem.kind === 'company' && row.vehicleId === fleetItem._id) || (fleetItem.kind === 'outside' && row.vehicleNumber === fleetItem.plate))) {
                initialDriverId = row.driverId || (row.driverName ? 'custom' : '');
                initialDriverName = row.driverName || '';
                initialDriverPhone = row.driverPhone || '';
            }
        }

        if (fleetItem.kind === 'outside') {
            const existingRates = targetIndices
                .map(i => assignItinerary[i])
                .filter(r => r && r.isOutsideCar && r.vehicleNumber === fleetItem.plate && Number(r.buyAmount) > 0)
                .map(r => String(r.buyAmount));
            if (existingRates.length === targetIndices.length && new Set(existingRates).size === 1) {
                initialBuyRate = existingRates[0];
            } else if (fleetItem.sampleRate > 0) {
                initialBuyRate = String(fleetItem.sampleRate);
            }
        }

        setReviewDriverId(initialDriverId);
        setReviewCustomDriverName(initialDriverName);
        setReviewCustomDriverPhone(initialDriverPhone);
        setReviewBuyRate(initialBuyRate);
        setPanelMode('review');
        setPanelOpen(true);
        scrollSideTop();
    };

    const commitVehicleToSelectedIndices = ({ fleetItem, driverInfo, buyRateRaw = '', forceAll = false }) => {
        if (!fleetItem || selectedIndices.length === 0) return false;
        const isOutside = fleetItem.kind === 'outside';
        const { driverId: finalDriverId, driverName: finalDriverName, driverPhone: finalDriverPhone } = driverInfo;

        const evals = selectedIndices.map(idx => ({
            idx,
            ...checkRowAvailability(fleetItem, idx, finalDriverName, finalDriverId)
        }));
        const targetEvals = forceAll ? evals : evals.filter(e => e.free);
        if (targetEvals.length === 0) {
            showToast('No available dates to assign for this vehicle');
            return false;
        }

        // Prevent assigning same car twice on same date in single booking even in forceAll
        const targetDatesSet = new Set(targetEvals.map(e => toAssignDateStr(assignItinerary[e.idx]?.date)));
        if (targetDatesSet.size < targetEvals.length) {
            showToast('Choose only one duty per date for this car');
            return false;
        }

        const reqType = String(activeBooking?.vehicleType || '').trim();
        const actualModel = String(fleetItem.model || '').trim();
        const isReassign = targetEvals.some(e => {
            const r = assignItinerary[e.idx];
            return r && (r.vehicleNumber || r.isOutsideCar) && r.vehicleNumber !== fleetItem.plate;
        });
        const isTypeMismatch = reqType && actualModel && !actualModel.toLowerCase().includes(reqType.toLowerCase()) && !reqType.toLowerCase().includes(actualModel.toLowerCase());
        if (isTypeMismatch && isReassign) {
            if (!window.confirm(`Vehicle (${actualModel}) differs from requested ${reqType}. Confirm approved substitution?`)) return false;
        }

        const buyVal = isOutside && buyRateRaw !== '' ? Number(buyRateRaw) : '';
        const applySet = new Set(targetEvals.map(e => e.idx));

        setAssignItinerary(prev => prev.map((r, i) => {
            if (!applySet.has(i)) return r;
            if (isOutside) {
                return {
                    ...r,
                    vehicleId: 'custom',
                    vehicleNumber: fleetItem.plate === 'OUTSIDE-CAR' ? '' : fleetItem.plate,
                    vehicleType: fleetItem.model || r.vehicleType,
                    isOutsideCar: true,
                    ownerName: fleetItem.vendorName || '',
                    buyAmount: buyVal !== '' ? buyVal : r.buyAmount,
                    driverId: finalDriverName ? 'custom' : '',
                    driverName: finalDriverName,
                    driverPhone: finalDriverPhone
                };
            }
            return {
                ...r,
                vehicleId: String(fleetItem._id),
                vehicleNumber: fleetItem.plate,
                vehicleType: fleetItem.model || r.vehicleType,
                isOutsideCar: false,
                ownerName: '',
                buyAmount: '',
                driverId: finalDriverId,
                driverName: finalDriverName,
                driverPhone: finalDriverPhone
            };
        }));

        addLog(`Assigned ${fleetItem.displayPlate || fleetItem.plate} · ${finalDriverName || 'Car only (Driver later)'} (${targetEvals.length} duties)`);
        const remainingBusy = selectedIndices.filter(i => !applySet.has(i));
        setSelectedIndices(remainingBusy);
        setSearchQuery('');
        setSelectedVendorFilter('');
        setPanelMode('list');
        if (typeof window !== 'undefined' && window.innerWidth <= 960) setPanelOpen(false);
        showToast(`Assigned ${targetEvals.length} ${targetEvals.length === 1 ? 'duty' : 'duties'}${finalDriverName ? '' : ' (Car only · Driver later)'} · Click Save & Sync to DRS`);
        return true;
    };

    const handleCommitVehicleAssignment = (forceAll = false, options = {}) => {
        if (!reviewVehicle || selectedIndices.length === 0) return;
        const carOnly = Boolean(options?.carOnly);
        const driverInfo = carOnly
            ? { driverId: '', driverName: '', driverPhone: '' }
            : resolveSelectedDriver(reviewVehicle, reviewDriverId, reviewCustomDriverName, reviewCustomDriverPhone);
        commitVehicleToSelectedIndices({
            fleetItem: reviewVehicle,
            driverInfo,
            buyRateRaw: reviewBuyRate,
            forceAll
        });
    };

    // Row Edit Panel (`•••`)
    const openEditDutyPanel = (idx, focusBuy = false) => {
        const r = assignItinerary[idx];
        if (!r) return;
        setAdditionDraft(null);
        setEditingRowIdx(idx);
        setEditForm({
            time: r.isApg ? 'APG' : (r.time || '09:00 AM'),
            isApg: Boolean(r.isApg),
            duty: r.duty || '',
            pickupPoint: r.pickupPoint || '',
            stayType: r.stayType || 'Same Day Return',
            amt: r.amount !== undefined && r.amount !== '' ? String(r.amount) : '',
            buy: r.buyAmount !== undefined && r.buyAmount !== '' ? String(r.buyAmount) : ''
        });
        setPanelMode('edit');
        setPanelOpen(true);
        scrollSideTop();
        if (focusBuy) {
            setTimeout(() => {
                editBuyInputRef.current?.focus();
                editBuyInputRef.current?.select();
            }, 60);
        }
    };

    const handleSaveEditDuty = (e) => {
        e.preventDefault();
        if (editingRowIdx === null) return;
        const r = assignItinerary[editingRowIdx];
        if (!r) return;
        const isOutside = Boolean(r.isOutsideCar);
        const amtNum = editForm.amt === '' ? 0 : Number(editForm.amt);
        const buyNum = editForm.buy === '' ? '' : Number(editForm.buy);
        const nextIsApg = Boolean(editForm.isApg) || /^apg$/i.test(String(editForm.time || '').trim());
        const nextTime = nextIsApg ? 'APG' : (editForm.time.trim() || r.time || '09:00 AM');

        let logMsg = `Edited duty · ${formatShortDayLabel(r.date)}`;
        if (isOutside && buyNum !== r.buyAmount) {
            logMsg = `Buy rate · ${formatShortDayLabel(r.date)} · ${r.vehicleNumber || 'Outside'} · ${r.buyAmount ? formatMoney(r.buyAmount, true) : 'Pending'} → ${buyNum !== '' ? formatMoney(buyNum, true) : 'Pending'}`;
        }

        setAssignItinerary(prev => prev.map((row, idx) => (idx !== editingRowIdx ? row : {
            ...row,
            time: nextTime,
            isApg: nextIsApg,
            duty: editForm.duty,
            pickupPoint: editForm.pickupPoint,
            stayType: editForm.stayType,
            amount: amtNum > 0 ? amtNum : '',
            buyAmount: isOutside ? buyNum : ''
        })));

        addLog(logMsg);
        setPanelMode('list');
        showToast('Duty updated · Save & Sync to DRS to apply');
    };

    const handleRemoveExtraRow = (idx) => {
        const r = assignItinerary[idx];
        if (!r || getTotalCarsOnDate(idx) <= 1) return;
        if (!window.confirm(`Remove this extra cab on ${formatShortDayLabel(r.date)}?`)) return;
        addLog(`Removed extra cab · ${formatShortDayLabel(r.date)}`);
        setAssignItinerary(prev => prev.filter((_, i) => i !== idx));
        setSelectedIndices([]);
        setPanelMode('list');
        showToast('Extra cab removed · Click Save & Sync to DRS');
    };

    const handleClearSingleRowAssignment = (idx) => {
        const r = assignItinerary[idx];
        if (!r) return;
        setAssignItinerary(prev => prev.map((row, i) => (i !== idx ? row : {
            ...row,
            driverId: '',
            driverName: '',
            driverPhone: '',
            vehicleId: '',
            vehicleNumber: '',
            isOutsideCar: false,
            ownerName: '',
            buyAmount: ''
        })));
        addLog(`Cleared cab & driver · ${formatShortDayLabel(r.date)}`);
        setPanelMode('list');
        showToast(`Cleared Driver & Vehicle for ${formatShortDayLabel(r.date)}`);
    };

    // Add Extra Cab Flow
    const beginAddExtraCab = (targetDateYMD = null) => {
        const fallbackDate = targetDateYMD || (selectedIndices.length === 1 ? toAssignDateStr(assignItinerary[selectedIndices[0]]?.date) : distinctBookingDates[0]?.date);
        const foundDateObj = distinctBookingDates.find(d => d.date === fallbackDate) || distinctBookingDates[0];
        if (!foundDateObj) return;
        const tpl = foundDateObj.template;
        setAdditionDraft({
            date: foundDateObj.date,
            dayNo: foundDateObj.dayNo,
            time: tpl.isApg ? '10:00 AM' : (tpl.time || '10:00 AM'),
            duty: tpl.duty || '',
            pickupPoint: tpl.pickupPoint || '',
            stayType: tpl.stayType || 'Same Day Return',
            amt: ''
        });
        setSearchQuery('');
        setSelectedVendorFilter('');
        setPanelMode('add');
        setPanelOpen(true);
        scrollSideTop();
    };

    const commitExtraCabWithDriver = (fleetItem, driverInfo, buyRateRaw = '') => {
        if (!additionDraft || !fleetItem) return;
        const isOutside = fleetItem.kind === 'outside';
        const { driverId: finalDriverId, driverName: finalDriverName, driverPhone: finalDriverPhone } = driverInfo;

        const availCheck = checkDateAddAvailability(fleetItem, additionDraft.date, finalDriverName, finalDriverId);
        if (!availCheck.free) {
            if (!window.confirm(`${availCheck.reason}. Still add as an extra cab on ${formatShortDayLabel(additionDraft.date)}?`)) return;
        }

        const buyVal = isOutside && buyRateRaw !== '' ? Number(buyRateRaw) : '';
        const newRow = {
            dayNo: additionDraft.dayNo,
            date: additionDraft.date,
            time: additionDraft.time || '10:00 AM',
            isApg: false,
            pickupPoint: additionDraft.pickupPoint || '',
            duty: additionDraft.duty || '',
            vehicleType: fleetItem.model || activeBooking?.vehicleType || 'Innova Crysta',
            driverId: finalDriverName ? (finalDriverId || 'custom') : '',
            driverName: finalDriverName,
            driverPhone: finalDriverPhone,
            vehicleId: isOutside ? 'custom' : String(fleetItem._id),
            vehicleNumber: isOutside ? (fleetItem.plate === 'OUTSIDE-CAR' ? '' : fleetItem.plate) : fleetItem.plate,
            isOutsideCar: isOutside,
            ownerName: isOutside ? (fleetItem.vendorName || '') : '',
            buyAmount: buyVal,
            amount: additionDraft.amt ? Number(additionDraft.amt) : '',
            km: 0,
            isAdditionalCar: true,
            drsDutyObj: null,
            stayType: additionDraft.stayType || 'Same Day Return'
        };

        let insertAt = assignItinerary.length;
        for (let idx = assignItinerary.length - 1; idx >= 0; idx--) {
            if (toAssignDateStr(assignItinerary[idx].date) === additionDraft.date) {
                insertAt = idx + 1;
                break;
            }
        }

        setAssignItinerary(prev => {
            const next = [...prev];
            next.splice(insertAt, 0, newRow);
            return next;
        });

        addLog(`Added extra cab · ${formatShortDayLabel(additionDraft.date)} · ${fleetItem.displayPlate || fleetItem.plate} · ${finalDriverName || 'Car only (Driver later)'}`);
        setAdditionDraft(null);
        setSelectedIndices([]);
        setSearchQuery('');
        setSelectedVendorFilter('');
        setPanelMode('list');
        if (typeof window !== 'undefined' && window.innerWidth <= 960) setPanelOpen(false);
        showToast(`Extra cab added for ${formatShortDayLabel(additionDraft.date)}${finalDriverName ? '' : ' (Car only · Driver later)'} · Click Save & Sync to DRS`);
    };

    const handleCommitExtraCab = (carOnly = false) => {
        if (!additionDraft || !reviewVehicle) return;
        const driverInfo = carOnly
            ? { driverId: '', driverName: '', driverPhone: '' }
            : resolveSelectedDriver(reviewVehicle, reviewDriverId, reviewCustomDriverName, reviewCustomDriverPhone);
        commitExtraCabWithDriver(reviewVehicle, driverInfo, reviewBuyRate);
    };

    const handleDirectCarOnlyAssign = (fleetItem) => {
        if (!fleetItem) return;
        const defaultBuyRate = fleetItem.kind === 'outside' && fleetItem.sampleRate > 0 ? String(fleetItem.sampleRate) : '';
        if (additionDraft) {
            if (!additionDraft.time && !additionDraft.isApg) {
                showToast('Choose a pickup time first');
                return;
            }
            commitExtraCabWithDriver(fleetItem, { driverId: '', driverName: '', driverPhone: '' }, defaultBuyRate);
            return;
        }
        if (selectedIndices.length === 0) {
            showToast('Select one or more days first');
            return;
        }
        const freeCount = selectedIndices.filter(idx => checkRowAvailability(fleetItem, idx, '', '').free).length;
        if (freeCount === 0) {
            showToast('Vehicle busy on selected days · Review or override');
            openVehicleReview(fleetItem, null, { carOnly: true });
            return;
        }
        commitVehicleToSelectedIndices({
            fleetItem,
            driverInfo: { driverId: '', driverName: '', driverPhone: '' },
            buyRateRaw: defaultBuyRate,
            forceAll: false
        });
    };

    // Quick Vendor / Add Vehicle Form
    const openQuickVendorPanel = (existing) => {
        setQuickVendorForm({
            existingVendor: existing,
            owner: existing ? (outsideVendorGroups[0]?.name || '') : '',
            mobile: '',
            plate: '',
            model: activeBooking?.vehicleType || 'Innova Crysta',
            person: '',
            phone: ''
        });
        setPanelMode('quick-vendor');
        setPanelOpen(true);
        scrollSideTop();
    };

    const handleSubmitQuickVendor = (e) => {
        e.preventDefault();
        const ownerClean = quickVendorForm.owner.trim();
        const normP = normalizePlate(quickVendorForm.plate);
        if (!ownerClean) {
            showToast('Enter vendor / owner name');
            return;
        }
        if (normP && normP.length < 4) {
            showToast('Check vehicle registration plate format');
            return;
        }
        if (normP && companyFleetPool.some(f => normalizePlate(f.plate) === normP)) {
            showToast('This vehicle belongs to Company Cars tab');
            return;
        }
        const formattedPlate = normP
            ? normP.replace(/^([A-Z]{2})(\d{2})([A-Z]{1,3})(\d{4})$/, '$1-$2-$3-$4')
            : '';

        const syntheticEntry = {
            _id: `sess_${Date.now()}`,
            carNumber: formattedPlate || 'OUTSIDE-CAR',
            model: quickVendorForm.model || 'Cab',
            carType: quickVendorForm.model || 'Cab',
            driverName: quickVendorForm.person.trim(),
            driverPhone: quickVendorForm.phone.trim(),
            ownerName: ownerClean,
            ownerPhone: quickVendorForm.mobile.trim(),
            isOutsideCar: true
        };

        setSessionOutsideList(prev => [syntheticEntry, ...prev]);
        setFleetTab(2);
        setSelectedVendorFilter(ownerClean);
        setSearchQuery('');

        const previewObj = {
            kind: 'outside',
            key: `out_${normP || Date.now()}`,
            _id: syntheticEntry._id,
            plate: formattedPlate || 'OUTSIDE-CAR',
            displayPlate: formattedPlate || `${ownerClean} (TBA)`,
            model: syntheticEntry.model,
            defaultDriverName: syntheticEntry.driverName,
            defaultDriverPhone: syntheticEntry.driverPhone,
            vendorName: ownerClean,
            sampleRate: 0
        };

        if (additionDraft || selectedIndices.length > 0) {
            openVehicleReview(previewObj);
        } else {
            setPanelMode('list');
            showToast(`Added ${previewObj.displayPlate} · Select days to assign`);
        }
    };

    // Change Driver Modal on Row
    const openChangeDriverModal = (idx) => {
        const r = assignItinerary[idx];
        if (!r) return;
        const isOutside = Boolean(r.isOutsideCar);
        setChangeDriverForm({
            selectVal: isOutside ? 'custom' : (r.driverId || (r.driverName ? 'custom' : '')),
            customName: r.driverName || '',
            customPhone: r.driverPhone || ''
        });
        setModalDialog({ type: 'change-driver', idx });
    };

    const handleSubmitChangeDriver = (e) => {
        e.preventDefault();
        if (!modalDialog || modalDialog.type !== 'change-driver') return;
        const idx = modalDialog.idx;
        const r = assignItinerary[idx];
        if (!r) return;
        const isOutside = Boolean(r.isOutsideCar);

        let nextId = '';
        let nextName = '';
        let nextPhone = '';

        if (isOutside || changeDriverForm.selectVal === 'custom') {
            nextName = changeDriverForm.customName.trim();
            nextPhone = nextName ? changeDriverForm.customPhone.trim() : '';
            if (!isOutside && changeDriverForm.selectVal === 'custom' && !nextName) {
                showToast('Enter custom driver name or pick Assign Driver Later');
                return;
            }
            nextId = nextName ? 'custom' : '';
        } else if (!changeDriverForm.selectVal) {
            nextId = '';
            nextName = '';
            nextPhone = '';
        } else {
            const drv = (driversList || []).find(d => String(d._id) === String(changeDriverForm.selectVal));
            if (!drv) {
                showToast('Choose a valid driver');
                return;
            }
            nextId = String(drv._id);
            nextName = drv.name || '';
            nextPhone = drv.mobile || drv.phone || '';
        }

        addLog(`${formatShortDayLabel(r.date)} · Driver ${r.driverName || 'NA'} → ${nextName || 'NA (Driver later)'}`);
        setAssignItinerary(prev => prev.map((row, i) => (i !== idx ? row : {
            ...row,
            driverId: nextId,
            driverName: nextName,
            driverPhone: nextPhone
        })));
        setModalDialog(null);
        showToast(nextName ? `Driver updated for ${formatShortDayLabel(r.date)}` : `Driver cleared (Assign later) for ${formatShortDayLabel(r.date)}`);
    };

    // Save to Backend
    const handleSaveDriverAssignments = async (e) => {
        if (e && e.preventDefault) e.preventDefault();
        if (missingAmountRows.length > 0) {
            const labels = missingAmountRows.slice(0, 6).map(r => formatShortDayLabel(r.date) || `Day ${r.dayNo}`).join(', ');
            const extra = missingAmountRows.length > 6 ? ` (+${missingAmountRows.length - 6} more)` : '';
            window.alert(`Amount (₹) is required in all rows!\nMissing Amount in: ${labels}${extra}.\n\nPlease enter Customer Amount (> 0) in every row before saving.`);
            return;
        }
        if (isTotalMismatch) {
            if (packageDifference < 0) {
                window.alert(
                    `Amount limit exceeded!\n\n` +
                    `Booking Agreed Total: ${formatMoney(agreedBookingTotal)}\n` +
                    `Package Allocated: ${formatMoney(assignedRowsTotal)} (${formatMoney(Math.abs(packageDifference))} over limit)\n\n` +
                    `Assigned total cannot exceed Booking Total (${formatMoney(agreedBookingTotal)}). Update the Lead/Booking total first if package increased.`
                );
            } else {
                window.alert(
                    `Total amount mismatch!\n\n` +
                    `Booking Agreed Total: ${formatMoney(agreedBookingTotal)}\n` +
                    `Package Allocated: ${formatMoney(assignedRowsTotal)} (${formatMoney(packageDifference)} remaining)\n\n` +
                    `All assigned rows must match the exact Booking Total of ${formatMoney(agreedBookingTotal)}.`
                );
            }
            return;
        }

        try {
            setSavingAssignment(true);
            const distinctDates = [];
            assignItinerary.forEach(d => {
                const dStr = toAssignDateStr(d.date);
                if (dStr && !distinctDates.includes(dStr)) distinctDates.push(dStr);
            });

            const companyVehicles = (vehiclesList || []).filter(v => !v.isOutsideCar);
            const carCounterByDate = {};
            const normalizedItinerary = assignItinerary.map((d, idx) => {
                const dStr = toAssignDateStr(d.date);
                const dateKey = dStr || `day_${d.dayNo || idx + 1}`;
                carCounterByDate[dateKey] = (carCounterByDate[dateKey] || 0) + 1;
                const carIdx = carCounterByDate[dateKey];
                const dateDayNo = dStr && distinctDates.includes(dStr) ? (distinctDates.indexOf(dStr) + 1) : (d.dayNo || idx + 1);

                const rawOwnerClean = String(d.ownerName || '').trim();
                const hasRealExtVendor = Boolean(rawOwnerClean && !/^(outside\s*vendor|company)$/i.test(rawOwnerClean));
                const hasRealBuy = d.buyAmount !== undefined && d.buyAmount !== '' && Number(d.buyAmount) > 0;
                const candidateFleet = (hasRealExtVendor || hasRealBuy || d.vehicleId === 'custom')
                    ? null
                    : matchFleetVehicle(d.vehicleId, d.vehicleNumber, companyVehicles);
                const isMarkedOutside = Boolean(
                    !candidateFleet && (
                        d.isOutsideCar ||
                        d.vehicleId === 'custom' ||
                        hasRealBuy ||
                        hasRealExtVendor
                    )
                );
                const matched = isMarkedOutside ? null : (candidateFleet || matchFleetVehicle(d.vehicleId, d.vehicleNumber, companyVehicles));
                const isCompany = !isMarkedOutside && Boolean(matched);
                const hasCustomPlate = Boolean(d.vehicleNumber?.trim() && d.vehicleNumber.trim() !== 'OUTSIDE-CAR');
                const isOutside = isMarkedOutside || (!isCompany && hasCustomPlate);
                const hasDriver = Boolean(d.driverName?.trim() || (d.driverId && d.driverId !== 'custom'));

                const { drsDutyObj: prevDrsObj, ...cleanDay } = d;

                return {
                    ...cleanDay,
                    drsDutyId: prevDrsObj?._id || null,
                    dayNo: dateDayNo,
                    carIndex: carIdx,
                    duty: (d.duty || '').trim() || 'Local Sightseeing / Tour',
                    description: (d.duty || '').trim() || 'Local Sightseeing / Tour',
                    time: d.isApg ? 'APG' : (d.time || '09:00 AM'),
                    driver: hasDriver && d.driverId && d.driverId !== 'custom' ? d.driverId : null,
                    driverId: hasDriver ? (d.driverId || '') : '',
                    driverName: hasDriver ? (d.driverName || '') : '',
                    driverPhone: hasDriver ? (d.driverPhone || '') : '',
                    vehicle: isCompany && matched ? matched._id : null,
                    vehicleId: isCompany && matched ? matched._id : (isOutside ? 'custom' : ''),
                    vehicleNumber: isCompany && matched ? matched.carNumber : (isOutside ? (d.vehicleNumber?.trim() || 'OUTSIDE-CAR') : ''),
                    vehicleType: matched ? (matched.carType || matched.model || d.vehicleType) : d.vehicleType,
                    isOutsideCar: isOutside,
                    ownerName: isOutside ? (d.ownerName?.trim() || 'Outside Vendor') : '',
                    buyAmount: isOutside ? (d.buyAmount !== undefined && d.buyAmount !== '' ? d.buyAmount : '') : '',
                    stayType: d.stayType || 'Same Day Return'
                };
            });

            if (booking._id && !String(booking._id).startsWith('bkg-mock')) {
                await axios.post(`/api/bookings/${booking._id}/assign-drivers`, {
                    itinerary: normalizedItinerary,
                    enforceBookingTotal: agreedBookingTotal > 0
                });
            }
            window.alert('Drivers, Vehicles & Duty Schedule saved and synced to Live DRS!');
            onSaved && onSaved();
            onClose();
        } catch (err) {
            console.error('Error saving driver assignments:', err);
            window.alert(err.response?.data?.message || 'Failed to save driver assignments');
        } finally {
            setSavingAssignment(false);
        }
    };

    if (!isOpen || !booking) return null;

    const bkgCode = activeBooking?.bookingCode || activeBooking?.bookingId || activeBooking?.rawBookingId || 'Booking';
    const clientName = activeBooking?.clientName || activeBooking?.guestName || 'Valued Guest';
    const assignedCount = assignItinerary.filter(r => Boolean(r.vehicleNumber || r.isOutsideCar)).length;
    const isSyncedLive = Array.isArray(activeBooking?.drsDuties) && activeBooking.drsDuties.length > 0;
    const normSearch = normalizePlate(searchQuery);
    const searchLower = searchQuery.trim().toLowerCase();

    const activePool = fleetTab === 1 ? companyFleetPool : outsideFleetPool;
    const filteredVehicles = activePool.filter(item => {
        if (fleetTab === 2 && selectedVendorFilter && item.vendorName !== selectedVendorFilter) return false;
        if (!searchLower) return true;
        const hay = `${item.plate} ${item.displayPlate || ''} ${item.model} ${item.defaultDriverName} ${item.defaultDriverPhone || ''} ${item.vendorName}`.toLowerCase();
        return hay.includes(searchLower) || (normSearch && normalizePlate(hay).includes(normSearch));
    });

    const availableForAllCount = activePool.filter(item => {
        if (additionDraft) return checkDateAddAvailability(item, additionDraft.date).free;
        if (selectedIndices.length === 0) return false;
        return selectedIndices.every(idx => checkRowAvailability(item, idx).free);
    }).length;

    const effDriverListForModal = (() => {
        if (!modalDialog || modalDialog.type !== 'change-driver') return [];
        const r = assignItinerary[modalDialog.idx];
        const base = driversList || [];
        return base.map(d => ({
            ...d,
            _free: isDriverFreeForSlot(d, modalDialog.idx) || (r?.driverId && String(d._id) === String(r.driverId))
        }));
    })();

    const activeReviewDriver = reviewVehicle
        ? resolveSelectedDriver(reviewVehicle, reviewDriverId, reviewCustomDriverName, reviewCustomDriverPhone)
        : { driverId: '', driverName: '', driverPhone: '' };

    const reviewEvalList = reviewVehicle && !additionDraft
        ? selectedIndices.map(idx => ({ idx, label: formatShortDayLabel(assignItinerary[idx]?.date), ...checkRowAvailability(reviewVehicle, idx, activeReviewDriver.driverName, activeReviewDriver.driverId) }))
        : [];
    const reviewAvailList = reviewEvalList.filter(e => e.free);
    const reviewBusyList = reviewEvalList.filter(e => !e.free);
    const reviewCarOnlyAvailCount = reviewVehicle && !additionDraft
        ? selectedIndices.filter(idx => checkRowAvailability(reviewVehicle, idx, '', '').free).length
        : 0;

    const editMarginGap = editingRowIdx !== null && assignItinerary[editingRowIdx]?.isOutsideCar
        ? Math.round(((Number(editForm.amt) || 0) - (Number(editForm.buy) || 0)) * 100) / 100
        : null;

    return (
        <div className="lk-assign-root" role="dialog" aria-modal="true" aria-label="Assign drivers and vehicles">
            <header className="lk-hdr">
                <div className="lk-brand">
                    <img src="/logos.png" alt="LogKaro" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                    <b>Log<em>Karo</em></b>
                </div>
                <div className="lk-crumb">Confirmed bookings / <b>#{bkgCode}</b></div>
                <span className={`lk-pill ${isSyncedLive ? '' : 'orange'}`}>
                    {isSyncedLive ? '● Live in DRS' : 'Pending DRS'}
                </span>
                <button
                    type="button"
                    className="lk-push"
                    onClick={() => {
                        if (window.confirm('Discard unsaved edits and reload saved assignments from server?')) {
                            loadFleetAndInit();
                            showToast('Reloaded saved booking data');
                        }
                    }}
                    title="Discard unsaved changes"
                >
                    Reset changes
                </button>
                <button type="button" onClick={() => setModalDialog({ type: 'drs-preview' })}>Live DRS ↗</button>
                <button type="button" className="lk-plain" onClick={onClose} aria-label="Close modal" style={{ fontSize: '18px', padding: '4px 10px' }}>✕</button>
            </header>

            <div className={`lk-app ${panelOpen ? '' : 'closed'}`}>
                <main className="lk-main">
                    <div className="lk-page">
                        <div className="lk-flex lk-spread lk-wrap">
                            <h1>Assign drivers &amp; vehicles</h1>
                            <button type="button" onClick={() => { setAdditionDraft(null); setPanelMode('list'); setPanelOpen(true); }}>
                                Fleet panel ☷
                            </button>
                        </div>

                        <section className="lk-hero">
                            <div>
                                <span className="lk-avatar">{getInitials(clientName)}</span>
                                <div>
                                    <small>Booking #{bkgCode}</small>
                                    <b>{clientName}</b>
                                </div>
                            </div>
                            <div>
                                <small>Travel dates</small>
                                <b>{formatTripRange(activeBooking?.travelStartDate || assignItinerary[0]?.date, activeBooking?.travelEndDate || assignItinerary[assignItinerary.length - 1]?.date)}</b>
                            </div>
                            <div>
                                <small>Requested vehicle</small>
                                <b>{activeBooking?.vehicleType || 'Innova Crysta'}{Number(activeBooking?.numberOfCars) > 1 ? ` · ${activeBooking.numberOfCars} cars` : ''}</b>
                            </div>
                            <div className="lk-push">
                                <small>Package total</small>
                                <b className="lk-gold">{formatMoney(agreedBookingTotal > 0 ? agreedBookingTotal : assignedRowsTotal)}</b>
                            </div>
                        </section>

                        {conflictWarning && (
                            <div className="lk-conflict-bar">
                                <span>⚠️ <strong>Master Calendar Conflict:</strong> {conflictWarning.message}</span>
                                <button type="button" className="lk-plain" onClick={() => setConflictWarning(null)}>Dismiss ✕</button>
                            </div>
                        )}

                        <div className="lk-flex lk-spread lk-wrap lk-toolbar">
                            <div>
                                <h3>
                                    Daily duties　<span className="lk-green">{assignedCount}/{assignItinerary.length} assigned</span>
                                </h3>
                                <div className="lk-strip">
                                    {assignItinerary.map((r, i) => (
                                        <span key={i} className={(r.vehicleNumber || r.isOutsideCar) ? 'done' : ''} />
                                    ))}
                                </div>
                            </div>
                            <div className="lk-tools">
                                <button type="button" onClick={handleSelectPending}>Select pending</button>
                                {assignItinerary.length > 1 && selectedIndices.length === 0 && assignedCount > 0 && (
                                    <button type="button" onClick={handleCopyFirstCabToSelectedOrAll}>Copy cab → All</button>
                                )}
                                {selectedIndices.length > 0 && (
                                    <>
                                        <button type="button" onClick={handleClearSelected}>Clear assignment</button>
                                        {assignItinerary.length > 1 && assignedCount > 0 && (
                                            <button type="button" onClick={handleCopyFirstCabToSelectedOrAll}>Copy cab → Sel</button>
                                        )}
                                        <div className="lk-bulk-amt">
                                            <input
                                                type="number"
                                                min="1"
                                                placeholder="₹ Rate"
                                                value={bulkAmtInput}
                                                onChange={(e) => setBulkAmtInput(e.target.value)}
                                                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleApplyBulkAmount(); } }}
                                            />
                                            <button type="button" onClick={handleApplyBulkAmount}>Apply</button>
                                        </div>
                                        <button type="button" className="lk-primary" onClick={() => { setAdditionDraft(null); setPanelMode('list'); setPanelOpen(true); }}>
                                            Assign selected ({selectedIndices.length})
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>

                        <div className="lk-sheet">
                            <div className="lk-grid lk-head">
                                <input
                                    type="checkbox"
                                    aria-label="Select all"
                                    checked={assignItinerary.length > 0 && selectedIndices.length === assignItinerary.length}
                                    onChange={(e) => toggleSelectAll(e.target.checked)}
                                />
                                <div>Date</div>
                                <div>Time &amp; Guest Tour / Duty Details</div>
                                <div>Vehicle &amp; driver</div>
                                <div className="lk-rates">
                                    <span>Customer</span>
                                    <span>Buy rate</span>
                                </div>
                                <div />
                            </div>

                            {isLoadingData && assignItinerary.length === 0 ? (
                                <div style={{ padding: '28px', textAlign: 'center', color: 'var(--sub)' }}>Loading itinerary &amp; live fleet availability...</div>
                            ) : assignItinerary.map((r, i) => {
                                const isSel = selectedIndices.includes(i);
                                const isOutside = Boolean(r.isOutsideCar);
                                const hasVehicle = Boolean(r.vehicleNumber || isOutside);
                                const totalForDay = getTotalCarsOnDate(i);
                                const cabNo = getCabNoForRow(i);
                                const clockVal = parseTimeTo24(r.time);
                                const displayVendor = r.ownerName && !/^outside\s*vendor$/i.test(r.ownerName) ? r.ownerName : (isOutside ? 'Outside vendor' : '');
                                const matchedDrsObj = r.drsDutyObj || companyDrsDuties.find(dr => {
                                    const bRef = String(dr.bookingRef?._id || dr.bookingRef || '');
                                    const sameBkg = (activeBooking?._id && bRef === String(activeBooking._id)) || (bkgCode && dr.bookingId === bkgCode);
                                    if (!sameBkg) return false;
                                    return toAssignDateStr(dr.date) === toAssignDateStr(r.date) && Number(dr.carIndex || 1) === cabNo;
                                });
                                const slipStatus = matchedDrsObj?.dutySlip?.status;
                                const showSlipBtn = Boolean(matchedDrsObj && (slipStatus === 'Opened' || slipStatus === 'Closed'));
                                const displayKm = matchedDrsObj?.dutySlip?.totalWithExtraKm ?? matchedDrsObj?.dutySlip?.totalKm ?? 0;

                                return (
                                    <div key={i} className={`lk-grid ${isSel ? 'selected' : ''}`}>
                                        <input
                                            type="checkbox"
                                            aria-label={`Select duty ${i + 1}`}
                                            checked={isSel}
                                            onChange={() => toggleRowSelect(i)}
                                        />
                                        <div>
                                            <b>{formatShortDayLabel(r.date)}</b>
                                            <small className={totalForDay > 1 || r.isAdditionalCar ? 'lk-blue' : ''}>
                                                {totalForDay > 1 ? `Cab ${cabNo}` : `Day ${r.dayNo}`}
                                            </small>
                                        </div>
                                        <div className="lk-tour-col">
                                            <div className="lk-time-row">
                                                {r.isApg || /^apg$/i.test(String(r.time || '')) ? (
                                                    <button
                                                        type="button"
                                                        className="lk-mini-pill on"
                                                        onClick={() => setAssignItinerary(prev => prev.map((row, idx) => (idx === i ? { ...row, isApg: false, time: '09:00 AM' } : row)))}
                                                        title="Click to switch from APG to fixed clock time"
                                                    >
                                                        APG ✕
                                                    </button>
                                                ) : clockVal ? (
                                                    <>
                                                        <input
                                                            type="time"
                                                            className="lk-clock"
                                                            aria-label={`Pickup ${formatShortDayLabel(r.date)}`}
                                                            value={clockVal}
                                                            onChange={(e) => handleRowTimeChange(i, e.target.value)}
                                                        />
                                                        <button
                                                            type="button"
                                                            className="lk-mini-pill"
                                                            onClick={() => setAssignItinerary(prev => prev.map((row, idx) => (idx === i ? { ...row, isApg: true, time: 'APG' } : row)))}
                                                            title="Switch to As Per Guest (APG)"
                                                        >
                                                            APG
                                                        </button>
                                                    </>
                                                ) : (
                                                    <button type="button" className="lk-plain" style={{ padding: '3px 0', fontWeight: 700 }} onClick={() => openEditDutyPanel(i)}>
                                                        {r.time || '09:00 AM'} ✎
                                                    </button>
                                                )}
                                                <select
                                                    className="lk-stay-select"
                                                    aria-label={`Stay type ${formatShortDayLabel(r.date)}`}
                                                    value={r.stayType || 'Same Day Return'}
                                                    onChange={(e) => {
                                                        const val = e.target.value;
                                                        setAssignItinerary(prev => prev.map((row, idx) => (idx === i ? { ...row, stayType: val } : row)));
                                                    }}
                                                >
                                                    <option value="Local">Local</option>
                                                    <option value="Same Day Return">Return</option>
                                                    <option value="Night Hold">Hold</option>
                                                </select>
                                            </div>
                                            <input
                                                type="text"
                                                className="lk-duty-inline"
                                                aria-label={`Guest Tour / Duty Details ${formatShortDayLabel(r.date)}`}
                                                placeholder="Guest Tour / Duty Details..."
                                                value={r.duty || ''}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    setAssignItinerary(prev => prev.map((row, idx) => (idx === i ? { ...row, duty: val } : row)));
                                                }}
                                            />
                                        </div>
                                        <div className="lk-slot">
                                            {hasVehicle ? (
                                                <>
                                                    <button type="button" className="lk-regbtn" onClick={() => openRowAssign(i)}>
                                                        <span className={`lk-pill ${isOutside ? 'orange' : ''}`}>{isOutside ? 'Outside' : 'Own'}</span>
                                                        {r.vehicleNumber || 'Car TBA'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className={`lk-driverbtn ${!r.driverName ? 'tba' : ''}`}
                                                        onClick={() => openChangeDriverModal(i)}
                                                        title={r.driverName ? 'Change or clear driver' : 'Assign driver later on travel day'}
                                                    >
                                                        {r.driverName ? `${r.driverName}　✎` : 'NA · ＋ Driver　✎'}
                                                    </button>
                                                    {isOutside && displayVendor && <small>{displayVendor}</small>}
                                                </>
                                            ) : (
                                                <>
                                                    <button type="button" className="lk-add" onClick={() => openRowAssign(i)}>＋ Assign</button>
                                                    {r.driverName && (
                                                        <button type="button" className="lk-driverbtn" style={{ marginTop: '4px' }} onClick={() => openChangeDriverModal(i)}>
                                                            {r.driverName}　✎
                                                        </button>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                        <div className="lk-rates">
                                            <button
                                                type="button"
                                                className={`lk-rateEdit ${!(Number(r.amount) > 0) ? 'lk-red' : ''}`}
                                                onClick={() => openEditDutyPanel(i, false)}
                                                title="Edit customer rate"
                                            >
                                                <b>{Number(r.amount) > 0 ? formatMoney(r.amount) : 'Set ₹'}</b>
                                            </button>
                                            {isOutside ? (
                                                <button
                                                    type="button"
                                                    className={`lk-rateEdit ${Number(r.amount) > 0 && Number(r.buyAmount) > Number(r.amount) ? 'lk-red' : 'lk-gold'}`}
                                                    aria-label={`Edit buy rate for ${formatShortDayLabel(r.date)}`}
                                                    onClick={() => openEditDutyPanel(i, true)}
                                                >
                                                    {Number(r.buyAmount) > 0 ? formatMoney(r.buyAmount, true) : 'Set rate'} <span>✎</span>
                                                </button>
                                            ) : (
                                                <span className="lk-sub">—</span>
                                            )}
                                        </div>
                                        <div className="lk-dots-wrap">
                                            {showSlipBtn && (
                                                <button
                                                    type="button"
                                                    className="lk-slip-pill"
                                                    onClick={() => setViewingDutySlip(matchedDrsObj)}
                                                    title={slipStatus === 'Closed' ? `View Duty Slip (${displayKm} KM)` : 'View Live Opened Duty Slip'}
                                                >
                                                    <Eye size={12} />
                                                    <span>{slipStatus === 'Closed' ? `${displayKm}km` : 'Live'}</span>
                                                </button>
                                            )}
                                            <button type="button" className="lk-dots" onClick={() => openEditDutyPanel(i)} title="Edit duty & add cab">
                                                •••
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="lk-flex lk-spread lk-wrap">
                            <span className="lk-sub">Select dates to assign together · Tap a driver, buy rate, or ••• to edit</span>
                            <button type="button" className="lk-plain lk-blue" onClick={() => setModalDialog({ type: 'history' })}>
                                Change history ↗
                            </button>
                        </div>
                    </div>

                    <footer className="lk-foot">
                        <div>
                            <small>Package allocated</small>
                            <b>{formatMoney(assignedRowsTotal)}</b>
                        </div>
                        {agreedBookingTotal > 0 && (
                            <div>
                                <small>Difference</small>
                                <b className={packageDifference === 0 ? 'lk-green' : 'lk-red'}>
                                    {formatMoney(packageDifference)}
                                </b>
                            </div>
                        )}
                        {totalBuyAmount > 0 && (
                            <div>
                                <small>Vendor buy total</small>
                                <b className="lk-gold">{formatMoney(totalBuyAmount)}</b>
                            </div>
                        )}
                        {missingAmountRows.length > 0 && (
                            <span className="lk-warn-badge">
                                <AlertTriangle size={13} />
                                {missingAmountRows.length} missing rate
                            </span>
                        )}
                        <div className="lk-push lk-flex" style={{ gap: '8px' }}>
                            <button type="button" onClick={onClose}>Cancel</button>
                            <button
                                type="button"
                                className="lk-primary"
                                disabled={savingAssignment || missingAmountRows.length > 0 || isTotalMismatch}
                                onClick={handleSaveDriverAssignments}
                            >
                                {savingAssignment ? 'Saving...' : 'Save & Sync to DRS'}
                            </button>
                        </div>
                    </footer>
                </main>

                <aside className="lk-aside" ref={sideScrollRef}>
                    <div className="lk-flex lk-spread">
                        <h2>
                            {panelMode === 'add' || panelMode === 'add-review'
                                ? 'Add another cab'
                                : panelMode === 'review'
                                    ? 'Review assignment'
                                    : panelMode === 'edit' && editingRowIdx !== null
                                        ? `${assignItinerary[editingRowIdx]?.isAdditionalCar ? 'Extra cab' : 'Duty'} · ${formatShortDayLabel(assignItinerary[editingRowIdx]?.date)}`
                                        : panelMode === 'quick-vendor'
                                            ? (quickVendorForm.existingVendor ? 'Add vehicle' : 'Quick vendor')
                                            : 'Fleet availability'}
                        </h2>
                        <button type="button" className="lk-plain" onClick={() => { setAdditionDraft(null); setPanelMode('list'); setPanelOpen(false); }} aria-label="Close panel">✕</button>
                    </div>

                    {/* PANEL MODE: EDIT ROW */}
                    {panelMode === 'edit' && editingRowIdx !== null && assignItinerary[editingRowIdx] && (
                        <>
                            <form className="lk-box" onSubmit={handleSaveEditDuty}>
                                <label>
                                    <span className="lk-flex lk-spread">
                                        <span>Time or APG</span>
                                        <button
                                            type="button"
                                            className={`lk-mini-pill ${editForm.isApg ? 'on' : ''}`}
                                            onClick={() => {
                                                const nextApg = !editForm.isApg;
                                                setEditForm(f => ({
                                                    ...f,
                                                    isApg: nextApg,
                                                    time: nextApg ? 'APG' : (f.time === 'APG' ? '09:00 AM' : f.time)
                                                }));
                                            }}
                                        >
                                            APG
                                        </button>
                                    </span>
                                    <input
                                        name="time"
                                        required
                                        disabled={editForm.isApg}
                                        value={editForm.isApg ? 'APG' : editForm.time}
                                        onChange={(e) => setEditForm(f => ({ ...f, time: e.target.value, isApg: /^apg$/i.test(e.target.value.trim()) }))}
                                        placeholder="e.g. 09:00 AM or APG"
                                    />
                                </label>
                                <label>
                                    Duty details
                                    <input
                                        name="duty"
                                        required
                                        value={editForm.duty}
                                        onChange={(e) => setEditForm(f => ({ ...f, duty: e.target.value }))}
                                    />
                                </label>
                                <label>
                                    Pickup point / Hotel
                                    <input
                                        name="pickupPoint"
                                        value={editForm.pickupPoint}
                                        onChange={(e) => setEditForm(f => ({ ...f, pickupPoint: e.target.value }))}
                                        placeholder="Hotel / Airport / Address"
                                    />
                                </label>
                                <label>
                                    Stay
                                    <select
                                        name="stayType"
                                        value={editForm.stayType}
                                        onChange={(e) => setEditForm(f => ({ ...f, stayType: e.target.value }))}
                                    >
                                        <option value="Local">Local</option>
                                        <option value="Same Day Return">Return</option>
                                        <option value="Night Hold">Hold (Night Hold)</option>
                                    </select>
                                </label>
                                <div className={assignItinerary[editingRowIdx].isOutsideCar ? 'lk-pair' : ''}>
                                    <label>
                                        Customer (₹)
                                        <input
                                            type="number"
                                            required
                                            min="1"
                                            value={editForm.amt}
                                            onChange={(e) => setEditForm(f => ({ ...f, amt: e.target.value }))}
                                        />
                                    </label>
                                    {assignItinerary[editingRowIdx].isOutsideCar && (
                                        <label>
                                            Buy rate (₹)
                                            <input
                                                ref={editBuyInputRef}
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                className="lk-buy-input"
                                                placeholder="Optional"
                                                value={editForm.buy}
                                                onChange={(e) => setEditForm(f => ({ ...f, buy: e.target.value }))}
                                            />
                                        </label>
                                    )}
                                </div>
                                {editMarginGap !== null && Number(editForm.amt) > 0 && editForm.buy !== '' && (
                                    <div className={editMarginGap < 0 ? 'lk-red' : 'lk-green'} style={{ margin: '8px 0 14px', fontSize: '13px' }}>
                                        {editMarginGap < 0
                                            ? `Buy exceeds customer rate by ${formatMoney(-editMarginGap, true)}`
                                            : `Customer less buy · ${formatMoney(editMarginGap, true)}`}
                                    </div>
                                )}
                                <button type="submit" className="lk-primary lk-wide">Update duty</button>
                            </form>
                            <button type="button" className="lk-wide" onClick={() => beginAddExtraCab(toAssignDateStr(assignItinerary[editingRowIdx].date))}>
                                ＋ Add cab on this date
                            </button>
                            {(assignItinerary[editingRowIdx].vehicleNumber || assignItinerary[editingRowIdx].driverName || assignItinerary[editingRowIdx].isOutsideCar) && (
                                <button type="button" className="lk-wide lk-red" onClick={() => handleClearSingleRowAssignment(editingRowIdx)}>
                                    Clear driver &amp; vehicle
                                </button>
                            )}
                            {getTotalCarsOnDate(editingRowIdx) > 1 && (
                                <button type="button" className="lk-wide lk-red" onClick={() => handleRemoveExtraRow(editingRowIdx)}>
                                    Remove extra car
                                </button>
                            )}
                            <button type="button" className="lk-wide" onClick={() => setPanelMode('list')}>Cancel</button>
                        </>
                    )}

                    {/* PANEL MODE: REVIEW VEHICLE ASSIGNMENT */}
                    {panelMode === 'review' && reviewVehicle && (
                        <>
                            <button type="button" className="lk-plain lk-blue" style={{ marginTop: '10px' }} onClick={() => setPanelMode('list')}>
                                ‹ Choose another vehicle
                            </button>
                            <div className="lk-box">
                                <h2>{reviewVehicle.displayPlate || reviewVehicle.plate}</h2>
                                <p>{reviewVehicle.model} · {reviewVehicle.kind === 'outside' ? reviewVehicle.vendorName : 'Company'}</p>
                                {reviewVehicle.kind === 'outside' ? (
                                    <>
                                        <label>
                                            Vendor driver (optional — blank for Car Only)
                                            <input
                                                type="text"
                                                value={reviewCustomDriverName}
                                                onChange={(e) => setReviewCustomDriverName(e.target.value)}
                                                placeholder="Driver name (leave blank for NA)"
                                            />
                                        </label>
                                        <label>
                                            Driver mobile
                                            <input
                                                type="tel"
                                                value={reviewCustomDriverPhone}
                                                onChange={(e) => setReviewCustomDriverPhone(e.target.value)}
                                                placeholder="10-digit mobile"
                                            />
                                        </label>
                                    </>
                                ) : (
                                    <>
                                        <label>
                                            Company driver
                                            <select
                                                value={reviewDriverId}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    setReviewDriverId(val);
                                                    if (!val) {
                                                        setReviewCustomDriverName('');
                                                        setReviewCustomDriverPhone('');
                                                    } else if (val !== 'custom') {
                                                        const drv = (driversList || []).find(d => String(d._id) === String(val));
                                                        setReviewCustomDriverName(drv?.name || '');
                                                        setReviewCustomDriverPhone(drv?.mobile || drv?.phone || '');
                                                    }
                                                }}
                                            >
                                                <option value="">-- No Driver Now (Assign Later / NA) --</option>
                                                <option value="custom">+ Custom / Outsourced Driver</option>
                                                {(driversList || []).map(d => (
                                                    <option key={d._id} value={d._id}>
                                                        {d.name}{d.mobile ? ` (${d.mobile})` : ''}
                                                    </option>
                                                ))}
                                            </select>
                                        </label>
                                        {reviewDriverId === 'custom' && (
                                            <div className="lk-pair" style={{ marginTop: '6px' }}>
                                                <label>
                                                    Driver name
                                                    <input
                                                        type="text"
                                                        value={reviewCustomDriverName}
                                                        onChange={(e) => setReviewCustomDriverName(e.target.value)}
                                                        placeholder="Name"
                                                    />
                                                </label>
                                                <label>
                                                    Mobile
                                                    <input
                                                        type="tel"
                                                        value={reviewCustomDriverPhone}
                                                        onChange={(e) => setReviewCustomDriverPhone(e.target.value)}
                                                        placeholder="Mobile"
                                                    />
                                                </label>
                                            </div>
                                        )}
                                    </>
                                )}

                                {reviewAvailList.length > 0 && (
                                    <p className="lk-green">Available · {reviewAvailList.map(e => e.label).join(', ')}</p>
                                )}
                                {reviewBusyList.length > 0 && (
                                    <p className="lk-red">
                                        Busy · {reviewBusyList.map(e => `${e.label} (${e.reason})`).join(', ')}
                                    </p>
                                )}

                                {reviewVehicle.kind === 'outside' && reviewEvalList.length > 0 && (
                                    <section className="lk-price">
                                        <div className="lk-flex lk-spread">
                                            <b>Buy rate per duty</b>
                                            <span className="lk-pill dim">Vendor payout</span>
                                        </div>
                                        <label className="lk-rupees">
                                            ₹
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                placeholder="Enter agreed rate"
                                                value={reviewBuyRate}
                                                onChange={(e) => setReviewBuyRate(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        handleCommitVehicleAssignment(false);
                                                    }
                                                }}
                                            />
                                        </label>
                                        <small>
                                            {reviewVehicle.sampleRate > 0
                                                ? `Recent rate · ${formatMoney(reviewVehicle.sampleRate, true)}`
                                                : 'Enter agreed vendor buy rate (optional if TBD)'}
                                        </small>
                                        <div className="lk-flex lk-spread lk-subtotal">
                                            <span>{reviewAvailList.length || selectedIndices.length} {(reviewAvailList.length || selectedIndices.length) === 1 ? 'duty' : 'duties'} · Total buy</span>
                                            <strong className="lk-gold">
                                                {reviewBuyRate !== '' && Number(reviewBuyRate) >= 0
                                                    ? formatMoney(Math.round(Number(reviewBuyRate) * (reviewAvailList.length || selectedIndices.length) * 100) / 100, true)
                                                    : '—'}
                                            </strong>
                                        </div>
                                    </section>
                                )}

                                {reviewAvailList.length > 0 && (
                                    <button
                                        type="button"
                                        className="lk-primary lk-wide"
                                        onClick={() => handleCommitVehicleAssignment(false)}
                                    >
                                        {activeReviewDriver.driverName
                                            ? `Assign · ${reviewAvailList.length} ${reviewAvailList.length === 1 ? 'duty' : 'duties'}`
                                            : `Assign Car Only · ${reviewAvailList.length} ${reviewAvailList.length === 1 ? 'duty' : 'duties'}`}
                                    </button>
                                )}
                                {activeReviewDriver.driverName && reviewCarOnlyAvailCount > 0 && (
                                    <button
                                        type="button"
                                        className="lk-wide lk-caronly-wide"
                                        onClick={() => handleCommitVehicleAssignment(false, { carOnly: true })}
                                        style={{ marginTop: '8px' }}
                                    >
                                        Assign Car Only (Driver Later) · {reviewCarOnlyAvailCount} {reviewCarOnlyAvailCount === 1 ? 'duty' : 'duties'}
                                    </button>
                                )}
                                {reviewBusyList.length > 0 && (
                                    <button
                                        type="button"
                                        className="lk-wide"
                                        onClick={() => handleCommitVehicleAssignment(true)}
                                        style={{ marginTop: '8px' }}
                                    >
                                        Override &amp; Assign all {selectedIndices.length} selected
                                    </button>
                                )}
                            </div>
                        </>
                    )}

                    {/* PANEL MODE: ADD EXTRA CAB REVIEW */}
                    {panelMode === 'add-review' && additionDraft && reviewVehicle && (
                        <>
                            <button type="button" className="lk-plain lk-blue" style={{ marginTop: '10px' }} onClick={() => setPanelMode('add')}>
                                ‹ Back to vehicles
                            </button>
                            <div className="lk-box">
                                <small className="lk-gold">
                                    {formatShortDayLabel(additionDraft.date)} · {additionDraft.time} · Additional duty
                                </small>
                                <h2 style={{ marginTop: '8px' }}>{reviewVehicle.displayPlate || reviewVehicle.plate}</h2>
                                <p>{reviewVehicle.model} · {reviewVehicle.kind === 'outside' ? reviewVehicle.vendorName : 'Company'}</p>
                                {reviewVehicle.kind === 'outside' ? (
                                    <>
                                        <label>
                                            Vendor driver (optional — blank for Car Only)
                                            <input
                                                type="text"
                                                value={reviewCustomDriverName}
                                                onChange={(e) => setReviewCustomDriverName(e.target.value)}
                                                placeholder="Driver name (leave blank for NA)"
                                            />
                                        </label>
                                        <label>
                                            Driver mobile
                                            <input
                                                type="tel"
                                                value={reviewCustomDriverPhone}
                                                onChange={(e) => setReviewCustomDriverPhone(e.target.value)}
                                                placeholder="10-digit mobile"
                                            />
                                        </label>
                                    </>
                                ) : (
                                    <label>
                                        Company driver
                                        <select
                                            value={reviewDriverId}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setReviewDriverId(val);
                                                if (!val) {
                                                    setReviewCustomDriverName('');
                                                    setReviewCustomDriverPhone('');
                                                } else if (val !== 'custom') {
                                                    const drv = (driversList || []).find(d => String(d._id) === String(val));
                                                    setReviewCustomDriverName(drv?.name || '');
                                                    setReviewCustomDriverPhone(drv?.mobile || drv?.phone || '');
                                                }
                                            }}
                                        >
                                            <option value="">-- No Driver Now (Assign Later / NA) --</option>
                                            <option value="custom">+ Custom Driver</option>
                                            {(driversList || []).map(d => (
                                                <option key={d._id} value={d._id}>{d.name}</option>
                                            ))}
                                        </select>
                                    </label>
                                )}
                                {(() => {
                                    const av = checkDateAddAvailability(reviewVehicle, additionDraft.date, activeReviewDriver.driverName, activeReviewDriver.driverId);
                                    return (
                                        <p className={av.free ? 'lk-green' : 'lk-red'}>
                                            {av.free ? `Available · ${formatShortDayLabel(additionDraft.date)}` : av.reason}
                                        </p>
                                    );
                                })()}
                                {reviewVehicle.kind === 'outside' && (
                                    <section className="lk-price">
                                        <div className="lk-flex lk-spread">
                                            <b>Buy rate per duty</b>
                                            <span className="lk-pill dim">Vendor payout</span>
                                        </div>
                                        <label className="lk-rupees">
                                            ₹
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                placeholder="Enter agreed rate"
                                                value={reviewBuyRate}
                                                onChange={(e) => setReviewBuyRate(e.target.value)}
                                            />
                                        </label>
                                    </section>
                                )}
                                <p>Customer rate · {additionDraft.amt ? formatMoney(additionDraft.amt) : 'Pending (set in table/edit)'}</p>
                                <button type="button" className="lk-primary lk-wide" onClick={() => handleCommitExtraCab(false)}>
                                    {activeReviewDriver.driverName
                                        ? `Add cab · ${formatShortDayLabel(additionDraft.date)}`
                                        : `Add Car Only · ${formatShortDayLabel(additionDraft.date)}`}
                                </button>
                                {activeReviewDriver.driverName && (
                                    <button type="button" className="lk-wide lk-caronly-wide" onClick={() => handleCommitExtraCab(true)} style={{ marginTop: '8px' }}>
                                        Add Car Only (Driver Later) · {formatShortDayLabel(additionDraft.date)}
                                    </button>
                                )}
                            </div>
                            <button type="button" className="lk-wide" onClick={() => { setAdditionDraft(null); setPanelMode('list'); }}>
                                Cancel
                            </button>
                        </>
                    )}

                    {/* PANEL MODE: QUICK VENDOR / ADD OUTSIDE VEHICLE */}
                    {panelMode === 'quick-vendor' && (
                        <>
                            <button type="button" className="lk-plain lk-blue" style={{ marginTop: '10px' }} onClick={() => setPanelMode(additionDraft ? 'add' : 'list')}>
                                ‹ Back
                            </button>
                            <form className="lk-box" onSubmit={handleSubmitQuickVendor}>
                                <label>
                                    Vendor / Owner
                                    {quickVendorForm.existingVendor && outsideVendorGroups.length > 0 ? (
                                        <select
                                            value={quickVendorForm.owner}
                                            onChange={(e) => setQuickVendorForm(f => ({ ...f, owner: e.target.value }))}
                                        >
                                            {outsideVendorGroups.map(g => (
                                                <option key={g.name} value={g.name}>{g.name}</option>
                                            ))}
                                        </select>
                                    ) : (
                                        <input
                                            required
                                            list="lkVendorAutoList"
                                            value={quickVendorForm.owner}
                                            onChange={(e) => setQuickVendorForm(f => ({ ...f, owner: e.target.value }))}
                                            placeholder="Vendor or travel agency name"
                                        />
                                    )}
                                </label>
                                {!quickVendorForm.existingVendor && (
                                    <label>
                                        Vendor mobile (optional)
                                        <input
                                            type="tel"
                                            value={quickVendorForm.mobile}
                                            onChange={(e) => setQuickVendorForm(f => ({ ...f, mobile: e.target.value }))}
                                            placeholder="10 digits"
                                        />
                                    </label>
                                )}
                                <label>
                                    Registration plate (optional if TBA)
                                    <input
                                        value={quickVendorForm.plate}
                                        onChange={(e) => setQuickVendorForm(f => ({ ...f, plate: e.target.value.toUpperCase() }))}
                                        placeholder="e.g. RJ27TB2099"
                                    />
                                </label>
                                <label>
                                    Vehicle type
                                    <select
                                        value={quickVendorForm.model}
                                        onChange={(e) => setQuickVendorForm(f => ({ ...f, model: e.target.value }))}
                                    >
                                        <option value="Innova Crysta">Innova Crysta</option>
                                        <option value="Tempo Traveller">Tempo Traveller</option>
                                        <option value="Swift Dzire">Swift Dzire</option>
                                        <option value="Ertiga">Ertiga</option>
                                        <option value="Urbania">Urbania</option>
                                        <option value="Cab">Other / Cab</option>
                                    </select>
                                </label>
                                <label>
                                    Driver name (optional)
                                    <input
                                        value={quickVendorForm.person}
                                        onChange={(e) => setQuickVendorForm(f => ({ ...f, person: e.target.value }))}
                                        placeholder="Driver name"
                                    />
                                </label>
                                <label>
                                    Driver mobile (optional)
                                    <input
                                        type="tel"
                                        value={quickVendorForm.phone}
                                        onChange={(e) => setQuickVendorForm(f => ({ ...f, phone: e.target.value }))}
                                        placeholder="10 digits"
                                    />
                                </label>
                                <button type="submit" className="lk-primary lk-wide">Add &amp; review</button>
                            </form>
                        </>
                    )}

                    {/* PANEL MODE: LIST / ADD EXTRA CAB */}
                    {(panelMode === 'list' || panelMode === 'add') && (
                        <>
                            {panelMode === 'add' && additionDraft ? (
                                <section className="lk-summary lk-extra">
                                    <div className="lk-flex lk-spread">
                                        <b>Cab {assignItinerary.filter(r => toAssignDateStr(r.date) === additionDraft.date).length + 1}</b>
                                        <button type="button" className="lk-plain lk-blue" onClick={() => { setAdditionDraft(null); setPanelMode('list'); }}>Cancel</button>
                                    </div>
                                    <div className="lk-days">
                                        {distinctBookingDates.map(dObj => (
                                            <button
                                                key={dObj.date}
                                                type="button"
                                                className={additionDraft.date === dObj.date ? 'on' : ''}
                                                onClick={() => beginAddExtraCab(dObj.date)}
                                            >
                                                {formatDayNumOnly(dObj.date, dObj.dayNo)}
                                            </button>
                                        ))}
                                    </div>
                                    <small>Existing duties stay unchanged</small>
                                    <div className="lk-flex lk-spread lk-timing">
                                        <label>
                                            Pickup time
                                            <input
                                                type="time"
                                                value={parseTimeTo24(additionDraft.time) || '10:00'}
                                                onChange={(e) => setAdditionDraft(d => ({ ...d, time: format24To12(e.target.value) }))}
                                            />
                                        </label>
                                        <label>
                                            Customer rate (₹)
                                            <input
                                                type="number"
                                                min="0"
                                                placeholder="Set now / later"
                                                value={additionDraft.amt}
                                                onChange={(e) => setAdditionDraft(d => ({ ...d, amt: e.target.value }))}
                                            />
                                        </label>
                                    </div>
                                    <label style={{ display: 'block', marginTop: '10px', fontSize: '12px', color: '#c5d1e3' }}>
                                        Guest Tour / Duty Details
                                        <input
                                            type="text"
                                            style={{ display: 'block', width: '100%', marginTop: '5px', padding: '7px 10px', background: '#0b1323' }}
                                            placeholder="Guest Tour / Route / Pickup Details..."
                                            value={additionDraft.duty || ''}
                                            onChange={(e) => setAdditionDraft(d => ({ ...d, duty: e.target.value }))}
                                        />
                                    </label>
                                </section>
                            ) : (
                                <>
                                    <button type="button" className="lk-wide lk-launch" onClick={() => beginAddExtraCab()}>
                                        ＋ Add cab
                                    </button>
                                    <section className="lk-summary">
                                        <div className="lk-flex lk-spread">
                                            <div>
                                                <small>Selected duties</small>
                                                <b>{selectedIndices.length} of {assignItinerary.length}</b>
                                            </div>
                                            <div>
                                                <small>Available for all</small>
                                                <b className="lk-green">{availableForAllCount} vehicles</b>
                                            </div>
                                        </div>
                                        <div className="lk-days">
                                            {assignItinerary.map((r, i) => (
                                                <button
                                                    key={i}
                                                    type="button"
                                                    className={selectedIndices.includes(i) ? 'on' : ''}
                                                    onClick={() => toggleRowSelect(i)}
                                                >
                                                    {formatDayNumOnly(r.date, r.dayNo)}{getTotalCarsOnDate(i) > 1 ? `·${getCabNoForRow(i)}` : ''}
                                                </button>
                                            ))}
                                        </div>
                                        <small style={{ margin: '8px 0 0' }}>Live availability across Master Calendar</small>
                                    </section>
                                </>
                            )}

                            <label className="lk-sub">
                                Fleet source
                                <select
                                    className="lk-wide"
                                    style={{ marginBottom: '10px', color: 'white', marginTop: '5px' }}
                                    value={fleetTab}
                                    onChange={(e) => {
                                        setFleetTab(Number(e.target.value));
                                        setSearchQuery('');
                                        setSelectedVendorFilter('');
                                    }}
                                >
                                    <option value={1}>Company cars ({companyFleetPool.length})</option>
                                    <option value={2}>Outside vendors ({outsideVendorGroups.length})</option>
                                </select>
                            </label>

                            <input
                                ref={searchInputRef}
                                className="lk-search"
                                style={{ marginBottom: '14px' }}
                                aria-label="Search fleet"
                                placeholder="Search plate, driver, vendor or mobile"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        if (filteredVehicles.length >= 1) openVehicleReview(filteredVehicles[0]);
                                    }
                                }}
                            />

                            <div>
                                {fleetTab === 2 && !selectedVendorFilter && !normSearch ? (
                                    <>
                                        <h3>Vendors</h3>
                                        {outsideVendorGroups.length === 0 ? (
                                            <small>No saved outside vendors yet. Click Quick vendor below to add one.</small>
                                        ) : outsideVendorGroups.map(vg => (
                                            <button
                                                key={vg.name}
                                                type="button"
                                                className="lk-vehicle"
                                                onClick={() => setSelectedVendorFilter(vg.name)}
                                            >
                                                <span className="lk-avatar">{vg.name[0]?.toUpperCase() || 'V'}</span>
                                                <div>
                                                    <strong>{vg.name}</strong>
                                                    <small>{vg.count} {vg.count === 1 ? 'vehicle' : 'vehicles'}</small>
                                                </div>
                                                <span className="lk-push lk-gold">›</span>
                                            </button>
                                        ))}
                                    </>
                                ) : (
                                    <>
                                        {fleetTab === 2 && selectedVendorFilter && (
                                            <button type="button" className="lk-plain lk-blue" onClick={() => setSelectedVendorFilter('')}>
                                                ‹ All vendors
                                            </button>
                                        )}
                                        <h3>{selectedVendorFilter || (fleetTab === 2 ? 'Matching outside vehicles' : 'Company cars')}</h3>
                                        {filteredVehicles.length === 0 ? (
                                            <small>No match. Check the number or add an outside vehicle.</small>
                                        ) : filteredVehicles.map(item => {
                                            const count = additionDraft ? 1 : selectedIndices.length;
                                            const availCount = additionDraft
                                                ? (checkDateAddAvailability(item, additionDraft.date).free ? 1 : 0)
                                                : selectedIndices.filter(idx => checkRowAvailability(item, idx).free).length;
                                            const carOnlyAvailCount = additionDraft
                                                ? (checkDateAddAvailability(item, additionDraft.date, '', '').free ? 1 : 0)
                                                : selectedIndices.filter(idx => checkRowAvailability(item, idx, '', '').free).length;
                                            const statusClass = !count ? 'lk-blue' : (availCount === count ? 'lk-green' : (availCount > 0 ? 'lk-gold' : (carOnlyAvailCount > 0 ? 'lk-gold' : 'lk-red')));
                                            const statusText = !count ? 'Select days' : (availCount === count ? 'Available' : (availCount > 0 ? `${availCount}/${count} days` : (carOnlyAvailCount > 0 ? 'Car free' : 'Busy')));
                                            return (
                                                <div key={item.key} className="lk-vehicle-row">
                                                    <button
                                                        type="button"
                                                        className="lk-vehicle"
                                                        onClick={() => openVehicleReview(item)}
                                                    >
                                                        <VehicleSilhouette isBus={isBusModel(item.model)} />
                                                        <div style={{ minWidth: 0 }}>
                                                            <strong>{item.displayPlate || item.plate}</strong>
                                                            <small>{item.model}{item.defaultDriverName ? ` · ${item.defaultDriverName}` : ''}</small>
                                                            {item.vendorName && !selectedVendorFilter && <small>{item.vendorName}</small>}
                                                        </div>
                                                        <div className={`lk-push ${statusClass}`}>
                                                            {statusText}　›
                                                        </div>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="lk-caronly-btn"
                                                        onClick={() => handleDirectCarOnlyAssign(item)}
                                                        title={count ? `Direct Car Only — assign ${item.displayPlate || item.plate} without driver (${carOnlyAvailCount}/${count} free)` : 'Select days first to assign Car Only'}
                                                    >
                                                        Car only
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </>
                                )}
                            </div>

                            {fleetTab === 2 && (
                                <div style={{ marginTop: '10px' }}>
                                    <button type="button" className="lk-wide lk-gold" onClick={() => openQuickVendorPanel(false)}>
                                        ＋ Quick vendor
                                    </button>
                                    {outsideVendorGroups.length > 0 && (
                                        <button type="button" className="lk-wide" onClick={() => openQuickVendorPanel(true)}>
                                            ＋ Vehicle for existing vendor
                                        </button>
                                    )}
                                </div>
                            )}
                        </>
                    )}
                </aside>
            </div>

            {/* MODALS FOR CHANGE DRIVER / LIVE DRS PREVIEW / CHANGE HISTORY */}
            {modalDialog && (
                <div className="lk-dialog-backdrop" onClick={() => setModalDialog(null)}>
                    <div className="lk-dialog" onClick={(e) => e.stopPropagation()}>
                        {modalDialog.type === 'change-driver' && (() => {
                            const r = assignItinerary[modalDialog.idx];
                            if (!r) return null;
                            const isOutside = Boolean(r.isOutsideCar);
                            return (
                                <>
                                    <div className="lk-flex lk-spread">
                                        <h2>Change driver · {formatShortDayLabel(r.date)}</h2>
                                        <button type="button" className="lk-plain" onClick={() => setModalDialog(null)}>✕</button>
                                    </div>
                                    <form className="lk-box" onSubmit={handleSubmitChangeDriver}>
                                        <h3>{r.vehicleNumber || 'Outside Car'}</h3>
                                        <p>{isOutside ? (r.ownerName || 'Outside vendor') : 'Company fleet'} · {r.time}</p>
                                        {!isOutside && (
                                            <label>
                                                Driver for this duty
                                                <select
                                                    value={changeDriverForm.selectVal}
                                                    onChange={(e) => setChangeDriverForm(f => ({ ...f, selectVal: e.target.value }))}
                                                >
                                                    <option value="">-- Assign Driver Later (NA) --</option>
                                                    <option value="custom">+ Custom / Outsourced Driver</option>
                                                    {effDriverListForModal.map(d => (
                                                        <option key={d._id} value={d._id}>
                                                            {d.name}{!d._free ? ' (Busy this date)' : ''}
                                                        </option>
                                                    ))}
                                                </select>
                                            </label>
                                        )}
                                        {(isOutside || changeDriverForm.selectVal === 'custom') && (
                                            <>
                                                <label>
                                                    <span className="lk-flex lk-spread">
                                                        <span>Driver name (leave blank for NA)</span>
                                                        {isOutside && changeDriverForm.customName && (
                                                            <button
                                                                type="button"
                                                                className="lk-plain lk-gold"
                                                                style={{ fontSize: '11.5px', padding: 0 }}
                                                                onClick={() => setChangeDriverForm(f => ({ ...f, customName: '', customPhone: '' }))}
                                                            >
                                                                Clear driver (NA)
                                                            </button>
                                                        )}
                                                    </span>
                                                    <input
                                                        maxLength={70}
                                                        value={changeDriverForm.customName}
                                                        onChange={(e) => setChangeDriverForm(f => ({ ...f, customName: e.target.value }))}
                                                        placeholder="Leave blank to assign later (NA)"
                                                    />
                                                </label>
                                                <label>
                                                    Replacement mobile (optional)
                                                    <input
                                                        type="tel"
                                                        value={changeDriverForm.customPhone}
                                                        onChange={(e) => setChangeDriverForm(f => ({ ...f, customPhone: e.target.value }))}
                                                        placeholder="10 digits"
                                                    />
                                                </label>
                                            </>
                                        )}
                                        <small>Only this duty will change. The vehicle and other dates stay the same.</small>
                                        <button type="submit" className="lk-primary lk-wide">Update driver</button>
                                    </form>
                                </>
                            );
                        })()}

                        {modalDialog.type === 'drs-preview' && (
                            <>
                                <div className="lk-flex lk-spread">
                                    <h2>Live DRS · #{bkgCode}</h2>
                                    <button type="button" className="lk-plain" onClick={() => setModalDialog(null)}>✕</button>
                                </div>
                                <small style={{ marginBottom: '10px' }}>
                                    {isSyncedLive ? 'Click any duty row below to jump and edit' : 'Save & Sync to DRS to publish duties live'}
                                </small>
                                <div style={{ maxHeight: '60vh', overflowY: 'auto' }}>
                                    {assignItinerary.map((r, i) => (
                                        <button
                                            key={i}
                                            type="button"
                                            className="lk-wide"
                                            style={{ textAlign: 'left' }}
                                            onClick={() => { setModalDialog(null); openRowAssign(i); }}
                                        >
                                            {formatShortDayLabel(r.date)} · {getTotalCarsOnDate(i) > 1 ? `Cab ${getCabNoForRow(i)} · ` : ''}{r.time}　{r.vehicleNumber || (r.isOutsideCar ? 'Outside Car' : 'Unassigned')} · {r.driverName || 'No driver'}
                                        </button>
                                    ))}
                                </div>
                            </>
                        )}

                        {modalDialog.type === 'history' && (
                            <>
                                <div className="lk-flex lk-spread">
                                    <h2>Change history</h2>
                                    <button type="button" className="lk-plain" onClick={() => setModalDialog(null)}>✕</button>
                                </div>
                                <div style={{ maxHeight: '60vh', overflowY: 'auto', marginTop: '8px' }}>
                                    {changeLogs.length === 0 ? (
                                        <p className="lk-box">No changes made in this session yet.</p>
                                    ) : changeLogs.map((t, idx) => (
                                        <p key={idx} className="lk-box" style={{ margin: '8px 0', padding: '10px 14px' }}>{t}</p>
                                    ))}
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}

            {toastMsg && (
                <div className="lk-toast" role="status">{toastMsg}</div>
            )}

            <datalist id="lkVendorAutoList">
                {outsideVendorGroups.map((vg, idx) => (
                    <option key={idx} value={vg.name} />
                ))}
            </datalist>

            {viewingDutySlip && (
                <DutySlipModal
                    duty={viewingDutySlip}
                    company={{
                        _id: companyId || activeBooking?.company?._id || activeBooking?.company,
                        name: activeBooking?.company?.name
                    }}
                    readOnly={true}
                    isAdmin={true}
                    onClose={() => setViewingDutySlip(null)}
                    onUpdated={(updatedSlip) => {
                        setViewingDutySlip(prev => (prev ? { ...prev, dutySlip: updatedSlip } : null));
                        setCompanyDrsDuties(prev => prev.map(d => (d._id === viewingDutySlip._id ? { ...d, dutySlip: updatedSlip } : d)));
                        setAssignItinerary(prev => prev.map(row => (
                            row.drsDutyObj?._id === viewingDutySlip._id
                                ? { ...row, drsDutyObj: { ...row.drsDutyObj, dutySlip: updatedSlip } }
                                : row
                        )));
                    }}
                />
            )}

            <style>{`
                .lk-assign-root, .lk-assign-root * { box-sizing: border-box; }
                .lk-assign-root {
                    --bg: #0b1120;
                    --edge: #253045;
                    --sub: #a6b5cc;
                    --gold: #ffc336;
                    --mint: #46dfb4;
                    --blue: #74c7ff;
                    position: fixed;
                    inset: 0;
                    z-index: 999999;
                    margin: 0;
                    color: #f6f8ff;
                    background: var(--bg);
                    font: 14px 'DM Sans', 'Outfit', sans-serif;
                    color-scheme: dark;
                }
                .lk-assign-root button,
                .lk-assign-root input,
                .lk-assign-root select {
                    font: inherit;
                    color: inherit;
                    background: #172135;
                    border: 1px solid #30405b;
                    border-radius: 8px;
                    padding: 9px 12px;
                    min-width: 0;
                }
                .lk-assign-root button { cursor: pointer; font-weight: bold; font-size: 13px; }
                .lk-assign-root button:hover { border-color: var(--gold); }
                .lk-assign-root button:disabled { opacity: .45; cursor: default; }
                .lk-assign-root input:focus,
                .lk-assign-root select:focus,
                .lk-assign-root button:focus-visible { outline: 2px solid var(--gold); }
                .lk-assign-root input[type=checkbox] { accent-color: var(--gold); width: 16px; height: 16px; cursor: pointer; margin: 0; padding: 0; }
                .lk-assign-root h1, .lk-assign-root h2, .lk-assign-root h3, .lk-assign-root p { margin: 0; }
                .lk-assign-root h1 { font-size: clamp(23px, 2.1vw, 33px); letter-spacing: -1px; font-weight: 700; }
                .lk-assign-root h2 { font-size: 20px; letter-spacing: -.6px; font-weight: 700; }
                .lk-assign-root h3 { font-size: 16px; font-weight: 700; }
                .lk-assign-root small, .lk-assign-root .lk-sub { font-size: 12px; color: var(--sub); }
                .lk-assign-root small { display: block; margin-top: 4px; }
                .lk-assign-root em, .lk-assign-root .lk-gold { color: var(--gold); font-style: normal; }
                .lk-assign-root .lk-green { color: var(--mint); }
                .lk-assign-root .lk-blue { color: var(--blue); }
                .lk-assign-root .lk-red { color: #ff8995; }
                .lk-flex, .lk-hdr, .lk-foot, .lk-brand, .lk-vehicle { display: flex; align-items: center; gap: 12px; }
                .lk-wrap { flex-wrap: wrap; }
                .lk-spread { justify-content: space-between; }
                .lk-push { margin-left: auto; }
                .lk-primary { background: var(--gold) !important; color: #171405 !important; border-color: var(--gold) !important; }
                .lk-plain { background: transparent !important; border-color: transparent !important; padding: 5px !important; }
                .lk-brand { font-size: 21px; letter-spacing: -1px; gap: 9px; }
                .lk-brand img { width: 37px; height: 37px; border-radius: 10px; background: #fff; padding: 2px; object-fit: contain; }
                .lk-pill { font-size: 11px; background: #163934; color: var(--mint); border-radius: 6px; padding: 4px 7px; font-weight: bold; white-space: nowrap; }
                .lk-pill.orange { background: #3a2e1e; color: #ffbd58; }
                .lk-pill.dim { background: #223048; color: #c0cce0; }
                .lk-hdr { height: 68px; padding: 0 3%; background: #10182a; border-bottom: 1px solid var(--edge); }
                .lk-crumb { border-left: 1px solid #35425a; padding-left: 18px; margin-left: 10px; color: var(--sub); }
                .lk-app { display: grid; grid-template-columns: minmax(0, 1fr) clamp(348px, 28vw, 438px); }
                .lk-app.closed { grid-template-columns: 1fr; }
                .lk-app.closed .lk-aside { display: none; }
                .lk-main, .lk-aside { height: calc(100dvh - 68px); overflow: auto; scrollbar-width: thin; scrollbar-color: #37465f transparent; }
                .lk-main { display: flex; flex-direction: column; }
                .lk-page { width: 100%; max-width: 1280px; margin: 0 auto; padding: clamp(18px, 2.2vw, 42px); }
                .lk-hero { background: linear-gradient(105deg, #17243b, #121d31); border: 1px solid #2a3a53; border-radius: 14px; padding: 19px 22px; margin: 21px 0 28px; display: flex; align-items: center; gap: 24px; flex-wrap: wrap; }
                .lk-hero b { font-size: 16px; display: block; margin-top: 5px; }
                .lk-hero .lk-gold { font-size: 22px; }
                .lk-hero small { margin: 0; }
                .lk-hero > div:first-child { display: flex; gap: 11px; align-items: center; }
                .lk-avatar { border-radius: 50%; background: #343349; color: #ffd260; width: 42px; height: 42px; display: grid; place-items: center; font-weight: bold; flex-shrink: 0; }
                .lk-conflict-bar { background: rgba(234, 179, 8, 0.14); border: 1px solid rgba(234, 179, 8, 0.55); border-radius: 10px; padding: 9px 14px; margin-bottom: 14px; display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 12.5px; color: #fde68a; }
                .lk-sheet { margin: 14px 0; border: 1px solid var(--edge); border-radius: 12px; overflow: hidden; background: #111a2d; }
                .lk-grid { display: grid; grid-template-columns: 18px minmax(53px, .7fr) minmax(113px, 1.2fr) minmax(125px, 1.7fr) minmax(164px, 1.55fr) auto; gap: 12px; align-items: center; padding: 10px 16px; border-top: 1px solid var(--edge); min-height: 70px; }
                .lk-head { background: #1a263c; min-height: 38px; padding-block: 11px; color: var(--sub); font-size: 11px; text-transform: uppercase; letter-spacing: .7px; font-weight: bold; border: none; }
                .lk-grid.selected { background: #262738; box-shadow: inset 3px 0 var(--gold); }
                .lk-grid > div { min-width: 0; }
                .lk-grid > div:nth-child(5) { text-align: right; }
                .lk-grid button { text-align: left; }
                .lk-slot small { margin: 0; }
                .lk-slot .lk-pill { vertical-align: middle; margin-right: 5px; }
                .lk-regbtn, .lk-driverbtn { display: block; padding: 2px 0 !important; background: none !important; border: 0 !important; line-height: 1.4; font-size: 13.5px; }
                .lk-regbtn:hover, .lk-driverbtn:hover { text-decoration: underline; }
                .lk-driverbtn { color: var(--blue) !important; font-size: 13px !important; }
                .lk-driverbtn.tba { color: #fbbf24 !important; }
                .lk-add { border: 1px dashed #987331 !important; color: var(--gold) !important; background: #3c301e77 !important; padding: 9px 12px !important; }
                .lk-dots-wrap { display: flex; align-items: center; justify-content: flex-end; gap: 6px; }
                .lk-dots { text-align: center !important; padding: 5px 6px !important; white-space: nowrap; }
                .lk-slip-pill { display: inline-flex; align-items: center; gap: 4px; padding: 5px 7px !important; font-size: 11px !important; background: #163934 !important; color: var(--mint) !important; border-color: rgba(70, 223, 180, 0.35) !important; white-space: nowrap; }
                .lk-toolbar { min-height: 38px; }
                .lk-tools { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
                .lk-bulk-amt { display: inline-flex; align-items: center; gap: 4px; background: #0e1729; border: 1px solid #30405b; border-radius: 8px; padding: 2px 4px; }
                .lk-bulk-amt input { width: 72px; padding: 5px 6px !important; border: none !important; background: transparent !important; font-size: 12px !important; }
                .lk-bulk-amt button { padding: 5px 9px !important; font-size: 11.5px !important; }
                .lk-foot { position: sticky; bottom: 0; margin-top: auto; background: #101a2e; border-top: 1px solid var(--edge); padding: 16px 3%; flex-wrap: wrap; z-index: 2; }
                .lk-foot b { font-size: 18px; }
                .lk-warn-badge { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; font-weight: 700; color: #ff8995; background: rgba(255, 137, 149, 0.12); border: 1px solid rgba(255, 137, 149, 0.35); border-radius: 7px; padding: 4px 9px; }
                .lk-aside { background: #10182a; border-left: 1px solid #2a374f; padding: 21px 18px; }
                .lk-summary { border: 1px solid #675434; border-radius: 10px; margin: 17px 0; padding: 13px; background: #1c2130; }
                .lk-summary b { font-size: 16px; }
                .lk-summary small { margin: 0 0 5px; }
                .lk-days { display: flex; gap: 5px; margin-top: 12px; flex-wrap: wrap; }
                .lk-days button { flex: 1; padding: 7px 2px !important; font-size: 12px !important; min-width: 37px; text-align: center; }
                .lk-days button.on, .lk-mini-pill.on { border-color: var(--gold) !important; color: #ffce5e !important; background: #3d3020 !important; }
                .lk-mini-pill { padding: 3px 8px !important; font-size: 11px !important; border-radius: 6px !important; }
                .lk-search { width: 100%; background: #0b1220 !important; padding: 12px !important; font-size: 13px !important; }
                .lk-vehicle-row { display: flex; align-items: center; gap: 6px; border-bottom: 1px solid var(--edge); padding: 2px 0; }
                .lk-vehicle-row:hover { background: #19263c; }
                .lk-vehicle { border: 0 !important; border-radius: 0 !important; border-bottom: 1px solid var(--edge) !important; width: 100%; background: none !important; padding: 13px 2px !important; text-align: left; gap: 9px; }
                .lk-vehicle:hover { background: #19263c !important; }
                .lk-vehicle-row .lk-vehicle { flex: 1; min-width: 0; border-bottom: 0 !important; padding: 11px 4px !important; }
                .lk-vehicle-row .lk-vehicle:hover { background: transparent !important; }
                .lk-vehicle small { font-weight: 400; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
                .lk-vehicle strong { font-size: 14px; display: block; }
                .lk-vehicle .lk-push { font-size: 11px; text-align: right; white-space: nowrap; }
                .lk-caronly-btn { flex-shrink: 0; padding: 5px 8px !important; font-size: 11px !important; font-weight: 700; border-radius: 7px !important; border: 1px solid #6b5732 !important; color: #ffce5e !important; background: #262016 !important; white-space: nowrap; }
                .lk-caronly-btn:hover { background: #3b2f1c !important; border-color: var(--gold) !important; }
                .lk-caronly-wide { border-color: #6b5732 !important; color: #ffce5e !important; background: #262016 !important; }
                .lk-caronly-wide:hover { background: #3b2f1c !important; border-color: var(--gold) !important; }
                .lk-car-svg { width: 42px; flex: none; }
                .lk-box { padding: 16px; background: #152036; border: 1px solid #31415b; border-radius: 12px; margin: 13px 0; }
                .lk-box p { line-height: 1.55; margin: 10px 0; }
                .lk-box label { display: block; color: var(--sub); font-size: 13px; margin: 12px 0; }
                .lk-box input:not([type=checkbox]), .lk-box select { display: block; width: 100%; margin-top: 5px; background: #0b1323; }
                .lk-wide { width: 100%; margin-top: 8px; }
                .lk-strip { display: flex; gap: 6px; margin: 13px 0; flex-wrap: wrap; }
                .lk-strip span { height: 5px; border-radius: 4px; background: #34445e; width: 34px; }
                .lk-strip span.done { background: var(--mint); }
                .lk-clock { padding: 4px 5px !important; width: 106px; max-width: 100%; font-size: 12.5px !important; font-weight: bold; background: #0e1729 !important; border-color: #354562 !important; }
                .lk-clock::-webkit-calendar-picker-indicator { cursor: pointer; margin: 0; padding: 0; }
                .lk-tour-col { display: flex; flex-direction: column; gap: 6px; }
                .lk-time-row { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
                .lk-stay-select { padding: 4px 6px !important; font-size: 11.5px !important; font-weight: 700; background: #0e1729 !important; border-color: #354562 !important; color: #c0cce0 !important; border-radius: 6px !important; }
                .lk-duty-inline { width: 100%; padding: 6px 9px !important; font-size: 12.5px !important; font-weight: 500; background: #0b1323 !important; border: 1px solid #2b3b55 !important; border-radius: 7px !important; color: #f6f8ff !important; }
                .lk-duty-inline::placeholder { color: #71839f; }
                .lk-price { margin: 15px 0; border-block: 1px solid #35445d; padding: 14px 0; }
                .lk-price .lk-rupees { display: flex !important; align-items: center; gap: 8px; margin: 9px 0 5px !important; padding: 8px 11px; background: #0b1323; border: 1px solid #51637e; border-radius: 8px; color: #ffc336 !important; font-weight: bold; font-size: 18px !important; }
                .lk-price .lk-rupees:focus-within { border-color: var(--gold); }
                .lk-price .lk-rupees input[type=number] { padding: 0 !important; margin: 0 !important; color: white !important; outline: none; border: 0 !important; background: transparent !important; width: 100%; }
                .lk-subtotal { margin-top: 14px; font-size: 13px; }
                .lk-subtotal strong { font-size: 18px; }
                .lk-launch { color: var(--gold) !important; border-color: #766338 !important; background: #2c271c !important; margin-top: 15px; }
                .lk-extra { margin-top: 12px; }
                .lk-extra small { margin-top: 9px; line-height: 1.4; }
                .lk-timing { margin-top: 12px; }
                .lk-timing label { font-size: 12px; color: #c5d1e3; flex: 1; min-width: 0; }
                .lk-timing input { display: block; margin-top: 5px; padding: 7px !important; width: 100%; background: #0b1323 !important; color: white !important; }
                .lk-extra .lk-days { margin-top: 6px; }
                .lk-rates, .lk-pair { display: grid; grid-template-columns: 1fr 1.12fr; gap: 10px; align-items: center; font-variant-numeric: tabular-nums; }
                .lk-rates > * { white-space: nowrap; text-align: right; }
                .lk-rateEdit { background: transparent !important; border: 0 !important; padding: 5px 0 !important; text-align: right !important; font-size: inherit; }
                .lk-rateEdit:hover { text-decoration: underline; }
                .lk-rateEdit span { font-size: 12px; }
                .lk-pair label { margin: 2px 0; white-space: nowrap; }
                .lk-pair input { width: 100%; }
                .lk-buy-input { color: var(--gold) !important; border-color: #80632e !important; font-weight: bold; }
                .lk-dialog-backdrop { position: fixed; inset: 0; z-index: 1000000; background: rgba(3, 7, 18, 0.78); display: flex; align-items: center; justify-content: center; padding: 16px; }
                .lk-dialog { border: 1px solid #3d4960; background: #10182a; border-radius: 14px; width: min(480px, 95vw); padding: 16px; color: #f6f8ff; box-shadow: 0 24px 60px rgba(0, 0, 0, 0.75); }
                .lk-toast { position: fixed; bottom: 22px; left: 50%; transform: translateX(-50%); background: #ecf6ff; color: #0e1929; padding: 13px 20px; border-radius: 10px; box-shadow: 0 8px 35px #0007; z-index: 1000001; font-weight: bold; }
                .lk-assign-root button, .lk-assign-root small, .lk-assign-root b { overflow-wrap: anywhere; }
                @media(min-width: 961px) {
                    .lk-grid { grid-template-columns: 18px .68fr minmax(195px, 1.7fr) minmax(135px, 1.45fr) minmax(145px, 1.25fr) auto; }
                }
                @media(max-width: 1150px) {
                    .lk-hero { gap: 16px; padding: 15px; }
                    .lk-hero b { font-size: 14px; }
                    .lk-grid { gap: 7px; padding: 12px 10px; font-size: 13px; }
                    .lk-hero .lk-avatar { display: none; }
                    .lk-crumb { display: none; }
                    .lk-page { padding: 16px; }
                    .lk-tools button { padding: 7px !important; }
                }
                @media(max-width: 1050px) and (min-width: 961px) {
                    .lk-grid { gap: 5px; padding-inline: 7px; }
                    .lk-head { font-size: 10px; }
                    .lk-clock { width: 106px; }
                }
                @media(max-width: 960px) {
                    .lk-app { display: block; }
                    .lk-aside { position: fixed; right: 0; top: 0; height: 100dvh; width: min(395px, 100vw); z-index: 999999; box-shadow: -40px 0 150px 70vw rgba(3, 7, 20, 0.72); }
                    .lk-hdr { gap: 6px; }
                    .lk-brand { font-size: 17px; }
                    .lk-brand img { width: 29px; height: 29px; }
                    .lk-hdr .lk-pill { display: none; }
                }
                @media(max-width: 640px) {
                    .lk-grid { grid-template-columns: 18px 1fr minmax(118px, 1.3fr) auto; }
                    .lk-head { display: flex; min-height: 0; }
                    .lk-head div { display: none; }
                    .lk-head:after { content: "Select all"; }
                    .lk-grid > div:nth-child(2) { grid-column: 2 / 4; grid-row: 1; }
                    .lk-grid > .lk-tour-col { grid-column: 2 / 5; grid-row: 2; }
                    .lk-grid > .lk-slot { grid-column: 2 / 5; padding-right: 0; grid-row: 3; }
                    .lk-grid > .lk-rates { grid-column: 2 / 5; grid-row: 4; width: 100%; padding-top: 6px; border-top: 1px solid var(--edge); }
                    .lk-grid > .lk-dots-wrap { grid-row: 1; grid-column: 4; }
                    .lk-rates > * { text-align: left !important; }
                    .lk-rates > :first-child:before, .lk-rates > :last-child:before { display: block; color: var(--sub); font: 12px 'DM Sans', sans-serif; margin-bottom: 3px; content: "Customer"; }
                    .lk-rates > :last-child:before { content: "Buy rate"; }
                    .lk-page { padding: 13px; }
                    .lk-hero { margin: 12px 0 18px; }
                    .lk-hero > div { width: 46%; }
                    .lk-hero .lk-push { margin: 0; }
                    .lk-foot { gap: 8px; }
                    .lk-foot button, .lk-hdr button { font-size: 12px !important; padding: 8px !important; }
                    .lk-brand { gap: 5px; }
                    .lk-add { padding: 6px !important; }
                    .lk-hero b { font-size: 13px; }
                    .lk-clock { font-size: 12px !important; }
                    .lk-toolbar { align-items: flex-start; }
                }
            `}</style>
        </div>
    );
}
