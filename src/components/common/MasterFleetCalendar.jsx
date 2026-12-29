import React, { useState, useEffect, useMemo } from 'react';
import axios from '../../api/axios';
import {
    Calendar as CalendarIcon, ChevronLeft, ChevronRight, Download, RefreshCw,
    Car, CheckCircle2, AlertCircle, Info, ExternalLink, X, Plus, Filter, Search, User, Package, Eye, Wallet
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { todayIST, toISTDateString, parseTimeToMinutes } from '../../utils/istUtils';
import AssignDriverModal from './AssignDriverModal';
import DutySlipModal from './DutySlipModal';
import ClientLedgerDrawer from './ClientLedgerDrawer';

const MASTER_FLEET_ORDER = [
    { model: 'Ciaz', number: '0160', displayName: 'Ciaz 0160', fullReg: 'RJ-27-TB-0160' },
    { model: 'Ciaz', number: '9795', displayName: 'Ciaz 9795', fullReg: 'RJ-27-TA-9795' },
    { model: 'Ciaz', number: '9836', displayName: 'Ciaz 9836', fullReg: 'RJ-27-TA-9836' },
    { model: 'Swift', number: '8946', displayName: 'Swift 8946', fullReg: 'RJ-27-TA-8946' },
    { model: 'Vento', number: '1387', displayName: 'Vento 1387', fullReg: 'RJ-27-TB-1387' },
    { model: 'Crysta', number: '9821', displayName: 'Crysta 9821', fullReg: 'RJ-27-TA-9821' },
    { model: 'Crysta', number: '9822', displayName: 'Crysta 9822', fullReg: 'RJ-27-TA-9822' },
    { model: 'Crysta', number: '9053', displayName: 'Crysta 9053', fullReg: 'RJ-27-TA-9053' },
    { model: 'Crysta', number: '1370', displayName: 'Crysta 1370', fullReg: 'RJ-27-TB-1370' },
    { model: 'Traveller', number: '5054', displayName: 'Traveller 5054', fullReg: 'RJ-27-PB-5054' },
];

const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Distinct, high-contrast color themes for packages and rides (excluding Red & Yellow)
const PACKAGE_PALETTE = [
    { name: 'Royal Blue', bg: '#2563eb', border: '#1d4ed8', badgeBg: 'rgba(0,0,0,0.35)', badgeText: '#bfdbfe' },
    { name: 'Emerald', bg: '#059669', border: '#047857', badgeBg: 'rgba(0,0,0,0.35)', badgeText: '#a7f3d0' },
    { name: 'Deep Purple', bg: '#7c3aed', border: '#6d28d9', badgeBg: 'rgba(0,0,0,0.35)', badgeText: '#ddd6fe' },
    { name: 'Teal', bg: '#0d9488', border: '#0f766e', badgeBg: 'rgba(0,0,0,0.35)', badgeText: '#99f6e4' },
    { name: 'Magenta Fuchsia', bg: '#c026d3', border: '#a21caf', badgeBg: 'rgba(0,0,0,0.35)', badgeText: '#f5d0fe' },
    { name: 'Cerulean Cyan', bg: '#0284c7', border: '#0369a1', badgeBg: 'rgba(0,0,0,0.35)', badgeText: '#bae6fd' },
    { name: 'Indigo', bg: '#4f46e5', border: '#4338ca', badgeBg: 'rgba(0,0,0,0.35)', badgeText: '#c7d2fe' },
    { name: 'Plum Wine', bg: '#9d174d', border: '#831843', badgeBg: 'rgba(0,0,0,0.35)', badgeText: '#fbcfe8' },
    { name: 'Forest Green', bg: '#15803d', border: '#166534', badgeBg: 'rgba(0,0,0,0.35)', badgeText: '#bbf7d0' },
    { name: 'Dark Slate', bg: '#334155', border: '#1e293b', badgeBg: 'rgba(0,0,0,0.35)', badgeText: '#cbd5e1' },
    { name: 'Electric Violet', bg: '#6366f1', border: '#4f46e5', badgeBg: 'rgba(0,0,0,0.35)', badgeText: '#e0e7ff' },
    { name: 'Deep Ocean', bg: '#0369a1', border: '#075985', badgeBg: 'rgba(0,0,0,0.35)', badgeText: '#e0e2fe' }
];

// Robust 24-hour time parser alias (12:00 AM -> 12:00 PM -> 11:59 PM -> APG)
export const parseDutyTimeToMinutes = parseTimeToMinutes;

// Helper to classify if a duty is Outside (Outstation) or City Local
const isOutsideDuty = (duty) => {
    if (!duty) return false;
    const tripType = String(duty.tripType || duty.bookingRef?.tripType || '').toLowerCase();
    if (tripType.includes('outstation')) return true;
    if (tripType.includes('local') || tripType.includes('airport') || tripType.includes('city') || tripType.includes('transfer') || tripType.includes('station')) return false;

    const text = `${duty.duty || ''} ${duty.itinerary || ''} ${duty.pickupPoint || ''} ${duty.hotel || ''}`.toLowerCase();

    // 1. Explicit outstation destinations always take precedence
    const outsideDestinationPatterns = [
        /jaisalmer/, /jodhpur/, /jaipur/, /kumbhalgarh/, /ranakpur/,
        /mount\s*abu/, /\babu\b/, /nathdwara/, /chittorgarh/, /chittor/, /ahmedabad/,
        /delhi/, /agra/, /pushkar/, /ajmer/, /bikaner/, /outstation/, /outside/,
        /jawai/, /ranthambore/, /barmer/, /falna/, /abu\s*road/, /station\s+drop\s+at/
    ];

    for (const pattern of outsideDestinationPatterns) {
        if (pattern.test(text)) return true;
    }

    // 2. Local transfer, railway station, airport pickup/drop, sightseeing are City Local
    const localPatterns = [
        /railway/, /station/, /\brs\b/, /airport/, /transfer/, /local/, /sightseeing/,
        /city/, /pickup/, /drop/, /hotel/
    ];
    for (const pattern of localPatterns) {
        if (pattern.test(text)) return false;
    }

    return false;
};

// Format date into DD-MM (e.g. 15-10, 20-10) for Excel-style package view
const formatDayMonth = (dateVal) => {
    if (!dateVal) return '--';
    if (typeof dateVal === 'string' && /^\d{2}-\d{2}$/.test(dateVal)) return dateVal;
    try {
        const d = new Date(dateVal);
        if (isNaN(d.getTime())) return String(dateVal);
        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        return `${day}-${month}`;
    } catch {
        return String(dateVal);
    }
};

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const parseIstCalendarParts = (dateVal) => {
    if (!dateVal) return null;
    const str = toISTDateString(dateVal);
    if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
    const [y, m, d] = str.split('-').map(Number);
    const utcDate = new Date(Date.UTC(y, m - 1, d));
    if (isNaN(utcDate.getTime()) || utcDate.getUTCFullYear() !== y || utcDate.getUTCMonth() !== m - 1 || utcDate.getUTCDate() !== d) {
        return null;
    }
    return {
        year: y,
        monthIdx: m - 1,
        day: d,
        monthLabel: SHORT_MONTHS[m - 1] || '',
        weekday: SHORT_DAYS[utcDate.getUTCDay()] || '',
        iso: str
    };
};

const formatShortDateLabel = (dateVal) => {
    const p = parseIstCalendarParts(dateVal);
    return p ? `${p.day} ${p.monthLabel}` : '--';
};

const formatFullDateLabel = (dateVal) => {
    const p = parseIstCalendarParts(dateVal);
    return p ? `${p.day} ${p.monthLabel} ${p.year}` : '--';
};

const formatWeekdayShort = (dateVal) => {
    const p = parseIstCalendarParts(dateVal);
    return p ? p.weekday : '';
};

const isMeaningfulDateVal = (val) => {
    if (val === null || val === undefined || val === '') return false;
    const s = String(val).trim().toLowerCase();
    return Boolean(
        s &&
        s !== '-' &&
        s !== '--' &&
        s !== '—' &&
        s !== 'n/a' &&
        s !== 'na' &&
        s !== 'tba' &&
        s !== 'tbd' &&
        s !== 'null' &&
        s !== 'undefined'
    );
};

const formatCheckOutLabel = (dateVal, referenceDateVal = '') => {
    if (!isMeaningfulDateVal(dateVal)) return null;
    const parsed = parseIstCalendarParts(dateVal);
    if (parsed) return `${parsed.day} ${parsed.monthLabel} ${parsed.year}`;

    if (typeof dateVal === 'string') {
        const shortMatch = dateVal.trim().match(/^(\d{1,2})[-/](\d{1,2})$/);
        if (shortMatch) {
            const day = parseInt(shortMatch[1], 10);
            const month = parseInt(shortMatch[2], 10);
            if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
                const refParts = parseIstCalendarParts(referenceDateVal);
                let year = refParts?.year || null;
                if (year && refParts.monthIdx >= 9 && (month - 1) <= 2) {
                    year += 1;
                }
                if (year) {
                    const check = new Date(Date.UTC(year, month - 1, day));
                    if (check.getUTCMonth() === month - 1 && check.getUTCDate() === day) {
                        return `${day} ${SHORT_MONTHS[month - 1]} ${year}`;
                    }
                } else {
                    return `${day} ${SHORT_MONTHS[month - 1]}`;
                }
            }
        }
    }
    return null;
};

const formatTourRangeLabel = (dutiesList = [], fallbackDateStr = '') => {
    const parts = (dutiesList || [])
        .map(d => parseIstCalendarParts(d?.date))
        .filter(Boolean)
        .sort((a, b) => a.iso.localeCompare(b.iso));
    if (parts.length === 0) {
        const fb = parseIstCalendarParts(fallbackDateStr);
        return fb ? `${fb.day} ${fb.monthLabel} ${fb.year}` : '--';
    }
    const first = parts[0];
    const last = parts[parts.length - 1];
    if (first.iso === last.iso) return `${first.day} ${first.monthLabel} ${first.year}`;
    if (first.year === last.year && first.monthIdx === last.monthIdx) {
        return `${first.day}–${last.day} ${first.monthLabel} ${first.year}`;
    }
    if (first.year === last.year) {
        return `${first.day} ${first.monthLabel}–${last.day} ${last.monthLabel} ${first.year}`;
    }
    return `${first.day} ${first.monthLabel} ${first.year}–${last.day} ${last.monthLabel} ${last.year}`;
};

const isOutsideDutyCar = (duty, ownFleetCols = []) => {
    if (!duty) return false;
    if (
        duty.vehicleSource === 'External' ||
        duty.isOutsourced ||
        duty.isOutsideCar ||
        duty.vehicle?.isOutsideCar ||
        Boolean(duty.vendorName || duty.ownerName)
    ) {
        return true;
    }
    if (duty.customCarNumber && !duty.vehicle?._id) {
        const last4 = String(duty.customCarNumber).replace(/[^0-9]/g, '').slice(-4);
        const matchesOwn = last4 && ownFleetCols.some(fc => fc.number === last4);
        if (!matchesOwn) return true;
    }
    return false;
};

export default function MasterFleetCalendar({ selectedCompany, theme = { primary: '#0ea5e9' }, onNavigateToDRS }) {
    // Current date in IST
    const todayStr = todayIST(); // 'YYYY-MM-DD'
    const todayParts = todayStr.split('-').map(Number);
    const initialYear = todayParts[0] || new Date().getFullYear();
    const initialMonth = (todayParts[1] ? todayParts[1] - 1 : new Date().getMonth());

    const [selectedYear, setSelectedYear] = useState(initialYear);
    const [selectedMonth, setSelectedMonth] = useState(initialMonth); // 0-indexed
    const [loading, setLoading] = useState(false);
    const [duties, setDuties] = useState([]);
    const [bookings, setBookings] = useState([]);
    const [vehicles, setVehicles] = useState([]);
    const [selectedCellData, setSelectedCellData] = useState(null);
    const [assigningBooking, setAssigningBooking] = useState(null);
    const [showAssignDriverModal, setShowAssignDriverModal] = useState(false);
    const [viewingDutySlip, setViewingDutySlip] = useState(null);
    const [ledgerBooking, setLedgerBooking] = useState(null);
    const [selectedModalRowIdx, setSelectedModalRowIdx] = useState(0);

    const resolveBookingForCell = async (targetDuty = null) => {
        let bkg = null;
        const primaryDuty = targetDuty || selectedCellData?.slot?.duties?.[0];
        const bkgId = (!targetDuty && (selectedCellData?.packageBookingId || packageBookingId)) ? (selectedCellData?.packageBookingId || packageBookingId) : primaryDuty?.bookingId;
        const bkgRef = primaryDuty?.bookingRef?._id || primaryDuty?.bookingRef;
        const clientName = primaryDuty?.clientName;

        if (bkgId) {
            bkg = bookings.find(b => b.bookingId === bkgId || b.clientCode === bkgId);
        }
        if (!bkg && bkgRef) {
            bkg = bookings.find(b => String(b._id) === String(bkgRef));
        }
        if (!bkg && clientName) {
            bkg = bookings.find(b => (b.clientName || '').trim().toLowerCase() === clientName.trim().toLowerCase());
        }

        // Fallback: fetch only targeted booking when possible before scanning full list
        if (!bkg && bkgRef) {
            try {
                const singleRes = await axios.get(`/api/bookings/single/${bkgRef}`);
                if (singleRes?.data?._id) return singleRes.data;
            } catch (_) {}
        }
        if (!bkg && selectedCompany?._id) {
            try {
                const res = await axios.get(`/api/bookings/${selectedCompany._id}`);
                const allB = Array.isArray(res.data) ? res.data : (res.data?.bookings || []);
                bkg = allB.find(b =>
                    (bkgId && (b.bookingId === bkgId || b.clientCode === bkgId)) ||
                    (bkgRef && String(b._id) === String(bkgRef)) ||
                    (clientName && (b.clientName || '').trim().toLowerCase() === clientName.trim().toLowerCase())
                );
            } catch (e) {
                console.error('Failed to fetch full bookings for modal action', e);
            }
        }
        return bkg;
    };

    const handleOpenAssignment = async (targetDuty = null) => {
        const bkg = await resolveBookingForCell(targetDuty);
        if (bkg) {
            setAssigningBooking(bkg);
            setShowAssignDriverModal(true);
            setSelectedCellData(null);
        } else {
            alert('Booking information could not be found for this assignment.');
        }
    };

    const handleOpenAccounts = async (targetDuty = null) => {
        const bkg = await resolveBookingForCell(targetDuty);
        if (bkg) {
            setSelectedCellData(null);
            setLedgerBooking(bkg);
        } else {
            alert('Booking account information could not be found for this entry.');
        }
    };

    // Fetch vehicles, DRS duties and bookings for selected month
    const fetchMonthData = async () => {
        if (!selectedCompany?._id) return;
        setLoading(true);
        try {
            // Include +-30 day buffer around selected month to seamlessly merge cross-month packages (e.g. 31/10 to 02/11)
            const prevMonthDate = new Date(selectedYear, selectedMonth - 1, 1);
            const py = prevMonthDate.getFullYear();
            const pm = String(prevMonthDate.getMonth() + 1).padStart(2, '0');
            const prevStartStr = `${py}-${pm}-01`;

            const nextMonthDate = new Date(selectedYear, selectedMonth + 2, 0);
            const ny = nextMonthDate.getFullYear();
            const nm = String(nextMonthDate.getMonth() + 1).padStart(2, '0');
            const nd = String(nextMonthDate.getDate()).padStart(2, '0');
            const nextEndStr = `${ny}-${nm}-${nd}`;

            const [vRes, dRes, bRes] = await Promise.all([
                axios.get(`/api/admin/vehicles/${selectedCompany._id}?usePagination=false&lite=true`).catch(() => ({ data: [] })),
                axios.get(`/api/drs/${selectedCompany._id}?from=${prevStartStr}&to=${nextEndStr}&slim=true`).catch(() => ({ data: [] })),
                axios.get(`/api/bookings/${selectedCompany._id}`).catch(() => ({ data: [] }))
            ]);

            const vList = vRes.data?.vehicles || vRes.data || [];
            const dList = Array.isArray(dRes.data) ? dRes.data : [];
            const bList = Array.isArray(bRes.data) ? bRes.data : [];

            setVehicles(Array.isArray(vList) ? vList : []);
            setDuties(dList);
            setBookings(bList);
        } catch (err) {
            console.error('Error fetching Master Calendar data:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchMonthData();
    }, [selectedCompany?._id, selectedYear, selectedMonth]);

    // Build fleet columns: Default to the master 10 order, attach default driver from vehicles, then append any additional own active vehicles
    const fleetColumns = useMemo(() => {
        const columns = MASTER_FLEET_ORDER.map(col => ({ ...col }));
        const masterNumbers = new Set(columns.map(m => m.number));

        // Match currentDriver & details from DB vehicles
        vehicles.forEach(v => {
            const clean = (v.carNumber || '').replace(/[^0-9]/g, '');
            const last4 = clean.slice(-4);
            const found = columns.find(c => c.number === last4);
            if (found) {
                found.vehicleId = v._id;
                found.fullReg = v.carNumber || found.fullReg;
                found.currentDriver = v.currentDriver; // { name, mobile }
            }
        });

        // Check if there are other own active vehicles in company fleet
        vehicles.forEach(v => {
            if (v.isOutsideCar) return;
            const clean = (v.carNumber || '').replace(/[^0-9]/g, '');
            const last4 = clean.slice(-4);
            if (last4 && !masterNumbers.has(last4) && !(v.carNumber || '').includes('#')) {
                masterNumbers.add(last4);
                columns.push({
                    model: v.model || 'Car',
                    number: last4,
                    displayName: `${v.model || 'Car'} ${last4}`,
                    fullReg: v.carNumber,
                    vehicleId: v._id,
                    currentDriver: v.currentDriver
                });
            }
        });

        return columns;
    }, [vehicles]);

    // Days in selected month
    const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();

    // Build days and cell matrix with distinct color assignment per ride / package
    const calendarGrid = useMemo(() => {
        const rows = [];
        const monthShort = MONTH_NAMES[selectedMonth].substring(0, 3);

        const colMap = {};
        fleetColumns.forEach((col, idx) => {
            colMap[col.number] = idx;
        });

        for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
            const dayStr = String(dayNum).padStart(2, '0');
            const dateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${dayStr}`;
            const dateObj = new Date(selectedYear, selectedMonth, dayNum);
            const dayOfWeek = DAY_NAMES[dateObj.getDay()];
            const formattedDate = `${dayStr}-${monthShort}`;

            const carSlots = fleetColumns.map(col => ({
                col,
                revenue: 0,
                dutyCount: 0,
                duties: [],
                isBooked: false,
                isPackage: false,
                packageTotalDays: 1,
                packageDayNumber: 1,
                isPackageStart: false,
                isPackageEnd: false,
                colorTheme: PACKAGE_PALETTE[0],
                isOutside: false,
                tripTypeDisplay: 'City Local',
                driverDisplay: '',
                guestDisplay: ''
            }));

            rows.push({
                dayNum,
                dateStr,
                dayOfWeek,
                formattedDate,
                carSlots,
                osAmount: 0,
                osDuties: [],
                ownBookedCount: 0,
                ownFreeCount: fleetColumns.length,
                dayTotalRevenue: 0,
                isPast: dateStr < todayStr,
                isToday: dateStr === todayStr
            });
        }

        // Aggregate duties into rows using IST date strings
        const dutyKeySet = new Set();
        duties.forEach(duty => {
            if (!duty.date) return;
            const dutyDateStr = toISTDateString(duty.date);
            if (!dutyDateStr) return;
            const [y, m, d] = dutyDateStr.split('-').map(Number);

            if (y !== selectedYear || (m - 1) !== selectedMonth) return;
            const rowIdx = d - 1;
            if (rowIdx < 0 || rowIdx >= rows.length) return;

            const row = rows[rowIdx];
            const rev = Number(duty.revenue || duty.totalAmount || 0);

            // Determine if assigned to one of our fleet columns
            const carNumStr = (duty.vehicle?.carNumber || duty.customCarNumber || '').replace(/[^0-9]/g, '');
            const last4 = carNumStr.slice(-4);
            const colIndex = colMap[last4];

            const isCompanyCar = colIndex !== undefined;

            if (isCompanyCar) {
                const slot = row.carSlots[colIndex];
                slot.revenue += rev;
                slot.dutyCount += 1;
                slot.duties.push(duty);
                slot.isBooked = true;
                const bkgId = duty.bookingId || duty.bookingRef?.bookingId || duty.bookingRef?.clientCode || (typeof duty.bookingRef === 'string' ? duty.bookingRef : duty.bookingRef?._id);
                if (bkgId) {
                    dutyKeySet.add(`${bkgId}_${last4}_${dutyDateStr}`);
                    dutyKeySet.add(`${bkgId}_${dutyDateStr}`);
                }
            } else {
                // Outside / OS vehicle
                row.osAmount += rev;
                row.osDuties.push(duty);
            }
        });

        // Also plot active confirmed bookings from booking.itinerary if not already covered by a DRSDuty
        bookings.forEach(bkg => {
            if (bkg.bookingStatus === 'Cancelled') return;
            const bkgId = bkg.bookingId || bkg.clientCode || String(bkg._id);
            const itin = Array.isArray(bkg.itinerary) ? bkg.itinerary : [];

            itin.forEach((it, itIdx) => {
                if (!it.date) return;
                const itDateStr = toISTDateString(it.date);
                if (!itDateStr) return;
                const [y, m, d] = itDateStr.split('-').map(Number);

                if (y !== selectedYear || (m - 1) !== selectedMonth) return;
                const rowIdx = d - 1;
                if (rowIdx < 0 || rowIdx >= rows.length) return;

                const row = rows[rowIdx];
                const carNumStr = (it.vehicleNumber || it.customCarNumber || it.vehicle?.carNumber || '').replace(/[^0-9]/g, '');
                let last4 = carNumStr.slice(-4);

                let colIndex = colMap[last4];
                if (colIndex === undefined && it.vehicleType) {
                    const normType = String(it.vehicleType).toLowerCase();
                    const matchedCol = fleetColumns.find(col => normType.includes(col.model.toLowerCase()));
                    if (matchedCol) {
                        colIndex = colMap[matchedCol.number];
                        last4 = matchedCol.number;
                    }
                }

                if (colIndex !== undefined) {
                    const dedupKey = `${bkgId}_${last4}_${itDateStr}`;
                    const generalKey = `${bkgId}_${itDateStr}`;

                    if (!dutyKeySet.has(dedupKey) && !dutyKeySet.has(generalKey)) {
                        const slot = row.carSlots[colIndex];
                        const col = fleetColumns[colIndex];
                        const rev = Number(it.amount || 0);
                        const virtualDuty = {
                            _id: it._id || `itin_${bkgId}_${itIdx}`,
                            bookingId: bkg.bookingId || bkg.clientCode,
                            bookingRef: bkg,
                            clientName: bkg.clientName,
                            mobileNumber: bkg.mobileNumber,
                            hotel: it.hotel || it.pickupPoint || bkg.hotel || bkg.pickupLocation || 'Direct',
                            date: it.date,
                            time: it.time || '09:00 AM',
                            duty: it.duty || it.description || 'Confirmed Tour',
                            itinerary: it.duty || it.description || 'Confirmed Tour',
                            dayNo: it.dayNo || (itIdx + 1),
                            revenue: rev,
                            driver: it.driverName ? { name: it.driverName, mobile: it.driverMobile || col.currentDriver?.mobile || '' } : col.currentDriver,
                            customDriverName: it.driverName || col.currentDriver?.name || '',
                            driverMobile: it.driverMobile || col.currentDriver?.mobile || '',
                            vehicle: { carNumber: it.vehicleNumber || col.fullReg },
                            customCarNumber: it.vehicleNumber || col.fullReg,
                            vendorName: it.vendorName || it.ownerName || '',
                            ownerName: it.ownerName || it.vendorName || '',
                            isOutsourced: Boolean(it.isOutsourced || it.isOutsideCar || it.vendorName || it.ownerName),
                            isOutsideCar: Boolean(it.isOutsourced || it.isOutsideCar || it.vendorName || it.ownerName),
                            status: 'Confirmed'
                        };
                        slot.revenue += rev;
                        slot.dutyCount += 1;
                        slot.duties.push(virtualDuty);
                        slot.isBooked = true;
                        dutyKeySet.add(dedupKey);
                    }
                }
            });
        });

        // Chronologically sort duties within each carSlot and osDuties (Earliest time first)
        rows.forEach(row => {
            row.carSlots.forEach(slot => {
                if (slot.duties && slot.duties.length > 1) {
                    slot.duties.sort((a, b) => parseDutyTimeToMinutes(a.time) - parseDutyTimeToMinutes(b.time));
                }
            });
            if (row.osDuties && row.osDuties.length > 1) {
                row.osDuties.sort((a, b) => parseDutyTimeToMinutes(a.time) - parseDutyTimeToMinutes(b.time));
            }
        });

        // Global color map to ensure the EXACT same color across all vehicles for any multi-day package / booking / guest
        const globalPackageColors = new Map();
        let globalPaletteIndex = 0;

        const getPackageTheme = (key) => {
            if (!key) return PACKAGE_PALETTE[0];
            const cleanKey = String(key).trim().toLowerCase();
            if (globalPackageColors.has(cleanKey)) {
                return globalPackageColors.get(cleanKey);
            }
            const theme = PACKAGE_PALETTE[globalPaletteIndex % PACKAGE_PALETTE.length];
            globalPaletteIndex++;
            globalPackageColors.set(cleanKey, theme);
            return theme;
        };

        // Pre-scan all duties across all rows to assign a stable, sequential color per package / booking / guest
        rows.forEach(row => {
            row.carSlots.forEach(slot => {
                if (slot.isBooked && slot.duties.length > 0) {
                    const primary = slot.duties[0];
                    const bkgKey = primary.bookingId || primary.bookingRef?.clientCode || (typeof primary.bookingRef === 'string' ? primary.bookingRef : primary.bookingRef?._id) || primary.clientName || 'duty';
                    getPackageTheme(bkgKey);
                }
            });
        });

        // Column-by-column pass: detect continuous booking segments and assign package colors
        fleetColumns.forEach((col, cIdx) => {
            let currentSegmentKey = null;
            let segmentDays = [];

            const flushSegment = () => {
                if (segmentDays.length === 0) return;

                // Detect if booking spans across month boundaries or vehicles
                const primaryDuty = segmentDays[0]?.slot?.duties?.[0];
                const primaryBkgId = primaryDuty?.bookingId || primaryDuty?.bookingRef?.bookingId || primaryDuty?.bookingRef?.clientCode;
                const primaryRefId = String(primaryDuty?.bookingRef?._id || primaryDuty?.bookingRef || '');
                const guestName = (primaryDuty?.clientName || '').trim();
                const packageKey = primaryBkgId || (primaryRefId ? `ref_${primaryRefId}` : null) || (primaryDuty?._id ? `duty_${primaryDuty._id}` : null) || guestName || currentSegmentKey;
                const chosenTheme = getPackageTheme(packageKey);

                const segStartStr = rows[segmentDays[0].rowIdx]?.dateStr;
                const segEndStr = rows[segmentDays[segmentDays.length - 1].rowIdx]?.dateStr;

                // STRICT ISOLATION: Only match duties of this exact booking or contiguous dates of current trip
                const allMatchingDuties = duties.filter(d => {
                    const dBkgId = d.bookingId || d.bookingRef?.bookingId || d.bookingRef?.clientCode;
                    const dRefId = String(d.bookingRef?._id || d.bookingRef || '');
                    if (primaryBkgId && dBkgId && dBkgId === primaryBkgId) return true;
                    if (primaryRefId && dRefId && dRefId === primaryRefId) return true;
                    if (!primaryBkgId && !dBkgId && guestName && (d.clientName || '').trim().toLowerCase() === guestName.toLowerCase()) {
                        const dDateStr = toISTDateString(d.date);
                        if (!dDateStr) return false;
                        const dTime = new Date(dDateStr).getTime();
                        const sTime = new Date(segStartStr).getTime();
                        const eTime = new Date(segEndStr).getTime();
                        return (dTime >= sTime - 2 * 86400000) && (dTime <= eTime + 2 * 86400000);
                    }
                    return false;
                });

                // STRICT ISOLATION: Find matching booking ONLY if booking ID matches or trip dates overlap with current segment
                const matchingBkg = bookings.find(b => {
                    const bId = b.bookingId || b.clientCode;
                    if (primaryBkgId && bId && bId === primaryBkgId) return true;
                    if (primaryRefId && String(b._id) === primaryRefId) return true;
                    if (!primaryBkgId && guestName && (b.clientName || '').trim().toLowerCase() === guestName.toLowerCase()) {
                        const bStart = toISTDateString(b.travelStartDate || b.createdAt);
                        const bEnd = toISTDateString(b.travelEndDate || b.travelStartDate || b.createdAt);
                        return bStart <= segEndStr && bEnd >= segStartStr;
                    }
                    return false;
                });

                const allDatesSet = new Set([
                    ...allMatchingDuties.map(d => toISTDateString(d.date)).filter(Boolean),
                    ...(matchingBkg?.itinerary || []).map(it => toISTDateString(it.date)).filter(Boolean),
                    ...segmentDays.map(item => rows[item.rowIdx]?.dateStr).filter(Boolean)
                ]);
                const sortedPackageDates = [...allDatesSet].sort();

                const isMultiDay = segmentDays.length >= 2 || sortedPackageDates.length >= 2;
                const totalDays = sortedPackageDates.length >= 2 ? sortedPackageDates.length : segmentDays.length;

                segmentDays.forEach((item, dayIndex) => {
                    const { slot, rowIdx } = item;
                    const rowDateStr = rows[rowIdx]?.dateStr;
                    const dateIdxInPackage = sortedPackageDates.indexOf(rowDateStr);

                    const dayNo = (dateIdxInPackage >= 0 ? dateIdxInPackage + 1 : (dayIndex + 1));
                    slot.isPackage = isMultiDay;
                    slot.packageTotalDays = totalDays;
                    slot.packageDayNumber = dayNo;
                    slot.isPackageStart = (dayNo === 1);
                    slot.isPackageEnd = (dayNo === totalDays);
                    slot.colorTheme = chosenTheme;
                });

                segmentDays = [];
            };

            for (let rowIdx = 0; rowIdx < rows.length; rowIdx++) {
                const row = rows[rowIdx];
                const slot = row.carSlots[cIdx];

                if (slot.isBooked && slot.duties.length > 0) {
                    // Extract primary booking / client key
                    const primary = slot.duties[0];
                    const bkgKey = primary.bookingId || primary.bookingRef?.clientCode || (typeof primary.bookingRef === 'string' ? primary.bookingRef : primary.bookingRef?._id) || primary.clientName || 'duty';

                    if (bkgKey !== currentSegmentKey) {
                        flushSegment();
                        currentSegmentKey = bkgKey;
                    }

                    // Extract drivers & trip scope
                    const drivers = slot.duties
                        .map(d => d.driver?.name || d.customDriverName || '')
                        .filter(Boolean);
                    const uniqueDrivers = [...new Set(drivers)];
                    slot.driverDisplay = uniqueDrivers.join(', ') || 'Assigned';

                    // Extract guests
                    const guests = slot.duties
                        .map(d => d.clientName || d.bookingRef?.clientName || d.customerName || d.guestName || '')
                        .filter(Boolean);
                    const uniqueGuests = [...new Set(guests)];
                    slot.guestDisplay = uniqueGuests.join(', ') || 'Guest';

                    const hasOutside = slot.duties.some(d => isOutsideDuty(d));
                    slot.isOutside = hasOutside;
                    slot.tripTypeDisplay = hasOutside ? 'Outside' : 'City Local';

                    segmentDays.push({ rowIdx, slot });
                } else {
                    // Gap (car was free or idle)
                    flushSegment();
                    currentSegmentKey = null;
                    slot.driverDisplay = slot.col.currentDriver?.name || '';
                }
            }

            // Flush remaining segment at month end
            flushSegment();
        });

        // Compute counts and day totals for each row
        rows.forEach(row => {
            let bookedCount = 0;
            let ownRevenue = 0;

            row.carSlots.forEach(slot => {
                if (slot.isBooked) {
                    bookedCount += 1;
                    ownRevenue += slot.revenue;
                }
            });

            row.ownBookedCount = bookedCount;
            row.ownFreeCount = fleetColumns.length - bookedCount;
            row.dayTotalRevenue = ownRevenue + row.osAmount;
        });

        return rows;
    }, [selectedYear, selectedMonth, daysInMonth, fleetColumns, duties, bookings, todayStr]);

    // Bottom summary row (Booked days per vehicle & grand totals)
    const summary = useMemo(() => {
        const carBookedDays = fleetColumns.map((col, idx) => {
            let daysBooked = 0;
            let totalRevenue = 0;
            calendarGrid.forEach(row => {
                const slot = row.carSlots[idx];
                if (slot.isBooked) {
                    daysBooked += 1;
                    totalRevenue += slot.revenue;
                }
            });
            return {
                number: col.number,
                daysBooked,
                totalRevenue
            };
        });

        let totalOsRevenue = 0;
        let grandTotalRevenue = 0;
        let totalBookedSlots = 0;

        calendarGrid.forEach(row => {
            totalOsRevenue += row.osAmount;
            grandTotalRevenue += row.dayTotalRevenue;
            totalBookedSlots += row.ownBookedCount;
        });

        return {
            carBookedDays,
            totalOsRevenue,
            grandTotalRevenue,
            totalBookedSlots
        };
    }, [fleetColumns, calendarGrid]);

    // Compute all duties in the package when a cell is selected
    const selectedPackageDuties = useMemo(() => {
        if (!selectedCellData?.slot?.duties || selectedCellData.slot.duties.length === 0) {
            return [];
        }
        const primary = selectedCellData.slot.duties[0];
        const bkgId = primary.bookingId;
        const bkgRef = primary.bookingRef?._id || primary.bookingRef;
        const clientName = (primary.clientName || '').trim().toLowerCase();
        const carNumStr = (selectedCellData.vehicle?.number || '').replace(/[^0-9]/g, '');

        // 1. By bookingId
        if (bkgId) {
            const matches = duties.filter(d => d.bookingId === bkgId);
            const matchingBkg = bookings.find(b => b.bookingId === bkgId);

            if (matchingBkg && Array.isArray(matchingBkg.itinerary) && matchingBkg.itinerary.length > 1) {
                const usedMatchIds = new Set();
                const combinedDays = matchingBkg.itinerary.map((it, idx) => {
                    const itDateStr = it.date ? toISTDateString(it.date) : '';
                    const itCarLast4 = (it.vehicleNumber || it.customCarNumber || '').replace(/[^0-9]/g, '').slice(-4);
                    const matchedDuty =
                        (itCarLast4 && matches.find(d => !usedMatchIds.has(String(d._id)) && d.date && toISTDateString(d.date) === itDateStr && ((d.vehicle?.carNumber || d.customCarNumber || '').replace(/[^0-9]/g, '').slice(-4) === itCarLast4)))
                        || matches.find(d => !usedMatchIds.has(String(d._id)) && d.date && toISTDateString(d.date) === itDateStr)
                        || matches.find(d => !usedMatchIds.has(String(d._id)) && Number(d.dayNo) === (it.dayNo || idx + 1));

                    if (matchedDuty) {
                        usedMatchIds.add(String(matchedDuty._id));
                        return matchedDuty;
                    }

                    return {
                        _id: it._id || `itin_${idx}`,
                        date: it.date,
                        dayNo: it.dayNo || (idx + 1),
                        hotel: it.hotel || it.pickupPoint || matchingBkg.hotel || '-',
                        clientName: matchingBkg.clientName,
                        mobileNumber: matchingBkg.mobileNumber,
                        time: it.time || '09:00 AM',
                        duty: it.duty || it.description || 'Tour Day',
                        revenue: Number(it.amount || 0),
                        status: 'Confirmed',
                        bookingId: bkgId,
                        bookingRef: matchingBkg,
                        driver: { name: it.driverName || selectedCellData.vehicle?.currentDriver?.name || 'Driver', mobile: it.driverMobile || selectedCellData.vehicle?.currentDriver?.mobile || '' },
                        driverMobile: it.driverMobile || selectedCellData.vehicle?.currentDriver?.mobile || '',
                        vehicle: { carNumber: it.vehicleNumber || selectedCellData.vehicle?.fullReg || selectedCellData.vehicle?.number },
                        customCarNumber: it.vehicleNumber || selectedCellData.vehicle?.fullReg || selectedCellData.vehicle?.number || '',
                        vendorName: it.vendorName || it.ownerName || '',
                        ownerName: it.ownerName || it.vendorName || '',
                        isOutsourced: Boolean(it.isOutsourced || it.isOutsideCar || it.vendorName || it.ownerName),
                        isOutsideCar: Boolean(it.isOutsourced || it.isOutsideCar || it.vendorName || it.ownerName)
                    };
                });

                if (combinedDays.length > 1) {
                    return [...combinedDays].sort((a, b) => new Date(a.date) - new Date(b.date));
                }
            }

            if (matches.length > 0) {
                return [...matches].sort((a, b) => new Date(a.date) - new Date(b.date));
            }
        }

        // 2. By bookingRef
        if (bkgRef) {
            const matches = duties.filter(d => {
                const ref = d.bookingRef?._id || d.bookingRef;
                return ref && String(ref) === String(bkgRef);
            });
            if (matches.length > 0) {
                return [...matches].sort((a, b) => new Date(a.date) - new Date(b.date));
            }
        }

        // 3. By clientName if package (spans across multiple vehicles)
        // STRICT ISOLATION: Restrict to current trip window (within 4 days) so past trips of repeat guests are never merged!
        if (selectedCellData.slot?.isPackage && clientName && selectedCellData.dateStr) {
            const cellTime = new Date(selectedCellData.dateStr).getTime();
            const matches = duties.filter(d => {
                const sameClient = (d.clientName || '').trim().toLowerCase() === clientName;
                if (!sameClient) return false;
                const dDateStr = toISTDateString(d.date);
                if (!dDateStr) return false;
                const dTime = new Date(dDateStr).getTime();
                return Math.abs(dTime - cellTime) <= 4 * 86400000;
            });
            if (matches.length > 1) {
                return [...matches].sort((a, b) => new Date(a.date) - new Date(b.date));
            }
        }

        // 4. By calendarGrid segment in the same car column
        if (selectedCellData.slot?.isPackage && selectedCellData.colIndex !== undefined) {
            const colIdx = selectedCellData.colIndex;
            const segmentDuties = [];
            calendarGrid.forEach(r => {
                const s = r.carSlots[colIdx];
                if (s && s.isPackage && s.colorTheme === selectedCellData.slot.colorTheme && s.guestDisplay === selectedCellData.slot.guestDisplay) {
                    segmentDuties.push(...s.duties);
                }
            });
            if (segmentDuties.length > 1) {
                return [...segmentDuties].sort((a, b) => new Date(a.date) - new Date(b.date));
            }
        }

        return selectedCellData.slot.duties;
    }, [selectedCellData, duties, calendarGrid, bookings]);

    // Navigation functions
    const handlePrevMonth = () => {
        if (selectedMonth === 0) {
            setSelectedMonth(11);
            setSelectedYear(y => y - 1);
        } else {
            setSelectedMonth(m => m - 1);
        }
    };

    const handleNextMonth = () => {
        if (selectedMonth === 11) {
            setSelectedMonth(0);
            setSelectedYear(y => y + 1);
        } else {
            setSelectedMonth(m => m + 1);
        }
    };

    const handleJumpToCurrent = () => {
        setSelectedYear(initialYear);
        setSelectedMonth(initialMonth);
    };



    // Export to CSV
    const exportToCSV = () => {
        const headers = ['Day', 'Date', ...fleetColumns.map(c => `${c.model} ${c.number}`), 'OS Vehicles', 'Own Booked', 'Own Free', 'Day Total'];
        const csvRows = [headers.join(',')];

        calendarGrid.forEach(row => {
            const carValues = row.carSlots.map(s => (s.isBooked ? (s.isPackage ? `Package Day ${s.packageDayNumber}/${s.packageTotalDays} (${s.tripTypeDisplay})` : s.tripTypeDisplay) : '-'));
            csvRows.push([
                row.dayOfWeek,
                row.formattedDate,
                ...carValues,
                row.osAmount,
                row.ownBookedCount,
                row.ownFreeCount,
                row.dayTotalRevenue
            ].join(','));
        });

        const summaryRow = [
            'Booked Days',
            '',
            ...summary.carBookedDays.map(s => s.daysBooked),
            summary.totalOsRevenue,
            summary.totalBookedSlots,
            '',
            summary.grandTotalRevenue
        ];
        csvRows.push(summaryRow.join(','));

        const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `Master_Calendar_${MONTH_NAMES[selectedMonth]}_${selectedYear}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    // Package & Multi-Duty table view helper computations for Detail Modal
    const isPackageView = Boolean(
        selectedCellData &&
        !selectedCellData.isOS &&
        selectedCellData.slot?.isPackage &&
        selectedPackageDuties && selectedPackageDuties.length > 1 &&
        (selectedCellData.slot?.duties?.length <= 1)
    );

    const sortedSlotDuties = useMemo(() => {
        if (!selectedCellData?.slot?.duties) return [];
        return [...selectedCellData.slot.duties].sort((a, b) => parseDutyTimeToMinutes(a.time) - parseDutyTimeToMinutes(b.time));
    }, [selectedCellData]);

    const sortedOsDuties = useMemo(() => {
        if (!selectedCellData?.osDuties) return [];
        return [...selectedCellData.osDuties].sort((a, b) => parseDutyTimeToMinutes(a.time) - parseDutyTimeToMinutes(b.time));
    }, [selectedCellData]);

    const isDayDutiesTableView = Boolean(
        selectedCellData &&
        !selectedCellData.isOS &&
        !isPackageView &&
        sortedSlotDuties.length > 0
    );

    const isTableDutyView = isPackageView || isDayDutiesTableView;
    const modalTableDuties = isPackageView ? selectedPackageDuties : sortedSlotDuties;

    const totalPackageFare = isTableDutyView
        ? modalTableDuties.reduce((acc, d) => acc + Number(d.revenue || d.totalAmount || 0), 0)
        : 0;

    useEffect(() => {
        if (!selectedCellData) {
            setSelectedModalRowIdx(0);
            return;
        }
        const list = selectedCellData.isOS
            ? [...(selectedCellData.osDuties || [])].sort((a, b) => parseDutyTimeToMinutes(a.time) - parseDutyTimeToMinutes(b.time))
            : (isPackageView ? selectedPackageDuties : sortedSlotDuties);
        const matchIdx = list.findIndex(d => d?.date && toISTDateString(d.date) === selectedCellData.dateStr);
        setSelectedModalRowIdx(matchIdx >= 0 ? matchIdx : 0);
    }, [selectedCellData, isPackageView, selectedPackageDuties, sortedSlotDuties]);

    // Resolve driver strictly from the clicked cell/date/vehicle first (fixes multi-day car/driver switches like Mr. Rai 9836 on 06-07)
    const clickedCarLast4 = String(selectedCellData?.vehicle?.number || '').replace(/[^0-9]/g, '').slice(-4);
    const clickedDateStr = selectedCellData?.dateStr || '';

    const matchingCellDuty = useMemo(() => {
        if (!selectedCellData || selectedCellData.isOS) return null;
        if (sortedSlotDuties.length > 0) {
            const withDrv = sortedSlotDuties.find(d => d.driver?.name || d.customDriverName);
            if (withDrv) return withDrv;
        }
        if (selectedPackageDuties.length > 0) {
            const byDateAndCar = selectedPackageDuties.find(d => {
                const dDate = d.date ? toISTDateString(d.date) : '';
                const dLast4 = String(d.vehicle?.carNumber || d.customCarNumber || '').replace(/[^0-9]/g, '').slice(-4);
                return dDate === clickedDateStr && (!clickedCarLast4 || dLast4 === clickedCarLast4) && (d.driver?.name || d.customDriverName);
            });
            if (byDateAndCar) return byDateAndCar;

            const byCar = clickedCarLast4 ? selectedPackageDuties.find(d => {
                const dLast4 = String(d.vehicle?.carNumber || d.customCarNumber || '').replace(/[^0-9]/g, '').slice(-4);
                return dLast4 === clickedCarLast4 && (d.driver?.name || d.customDriverName);
            }) : null;
            if (byCar) return byCar;

            return selectedPackageDuties.find(d => d.driver?.name || d.customDriverName) || null;
        }
        return null;
    }, [selectedCellData, sortedSlotDuties, selectedPackageDuties, clickedDateStr, clickedCarLast4]);

    const packageDriversList = useMemo(() => {
        const sourceList = isPackageView
            ? selectedPackageDuties
            : (isDayDutiesTableView ? sortedSlotDuties : (matchingCellDuty ? [matchingCellDuty] : []));
        const map = new Map();
        (sourceList || []).forEach(d => {
            const name = (d.driver?.name || d.customDriverName || '').trim();
            if (!name) return;
            const phone = d.driver?.mobile || d.driver?.phone || d.driverMobile || '';
            if (!map.has(name)) map.set(name, phone);
            else if (!map.get(name) && phone) map.set(name, phone);
        });
        return Array.from(map.entries()).map(([name, phone]) => ({ name, phone }));
    }, [isPackageView, isDayDutiesTableView, selectedPackageDuties, sortedSlotDuties, matchingCellDuty]);

    const packageDriverName = packageDriversList.length > 0
        ? packageDriversList.map(d => d.name).join(', ')
        : (selectedCellData?.vehicle?.currentDriver?.name || (isDayDutiesTableView ? 'Not Assigned' : 'Fleet Driver'));

    const packageDriverPhone = packageDriversList.length === 1
        ? packageDriversList[0].phone
        : (packageDriversList.length === 0 && !matchingCellDuty ? (selectedCellData?.vehicle?.currentDriver?.mobile || '') : '');

    const packageBookingId = isPackageView
        ? (selectedPackageDuties.find(d => d.bookingId)?.bookingId || selectedCellData?.slot?.duties?.[0]?.bookingId)
        : (isDayDutiesTableView
            ? ([...new Set(sortedSlotDuties.map(d => d.bookingId).filter(Boolean))].join(', ') || null)
            : null);

    return (
        <div style={{
            background: '#0d131f',
            borderRadius: '20px',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            padding: '24px',
            color: '#e2e8f0',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.5)',
            position: 'relative'
        }}>
            {/* TOP HEADER CONTROLS */}
            <div style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '16px',
                marginBottom: '20px',
                paddingBottom: '16px',
                borderBottom: '1px solid rgba(255, 255, 255, 0.08)'
            }}>
                {/* Title & Month Picker */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <div style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '14px',
                        background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: '0 6px 16px rgba(16, 185, 129, 0.3)'
                    }}>
                        <CalendarIcon size={24} color="#ffffff" />
                    </div>

                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <h2 style={{
                                fontSize: '22px',
                                fontWeight: '900',
                                margin: 0,
                                letterSpacing: '0.5px',
                                color: '#ffffff'
                            }}>
                                MASTER CALENDAR
                            </h2>
                            <span style={{
                                fontSize: '11px',
                                background: 'rgba(16, 185, 129, 0.2)',
                                color: '#10b981',
                                border: '1px solid rgba(16, 185, 129, 0.4)',
                                padding: '2px 8px',
                                borderRadius: '6px',
                                fontWeight: '800',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px'
                            }}>
                                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
                                LIVE DRS SYNC
                            </span>
                        </div>
                        <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '3px' }}>
                            Fleet Availability & Package Tours (Distinct Color Themes for Consecutive Rides)
                        </div>
                    </div>
                </div>

                {/* Month Navigator & Action Buttons */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                    {/* Month Controls */}
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        background: 'rgba(255, 255, 255, 0.05)',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                        borderRadius: '12px',
                        padding: '4px'
                    }}>
                        <button
                            onClick={handlePrevMonth}
                            style={{
                                background: 'none',
                                border: 'none',
                                color: '#ffffff',
                                cursor: 'pointer',
                                padding: '6px 10px',
                                borderRadius: '8px',
                                display: 'flex',
                                alignItems: 'center'
                            }}
                            title="Previous Month"
                        >
                            <ChevronLeft size={18} />
                        </button>

                        <div style={{
                            padding: '4px 16px',
                            fontWeight: '900',
                            fontSize: '15px',
                            color: '#fbbf24',
                            letterSpacing: '0.5px',
                            minWidth: '150px',
                            textAlign: 'center'
                        }}>
                            {MONTH_NAMES[selectedMonth].toUpperCase()} {selectedYear}
                        </div>

                        <button
                            onClick={handleNextMonth}
                            style={{
                                background: 'none',
                                border: 'none',
                                color: '#ffffff',
                                cursor: 'pointer',
                                padding: '6px 10px',
                                borderRadius: '8px',
                                display: 'flex',
                                alignItems: 'center'
                            }}
                            title="Next Month"
                        >
                            <ChevronRight size={18} />
                        </button>
                    </div>

                    {/* Today / Current Month Quick Jump */}
                    <button
                        onClick={handleJumpToCurrent}
                        style={{
                            background: 'rgba(255, 255, 255, 0.06)',
                            border: '1px solid rgba(255, 255, 255, 0.12)',
                            color: '#ffffff',
                            fontWeight: '700',
                            fontSize: '12px',
                            padding: '8px 14px',
                            borderRadius: '10px',
                            cursor: 'pointer'
                        }}
                    >
                        Current Month
                    </button>

                    {/* Refresh */}
                    <button
                        onClick={fetchMonthData}
                        disabled={loading}
                        style={{
                            background: 'rgba(255, 255, 255, 0.06)',
                            border: '1px solid rgba(255, 255, 255, 0.12)',
                            color: '#ffffff',
                            padding: '8px 12px',
                            borderRadius: '10px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '12px',
                            fontWeight: '700'
                        }}
                        title="Reload Live DRS Data"
                    >
                        <RefreshCw size={14} className={loading ? 'pulse-animation' : ''} />
                        <span>Refresh</span>
                    </button>

                    {/* Export */}
                    <button
                        onClick={exportToCSV}
                        style={{
                            background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                            border: 'none',
                            color: '#ffffff',
                            padding: '8px 14px',
                            borderRadius: '10px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '12px',
                            fontWeight: '800',
                            boxShadow: '0 4px 12px rgba(2, 132, 199, 0.3)'
                        }}
                    >
                        <Download size={14} />
                        <span>Export CSV</span>
                    </button>
                </div>
            </div>

            {/* QUICK STATS CARDS BAR */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '12px',
                marginBottom: '20px'
            }}>
                <div style={{
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                    borderRadius: '12px',
                    padding: '12px 16px'
                }}>
                    <div style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '700', textTransform: 'uppercase' }}>Own Fleet Size</div>
                    <div style={{ fontSize: '22px', fontWeight: '900', color: '#38bdf8', marginTop: '4px' }}>
                        {fleetColumns.length} <span style={{ fontSize: '13px', fontWeight: '600', color: '#64748b' }}>Vehicles</span>
                    </div>
                </div>

                <div style={{
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                    borderRadius: '12px',
                    padding: '12px 16px'
                }}>
                    <div style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '700', textTransform: 'uppercase' }}>Total Days Booked</div>
                    <div style={{ fontSize: '22px', fontWeight: '900', color: '#4ade80', marginTop: '4px' }}>
                        {summary.totalBookedSlots} <span style={{ fontSize: '13px', fontWeight: '600', color: '#64748b' }}>Car-Days</span>
                    </div>
                </div>

                <div style={{
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                    borderRadius: '12px',
                    padding: '12px 16px'
                }}>
                    <div style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '700', textTransform: 'uppercase' }}>Outside (OS) Revenue</div>
                    <div style={{ fontSize: '22px', fontWeight: '900', color: '#c084fc', marginTop: '4px' }}>
                        ₹{summary.totalOsRevenue.toLocaleString('en-IN')}
                    </div>
                </div>

                <div style={{
                    background: 'linear-gradient(135deg, rgba(234, 179, 8, 0.1) 0%, rgba(202, 138, 4, 0.05) 100%)',
                    border: '1px solid rgba(234, 179, 8, 0.3)',
                    borderRadius: '12px',
                    padding: '12px 16px'
                }}>
                    <div style={{ fontSize: '11px', color: '#fbbf24', fontWeight: '800', textTransform: 'uppercase' }}>Month Total Revenue</div>
                    <div style={{ fontSize: '22px', fontWeight: '950', color: '#fef08a', marginTop: '4px' }}>
                        ₹{summary.grandTotalRevenue.toLocaleString('en-IN')}
                    </div>
                </div>
            </div>


            {/* THE EXCEL-STYLE MASTER GRID */}
            <div style={{
                maxHeight: 'calc(100vh - 180px)',
                overflow: 'auto',
                border: '1px solid #2d3748',
                borderRadius: '12px',
                background: '#1a202c',
                boxShadow: 'inset 0 2px 8px rgba(0, 0, 0, 0.4)',
                position: 'relative'
            }}>
                <table style={{
                    width: '100%',
                    borderCollapse: 'separate',
                    borderSpacing: 0,
                    fontSize: '12px',
                    fontFamily: 'Inter, system-ui, -apple-system, sans-serif'
                }}>
                    <thead>
                        {/* Header Row 1: Models & Group Titles */}
                        <tr style={{ background: '#1e3a5f', color: '#ffffff', textAlign: 'center' }}>
                            <th rowSpan={2} style={{
                                position: 'sticky',
                                top: 0,
                                left: 0,
                                zIndex: 50,
                                background: '#1e3a5f',
                                padding: '8px 10px',
                                borderRight: '1px solid #4a5568',
                                borderBottom: '2px solid #63b3ed',
                                width: '55px',
                                minWidth: '55px',
                                maxWidth: '55px',
                                fontWeight: '800'
                            }}>
                                Day
                            </th>
                            <th rowSpan={2} style={{
                                position: 'sticky',
                                top: 0,
                                left: '55px',
                                zIndex: 50,
                                background: '#1e3a5f',
                                padding: '8px 12px',
                                borderRight: '2px solid #2b6cb0',
                                borderBottom: '2px solid #63b3ed',
                                width: '75px',
                                minWidth: '75px',
                                maxWidth: '75px',
                                fontWeight: '800'
                            }}>
                                Date
                            </th>

                            {/* Fleet Car Models */}
                            {fleetColumns.map((col) => (
                                <th
                                    key={col.number}
                                    style={{
                                        position: 'sticky',
                                        top: 0,
                                        zIndex: 35,
                                        background: '#1e3a5f',
                                        padding: '6px 8px',
                                        borderRight: '1px solid #4a5568',
                                        borderBottom: '1px solid #4a5568',
                                        minWidth: '84px',
                                        fontWeight: '800',
                                        fontSize: '12px',
                                        letterSpacing: '0.3px',
                                        color: '#cbd5e1',
                                        height: '32px'
                                    }}
                                >
                                    {col.model}
                                </th>
                            ))}

                            {/* OS Vehicles Header */}
                            <th style={{
                                position: 'sticky',
                                top: 0,
                                zIndex: 35,
                                padding: '6px 10px',
                                borderRight: '2px solid #2b6cb0',
                                borderBottom: '1px solid #4a5568',
                                minWidth: '80px',
                                fontWeight: '900',
                                color: '#e2e8f0',
                                background: '#234e70',
                                height: '32px'
                            }}>
                                OS
                            </th>

                            {/* Summary Columns */}
                            <th rowSpan={2} style={{
                                position: 'sticky',
                                top: 0,
                                zIndex: 35,
                                padding: '8px 8px',
                                borderRight: '1px solid #4a5568',
                                borderBottom: '2px solid #63b3ed',
                                width: '65px',
                                fontWeight: '800',
                                fontSize: '11px',
                                background: '#1a365d'
                            }}>
                                Own booked
                            </th>
                            <th rowSpan={2} style={{
                                position: 'sticky',
                                top: 0,
                                zIndex: 35,
                                padding: '8px 8px',
                                borderRight: '1px solid #4a5568',
                                borderBottom: '2px solid #63b3ed',
                                width: '65px',
                                fontWeight: '800',
                                fontSize: '11px',
                                background: '#1a365d'
                            }}>
                                Own free
                            </th>
                            <th rowSpan={2} style={{
                                position: 'sticky',
                                top: 0,
                                zIndex: 35,
                                padding: '8px 10px',
                                borderBottom: '2px solid #63b3ed',
                                width: '85px',
                                fontWeight: '900',
                                fontSize: '12px',
                                background: '#1a365d',
                                color: '#fef08a'
                            }}>
                                Day total
                            </th>
                        </tr>

                        {/* Header Row 2: Car Numbers & Driver hint */}
                        <tr style={{ background: '#172e4c', color: '#ffffff', textAlign: 'center' }}>
                            {fleetColumns.map((col) => (
                                <th
                                    key={col.number}
                                    style={{
                                        position: 'sticky',
                                        top: '32px',
                                        zIndex: 35,
                                        background: '#172e4c',
                                        padding: '5px 8px',
                                        borderRight: '1px solid #4a5568',
                                        borderBottom: '2px solid #63b3ed',
                                        fontWeight: '900',
                                        fontSize: '12px',
                                        color: '#63b3ed',
                                        height: '30px'
                                    }}
                                    title={`${col.displayName} ${col.currentDriver ? `• Default Driver: ${col.currentDriver.name}` : ''}`}
                                >
                                    <div>{col.number}</div>
                                </th>
                            ))}
                            <th style={{
                                position: 'sticky',
                                top: '32px',
                                zIndex: 35,
                                padding: '5px 8px',
                                borderRight: '2px solid #2b6cb0',
                                borderBottom: '2px solid #63b3ed',
                                fontWeight: '800',
                                fontSize: '11px',
                                color: '#cbd5e1',
                                background: '#234e70',
                                height: '30px'
                            }}>
                                OS Vehicles
                            </th>
                        </tr>
                    </thead>

                    <tbody>
                        {calendarGrid.map((row) => {
                            const isTodayRow = row.isToday;

                            return (
                                <tr
                                    key={row.dateStr}
                                    style={{
                                        background: isTodayRow ? 'rgba(56, 189, 248, 0.12)' : (row.dayNum % 2 === 0 ? '#1e2430' : '#171d28'),
                                        borderBottom: isTodayRow ? '2px solid #38bdf8' : '1px solid #2d3748',
                                        position: isTodayRow ? 'relative' : 'static',
                                        transition: 'background 0.15s ease'
                                    }}
                                >
                                    {/* Day Name */}
                                    <td style={{
                                        position: 'sticky',
                                        left: 0,
                                        zIndex: 25,
                                        width: '55px',
                                        minWidth: '55px',
                                        maxWidth: '55px',
                                        padding: '6px 8px',
                                        textAlign: 'center',
                                        fontWeight: '700',
                                        color: isTodayRow ? '#38bdf8' : (row.dayOfWeek === 'Sun' ? '#f87171' : '#94a3b8'),
                                        borderRight: '1px solid #2d3748',
                                        borderBottom: '1px solid #2d3748',
                                        fontSize: '11.5px',
                                        background: isTodayRow ? '#1a3045' : (row.dayNum % 2 === 0 ? '#1e2430' : '#171d28')
                                    }}>
                                        {row.dayOfWeek}
                                    </td>

                                    {/* Date */}
                                    <td style={{
                                        position: 'sticky',
                                        left: '55px',
                                        zIndex: 25,
                                        width: '75px',
                                        minWidth: '75px',
                                        maxWidth: '75px',
                                        padding: '6px 10px',
                                        textAlign: 'center',
                                        fontWeight: '800',
                                        color: isTodayRow ? '#ffffff' : '#e2e8f0',
                                        borderRight: '2px solid #4a5568',
                                        borderBottom: '1px solid #2d3748',
                                        fontSize: '11.5px',
                                        whiteSpace: 'nowrap',
                                        background: isTodayRow ? '#1a3650' : (row.dayNum % 2 === 0 ? '#1e2430' : '#171d28')
                                    }}>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                                            {isTodayRow && (
                                                <span style={{
                                                    fontSize: '9px',
                                                    background: '#38bdf8',
                                                    color: '#000000',
                                                    padding: '1px 4px',
                                                    borderRadius: '4px',
                                                    fontWeight: '900'
                                                }}>
                                                    TODAY
                                                </span>
                                            )}
                                            <span>{row.formattedDate}</span>
                                        </div>
                                    </td>

                                    {/* Vehicle Cells */}
                                    {row.carSlots.map((slot, cIdx) => {
                                        const booked = slot.isBooked;
                                        const isPast = row.isPast;
                                        const isPkg = slot.isPackage;
                                        const hasMultipleDuties = booked && slot.duties.length > 1;
                                        const themeColor = slot.colorTheme || PACKAGE_PALETTE[0];

                                        let bgColor = '#eab308'; // Yellow (Today or Future available)
                                        let textColor = '#1a202c';
                                        let cellBorder = '1px solid #2d3748';

                                        if (booked) {
                                            bgColor = hasMultipleDuties ? '#0f172a' : themeColor.bg;
                                            textColor = '#ffffff';
                                            cellBorder = `1px solid ${themeColor.border}`;
                                        } else if (isPast) {
                                            bgColor = '#dc2626'; // Red (Past unbooked)
                                            textColor = '#ffffff';
                                            cellBorder = '1px solid #b91c1c';
                                        }

                                        return (
                                            <td
                                                key={slot.col.number}
                                                onClick={() => {
                                                    setSelectedCellData({
                                                        dateStr: row.dateStr,
                                                        formattedDate: row.formattedDate,
                                                        dayOfWeek: row.dayOfWeek,
                                                        vehicle: slot.col,
                                                        colIndex: cIdx,
                                                        slot,
                                                        isBooked: booked,
                                                        isPackage: isPkg,
                                                        colorTheme: themeColor,
                                                        isPast,
                                                        isToday: row.isToday
                                                    });
                                                }}
                                                onMouseEnter={(e) => {
                                                    e.currentTarget.style.filter = 'brightness(1.18)';
                                                }}
                                                onMouseLeave={(e) => {
                                                    e.currentTarget.style.filter = 'none';
                                                }}
                                                style={{
                                                    background: bgColor,
                                                    color: textColor,
                                                    textAlign: 'center',
                                                    padding: hasMultipleDuties ? 0 : '3px 2px',
                                                    fontSize: '11px',
                                                    borderRight: '1px solid #2d3748',
                                                    borderBottom: '1px solid #2d3748',
                                                    borderTop: isPkg && slot.isPackageStart ? '2px solid rgba(255,255,255,0.6)' : undefined,
                                                    cursor: booked ? 'pointer' : 'default',
                                                    userSelect: 'none',
                                                    transition: 'transform 0.1s ease, filter 0.1s ease',
                                                    verticalAlign: 'middle',
                                                    height: '44px',
                                                    position: 'relative',
                                                    overflow: 'hidden',
                                                    borderTopLeftRadius: isPkg && slot.isPackageStart ? '6px' : 0,
                                                    borderTopRightRadius: isPkg && slot.isPackageStart ? '6px' : 0,
                                                    borderBottomLeftRadius: isPkg && slot.isPackageEnd ? '6px' : 0,
                                                    borderBottomRightRadius: isPkg && slot.isPackageEnd ? '6px' : 0
                                                }}
                                            >
                                                {booked ? (
                                                    hasMultipleDuties ? (
                                                        <div style={{
                                                            position: 'relative',
                                                            width: '100%',
                                                            height: '100%',
                                                            display: 'flex',
                                                            overflow: 'hidden'
                                                        }}>
                                                            {/* Multi-duty color segmented columns (up to 10 duties) */}
                                                            <div style={{
                                                                position: 'absolute',
                                                                inset: 0,
                                                                display: 'flex',
                                                                width: '100%',
                                                                height: '100%'
                                                            }}>
                                                                {slot.duties.map((d, dIdx) => {
                                                                    const dutyTheme = PACKAGE_PALETTE[dIdx % PACKAGE_PALETTE.length];
                                                                    return (
                                                                        <div
                                                                            key={dIdx}
                                                                            style={{
                                                                                flex: 1,
                                                                                height: '100%',
                                                                                background: dutyTheme.bg,
                                                                                borderRight: dIdx < slot.duties.length - 1 ? '1px solid rgba(255,255,255,0.35)' : 'none'
                                                                            }}
                                                                            title={`#${dIdx + 1} (${d.time || 'N/A'}): ${d.clientName || 'Guest'} - ${d.duty || 'Duty'}`}
                                                                        />
                                                                    );
                                                                })}
                                                            </div>

                                                            {/* Overlay badge with duty count & 1st duty time */}
                                                            <div style={{
                                                                position: 'relative',
                                                                zIndex: 2,
                                                                display: 'flex',
                                                                flexDirection: 'column',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                width: '100%',
                                                                height: '100%',
                                                                background: 'rgba(0, 0, 0, 0.44)',
                                                                backdropFilter: 'blur(0.5px)',
                                                                padding: '1px 2px'
                                                            }}>
                                                                <span style={{
                                                                    fontSize: '9px',
                                                                    fontWeight: '950',
                                                                    color: '#ffffff',
                                                                    letterSpacing: '0.2px',
                                                                    textShadow: '0 1px 2px rgba(0,0,0,0.95)',
                                                                    lineHeight: 1.15
                                                                }}>
                                                                    ⚡ {slot.duties.length} DUTIES
                                                                </span>
                                                                <span style={{
                                                                    fontSize: '8px',
                                                                    fontWeight: '800',
                                                                    color: '#fef08a',
                                                                    lineHeight: 1.1,
                                                                    textShadow: '0 1px 2px rgba(0,0,0,0.95)'
                                                                }}>
                                                                    1st: {slot.duties[0]?.time || 'Early'}
                                                                </span>
                                                                {slot.duties.some(d => d.eventId) && (
                                                                    <span style={{
                                                                        fontSize: '7px',
                                                                        fontWeight: '900',
                                                                        color: '#a7f3d0',
                                                                        background: 'rgba(6, 78, 59, 0.85)',
                                                                        padding: '0 3px',
                                                                        borderRadius: '2px',
                                                                        marginTop: '1px',
                                                                        lineHeight: 1
                                                                    }}>
                                                                        EVENT
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <div
                                                            style={{
                                                                display: 'flex',
                                                                flexDirection: 'column',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                gap: '1px',
                                                                padding: '1px 2px',
                                                                height: '100%',
                                                                overflow: 'hidden'
                                                            }}
                                                            title={`${slot.guestDisplay || 'Guest'} • Driver: ${slot.driverDisplay || 'Not Assigned'} • ${slot.duties[0]?.duty || slot.duties[0]?.itinerary || slot.tripTypeDisplay}`}
                                                        >
                                                            {/* Guest Name */}
                                                            <span
                                                                style={{
                                                                    fontSize: '10px',
                                                                    fontWeight: '950',
                                                                    color: '#ffffff',
                                                                    whiteSpace: 'nowrap',
                                                                    overflow: 'hidden',
                                                                    textOverflow: 'ellipsis',
                                                                    maxWidth: '82px',
                                                                    lineHeight: 1.15,
                                                                    letterSpacing: '0.1px',
                                                                    textShadow: '0 1px 2px rgba(0,0,0,0.5)'
                                                                }}
                                                                title={slot.guestDisplay || 'Guest'}
                                                            >
                                                                {slot.guestDisplay || 'Guest'}
                                                            </span>

                                                            {/* Duty Scope */}
                                                            <span style={{
                                                                fontSize: '8.5px',
                                                                fontWeight: '800',
                                                                letterSpacing: '0.2px',
                                                                textTransform: 'uppercase',
                                                                color: slot.duties[0]?.eventId ? '#a7f3d0' : (isPkg ? (themeColor.badgeText || '#bfdbfe') : '#dcfce7'),
                                                                lineHeight: 1.1
                                                            }}>
                                                                {slot.duties[0]?.eventId ? '🎉 EVENT' : slot.tripTypeDisplay}
                                                            </span>

                                                            {/* Multi-day Package Indicator with Day progress or Duty Time */}
                                                            {isPkg ? (
                                                                <span style={{
                                                                    fontSize: '7.5px',
                                                                    fontWeight: '900',
                                                                    background: themeColor.badgeBg || 'rgba(0, 0, 0, 0.35)',
                                                                    color: themeColor.badgeText || '#ffffff',
                                                                    padding: '1px 3px',
                                                                    borderRadius: '3px',
                                                                    lineHeight: 1,
                                                                    letterSpacing: '0.2px',
                                                                    display: 'inline-block'
                                                                }}>
                                                                    DAY {slot.packageDayNumber}/{slot.packageTotalDays}
                                                                </span>
                                                            ) : slot.duties[0]?.time ? (
                                                                <span style={{
                                                                    fontSize: '7.5px',
                                                                    fontWeight: '800',
                                                                    color: '#fef08a',
                                                                    lineHeight: 1
                                                                }}>
                                                                    {slot.duties[0].time}
                                                                </span>
                                                            ) : null}
                                                        </div>
                                                    )
                                                ) : ''}
                                            </td>
                                        );
                                    })}

                                    {/* OS Vehicles */}
                                    <td
                                        onClick={() => {
                                            if (row.osDuties.length > 0 || row.osAmount > 0) {
                                                setSelectedCellData({
                                                    dateStr: row.dateStr,
                                                    formattedDate: row.formattedDate,
                                                    dayOfWeek: row.dayOfWeek,
                                                    isOS: true,
                                                    osAmount: row.osAmount,
                                                    osDuties: row.osDuties
                                                });
                                            }
                                        }}
                                        onMouseEnter={(e) => {
                                            if (row.osAmount > 0) e.currentTarget.style.filter = 'brightness(1.18)';
                                        }}
                                        onMouseLeave={(e) => {
                                            e.currentTarget.style.filter = 'none';
                                        }}
                                        style={{
                                            padding: '6px 8px',
                                            textAlign: 'center',
                                            fontWeight: row.osAmount > 0 ? '800' : 'normal',
                                            color: row.osAmount > 0 ? '#c084fc' : '#64748b',
                                            borderRight: '2px solid #4a5568',
                                            borderBottom: '1px solid #2d3748',
                                            fontSize: '11.5px',
                                            cursor: row.osAmount > 0 ? 'pointer' : 'default',
                                            background: row.osAmount > 0 ? 'rgba(192, 132, 252, 0.08)' : 'inherit'
                                        }}
                                    >
                                        {row.osAmount > 0 ? row.osAmount.toLocaleString('en-IN') : ''}
                                    </td>

                                    {/* Own booked */}
                                    <td style={{
                                        padding: '6px 8px',
                                        textAlign: 'center',
                                        fontWeight: '800',
                                        color: '#38bdf8',
                                        borderRight: '1px solid #2d3748',
                                        borderBottom: '1px solid #2d3748',
                                        fontSize: '11.5px'
                                    }}>
                                        {row.ownBookedCount}
                                    </td>

                                    {/* Own free */}
                                    <td style={{
                                        padding: '6px 8px',
                                        textAlign: 'center',
                                        fontWeight: '800',
                                        color: '#facc15',
                                        borderRight: '1px solid #2d3748',
                                        borderBottom: '1px solid #2d3748',
                                        fontSize: '11.5px'
                                    }}>
                                        {row.ownFreeCount}
                                    </td>

                                    {/* Day total */}
                                    <td style={{
                                        padding: '6px 10px',
                                        textAlign: 'right',
                                        fontWeight: '900',
                                        color: '#ffffff',
                                        fontSize: '12px',
                                        borderBottom: '1px solid #2d3748',
                                        background: isTodayRow ? 'rgba(56, 189, 248, 0.25)' : 'rgba(0, 0, 0, 0.2)'
                                    }}>
                                        {row.dayTotalRevenue > 0 ? row.dayTotalRevenue.toLocaleString('en-IN') : '-'}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>

                    {/* BOTTOM SUMMARY ROW: Booked days per car */}
                    <tfoot style={{ position: 'sticky', bottom: 0, zIndex: 40 }}>
                        <tr style={{
                            background: '#0f172a',
                            borderTop: '3px solid #38bdf8',
                            color: '#ffffff',
                            fontWeight: '900',
                            fontSize: '12px'
                        }}>
                            <td colSpan={2} style={{
                                position: 'sticky',
                                left: 0,
                                zIndex: 45,
                                background: '#0f172a',
                                padding: '10px 12px',
                                borderRight: '2px solid #4a5568',
                                fontWeight: '950',
                                color: '#38bdf8',
                                letterSpacing: '0.5px'
                            }}>
                                Booked days
                            </td>

                            {/* Booked Days per Fleet Car */}
                            {summary.carBookedDays.map((cSummary) => (
                                <td
                                    key={cSummary.number}
                                    style={{
                                        background: '#0f172a',
                                        padding: '10px 4px',
                                        textAlign: 'center',
                                        fontWeight: '950',
                                        color: '#ffffff',
                                        borderRight: '1px solid #2d3748',
                                        fontSize: '12px'
                                    }}
                                    title={`${cSummary.number}: ${cSummary.daysBooked} days booked in month (₹${cSummary.totalRevenue.toLocaleString('en-IN')})`}
                                >
                                    {cSummary.daysBooked}
                                </td>
                            ))}

                            {/* OS Month Total */}
                            <td style={{
                                background: '#0f172a',
                                padding: '10px 6px',
                                textAlign: 'center',
                                fontWeight: '950',
                                color: '#c084fc',
                                borderRight: '2px solid #4a5568',
                                fontSize: '11.5px'
                            }} title="Total Outside Vehicle Revenue">
                                ₹{summary.totalOsRevenue.toLocaleString('en-IN')}
                            </td>

                            {/* Total Booked Days across fleet */}
                            <td style={{
                                background: '#0f172a',
                                padding: '10px 4px',
                                textAlign: 'center',
                                fontWeight: '950',
                                color: '#38bdf8',
                                borderRight: '1px solid #2d3748'
                            }}>
                                {summary.totalBookedSlots}
                            </td>

                            {/* Empty under Own Free */}
                            <td style={{
                                background: '#0f172a',
                                padding: '10px 4px',
                                textAlign: 'center',
                                borderRight: '1px solid #2d3748',
                                color: '#64748b'
                            }}>
                                -
                            </td>

                            {/* Grand Total Revenue */}
                            <td style={{
                                padding: '10px 10px',
                                textAlign: 'right',
                                fontWeight: '950',
                                color: '#fef08a',
                                fontSize: '13px',
                                background: '#1e2836'
                            }} title="Grand Total Month Revenue">
                                ₹{summary.grandTotalRevenue.toLocaleString('en-IN')}
                            </td>
                        </tr>

                        {/* BOTTOM SUMMARY ROW 2: Cars' Own Total Sale / Revenue */}
                        <tr style={{
                            background: '#090d16',
                            borderTop: '1px solid rgba(74, 222, 128, 0.35)',
                            color: '#ffffff',
                            fontWeight: '900',
                            fontSize: '11.5px'
                        }}>
                            <td colSpan={2} style={{
                                position: 'sticky',
                                left: 0,
                                zIndex: 45,
                                background: '#090d16',
                                padding: '10px 12px',
                                borderRight: '2px solid #4a5568',
                                fontWeight: '950',
                                color: '#4ade80',
                                letterSpacing: '0.5px',
                                whiteSpace: 'nowrap'
                            }}>
                                💰 Total Sale (Cars)
                            </td>

                            {/* Revenue per Fleet Car */}
                            {summary.carBookedDays.map((cSummary) => (
                                <td
                                    key={`sale-${cSummary.number}`}
                                    style={{
                                        background: '#090d16',
                                        padding: '10px 4px',
                                        textAlign: 'center',
                                        fontWeight: '950',
                                        color: cSummary.totalRevenue > 0 ? '#4ade80' : 'rgba(255,255,255,0.3)',
                                        borderRight: '1px solid #2d3748',
                                        fontSize: '11.5px',
                                        whiteSpace: 'nowrap'
                                    }}
                                    title={`${cSummary.number} Month Total Sale: ₹${cSummary.totalRevenue.toLocaleString('en-IN')}`}
                                >
                                    ₹{cSummary.totalRevenue.toLocaleString('en-IN')}
                                </td>
                            ))}

                            {/* OS Month Total */}
                            <td style={{
                                background: '#090d16',
                                padding: '10px 6px',
                                textAlign: 'center',
                                fontWeight: '950',
                                color: '#c084fc',
                                borderRight: '2px solid #4a5568',
                                fontSize: '11.5px',
                                whiteSpace: 'nowrap'
                            }} title="Total Outside Vehicle Revenue">
                                ₹{summary.totalOsRevenue.toLocaleString('en-IN')}
                            </td>

                            {/* Fleet Subtotal Revenue */}
                            <td style={{
                                background: '#090d16',
                                padding: '10px 4px',
                                textAlign: 'center',
                                fontWeight: '950',
                                color: '#38bdf8',
                                borderRight: '1px solid #2d3748',
                                fontSize: '11.5px',
                                whiteSpace: 'nowrap'
                            }} title="Total Fleet Revenue (Excluding OS)">
                                ₹{(summary.grandTotalRevenue - summary.totalOsRevenue).toLocaleString('en-IN')}
                            </td>

                            {/* Empty under Own Free */}
                            <td style={{
                                background: '#090d16',
                                padding: '10px 4px',
                                textAlign: 'center',
                                borderRight: '1px solid #2d3748',
                                color: '#64748b'
                            }}>
                                -
                            </td>

                            {/* Grand Total Revenue */}
                            <td style={{
                                padding: '10px 10px',
                                textAlign: 'right',
                                fontWeight: '950',
                                color: '#fef08a',
                                fontSize: '13px',
                                background: '#161f2e',
                                whiteSpace: 'nowrap'
                            }} title="Grand Total Month Revenue">
                                ₹{summary.grandTotalRevenue.toLocaleString('en-IN')}
                            </td>
                        </tr>
                    </tfoot>
                </table>
            </div>

            {/* DETAIL MODAL WHEN A CELL IS CLICKED (STAYS FIRMLY UNTIL CLOSED) */}
            <style>{`
                .mfc-dialog{background:#111b2d;color:#f5f7fc;width:min(1110px,96vw);max-width:none;max-height:92vh;padding:0;border:1px solid #35435a;border-radius:20px;box-shadow:0 30px 95px rgba(0,0,0,0.55);display:flex;flex-direction:column;overflow:hidden;font-family:'DM Sans','Inter',sans-serif}
                .mfc-hd,.mfc-ft{padding:16px 26px;background:#162237;display:flex;align-items:center;gap:12px}
                .mfc-hd{border-bottom:1px solid #2c394f}
                .mfc-ft{border-top:1px solid #2c394f;font-size:14px;flex-wrap:wrap}
                .mfc-hd img{width:34px;height:34px;object-fit:contain;border-radius:9px;background:#fff;padding:2px}
                .mfc-hd strong{font-size:19px;letter-spacing:-0.8px;color:#fff}
                .mfc-hd em{font-style:normal;color:#ffc53a}
                .mfc-crumb{border-left:1px solid #425069;padding-left:16px;margin-left:4px;font-size:14px;color:#a9b8cf}
                .mfc-push{margin-left:auto}
                .mfc-btn{background:#1c293e;color:#f5f7fc;border:1px solid #354159;border-radius:9px;padding:9px 15px;font-weight:700;font-size:13.5px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;transition:filter 0.15s ease}
                .mfc-btn:hover{filter:brightness(1.18)}
                .mfc-btn:focus-visible{outline:2px solid #ffc53a}
                .mfc-primary{background:#ffc53a;color:#191913;border-color:#ffc53a}
                .mfc-assign{background:#1c293e;border-color:#5b4322;color:#ffd27a}
                .mfc-accounts{background:#1c293e;border-color:#354f7a;color:#92caff}
                .mfc-slip-btn{background:rgba(16,185,129,0.16);border-color:rgba(16,185,129,0.45);color:#5ee0bd}
                .mfc-close{padding:7px;display:grid;place-items:center}
                .mfc-inside{padding:24px 28px 20px;overflow-y:auto;flex:1}
                .mfc-item{display:flex;align-items:center;gap:12px}
                .mfc-line{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
                .mfc-h1{margin:0;font-size:28px;font-weight:800;letter-spacing:-0.8px;color:#f5f7fc}
                .mfc-h2{margin:0;font-size:18px;font-weight:700;letter-spacing:-0.3px;color:#f5f7fc}
                .mfc-muted{color:#a9b8cf;font-size:13px}
                .mfc-info{margin-top:8px;gap:8px 14px;color:#a9b8cf;font-size:14px}
                .mfc-info a{color:#92caff;text-decoration:none}
                .mfc-info a:hover{text-decoration:underline}
                .mfc-money{text-align:right;white-space:nowrap}
                .mfc-money b{display:block;color:#ffc53a;font-size:28px;font-weight:800;line-height:1.15;margin-top:2px}
                .mfc-bar{margin:24px 0 13px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
                .mfc-tag{font-size:12px;font-weight:700;border-radius:6px;display:inline-flex;align-items:center;gap:6px;padding:4px 9px;color:#5ee0bd;background:#103a38;white-space:nowrap}
                .mfc-tag:before{content:'';width:6px;height:6px;border-radius:50%;background:currentColor}
                .mfc-tag.os{color:#ffca58;background:#40301e}
                .mfc-tag.mix{color:#bdaeff;background:#2b2850}
                .mfc-table{border:1px solid #314058;border-radius:13px;overflow:hidden}
                .mfc-grid{display:grid;grid-template-columns:1.08fr .8fr 2.25fr 1.75fr 1.45fr .85fr;align-items:center;gap:10px;padding:15px 18px;border-top:1px solid #2c394f;font-size:14px}
                .mfc-grid>:last-child{text-align:right}
                .mfc-head{font-size:11px;letter-spacing:1px;color:#b6c4da;text-transform:uppercase;font-weight:700;background:#202e44;border-top:0;padding-block:12px}
                .mfc-row{background:#142035;position:relative;cursor:pointer;transition:background 0.15s ease}
                .mfc-row:hover{background:#192942}
                .mfc-row.mfc-selected,.mfc-row.mfc-selected:hover{background:#192e47;box-shadow:inset 3px 0 #63baff}
                .mfc-date{text-align:left;font-weight:600;color:#f5f7fc}
                .mfc-date small{display:block;margin-top:3px;font-weight:400;color:#a9b8cf;font-size:12.5px}
                .mfc-time{color:#c1cee1;font-weight:500}
                .mfc-duty{line-height:1.45;font-weight:700;color:#f5f7fc}
                .mfc-duty small{display:block;margin-top:3px;font-weight:500;color:#92caff;font-size:12px}
                .mfc-fleet b{display:block;margin:4px 0 0;white-space:nowrap;color:#f5f7fc}
                .mfc-fleet small{display:block;margin-top:3px;font-size:12px}
                .mfc-vendor{color:#ffd27a}
                .mfc-driver{display:flex;flex-direction:column;gap:3px}
                .mfc-driver a,.mfc-driver-name{display:block;font-weight:700;color:#f5f7fc;text-decoration:none}
                .mfc-driver a:hover{text-decoration:underline}
                .mfc-driver small{display:block;margin-top:2px;font-weight:400;color:#92caff;font-size:12.5px}
                .mfc-row-actions{display:flex;gap:5px;flex-wrap:wrap;margin-top:4px}
                .mfc-mini-btn{padding:2px 7px;border-radius:5px;font-size:10.5px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;gap:4px;border:1px solid}
                .mfc-rate{font-size:16px;font-weight:700;color:#f5f7fc;white-space:nowrap}
                .mfc-meta{display:flex;flex-wrap:wrap;gap:10px 24px;margin-top:16px}
                .mfc-meta b{color:#e5ecf7;margin-left:6px}
                @media(max-width:880px){
                    .mfc-inside{padding:18px}
                    .mfc-head{display:none}
                    .mfc-table{border:none;overflow:visible}
                    .mfc-row{grid-template-columns:1fr 1fr 1fr;margin-bottom:10px;border:1px solid #2c394f;border-radius:10px;padding:14px;gap:12px 6px}
                    .mfc-duty{grid-column:1/-1;grid-row:2}
                    .mfc-rate{grid-area:1/3}
                    .mfc-fleet{grid-column:span 2}
                    .mfc-driver{text-align:right;align-items:flex-end}
                    .mfc-time{text-align:center}
                    .mfc-bar{margin-top:18px}
                    .mfc-ft{padding:14px;gap:8px}
                    .mfc-ft .mfc-btn{flex:1;justify-content:center;padding:10px 8px;white-space:nowrap}
                    .mfc-chosen{width:100%}
                    .mfc-money b{font-size:22px}
                    .mfc-h1{font-size:22px}
                    .mfc-crumb{display:none}
                }
                @media(max-width:520px){
                    .mfc-inside{padding:14px}
                    .mfc-item{flex-wrap:wrap}
                    .mfc-money{display:flex;align-items:center;width:100%;justify-content:space-between;text-align:left}
                    .mfc-bar .mfc-push{margin-left:0}
                    .mfc-bar .mfc-h2{width:100%}
                    .mfc-ft .mfc-btn{font-size:12px}
                    .mfc-hd{padding:12px 14px}
                }
            `}</style>
            <AnimatePresence>
                {selectedCellData && (() => {
                    const activeDuties = selectedCellData.isOS
                        ? sortedOsDuties
                        : (isTableDutyView ? modalTableDuties : []);
                    const showUnifiedTable = selectedCellData.isOS || isTableDutyView;
                    const safeSelectedIdx = activeDuties.length > 0
                        ? Math.min(selectedModalRowIdx, activeDuties.length - 1)
                        : 0;
                    const activeSelectedDuty = activeDuties[safeSelectedIdx] || activeDuties[0] || null;

                    const activeTotal = selectedCellData.isOS
                        ? (selectedCellData.osAmount || activeDuties.reduce((s, d) => s + Number(d.revenue || d.totalAmount || 0), 0))
                        : totalPackageFare;

                    const classifiedRows = activeDuties.map((d) => ({
                        duty: d,
                        isOutside: selectedCellData.isOS ? true : isOutsideDutyCar(d, fleetColumns)
                    }));
                    const ownCount = classifiedRows.filter(r => !r.isOutside).length;
                    const outsideCount = classifiedRows.filter(r => r.isOutside).length;

                    const uniqueGuestNames = [...new Set(activeDuties.map(d => (d.clientName || '').trim()).filter(Boolean))];
                    const heroTitle = selectedCellData.isOS
                        ? `Outside Vehicles (${activeDuties.length})`
                        : (uniqueGuestNames.length > 0
                            ? uniqueGuestNames.join(' · ')
                            : (selectedCellData.vehicle?.displayName || 'Vehicle Status'));

                    const guestPhone = activeSelectedDuty?.mobileNumber || activeDuties.find(d => d.mobileNumber)?.mobileNumber || '';
                    const cleanTelGuest = guestPhone ? String(guestPhone).replace(/[^\d+]/g, '') : '';

                    const fleetMixClass = (ownCount > 0 && outsideCount > 0) ? 'mix' : (outsideCount > 0 ? 'os' : '');
                    const fleetMixLabel = (ownCount > 0 && outsideCount > 0)
                        ? 'Mixed fleet'
                        : (outsideCount > 0 ? 'Outside fleet' : 'Own fleet');

                    const unitWord = (count) => (isPackageView ? (count === 1 ? 'day' : 'days') : (count === 1 ? 'duty' : 'duties'));

                    const uniqueHotels = [...new Set(activeDuties.map(d => (d.hotel || d.pickupPoint || '').trim()).filter(v => v && v !== '-'))];
                    const hotelSummary = uniqueHotels.length > 0 ? uniqueHotels.join(', ') : '-';

                    const rawCheckOut = [
                        activeSelectedDuty?.cOut,
                        activeSelectedDuty?.checkOut,
                        activeSelectedDuty?.bookingRef?.travelEndDate,
                        activeDuties.find(d => isMeaningfulDateVal(d?.bookingRef?.travelEndDate))?.bookingRef?.travelEndDate,
                        isPackageView && activeDuties.length > 0 ? activeDuties[activeDuties.length - 1]?.date : null
                    ].find(isMeaningfulDateVal) || null;
                    const checkOutSummary = rawCheckOut
                        ? formatCheckOutLabel(rawCheckOut, activeSelectedDuty?.date || selectedCellData?.dateStr)
                        : null;

                    const headerRightLabel = packageBookingId
                        ? `Booking #${packageBookingId}`
                        : (selectedCellData.isOS
                            ? `${selectedCellData.dayOfWeek}, ${selectedCellData.formattedDate}`
                            : `${selectedCellData.vehicle?.model || ''} ${selectedCellData.vehicle?.number || ''} · ${selectedCellData.formattedDate}`);

                    const selectedFooterLabel = activeSelectedDuty
                        ? `Selected · ${formatWeekdayShort(activeSelectedDuty.date || selectedCellData.dateStr)}, ${formatShortDateLabel(activeSelectedDuty.date || selectedCellData.dateStr)}`
                        : `${selectedCellData.dayOfWeek}, ${selectedCellData.formattedDate}`;

                    const slipCandidateDuties = activeDuties.length > 0 ? activeDuties : (selectedCellData?.slot?.duties || []);
                    const slipDuties = slipCandidateDuties.filter(d => d?.dutySlip?.status === 'Opened' || d?.dutySlip?.status === 'Closed');
                    const targetSlipDuty = (activeSelectedDuty && (activeSelectedDuty.dutySlip?.status === 'Opened' || activeSelectedDuty.dutySlip?.status === 'Closed'))
                        ? activeSelectedDuty
                        : (slipDuties.find(d => d.date && toISTDateString(d.date) === selectedCellData?.dateStr) || slipDuties[0] || null);
                    const isClosedSlip = targetSlipDuty?.dutySlip?.status === 'Closed';

                    const canAssign = Boolean(
                        packageBookingId ||
                        activeSelectedDuty?.bookingId ||
                        activeSelectedDuty?.bookingRef ||
                        selectedCellData?.slot?.duties?.some(d => d.bookingId || d.bookingRef)
                    );
                    const canAccounts = Boolean(
                        canAssign ||
                        activeSelectedDuty?.clientName ||
                        selectedCellData?.slot?.duties?.some(d => d.clientName)
                    );

                    return (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setSelectedCellData(null)}
                            style={{
                                position: 'fixed',
                                inset: 0,
                                background: 'rgba(4, 9, 22, 0.72)',
                                backdropFilter: 'blur(6px)',
                                display: 'flex',
                                justifyContent: 'center',
                                alignItems: 'center',
                                zIndex: 99999,
                                padding: '16px'
                            }}
                        >
                            <motion.div
                                initial={{ scale: 0.96, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0.96, opacity: 0 }}
                                onClick={(e) => e.stopPropagation()}
                                className="mfc-dialog"
                            >
                                {/* Modal Header */}
                                <div className="mfc-hd">
                                    <img src="/logos.png" alt="LogKaro" />
                                    <strong>Log<em>Karo</em></strong>
                                    <span className="mfc-crumb">Master Calendar　/</span>
                                    <b style={{ color: '#f5f7fc' }}>{headerRightLabel}</b>
                                    <button
                                        type="button"
                                        className="mfc-btn mfc-push mfc-close"
                                        aria-label="Close booking details"
                                        onClick={() => setSelectedCellData(null)}
                                    >
                                        <X size={18} />
                                    </button>
                                </div>

                                {/* Modal Body */}
                                <div className="mfc-inside">
                                    {showUnifiedTable ? (
                                        <>
                                            {/* Hero Package / Day Summary */}
                                            <div className="mfc-item">
                                                <div>
                                                    <div className="mfc-line">
                                                        <h1 className="mfc-h1">{heroTitle}</h1>
                                                        <span className={`mfc-tag ${fleetMixClass}`}>{fleetMixLabel}</span>
                                                    </div>
                                                    <div className="mfc-line mfc-info">
                                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                                                            <CalendarIcon size={15} />
                                                            {isPackageView
                                                                ? formatTourRangeLabel(activeDuties, selectedCellData.dateStr)
                                                                : formatFullDateLabel(selectedCellData.dateStr)}
                                                        </span>
                                                        <span>·</span>
                                                        <span>{activeDuties.length} {unitWord(activeDuties.length)}</span>
                                                        {guestPhone && (
                                                            <>
                                                                <span>·</span>
                                                                <a href={`tel:${cleanTelGuest}`}>Guest　{guestPhone}</a>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="mfc-money mfc-push">
                                                    <span className="mfc-muted">
                                                        {isPackageView ? 'Package total' : (selectedCellData.isOS ? 'OS total' : 'Day total')}
                                                    </span>
                                                    <b>₹{(activeTotal || 0).toLocaleString('en-IN')}</b>
                                                </div>
                                            </div>

                                            {/* Bar Header */}
                                            <div className="mfc-bar">
                                                <h2 className="mfc-h2">
                                                    {isPackageView
                                                        ? 'Daily assignments'
                                                        : (selectedCellData.isOS ? 'Outside vehicle duties' : `Daily assignments · ${formatFullDateLabel(selectedCellData.dateStr)}`)}
                                                </h2>
                                                <div className="mfc-push" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                                    {ownCount > 0 && (
                                                        <span className="mfc-tag">{ownCount} own {unitWord(ownCount)}</span>
                                                    )}
                                                    {outsideCount > 0 && (
                                                        <span className="mfc-tag os">{outsideCount} outside {unitWord(outsideCount)}</span>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Clean 6-Column Aligned Grid Table */}
                                            <div className="mfc-table">
                                                <div className="mfc-grid mfc-head">
                                                    <span>Date</span>
                                                    <span>Time</span>
                                                    <span>Duty</span>
                                                    <span>Fleet &amp; vehicle</span>
                                                    <span>Driver</span>
                                                    <span>Amount</span>
                                                </div>
                                                <div>
                                                    {classifiedRows.map(({ duty, isOutside }, idx) => {
                                                        const isSelectedRow = idx === safeSelectedIdx;
                                                        const fare = Number(duty.revenue || duty.totalAmount || 0);
                                                        const plateDisplay = duty.customCarNumber || duty.vehicle?.carNumber || selectedCellData.vehicle?.fullReg || duty.carType || 'Vehicle TBD';
                                                        const vendorDisplay = duty.vendorName || duty.ownerName || duty.vehicle?.ownerName || '';
                                                        const rowDriverName = duty.driver?.name || duty.customDriverName || 'Not Assigned';
                                                        const rowDriverPhone = duty.driver?.mobile || duty.driver?.phone || duty.driverMobile || '';
                                                        const cleanDriverTel = rowDriverPhone ? String(rowDriverPhone).replace(/[^\d+]/g, '') : '';
                                                        const weekdayStr = formatWeekdayShort(duty.date || selectedCellData.dateStr);
                                                        const rowSubDate = isPackageView
                                                            ? `${weekdayStr} · Day ${duty.dayNo || idx + 1}`
                                                            : `${weekdayStr} · ${duty.bookingId ? `#${duty.bookingId}` : `#${idx + 1}`}`;
                                                        const hasRowSlip = duty.dutySlip?.status === 'Opened' || duty.dutySlip?.status === 'Closed';
                                                        const isRowSlipClosed = duty.dutySlip?.status === 'Closed';

                                                        return (
                                                            <div
                                                                key={duty._id || idx}
                                                                onClick={() => setSelectedModalRowIdx(idx)}
                                                                className={`mfc-grid mfc-row${isSelectedRow ? ' mfc-selected' : ''}`}
                                                            >
                                                                <div className="mfc-date">
                                                                    {formatShortDateLabel(duty.date || selectedCellData.dateStr)}
                                                                    <small>{rowSubDate}</small>
                                                                </div>
                                                                <span className="mfc-time">{duty.time || duty.pickupTime || '-'}</span>
                                                                <div className="mfc-duty">
                                                                    {duty.duty || duty.itinerary || duty.sightseeing || duty.route || 'Regular Duty'}
                                                                    {(!isPackageView && duty.clientName) && (
                                                                        <small>{duty.clientName}{duty.eventId ? ' · Event Duty' : ''}</small>
                                                                    )}
                                                                </div>
                                                                <div className="mfc-fleet">
                                                                    <span className={`mfc-tag${isOutside ? ' os' : ''}`}>
                                                                        {isOutside ? 'Outside' : 'Own'}
                                                                    </span>
                                                                    <b>{plateDisplay}</b>
                                                                    {isOutside && vendorDisplay && (
                                                                        <small className="mfc-vendor">Vendor · {vendorDisplay}</small>
                                                                    )}
                                                                </div>
                                                                <div className="mfc-driver">
                                                                    {cleanDriverTel ? (
                                                                        <a href={`tel:${cleanDriverTel}`} onClick={(e) => e.stopPropagation()}>
                                                                            {rowDriverName}
                                                                            <small>{rowDriverPhone}</small>
                                                                        </a>
                                                                    ) : (
                                                                        <span className="mfc-driver-name">{rowDriverName}</span>
                                                                    )}
                                                                    {(hasRowSlip || (!isPackageView && activeDuties.length > 1 && (duty.bookingId || duty.bookingRef))) && (
                                                                        <div className="mfc-row-actions">
                                                                            {hasRowSlip && (
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={(e) => {
                                                                                        e.stopPropagation();
                                                                                        setViewingDutySlip(duty);
                                                                                    }}
                                                                                    className="mfc-mini-btn"
                                                                                    style={{
                                                                                        background: isRowSlipClosed ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.2)',
                                                                                        borderColor: isRowSlipClosed ? 'rgba(16, 185, 129, 0.5)' : 'rgba(245, 158, 11, 0.5)',
                                                                                        color: isRowSlipClosed ? '#5ee0bd' : '#ffca58'
                                                                                    }}
                                                                                    title={isRowSlipClosed
                                                                                        ? `View Signed Duty Slip (${duty.dutySlip?.totalWithExtraKm ?? duty.dutySlip?.totalKm ?? 0} KM) & Add Extra Office KM`
                                                                                        : 'View Live Opened Duty Slip'}
                                                                                >
                                                                                    <Eye size={11} />
                                                                                    {isRowSlipClosed
                                                                                        ? `${duty.dutySlip?.totalWithExtraKm ?? duty.dutySlip?.totalKm ?? 0}km`
                                                                                        : 'Live Slip'}
                                                                                </button>
                                                                            )}
                                                                            {!isPackageView && activeDuties.length > 1 && (duty.bookingId || duty.bookingRef) && (
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={(e) => {
                                                                                        e.stopPropagation();
                                                                                        handleOpenAssignment(duty);
                                                                                    }}
                                                                                    className="mfc-mini-btn"
                                                                                    style={{
                                                                                        background: 'rgba(255, 197, 58, 0.16)',
                                                                                        borderColor: 'rgba(255, 197, 58, 0.45)',
                                                                                        color: '#ffd27a'
                                                                                    }}
                                                                                    title="Assign Driver & Vehicle for this duty"
                                                                                >
                                                                                    Assign
                                                                                </button>
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                                <b className="mfc-rate">₹{fare.toLocaleString('en-IN')}</b>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            {/* Bottom Reference & Check-out Meta */}
                                            <div className="mfc-meta mfc-muted">
                                                <span>Hotel / reference <b>{hotelSummary}</b></span>
                                                {checkOutSummary && (
                                                    <span>Check-out <b>{checkOutSummary}</b></span>
                                                )}
                                            </div>
                                        </>
                                    ) : selectedCellData.isPast ? (
                                        <div style={{ padding: '28px', background: '#142035', borderRadius: '14px', border: '1px solid #314058', textAlign: 'center' }}>
                                            <div style={{ fontSize: '34px', marginBottom: '8px' }}>🔴</div>
                                            <div style={{ fontSize: '18px', fontWeight: '800', color: '#f87171' }}>Car Was Unbooked / Idle</div>
                                            <div style={{ color: '#a9b8cf', fontSize: '13.5px', marginTop: '8px', lineHeight: 1.5 }}>
                                                No duty was assigned to <strong style={{ color: '#f5f7fc' }}>{selectedCellData.vehicle?.displayName}</strong> on {selectedCellData.formattedDate}.
                                            </div>
                                            {selectedCellData.vehicle?.currentDriver && (
                                                <div style={{ color: '#ffd27a', fontSize: '13px', marginTop: '12px', paddingTop: '12px', borderTop: '1px solid #2c394f' }}>
                                                    Default Fleet Driver: <strong>{selectedCellData.vehicle.currentDriver.name}</strong>
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div style={{ padding: '28px', background: '#142035', borderRadius: '14px', border: '1px solid #314058', textAlign: 'center' }}>
                                            <div style={{ fontSize: '34px', marginBottom: '8px' }}>🟡</div>
                                            <div style={{ fontSize: '18px', fontWeight: '800', color: '#ffc53a' }}>Free &amp; Available to Book</div>
                                            <div style={{ color: '#a9b8cf', fontSize: '13.5px', marginTop: '8px', lineHeight: 1.5 }}>
                                                <strong style={{ color: '#f5f7fc' }}>{selectedCellData.vehicle?.displayName}</strong> is free and ready to dispatch on {selectedCellData.formattedDate}.
                                            </div>
                                            {selectedCellData.vehicle?.currentDriver && (
                                                <div style={{ color: '#ffd27a', fontSize: '13px', marginTop: '12px', paddingTop: '12px', borderTop: '1px solid #2c394f' }}>
                                                    Default Fleet Driver: <strong>{selectedCellData.vehicle.currentDriver.name}</strong>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Modal Footer */}
                                <div className="mfc-ft">
                                    <span className="mfc-muted mfc-chosen">{selectedFooterLabel}</span>

                                    <div className="mfc-push" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                                        <button
                                            type="button"
                                            className="mfc-btn"
                                            onClick={() => setSelectedCellData(null)}
                                        >
                                            Close
                                        </button>

                                        {targetSlipDuty && (
                                            <button
                                                type="button"
                                                className="mfc-btn mfc-slip-btn"
                                                onClick={() => setViewingDutySlip(targetSlipDuty)}
                                                title="View Duty Slip Photos, Guest Signature & Add Extra Office KM"
                                            >
                                                <Eye size={15} />
                                                <span>
                                                    {isClosedSlip
                                                        ? `Duty Slip (${targetSlipDuty.dutySlip?.totalWithExtraKm ?? targetSlipDuty.dutySlip?.totalKm ?? 0} KM)`
                                                        : 'View Live Slip'}
                                                </span>
                                            </button>
                                        )}

                                        {canAssign && (
                                            <button
                                                type="button"
                                                className="mfc-btn mfc-assign"
                                                onClick={() => handleOpenAssignment(isPackageView ? null : activeSelectedDuty)}
                                                title="Assign Driver & Vehicle directly"
                                            >
                                                <Car size={15} />
                                                <span>Assignment</span>
                                            </button>
                                        )}

                                        {canAccounts && (
                                            <button
                                                type="button"
                                                className="mfc-btn mfc-accounts"
                                                onClick={() => handleOpenAccounts(isPackageView ? null : activeSelectedDuty)}
                                                title="View Booking Accounts & Payment Ledger"
                                            >
                                                <Wallet size={15} />
                                                <span>Accounts</span>
                                            </button>
                                        )}

                                        {onNavigateToDRS && (
                                            <button
                                                type="button"
                                                className="mfc-btn mfc-primary"
                                                onClick={() => {
                                                    const dStr = (activeSelectedDuty?.date ? toISTDateString(activeSelectedDuty.date) : '') || selectedCellData.dateStr;
                                                    setSelectedCellData(null);
                                                    onNavigateToDRS(dStr);
                                                }}
                                            >
                                                <span>View in Live DRS</span>
                                                <ExternalLink size={14} />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </motion.div>
                        </motion.div>
                    );
                })()}
            </AnimatePresence>

            {/* ASSIGN DRIVER & VEHICLE MODAL (DIRECT FROM FLEET MASTER DETAILS) */}
            <AnimatePresence>
                {showAssignDriverModal && assigningBooking && (
                    <AssignDriverModal
                        key={`assign-modal-master-${assigningBooking._id || assigningBooking.bookingId}`}
                        isOpen={showAssignDriverModal}
                        booking={assigningBooking}
                        companyId={selectedCompany?._id}
                        onClose={() => {
                            setShowAssignDriverModal(false);
                            setAssigningBooking(null);
                        }}
                        onSaved={() => {
                            setShowAssignDriverModal(false);
                            setAssigningBooking(null);
                            fetchMonthData();
                        }}
                    />
                )}
            </AnimatePresence>

            {/* VIEW DIGITAL DUTY SLIP & EXTRA OFFICE KM MODAL */}
            {viewingDutySlip && (
                <DutySlipModal
                    duty={viewingDutySlip}
                    company={selectedCompany}
                    readOnly={true}
                    isAdmin={true}
                    onClose={() => setViewingDutySlip(null)}
                    onUpdated={(updatedSlip) => {
                        setViewingDutySlip((prev) => (prev ? { ...prev, dutySlip: updatedSlip } : null));
                        setDuties((prev) => prev.map((d) => (d._id === viewingDutySlip._id ? { ...d, dutySlip: updatedSlip } : d)));
                        setSelectedCellData((prev) => {
                            if (!prev || !prev.slot) return prev;
                            const mapArr = (arr) => (arr || []).map((d) => (d._id === viewingDutySlip._id ? { ...d, dutySlip: updatedSlip } : d));
                            return {
                                ...prev,
                                slot: {
                                    ...prev.slot,
                                    duties: mapArr(prev.slot.duties),
                                    osDuties: mapArr(prev.slot.osDuties)
                                }
                            };
                        });
                        fetchMonthData();
                    }}
                />
            )}

            {/* BOOKING ACCOUNTS / CLIENT LEDGER DRAWER */}
            {ledgerBooking && (
                <ClientLedgerDrawer
                    booking={ledgerBooking}
                    onClose={() => setLedgerBooking(null)}
                    onEntryUpdated={() => fetchMonthData()}
                />
            )}
        </div>
    );
}
