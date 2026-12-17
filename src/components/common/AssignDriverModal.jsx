import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Car, CheckCircle, Plus, Trash2, Copy, Save, Search, Moon, RotateCcw, Check, AlertTriangle, Eye } from 'lucide-react';
import axios from '../../api/axios';
import { toISTDateString } from '../../utils/istUtils';
import DutySlipModal from './DutySlipModal';

const inputStyle = {
    background: '#070d18',
    border: '1px solid rgba(255,255,255,0.15)',
    borderRadius: '7px',
    color: 'white',
    padding: '6px 10px',
    fontSize: '12px',
    outline: 'none',
    boxSizing: 'border-box',
    width: '100%'
};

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

// Searchable Driver Combobox
function DriverSelectDropdown({ day, idx, driversList, onSelectDriver, onSelectCustom, onClearDriver }) {
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState('');
    const wrapperRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
                setIsOpen(false);
            }
        };
        if (isOpen) document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isOpen]);

    const q = search.trim().toLowerCase();
    const filteredDrivers = (driversList || []).filter(d => {
        if (!q) return true;
        const name = (d.name || '').toLowerCase();
        const mob = (d.mobile || d.phone || '').toLowerCase();
        return name.includes(q) || mob.includes(q);
    });

    const isSelected = Boolean(day.driverName) || day.driverId === 'custom';

    return (
        <div ref={wrapperRef} style={{ position: 'relative', width: '100%' }}>
            <div
                onClick={() => { setIsOpen(!isOpen); setSearch(''); }}
                style={{
                    ...inputStyle,
                    height: '36px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    color: isSelected ? '#34d399' : 'rgba(255,255,255,0.7)',
                    border: isSelected ? '1px solid rgba(52, 211, 153, 0.45)' : '1px solid rgba(255,255,255,0.15)',
                    fontWeight: isSelected ? '800' : '600',
                    background: isSelected ? 'rgba(52, 211, 153, 0.08)' : '#070d18',
                    gap: '4px'
                }}
                title={day.driverName ? `${day.driverName} (${day.driverPhone || ''})` : 'Search & Select Driver'}
            >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '11.5px', flex: 1 }}>
                    {day.driverName ? `👤 ${day.driverName}` : (day.driverId === 'custom' ? '👤 Custom Driver' : '-- Select Driver (Search) --')}
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                    {isSelected && onClearDriver && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                onClearDriver();
                                setIsOpen(false);
                            }}
                            title="Remove / Clear Driver from this row"
                            style={{
                                background: 'rgba(239, 68, 68, 0.22)',
                                border: '1px solid rgba(239, 68, 68, 0.45)',
                                color: '#fca5a5',
                                borderRadius: '4px',
                                width: '18px',
                                height: '18px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                fontSize: '10px',
                                fontWeight: '900',
                                padding: 0
                            }}
                        >
                            ✕
                        </button>
                    )}
                    <span style={{ display: 'flex', alignItems: 'center', gap: '3px', opacity: 0.65 }}>
                        <Search size={12} />
                        <span style={{ fontSize: '8px' }}>▼</span>
                    </span>
                </span>
            </div>

            {isOpen && (
                <div style={{
                    position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 999999,
                    background: '#0d1829', border: '1px solid #34d399', borderRadius: '8px',
                    boxShadow: '0 12px 30px rgba(0,0,0,0.85)', marginTop: '4px', maxHeight: '250px',
                    display: 'flex', flexDirection: 'column', overflow: 'hidden'
                }}>
                    <div style={{ padding: '6px', background: '#09111e', borderBottom: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Search size={13} color="#34d399" />
                        <input
                            type="text"
                            autoFocus
                            placeholder="Type driver name or phone..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            style={{ width: '100%', background: 'transparent', border: 'none', color: 'white', fontSize: '11.5px', outline: 'none' }}
                        />
                        {search && (
                            <button type="button" onClick={(e) => { e.stopPropagation(); setSearch(''); }} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', fontSize: '11px' }}>✕</button>
                        )}
                    </div>
                    <div style={{ overflowY: 'auto', flex: 1, padding: '4px' }}>
                        {isSelected && onClearDriver && (
                            <div
                                onClick={() => { onClearDriver(); setIsOpen(false); }}
                                style={{
                                    padding: '6px 8px',
                                    marginBottom: '4px',
                                    borderRadius: '5px',
                                    cursor: 'pointer',
                                    background: 'rgba(239, 68, 68, 0.14)',
                                    border: '1px solid rgba(239, 68, 68, 0.35)',
                                    color: '#fca5a5',
                                    fontSize: '11px',
                                    fontWeight: '800',
                                    textAlign: 'center'
                                }}
                            >
                                🚫 Remove / Clear Driver
                            </div>
                        )}
                        <div
                            onClick={() => { onSelectCustom(); setIsOpen(false); }}
                            style={{ padding: '7px 8px', marginBottom: '4px', borderBottom: '1px solid rgba(255,255,255,0.1)', cursor: 'pointer', color: '#fbbf24', fontSize: '11.5px', fontWeight: '800', textAlign: 'center', borderRadius: '4px', background: 'rgba(245, 158, 11, 0.08)' }}
                            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(245, 158, 11, 0.18)'}
                            onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(245, 158, 11, 0.08)'}
                        >
                            + Other / Outsourced Driver (Custom)
                        </div>
                        {filteredDrivers.length > 0 ? (
                            filteredDrivers.map(drv => (
                                <div
                                    key={drv._id}
                                    onClick={() => { onSelectDriver(drv); setIsOpen(false); }}
                                    style={{
                                        padding: '6px 8px', borderRadius: '5px', cursor: 'pointer',
                                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                        background: day.driverId === drv._id ? 'rgba(52, 211, 153, 0.15)' : 'transparent'
                                    }}
                                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(52, 211, 153, 0.2)'}
                                    onMouseLeave={(e) => e.currentTarget.style.background = day.driverId === drv._id ? 'rgba(52, 211, 153, 0.15)' : 'transparent'}
                                >
                                    <span style={{ fontWeight: '800', color: '#34d399', fontSize: '12px' }}>👤 {drv.name}</span>
                                    <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.55)' }}>{drv.mobile || drv.phone}</span>
                                </div>
                            ))
                        ) : (
                            <div style={{ padding: '12px', textAlign: 'center', color: 'rgba(255,255,255,0.4)', fontSize: '11px' }}>No drivers found for "{search}"</div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

// Searchable Vehicle Combobox
function VehicleSelectDropdown({ day, idx, vehiclesList, outsideVehiclesList, getVehicleConflict, onSelectVehicle, onSelectCustom, onClearVehicle }) {
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState('');
    const wrapperRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
                setIsOpen(false);
            }
        };
        if (isOpen) document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isOpen]);

    const q = search.trim().toLowerCase();
    const companyVehicles = (vehiclesList || []).filter(v => !v.isOutsideCar);
    const filteredCompany = companyVehicles.filter(v => {
        if (!q) return true;
        const num = (v.carNumber || '').toLowerCase();
        const model = (v.model || v.carType || '').toLowerCase();
        return num.includes(q) || model.includes(q);
    });

    const filteredOutside = (outsideVehiclesList || []).filter(v => {
        if (!q) return false;
        const num = (v.carNumber || v.plateNumber || '').toLowerCase();
        const owner = (v.ownerName || v.vendorName || '').toLowerCase();
        const model = (v.carType || v.model || '').toLowerCase();
        return num.includes(q) || owner.includes(q) || model.includes(q);
    });

    const isSelected = Boolean(day.vehicleNumber) || Boolean(day.isOutsideCar);

    return (
        <div ref={wrapperRef} style={{ position: 'relative', width: '100%' }}>
            <div
                onClick={() => { setIsOpen(!isOpen); setSearch(''); }}
                style={{
                    ...inputStyle,
                    height: '36px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    color: isSelected ? '#38bdf8' : 'rgba(255,255,255,0.7)',
                    border: isSelected ? '1px solid rgba(56, 189, 248, 0.45)' : '1px solid rgba(255,255,255,0.15)',
                    fontWeight: isSelected ? '800' : '600',
                    background: isSelected ? 'rgba(56, 189, 248, 0.08)' : '#070d18',
                    gap: '4px'
                }}
                title={day.vehicleNumber ? `${day.vehicleNumber} (${day.vehicleType || 'Cab'})` : 'Search & Select Vehicle'}
            >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '11.5px', flex: 1 }}>
                    {day.isOutsideCar
                        ? (day.vehicleNumber && day.vehicleNumber !== 'OUTSIDE-CAR'
                            ? `🏢 ${day.vehicleNumber}`
                            : (day.ownerName && day.ownerName !== 'Outside Vendor'
                                ? `🏢 ${day.ownerName}${day.buyAmount ? ` (₹${day.buyAmount})` : ''}`
                                : `🏢 Outside Car${day.buyAmount ? ` (₹${day.buyAmount})` : ''}`))
                        : (isSelected ? `🚗 ${day.vehicleNumber}` : '-- Select Vehicle (Search) --')
                    }
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                    {isSelected && onClearVehicle && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                onClearVehicle();
                                setIsOpen(false);
                            }}
                            title="Remove / Clear Vehicle from this row"
                            style={{
                                background: 'rgba(239, 68, 68, 0.22)',
                                border: '1px solid rgba(239, 68, 68, 0.45)',
                                color: '#fca5a5',
                                borderRadius: '4px',
                                width: '18px',
                                height: '18px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                fontSize: '10px',
                                fontWeight: '900',
                                padding: 0
                            }}
                        >
                            ✕
                        </button>
                    )}
                    <span style={{ display: 'flex', alignItems: 'center', gap: '3px', opacity: 0.65 }}>
                        <Search size={12} />
                        <span style={{ fontSize: '8px' }}>▼</span>
                    </span>
                </span>
            </div>

            {isOpen && (
                <div style={{
                    position: 'absolute', top: '100%', left: 0, minWidth: '280px', zIndex: 999999,
                    background: '#0d1829', border: '1px solid #38bdf8', borderRadius: '8px',
                    boxShadow: '0 12px 30px rgba(0,0,0,0.85)', marginTop: '4px', maxHeight: '270px',
                    display: 'flex', flexDirection: 'column', overflow: 'hidden'
                }}>
                    <div style={{ padding: '6px', background: '#09111e', borderBottom: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Search size={13} color="#38bdf8" />
                        <input
                            type="text"
                            autoFocus
                            placeholder="Search car number or model (e.g. 9836, Crysta)..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            style={{ width: '100%', background: 'transparent', border: 'none', color: 'white', fontSize: '11.5px', outline: 'none' }}
                        />
                        {search && (
                            <button type="button" onClick={(e) => { e.stopPropagation(); setSearch(''); }} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', fontSize: '11px' }}>✕</button>
                        )}
                    </div>
                    <div style={{ overflowY: 'auto', flex: 1, padding: '4px' }}>
                        {isSelected && onClearVehicle && (
                            <div
                                onClick={() => { onClearVehicle(); setIsOpen(false); }}
                                style={{
                                    padding: '6px 10px',
                                    marginBottom: '4px',
                                    border: '1px solid rgba(239, 68, 68, 0.35)',
                                    background: 'rgba(239, 68, 68, 0.14)',
                                    cursor: 'pointer',
                                    color: '#fca5a5',
                                    fontSize: '11.5px',
                                    fontWeight: '800',
                                    textAlign: 'center',
                                    borderRadius: '6px'
                                }}
                            >
                                🚫 Remove / Clear Vehicle
                            </div>
                        )}
                        {/* Outside Car Option on Top */}
                        <div
                            onClick={() => { onSelectCustom(); setIsOpen(false); }}
                            style={{
                                padding: '8px 10px',
                                marginBottom: '4px',
                                border: '1px solid rgba(245, 158, 11, 0.4)',
                                background: 'rgba(245, 158, 11, 0.12)',
                                cursor: 'pointer',
                                color: '#fbbf24',
                                fontSize: '12px',
                                fontWeight: '900',
                                textAlign: 'center',
                                borderRadius: '6px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '6px'
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(245, 158, 11, 0.25)'}
                            onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(245, 158, 11, 0.12)'}
                        >
                            <span>🏢 + Other / Outsourced Vehicle (Custom)</span>
                        </div>

                        {filteredOutside.length > 0 && (
                            <div style={{ marginBottom: '6px' }}>
                                <div style={{ fontSize: '9.5px', color: '#c084fc', fontWeight: '800', textTransform: 'uppercase', padding: '3px 8px', letterSpacing: '0.4px' }}>
                                    Market / Outside Cars ({filteredOutside.length})
                                </div>
                                {filteredOutside.map(veh => (
                                    <div
                                        key={veh._id || veh.carNumber}
                                        onClick={() => {
                                            onSelectVehicle({
                                                _id: 'custom',
                                                carNumber: veh.carNumber || veh.plateNumber,
                                                carType: veh.carType || veh.model,
                                                isOutsideCar: true,
                                                ownerName: veh.ownerName || veh.vendorName,
                                                buyAmount: veh.buyAmount || veh.dailyRate || veh.payout || '',
                                                driverName: veh.driverName || veh.driver?.name,
                                                driverPhone: veh.driverPhone || veh.driver?.mobile
                                            });
                                            setIsOpen(false);
                                        }}
                                        style={{ padding: '6px 8px', borderRadius: '5px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                                        onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(192, 132, 252, 0.2)'}
                                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                                    >
                                        <div>
                                            <span style={{ fontWeight: '800', color: '#c084fc', fontSize: '12px' }}>🏢 {veh.carNumber || veh.plateNumber}</span>
                                            <span style={{ fontSize: '10.5px', color: 'rgba(255,255,255,0.6)', marginLeft: '6px' }}>{veh.ownerName || veh.vendorName}</span>
                                        </div>
                                        <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.45)' }}>{veh.carType || veh.model}</span>
                                    </div>
                                ))}
                            </div>
                        )}

                        {filteredCompany.length > 0 && (
                            <div>
                                <div style={{ fontSize: '9.5px', color: '#94a3b8', fontWeight: '800', textTransform: 'uppercase', padding: '3px 8px', letterSpacing: '0.4px' }}>
                                    Company Fleet ({filteredCompany.length})
                                </div>
                                {filteredCompany.map(veh => {
                                    const conflict = getVehicleConflict ? getVehicleConflict(veh.carNumber || veh._id, day.date) : null;
                                    return (
                                        <div
                                            key={veh._id}
                                            onClick={() => { onSelectVehicle(veh, conflict); setIsOpen(false); }}
                                            style={{
                                                padding: '6px 8px', borderRadius: '5px', cursor: 'pointer',
                                                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                                background: day.vehicleId === veh._id ? 'rgba(56, 189, 248, 0.15)' : (conflict ? 'rgba(234, 179, 8, 0.08)' : 'transparent')
                                            }}
                                            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(56, 189, 248, 0.2)'}
                                            onMouseLeave={(e) => e.currentTarget.style.background = day.vehicleId === veh._id ? 'rgba(56, 189, 248, 0.15)' : (conflict ? 'rgba(234, 179, 8, 0.08)' : 'transparent')}
                                        >
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                <span style={{ fontWeight: '800', color: '#38bdf8', fontSize: '12px' }}>🚗 {veh.carNumber}</span>
                                                {conflict && (
                                                    <span style={{
                                                        fontSize: '8.5px',
                                                        fontWeight: '900',
                                                        color: '#facc15',
                                                        background: 'rgba(234, 179, 8, 0.2)',
                                                        border: '1px solid rgba(234, 179, 8, 0.45)',
                                                        padding: '1px 5px',
                                                        borderRadius: '4px'
                                                    }} title={'Assigned to ' + (conflict.clientName || 'Another Guest') + ' on this date'}>
                                                        ⚠️ Busy
                                                    </span>
                                                )}
                                            </div>
                                            <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.55)' }}>{veh.carType || veh.model || 'Cab'}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {filteredCompany.length === 0 && filteredOutside.length === 0 && (
                            <div style={{ padding: '12px', textAlign: 'center', color: 'rgba(255,255,255,0.4)', fontSize: '11px' }}>No vehicles found for "{search}"</div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export default function AssignDriverModal({ isOpen, onClose, booking, onSaved, companyId }) {
    const [driversList, setDriversList] = useState([]);
    const [vehiclesList, setVehiclesList] = useState([]);
    const [outsideVehiclesList, setOutsideVehiclesList] = useState([]);
    const [assignItinerary, setAssignItinerary] = useState([]);
    const [companyDrsDuties, setCompanyDrsDuties] = useState([]);
    const [conflictWarning, setConflictWarning] = useState(null);
    const [copySuccessMsg, setCopySuccessMsg] = useState('');
    const [savingAssignment, setSavingAssignment] = useState(false);
    const [selectedIndices, setSelectedIndices] = useState([]);
    const [lastEditedRowIdx, setLastEditedRowIdx] = useState(null);
    const [bulkAmountInput, setBulkAmountInput] = useState('');
    const [viewingDutySlip, setViewingDutySlip] = useState(null);

    useEffect(() => {
        if (isOpen && booking) {
            loadFleetAndInit();
        }
    }, [isOpen, booking]);

    const loadFleetAndInit = async () => {
        try {
            const compId = companyId || (typeof booking?.company === 'object' ? booking?.company?._id : booking?.company);
            let dList = [];
            let vList = [];
            let outVList = [];
            let freshBooking = booking;

            const bookingPromise = (booking?._id && (!Array.isArray(booking.drsDuties) || booking.drsDuties.length === 0 || typeof booking.drsDuties[0] !== 'object'))
                ? axios.get(`/api/bookings/single/${booking._id}`).catch(() => null)
                : Promise.resolve(null);

            if (compId) {
                const [dRes, vRes, outVRes, bRes] = await Promise.all([
                    axios.get(`/api/admin/drivers/${compId}?usePagination=false&status=active`).catch(() => ({ data: [] })),
                    axios.get(`/api/admin/vehicles/${compId}?usePagination=false`).catch(() => ({ data: [] })),
                    axios.get(`/api/admin/vehicles/${compId}?usePagination=false&type=outside&includeBlocked=true`).catch(() => ({ data: [] })),
                    bookingPromise
                ]);
                dList = Array.isArray(dRes.data) ? dRes.data : (dRes.data?.drivers || []);
                vList = Array.isArray(vRes.data) ? vRes.data : (vRes.data?.vehicles || []);
                outVList = Array.isArray(outVRes.data) ? outVRes.data : (outVRes.data?.vehicles || []);
                if (bRes && bRes.data) {
                    freshBooking = bRes.data;
                }
                setDriversList(dList);
                setVehiclesList(vList);
                setOutsideVehiclesList(outVList);

                // Fetch company DRS duties to check master calendar conflicts across trip dates
                try {
                    const rawFrom = booking?.travelStartDate || booking?.dates?.from || booking?.startDate || (Array.isArray(booking?.itinerary) && booking.itinerary[0]?.date) || (freshBooking?.travelStartDate || freshBooking?.itinerary?.[0]?.date);
                    const rawTo = booking?.travelEndDate || booking?.dates?.to || booking?.endDate || (Array.isArray(booking?.itinerary) && booking.itinerary[booking.itinerary.length - 1]?.date) || (freshBooking?.travelEndDate || freshBooking?.itinerary?.[freshBooking?.itinerary?.length - 1]?.date) || rawFrom;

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
                    const dateQuery = (fromStr && toStr) ? `from=${fromStr}&to=${toStr}` : 'view=all';
                    const drsRes = await axios.get(`/api/drs/${compId}?${dateQuery}`);
                    const list = Array.isArray(drsRes.data) ? drsRes.data : (drsRes.data?.data || []);
                    setCompanyDrsDuties(list);
                } catch (dErr) {
                    console.warn('[AssignDriverModal] Failed to fetch DRS duties for conflict check:', dErr);
                }
            }
            initAssignmentItinerary(vList, dList, freshBooking);
        } catch (err) {
            console.error('Error fetching fleet data for driver assignment:', err);
            initAssignmentItinerary([], [], booking);
        }
    };

    const formatTripDate = (dateVal) => {
        if (!dateVal) return '';
        try {
            const d = new Date(dateVal);
            if (isNaN(d.getTime())) return String(dateVal);
            return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
        } catch {
            return String(dateVal);
        }
    };

    const showTemporaryCopyBanner = (msg) => {
        setCopySuccessMsg(msg);
        setTimeout(() => setCopySuccessMsg(''), 3500);
    };

    const uniqueVendorsList = useMemo(() => {
        const set = new Set();
        (outsideVehiclesList || []).forEach(v => {
            if (v.ownerName?.trim()) set.add(v.ownerName.trim());
            if (v.vendorName?.trim()) set.add(v.vendorName.trim());
        });
        (vehiclesList || []).forEach(v => {
            if (v.ownerName?.trim()) set.add(v.ownerName.trim());
        });
        (assignItinerary || []).forEach(day => {
            if (day.ownerName?.trim()) set.add(day.ownerName.trim());
        });
        return Array.from(set).sort();
    }, [outsideVehiclesList, vehiclesList, assignItinerary]);

    const findMatchingOutsideVendor = (inputPlate) => {
        if (!inputPlate) return null;
        const clean = String(inputPlate).split('#')[0].replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
        if (!clean || clean.length < 4) return null;

        const isRealVendor = (name) => {
            const s = String(name || '').trim();
            return Boolean(s && !/^(outside\s*vendor|outside|other)$/i.test(s));
        };

        const candidates = [];
        (outsideVehiclesList || []).forEach(v => {
            const vPlate = String(v.carNumber || v.plateNumber || '').split('#')[0].replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
            const owner = String(v.ownerName || v.vendorName || '').trim();
            if (vPlate === clean && isRealVendor(owner)) {
                candidates.push({
                    ownerName: owner,
                    driverName: v.driverName || v.driver?.name || '',
                    driverPhone: v.driverPhone || v.driver?.mobile || '',
                    vehicleType: v.carType || v.model || '',
                    _ts: new Date(v.createdAt || v.updatedAt || 0).getTime() || 0
                });
            }
        });

        (vehiclesList || []).forEach(v => {
            if (!v.ownerName) return;
            const vPlate = String(v.carNumber || v.plateNumber || '').split('#')[0].replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
            const owner = String(v.ownerName || '').trim();
            if (vPlate === clean && isRealVendor(owner)) {
                candidates.push({
                    ownerName: owner,
                    driverName: v.driverName || '',
                    driverPhone: v.driverPhone || '',
                    vehicleType: v.carType || v.model || '',
                    _ts: new Date(v.updatedAt || v.createdAt || 0).getTime() || 0
                });
            }
        });

        if (candidates.length === 0) return null;
        candidates.sort((a, b) => b._ts - a._ts);
        return candidates[0];
    };

    const initAssignmentItinerary = (currentVehicles = vehiclesList, currentDrivers = driversList, activeBooking = booking) => {
        const bkg = activeBooking || booking;
        if (!bkg) return;

        const toAssignDateStr = (val) => {
            if (!val) return '';
            return toISTDateString(val) || (typeof val === 'string' && val.length >= 10 ? val.slice(0, 10) : '');
        };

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

        // STRICT FIX: Tour days count is strictly defined by effectiveActiveDates (real booking dates)
        const tourDates = effectiveActiveDates.length > 0 ? effectiveActiveDates : (existingItin.map(it => toAssignDateStr(it.date)).filter(Boolean));
        const finalDates = tourDates.length > 0 ? tourDates : [allCalendarDates[0] || toAssignDateStr(new Date())];
        const finalDatesSet = new Set(finalDates);
        const bkgCarsCount = Math.max(1, Number(bkg.numberOfCars) || 1);

        finalDates.forEach((defaultDateStr, dIdx) => {
            const dayNo = dIdx + 1;

            // Find all DRS duties for this exact date
            const drsForThisDate = existingDrs.filter(dr => {
                if (usedDrsIds.has(String(dr._id))) return false;
                const dDateStr = toAssignDateStr(dr.date);
                return dDateStr && dDateStr === defaultDateStr;
            }).sort((a, b) => (Number(a.carIndex) || 1) - (Number(b.carIndex) || 1));

            // Find all itinerary items for this exact date first; fall back to dayNo only for undated/unmatched items
            const itinByDate = existingItin.filter(it => toAssignDateStr(it.date) === defaultDateStr);
            const itinForThisDate = itinByDate.length > 0
                ? itinByDate
                : existingItin.filter(it => {
                    const itDateStr = toAssignDateStr(it.date);
                    return (!itDateStr || !finalDatesSet.has(itDateStr)) && Number(it.dayNo) === dayNo;
                });

            // Per-date car count:
            // - If DRS duties already exist for this date, use their exact count (never inflate from peak day's numberOfCars).
            // - If DRS duties exist elsewhere on the booking (so per-day customization is active), unconfigured dates default to dayItinCars or 1.
            // - Only fall back to global bkgCarsCount when no DRS duties exist on the booking yet.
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

                // STRICT: Car 2, Car 3... should NEVER fall back to itinForThisDate[0] which causes copying Car 1's vehicle/driver!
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
                    drsItem?.driverMobile ||
                    itinItem.driverPhone ||
                    itinItem.driver?.mobile ||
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
                let effectiveVehType = booking.vehicleType || 'Innova Crysta';
                let ownerNameVal = '';
                let buyAmtVal = '';

                if (isOutside) {
                    effectiveVehId = 'custom';
                    const rawPlate = drsItem?.customCarNumber || itinItem.vehicleNumber || '';
                    effectiveVehNum = (rawPlate === 'OUTSIDE-CAR') ? '' : rawPlate;
                    effectiveVehType = drsItem?.carType || itinItem.vehicleType || booking.vehicleType || 'Innova Crysta';
                    ownerNameVal = drsItem?.vendorName || itinItem.ownerName || itinItem.vendorName || '';
                    if (ownerNameVal === 'Outside Vendor') ownerNameVal = '';
                    buyAmtVal = (drsItem?.vendorPayout !== undefined && drsItem.vendorPayout !== 0) ? drsItem.vendorPayout : (itinItem.buyAmount || '');
                } else {
                    rawVehId = (drsItem && (drsItem.vehicle?._id || drsItem.vehicle)) || itinItem.vehicleId || itinItem.vehicle?._id || itinItem.vehicle || '';
                    vehNum = drsItem?.vehicle?.carNumber || drsItem?.customCarNumber || itinItem.vehicleNumber || itinItem.vehicle?.carNumber || itinItem.customCarNumber || '';
                    const matchedCompCar = matchFleetVehicle(rawVehId, vehNum, currentVehicles);
                    effectiveVehId = matchedCompCar ? String(matchedCompCar._id) : (rawVehId ? String(rawVehId) : '');
                    effectiveVehNum = matchedCompCar ? matchedCompCar.carNumber : vehNum;
                    effectiveVehType = matchedCompCar ? (matchedCompCar.carType || matchedCompCar.model || booking.vehicleType || 'Innova Crysta') : (drsItem?.carType || itinItem.vehicleType || booking.vehicleType || 'Innova Crysta');
                }

                const timeVal = drsItem?.pickupTime || drsItem?.time || itinItem.time || (itinForThisDate[0]?.time) || (dayNo === 1 ? '09:00 AM' : '10:00 AM');
                const isApgVal = drsItem?.isApg !== undefined ? Boolean(drsItem.isApg) : Boolean(itinItem.isApg || (cIdx > 0 && itinForThisDate[0]?.isApg) || timeVal === 'APG');
                const pickupVal = drsItem?.pickupPoint || drsItem?.hotel || drsItem?.hotelName || itinItem.pickupPoint || itinForThisDate[0]?.pickupPoint || booking.pickupLocation || '';
                const dutyVal =
                    drsItem?.duty ||
                    drsItem?.sightseeing ||
                    drsItem?.route ||
                    itinItem.duty ||
                    itinItem.description ||
                    itinForThisDate[0]?.duty ||
                    itinForThisDate[0]?.description ||
                    (booking.tripDetails && finalDates.length === 1 ? booking.tripDetails : '') ||
                    '';

                const dayRate = Number(itinItem.rate || itinForThisDate[0]?.rate) || 0;
                const dayTotalAmt = Number(itinItem.amount || itinForThisDate[0]?.amount) || 0;
                const dayCars = Math.max(1, Number(itinItem.quantity || itinItem.vehicleCount || itinForThisDate[0]?.quantity || itinForThisDate[0]?.vehicleCount) || carsCountForDate);
                const perCarRate = dayRate > 0 ? dayRate : (dayTotalAmt > 0 ? Math.round(dayTotalAmt / dayCars) : 0);

                let amtVal = '';
                if (drsItem?.revenue !== undefined && Number(drsItem.revenue) > 0) {
                    const existingRev = Number(drsItem.revenue);
                    // Only normalize when a single existing duty still holds the multi-car day total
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
                    stayType: (drsItem?.stayType || itinItem?.stayType || itinForThisDate[0]?.stayType) ? (drsItem?.stayType || itinItem?.stayType || itinForThisDate[0]?.stayType) : (String(dutyVal || '').toLowerCase().includes('local') || String(dutyVal || '').toLowerCase().includes('city') || String(dutyVal || '').toLowerCase().includes('airport') || finalDates.length === 1 ? 'Local' : 'Same Day Return')
                });
            }
        });

        setAssignItinerary(days);
        setSelectedIndices([]);
        setLastEditedRowIdx(null);
        setBulkAmountInput('');
    };

    const toggleRowSelect = (idx) => {
        setSelectedIndices(prev => (prev.includes(idx) ? prev.filter(i => i !== idx) : [...prev, idx].sort((a, b) => a - b)));
    };

    const toggleSelectAll = () => {
        if (selectedIndices.length === assignItinerary.length) {
            setSelectedIndices([]);
        } else {
            setSelectedIndices(assignItinerary.map((_, i) => i));
        }
    };

    const handleClearDayDriver = (dayIdx) => {
        setLastEditedRowIdx(dayIdx);
        setAssignItinerary(prev => prev.map((day, idx) => (idx !== dayIdx ? day : {
            ...day,
            driverId: '',
            driverName: '',
            driverPhone: ''
        })));
    };

    const handleClearDayVehicle = (dayIdx) => {
        setLastEditedRowIdx(dayIdx);
        setAssignItinerary(prev => prev.map((day, idx) => (idx !== dayIdx ? day : {
            ...day,
            vehicleId: '',
            vehicleNumber: '',
            isOutsideCar: false,
            ownerName: '',
            buyAmount: ''
        })));
    };

    const handleClearDayDriverAndVehicle = (dayIdx) => {
        setLastEditedRowIdx(dayIdx);
        setAssignItinerary(prev => prev.map((day, idx) => (idx !== dayIdx ? day : {
            ...day,
            driverId: '',
            driverName: '',
            driverPhone: '',
            vehicleId: '',
            vehicleNumber: '',
            isOutsideCar: false,
            ownerName: '',
            buyAmount: ''
        })));
        showTemporaryCopyBanner(`Removed Driver & Vehicle from Row ${dayIdx + 1}`);
    };

    const handleClearSelectedDriversAndCars = () => {
        if (selectedIndices.length === 0) return;
        const targetSet = new Set(selectedIndices);
        setAssignItinerary(prev => prev.map((day, idx) => (targetSet.has(idx) ? {
            ...day,
            driverId: '',
            driverName: '',
            driverPhone: '',
            vehicleId: '',
            vehicleNumber: '',
            isOutsideCar: false,
            ownerName: '',
            buyAmount: ''
        } : day)));
        showTemporaryCopyBanner(`Removed Driver & Vehicle from ${selectedIndices.length} selected row(s)!`);
    };

    const handleCopyRowToSelected = (sourceIdx, mode = 'cab_only') => {
        if (sourceIdx === null || sourceIdx === undefined || !assignItinerary[sourceIdx]) return;
        if (selectedIndices.length === 0) {
            alert('Please check at least 1 target row to copy into.');
            return;
        }
        const targets = selectedIndices.filter(i => i !== sourceIdx);
        if (targets.length === 0) {
            alert('Please check the other target rows where you want to copy this entry.');
            return;
        }
        const src = assignItinerary[sourceIdx];
        const targetSet = new Set(targets);

        const nextList = assignItinerary.map((day, idx) => {
            if (!targetSet.has(idx)) return day;
            if (mode === 'full') {
                return {
                    ...day,
                    driverId: src.driverId || '',
                    driverName: src.driverName || '',
                    driverPhone: src.driverPhone || '',
                    vehicleType: src.vehicleType || day.vehicleType,
                    vehicleId: src.vehicleId || '',
                    vehicleNumber: src.vehicleNumber || '',
                    isOutsideCar: Boolean(src.isOutsideCar),
                    ownerName: src.ownerName || '',
                    buyAmount: src.buyAmount || '',
                    time: src.time || day.time,
                    isApg: Boolean(src.isApg),
                    stayType: src.stayType || day.stayType,
                    duty: src.duty !== undefined && src.duty !== '' ? src.duty : day.duty,
                    pickupPoint: src.pickupPoint || day.pickupPoint,
                    amount: (src.amount !== undefined && src.amount !== '' && Number(src.amount) > 0) ? src.amount : day.amount
                };
            }
            return {
                ...day,
                driverId: src.driverId || '',
                driverName: src.driverName || '',
                driverPhone: src.driverPhone || '',
                vehicleType: src.vehicleType || day.vehicleType,
                vehicleId: src.vehicleId || '',
                vehicleNumber: src.vehicleNumber || '',
                isOutsideCar: Boolean(src.isOutsideCar),
                ownerName: src.ownerName || '',
                buyAmount: src.buyAmount || ''
            };
        });

        setAssignItinerary(nextList);
        showTemporaryCopyBanner(
            mode === 'full'
                ? `Copied full entry (Driver, Vehicle, Tour & Amount) from Day ${src.dayNo || (sourceIdx + 1)} to ${targets.length} selected row(s)!`
                : `Copied Driver & Vehicle from Day ${src.dayNo || (sourceIdx + 1)} to ${targets.length} selected row(s)!`
        );

        const conflictsFound = [];
        nextList.forEach((row, idx) => {
            if (targetSet.has(idx) && row.vehicleNumber) {
                const conf = getVehicleConflict(row.vehicleNumber, row.date);
                if (conf) {
                    conflictsFound.push({ date: row.date, carNumber: row.vehicleNumber, clientName: conf.clientName, duty: conf.duty, bookingId: conf.bookingId });
                }
            }
        });
        if (conflictsFound.length > 0) {
            const c0 = conflictsFound[0];
            setConflictWarning({
                carNumber: c0.carNumber,
                date: c0.date,
                message: `Cab ${c0.carNumber} is already assigned on ${formatTripDate(c0.date)} to ${c0.clientName || 'Another Guest'} (${conflictsFound.length} conflict${conflictsFound.length > 1 ? 's' : ''} detected on Master Calendar).`
            });
        }
    };

    const handleApplyBulkAmountToSelected = (amtVal) => {
        if (selectedIndices.length === 0) return;
        const num = Number(amtVal);
        if (!Number.isFinite(num) || num <= 0) {
            alert('Please enter a valid Amount (> 0) to apply.');
            return;
        }
        const targetSet = new Set(selectedIndices);
        setAssignItinerary(prev => prev.map((day, idx) => (targetSet.has(idx) ? { ...day, amount: num } : day)));
        showTemporaryCopyBanner(`Applied ₹${num.toLocaleString('en-IN')} to ${selectedIndices.length} selected row(s)!`);
    };

    const handleUpdateDayDriver = (dayIdx, driverVal) => {
        setLastEditedRowIdx(dayIdx);
        const allDrivers = driversList || [];
        let drvId = '';
        let drvName = '';
        let drvPhone = '';
        let vehNum = '';
        let vehId = '';

        if (driverVal && driverVal !== '__custom__') {
            const found = allDrivers.find(d => String(d._id) === String(driverVal));
            if (found) {
                drvId = found._id;
                drvName = found.name;
                drvPhone = found.mobile || found.phone || '';
                if (found.vehicleNumber || found.vehicle?.carNumber) {
                    vehNum = found.vehicleNumber || found.vehicle?.carNumber;
                    vehId = found.vehicleId || found.vehicle?._id || '';
                }
            }
        } else if (driverVal === '__custom__') {
            drvId = 'custom';
        }

        setAssignItinerary(prev => prev.map((day, idx) => {
            if (idx !== dayIdx) return day;
            return {
                ...day,
                driverId: drvId,
                driverName: drvName || (drvId === 'custom' ? day.driverName : ''),
                driverPhone: drvPhone || (drvId === 'custom' ? day.driverPhone : ''),
                vehicleNumber: vehNum || day.vehicleNumber,
                vehicleId: vehId || day.vehicleId
            };
        }));
    };

    const handleUpdateDayVehicleSelect = (dayIdx, vehVal) => {
        setLastEditedRowIdx(dayIdx);
        const companyVehicles = (vehiclesList || []).filter(v => !v.isOutsideCar);
        let vId = '';
        let vNum = '';
        let vType = '';

        if (vehVal && vehVal !== '__custom__') {
            const found = companyVehicles.find(v => String(v._id) === String(vehVal));
            if (found) {
                vId = found._id;
                vNum = found.carNumber;
                vType = found.carType || found.model || '';
            }
        } else if (vehVal === '__custom__') {
            vId = 'custom';
        }

        setAssignItinerary(prev => prev.map((day, idx) => {
            if (idx !== dayIdx) return day;
            const isCustom = vId === 'custom';
            return {
                ...day,
                vehicleId: vId,
                vehicleNumber: isCustom ? (day.isOutsideCar && day.vehicleNumber !== 'OUTSIDE-CAR' ? day.vehicleNumber : '') : vNum,
                vehicleType: vType || day.vehicleType,
                isOutsideCar: isCustom,
                ownerName: isCustom ? (day.isOutsideCar && day.ownerName !== 'Outside Vendor' ? day.ownerName : '') : '',
                buyAmount: isCustom ? day.buyAmount : ''
            };
        }));
    };

    const handleAddCarForDate = (idx) => {
        const target = assignItinerary[idx];
        if (!target) return;
        const newRow = {
            dayNo: target.dayNo,
            date: target.date,
            time: target.time || '09:00 AM',
            isApg: Boolean(target.isApg),
            pickupPoint: target.pickupPoint || '',
            duty: target.duty || '',
            vehicleType: target.vehicleType || booking.vehicleType || 'Innova Crysta',
            driverId: '',
            driverName: '',
            driverPhone: '',
            vehicleId: '',
            vehicleNumber: '',
            isOutsideCar: false,
            ownerName: '',
            buyAmount: '',
            amount: '',
            km: target.km || 0,
            isAdditionalCar: true,
            stayType: target.stayType || 'Same Day Return'
        };
        setAssignItinerary(prev => {
            const next = [...prev];
            next.splice(idx + 1, 0, newRow);
            return next;
        });
        setSelectedIndices([]);
        setLastEditedRowIdx(null);
    };

    const handleRemoveCarRow = (idx) => {
        setAssignItinerary(prev => prev.filter((_, i) => i !== idx));
        setSelectedIndices([]);
        setLastEditedRowIdx(null);
    };

    const handleUpdateDayField = (dayIdx, field, val) => {
        setLastEditedRowIdx(dayIdx);
        setAssignItinerary(prev => prev.map((day, idx) => {
            if (idx !== dayIdx) return day;
            return {
                ...day,
                [field]: val
            };
        }));
    };

    // Helper to find existing duty conflict for a vehicle on a given date (from Master Calendar / DRS)
    const getVehicleConflict = (carNoOrId, targetDateStr) => {
        if (!carNoOrId || !targetDateStr || !companyDrsDuties || companyDrsDuties.length === 0) return null;
        
        const normTargetDate = (dStr) => {
            if (!dStr) return '';
            if (typeof dStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dStr.trim())) return dStr.trim();
            try {
                const d = new Date(dStr);
                if (isNaN(d.getTime())) return String(dStr).slice(0, 10);
                return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
            } catch {
                return String(dStr).slice(0, 10);
            }
        };

        const targetYMD = normTargetDate(targetDateStr);
        const normPlate = (p) => String(p || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
        const vehObj = (vehiclesList || []).find(v => String(v._id) === String(carNoOrId));
        const targetClean = normPlate(vehObj?.carNumber || carNoOrId);
        if (!targetClean) return null;

        // Find in DRS duties matching date & vehicle, excluding current booking
        const found = companyDrsDuties.find(d => {
            // Exclude current booking duties
            if (booking) {
                if (booking.clientCode && d.bookingId && String(d.bookingId).trim() === String(booking.clientCode).trim()) return false;
                if (booking._id && d.bookingRef) {
                    const bRefId = typeof d.bookingRef === 'object' ? d.bookingRef._id : d.bookingRef;
                    if (String(bRefId) === String(booking._id)) return false;
                }
            }
            // Check date match
            const dYMD = normTargetDate(d.date);
            if (dYMD !== targetYMD) return false;

            // Check vehicle match
            const dutyVehNo = normPlate(d.carNo || d.vehicleNumber || (d.vehicle && (d.vehicle.carNumber || d.vehicle.plateNumber)));
            const dutyVehId = d.vehicle && (d.vehicle._id || d.vehicle.id || (typeof d.vehicle === 'string' ? d.vehicle : ''));
            if (targetClean && dutyVehNo && targetClean === dutyVehNo) return true;
            if (d.vehicleNumber && targetClean && normPlate(d.vehicleNumber) === targetClean) return true;
            if (dutyVehId && String(dutyVehId) === String(carNoOrId)) return true;
            return false;
        });

        if (found) {
            return {
                carNumber: found.carNo || found.vehicleNumber || (found.vehicle && found.vehicle.carNumber) || targetClean,
                clientName: found.clientName || found.guestName || found.companyName || 'Another Guest',
                duty: found.duty || found.route || 'Duty',
                bookingId: found.bookingId || '',
                date: targetDateStr
            };
        }
        return null;
    };

    const triggerVehicleConflictWarning = (carNumber, dateStr, conf) => {
        const dateFormatted = formatTripDate(dateStr);
        setConflictWarning({
            carNumber,
            date: dateStr,
            message: `Cab ${carNumber} is already assigned on ${dateFormatted} to ${conf.clientName || 'Another Guest'} (${conf.duty}${conf.bookingId ? ' • #' + conf.bookingId : ''})! Please check Master Calendar.`
        });
    };

    // Automatically scan itinerary days whenever companyDrsDuties or assignItinerary updates
    useEffect(() => {
        if (!companyDrsDuties || companyDrsDuties.length === 0 || !assignItinerary || assignItinerary.length === 0) return;
        const conflictsFound = [];
        assignItinerary.forEach(row => {
            const carNo = row.vehicleNumber;
            if (carNo) {
                const conf = getVehicleConflict(carNo, row.date);
                if (conf) {
                    conflictsFound.push({
                        date: row.date,
                        carNumber: carNo,
                        clientName: conf.clientName,
                        duty: conf.duty,
                        bookingId: conf.bookingId
                    });
                }
            }
        });

        if (conflictsFound.length > 0) {
            const firstConf = conflictsFound[0];
            const dateFormatted = formatTripDate(firstConf.date);
            setConflictWarning({
                carNumber: firstConf.carNumber,
                date: firstConf.date,
                message: `Cab ${firstConf.carNumber} is already assigned on ${dateFormatted} to ${firstConf.clientName || 'Another Guest'} (${firstConf.duty}${firstConf.bookingId ? ' • #' + firstConf.bookingId : ''})! (${conflictsFound.length} conflict${conflictsFound.length > 1 ? 's' : ''} detected on Master Calendar).`
            });
        }
    }, [companyDrsDuties, assignItinerary]);

    const handleCopyDayToAll = (sourceIdx = 0, mode = 'all') => {
        const src = assignItinerary[sourceIdx];
        if (!src) return;

        const srcKey = src.date ? String(src.date).slice(0, 10) : `day_${src.dayNo}`;
        const sourceCars = assignItinerary.filter(row => {
            const k = row.date ? String(row.date).slice(0, 10) : `day_${row.dayNo}`;
            return k === srcKey;
        });

        if (sourceCars.length === 0) return;

        const distinctDaysMap = new Map();
        assignItinerary.forEach(row => {
            const k = row.date ? String(row.date).slice(0, 10) : `day_${row.dayNo}`;
            if (!distinctDaysMap.has(k)) {
                distinctDaysMap.set(k, { key: k, dayNo: row.dayNo, date: row.date, rows: [] });
            }
            distinctDaysMap.get(k).rows.push(row);
        });

        const dayKeys = Array.from(distinctDaysMap.keys());
        const srcDayIndex = dayKeys.indexOf(srcKey);
        const newItinerary = [];

        dayKeys.forEach((k, dIdx) => {
            const dayData = distinctDaysMap.get(k);
            const isSourceDay = k === srcKey;
            const isBeforeSource = dIdx < srcDayIndex;

            if (isSourceDay || (mode === 'below' && isBeforeSource)) {
                dayData.rows.forEach(r => newItinerary.push(r));
                return;
            }

            // Target day: replicate exact multi-car structure of sourceCars, BUT ONLY COPY DRIVER & VEHICLE!
            sourceCars.forEach((srcCar, cIdx) => {
                const existingCar = dayData.rows[cIdx] || dayData.rows[0] || {};
                newItinerary.push({
                    dayNo: dayData.dayNo,
                    date: dayData.date,
                    // Strictly PRESERVE target day's own time & APG - NEVER copy from Day 1 / srcCar!
                    time: existingCar.time !== undefined && existingCar.time !== '' ? existingCar.time : (existingCar.isApg ? 'APG' : (dayData.dayNo === 1 ? '09:00 AM' : '10:00 AM')),
                    isApg: existingCar.isApg !== undefined ? existingCar.isApg : false,
                    // Strictly PRESERVE target day's own pickupPoint & duty - NEVER copy from Day 1 / srcCar!
                    pickupPoint: existingCar.pickupPoint || '',
                    duty: existingCar.duty || '',
                    // ONLY copy Driver & Vehicle / Cab details:
                    vehicleType: srcCar.vehicleType || existingCar.vehicleType || 'Innova Crysta',
                    driverId: srcCar.driverId || '',
                    driverName: srcCar.driverName || '',
                    driverPhone: srcCar.driverPhone || '',
                    vehicleId: srcCar.vehicleId || '',
                    vehicleNumber: srcCar.vehicleNumber || '',
                    isOutsideCar: Boolean(srcCar.isOutsideCar),
                    ownerName: srcCar.ownerName || '',
                    buyAmount: srcCar.buyAmount || '',
                    // Strictly PRESERVE target day's own stayType & rate:
                    stayType: existingCar.stayType || 'Same Day Return',
                    amount: existingCar.amount !== undefined ? existingCar.amount : '',
                    km: existingCar.km || 0,
                    isAdditionalCar: cIdx > 0
                });
            });
        });

        setAssignItinerary(newItinerary);
        const carCountText = sourceCars.length > 1 ? `${sourceCars.length} Cabs & Drivers` : 'Driver & Vehicle';
        if (mode === 'all') {
            showTemporaryCopyBanner(`Copied ${carCountText} from Day ${src.dayNo || (srcDayIndex + 1)} across all ${dayKeys.length} days! (Tours & Rates preserved)`);
        } else {
            showTemporaryCopyBanner(`Copied ${carCountText} from Day ${src.dayNo || (srcDayIndex + 1)} to days below!`);
        }

        // Check for conflicts across copied days
        const conflictsFound = [];
        newItinerary.forEach(row => {
            const carNo = row.vehicleNumber;
            if (carNo) {
                const conf = getVehicleConflict(carNo, row.date);
                if (conf) {
                    conflictsFound.push({
                        date: row.date,
                        carNumber: carNo,
                        clientName: conf.clientName,
                        duty: conf.duty,
                        bookingId: conf.bookingId
                    });
                }
            }
        });

        if (conflictsFound.length > 0) {
            const firstConf = conflictsFound[0];
            const dateFormatted = formatTripDate(firstConf.date);
            setConflictWarning({
                carNumber: firstConf.carNumber,
                date: firstConf.date,
                message: `Vehicle assigned already, please check master calendar: Cab ${firstConf.carNumber} is already assigned on ${dateFormatted} to ${firstConf.clientName || 'Another Guest'} (${firstConf.bookingId ? '#' + firstConf.bookingId : ''})! (${conflictsFound.length} conflict${conflictsFound.length > 1 ? 's' : ''} detected on Master Calendar).`
            });
        }
    };

    const missingAmountRows = useMemo(() => {
        return (assignItinerary || [])
            .map((d, idx) => ({ idx, dayNo: d.dayNo || (idx + 1), date: d.date }))
            .filter((_, i) => !(Number(assignItinerary[i]?.amount) > 0));
    }, [assignItinerary]);

    const agreedBookingTotal = useMemo(() => {
        return Math.round(Number(booking?.totalAmount || booking?.packagePrice) || 0);
    }, [booking]);

    const assignedRowsTotal = useMemo(() => {
        return Math.round((assignItinerary || []).reduce((acc, d) => acc + (Number(d.amount) || 0), 0));
    }, [assignItinerary]);

    const amountDifference = agreedBookingTotal > 0 ? (assignedRowsTotal - agreedBookingTotal) : 0;
    const isTotalMismatch = agreedBookingTotal > 0 && amountDifference !== 0;

    const handleSaveDriverAssignments = async (e) => {
        if (e && e.preventDefault) e.preventDefault();
        if (missingAmountRows.length > 0) {
            const labels = missingAmountRows.slice(0, 6).map(r => `Day ${r.dayNo}`).join(', ');
            const extra = missingAmountRows.length > 6 ? ` (+${missingAmountRows.length - 6} more)` : '';
            alert(`Amount (₹) is required in all rows! ${missingAmountRows.length} row(s) missing Amount: ${labels}${extra}.\nPlease enter Amount (> 0) in every row before saving & syncing to DRS.`);
            return;
        }
        if (isTotalMismatch) {
            if (amountDifference > 0) {
                alert(
                    `Amount limit exceeded!\n\n` +
                    `Booking Agreed Total: ₹${agreedBookingTotal.toLocaleString('en-IN')}\n` +
                    `Entered Duty Total: ₹${assignedRowsTotal.toLocaleString('en-IN')} (₹${amountDifference.toLocaleString('en-IN')} over limit)\n\n` +
                    `Assigned total cannot exceed Booking Total (₹${agreedBookingTotal.toLocaleString('en-IN')}). To increase the package price, update the Lead/Booking total first.`
                );
            } else {
                alert(
                    `Total amount mismatch!\n\n` +
                    `Booking Agreed Total: ₹${agreedBookingTotal.toLocaleString('en-IN')}\n` +
                    `Entered Duty Total: ₹${assignedRowsTotal.toLocaleString('en-IN')} (₹${Math.abs(amountDifference).toLocaleString('en-IN')} short)\n\n` +
                    `All assigned rows must match the exact Booking Total of ₹${agreedBookingTotal.toLocaleString('en-IN')}.`
                );
            }
            return;
        }
        try {
            setSavingAssignment(true);
            const distinctDates = [];
            assignItinerary.forEach(d => {
                const dStr = d.date ? String(d.date).slice(0, 10) : '';
                if (dStr && !distinctDates.includes(dStr)) {
                    distinctDates.push(dStr);
                }
            });

            const companyVehicles = (vehiclesList || []).filter(v => !v.isOutsideCar);
            const carCounterByDate = {};
            const normalizedItinerary = assignItinerary.map((d, idx) => {
                const dStr = d.date ? String(d.date).slice(0, 10) : '';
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
                    buyAmount: isOutside ? (d.buyAmount || '') : '',
                    stayType: d.stayType || 'Same Day Return'
                };
            });

            if (booking._id && !String(booking._id).startsWith('bkg-mock')) {
                await axios.post(`/api/bookings/${booking._id}/assign-drivers`, {
                    itinerary: normalizedItinerary,
                    enforceBookingTotal: agreedBookingTotal > 0
                });
            }
            alert('Drivers, Vehicles & Duty Schedule saved and synced to Live DRS!');
            onSaved && onSaved();
            onClose();
        } catch (err) {
            console.error('Error saving driver assignments:', err);
            alert(err.response?.data?.message || 'Failed to save driver assignments');
        } finally {
            setSavingAssignment(false);
        }
    };

    if (!isOpen || !booking) return null;

    const bkgCode = booking.bookingCode || booking.bookingId || booking.rawBookingId;
    const clientName = booking.clientName || booking.guestName || 'Valued Guest';
    const effectiveBulkSourceIdx = (lastEditedRowIdx !== null && assignItinerary[lastEditedRowIdx])
        ? lastEditedRowIdx
        : Math.max(0, assignItinerary.findIndex(d => d.driverName || d.vehicleNumber));
    const effectiveBulkSourceDay = assignItinerary[effectiveBulkSourceIdx];

    return (
        <div style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 6, 23, 0.85)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 999999,
            padding: '16px'
        }}>
            <motion.div
                initial={{ y: 15, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 15, opacity: 0 }}
                style={{
                    width: '100%',
                    maxWidth: '1180px',
                    maxHeight: '90vh',
                    display: 'flex',
                    flexDirection: 'column',
                    background: '#0b1325',
                    border: '1px solid rgba(56, 189, 248, 0.3)',
                    borderRadius: '16px',
                    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.85)',
                    overflow: 'hidden'
                }}
            >
                {/* Header */}
                <div style={{
                    padding: '16px 22px',
                    background: '#0f172a',
                    borderBottom: '1px solid rgba(255,255,255,0.08)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '12px'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{
                            width: '38px',
                            height: '38px',
                            borderRadius: '10px',
                            background: 'rgba(56, 189, 248, 0.15)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#38bdf8'
                        }}>
                            <Car size={20} />
                        </div>
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                <h2 style={{ color: 'white', margin: 0, fontSize: '17px', fontWeight: '800' }}>
                                    Assign Drivers & Vehicles
                                </h2>
                                {Array.isArray(booking.drsDuties) && booking.drsDuties.length > 0 ? (
                                    <span style={{
                                        background: 'rgba(16, 185, 129, 0.18)',
                                        color: '#34d399',
                                        border: '1px solid rgba(16, 185, 129, 0.4)',
                                        padding: '2px 9px',
                                        borderRadius: '12px',
                                        fontSize: '10px',
                                        fontWeight: '800'
                                    }}>
                                        ● Live in DRS
                                    </span>
                                ) : (
                                    <span style={{
                                        background: 'rgba(245, 158, 11, 0.15)',
                                        color: '#fbbf24',
                                        border: '1px solid rgba(245, 158, 11, 0.35)',
                                        padding: '2px 9px',
                                        borderRadius: '12px',
                                        fontSize: '10px',
                                        fontWeight: '800'
                                    }}>
                                        Pending DRS Push
                                    </span>
                                )}
                            </div>
                            <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.65)', marginTop: '2px' }}>
                                Booking: <strong style={{ color: '#38bdf8' }}>{bkgCode}</strong> • Guest: <strong style={{ color: 'white' }}>{clientName}</strong> • Dates: <strong style={{ color: '#fbbf24' }}>{formatTripDate(booking.travelStartDate || assignItinerary[0]?.date)} to {formatTripDate(booking.travelEndDate || assignItinerary[assignItinerary.length - 1]?.date)} ({Array.from(new Set(assignItinerary.map(d => d.date ? String(d.date).slice(0, 10) : '').filter(Boolean))).length || 1} Days)</strong> • Cab: <strong style={{ color: 'white' }}>{booking.vehicleType || 'Car'}</strong>
                            </div>
                        </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        {assignItinerary.length > 1 && (
                            <button
                                type="button"
                                onClick={() => handleCopyDayToAll(0, 'all')}
                                style={{
                                    padding: '8px 14px',
                                    background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                                    color: '#090d16',
                                    border: 'none',
                                    borderRadius: '8px',
                                    fontWeight: '900',
                                    fontSize: '12px',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    boxShadow: '0 4px 12px rgba(245, 158, 11, 0.3)'
                                }}
                                title="Fill Day 1 and click here to copy same Driver & Vehicle across all days (Tours & Rates stay individual)"
                            >
                                📋 Copy Driver & Cab to All {assignItinerary.length} {assignItinerary.length === (new Set(assignItinerary.map(d => d.date)).size) ? 'Days' : 'Duties'}
                            </button>
                        )}
                        <button
                            onClick={onClose}
                            style={{
                                background: 'rgba(255,255,255,0.06)',
                                border: '1px solid rgba(255,255,255,0.12)',
                                borderRadius: '8px',
                                color: 'rgba(255,255,255,0.75)',
                                cursor: 'pointer',
                                padding: '6px'
                            }}
                        >
                            <X size={18} />
                        </button>
                    </div>
                </div>

                {/* Body */}
                <div style={{ padding: '16px 22px', overflowY: 'auto', flex: 1 }}>
                    {copySuccessMsg && (
                        <div style={{
                            background: 'rgba(16, 185, 129, 0.16)',
                            border: '1px solid rgba(52, 211, 153, 0.45)',
                            borderRadius: '8px',
                            padding: '8px 14px',
                            marginBottom: '12px',
                            color: '#6ee7b7',
                            fontSize: '12px',
                            fontWeight: '700',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px'
                        }}>
                            <CheckCircle size={15} color="#34d399" />
                            <span>{copySuccessMsg}</span>
                        </div>
                    )}

                    {conflictWarning && (
                        <div style={{
                            background: 'rgba(234, 179, 8, 0.15)',
                            border: '1.5px solid #eab308',
                            borderRadius: '8px',
                            padding: '10px 14px',
                            marginBottom: '14px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '12px',
                            boxShadow: '0 4px 16px rgba(234, 179, 8, 0.2)'
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <span style={{ fontSize: '20px' }}>⚠️</span>
                                <div>
                                    <div style={{ color: '#facc15', fontWeight: '900', fontSize: '13px' }}>
                                        Vehicle assigned already, please check master calendar
                                    </div>
                                    <div style={{ color: 'rgba(255,255,255,0.9)', fontSize: '11.5px', marginTop: '2px' }}>
                                        {conflictWarning.message}
                                    </div>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setConflictWarning(null)}
                                style={{
                                    background: 'rgba(255,255,255,0.12)',
                                    border: 'none',
                                    color: '#facc15',
                                    borderRadius: '5px',
                                    padding: '4px 10px',
                                    cursor: 'pointer',
                                    fontSize: '11px',
                                    fontWeight: '800'
                                }}
                            >
                                Dismiss ✕
                            </button>
                        </div>
                    )}

                    {/* Bulk Selection & Quick Helper Bar */}
                    {assignItinerary.length > 0 && (
                        <div style={{
                            background: selectedIndices.length > 0 ? 'rgba(245, 158, 11, 0.12)' : 'rgba(255,255,255,0.03)',
                            border: selectedIndices.length > 0 ? '1px solid rgba(245, 158, 11, 0.45)' : '1px solid rgba(255,255,255,0.08)',
                            borderRadius: '10px',
                            padding: '8px 12px',
                            marginBottom: '12px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: '8px'
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '11.5px', fontWeight: '800', color: 'white' }}>
                                    <input
                                        type="checkbox"
                                        checked={assignItinerary.length > 0 && selectedIndices.length === assignItinerary.length}
                                        onChange={toggleSelectAll}
                                        style={{ width: '15px', height: '15px', accentColor: '#f59e0b', cursor: 'pointer' }}
                                    />
                                    Select All ({assignItinerary.length})
                                </label>
                                {missingAmountRows.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => setSelectedIndices(missingAmountRows.map(r => r.idx))}
                                        style={{
                                            padding: '4px 9px',
                                            background: 'rgba(239, 68, 68, 0.14)',
                                            border: '1px solid rgba(239, 68, 68, 0.4)',
                                            color: '#fca5a5',
                                            borderRadius: '6px',
                                            fontSize: '11px',
                                            fontWeight: '800',
                                            cursor: 'pointer'
                                        }}
                                        title="Select all rows where Amount is empty"
                                    >
                                        Select Empty Amount Rows ({missingAmountRows.length})
                                    </button>
                                )}
                                {selectedIndices.length > 0 && (
                                    <>
                                        <span style={{
                                            background: 'rgba(245, 158, 11, 0.25)',
                                            color: '#fbbf24',
                                            padding: '2px 8px',
                                            borderRadius: '6px',
                                            fontSize: '11px',
                                            fontWeight: '900'
                                        }}>
                                            {selectedIndices.length} Selected
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setSelectedIndices([])}
                                            style={{ background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.55)', fontSize: '11px', fontWeight: '700', cursor: 'pointer', textDecoration: 'underline' }}
                                        >
                                            Clear Sel
                                        </button>
                                    </>
                                )}
                            </div>

                            {selectedIndices.length > 0 ? (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                                    <button
                                        type="button"
                                        onClick={handleClearSelectedDriversAndCars}
                                        style={{
                                            padding: '5px 10px',
                                            background: 'rgba(239, 68, 68, 0.18)',
                                            border: '1px solid rgba(239, 68, 68, 0.45)',
                                            color: '#fca5a5',
                                            borderRadius: '7px',
                                            fontSize: '11px',
                                            fontWeight: '900',
                                            cursor: 'pointer'
                                        }}
                                        title="Remove Driver & Vehicle from all selected rows (e.g. driver on leave)"
                                    >
                                        🚫 Remove Driver & Cab ({selectedIndices.length})
                                    </button>

                                    {effectiveBulkSourceDay && (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => handleCopyRowToSelected(effectiveBulkSourceIdx, 'cab_only')}
                                                style={{
                                                    padding: '5px 10px',
                                                    background: 'rgba(56, 189, 248, 0.18)',
                                                    border: '1px solid rgba(56, 189, 248, 0.45)',
                                                    color: '#7dd3fc',
                                                    borderRadius: '7px',
                                                    fontSize: '11px',
                                                    fontWeight: '900',
                                                    cursor: 'pointer'
                                                }}
                                                title={`Copy Day ${effectiveBulkSourceDay.dayNo || effectiveBulkSourceIdx + 1} Driver & Vehicle to selected rows`}
                                            >
                                                📋 Copy Day {effectiveBulkSourceDay.dayNo || effectiveBulkSourceIdx + 1} Driver & Cab → Sel
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleCopyRowToSelected(effectiveBulkSourceIdx, 'full')}
                                                style={{
                                                    padding: '5px 10px',
                                                    background: 'rgba(245, 158, 11, 0.22)',
                                                    border: '1px solid rgba(245, 158, 11, 0.5)',
                                                    color: '#fbbf24',
                                                    borderRadius: '7px',
                                                    fontSize: '11px',
                                                    fontWeight: '900',
                                                    cursor: 'pointer'
                                                }}
                                                title={`Copy Day ${effectiveBulkSourceDay.dayNo || effectiveBulkSourceIdx + 1} Driver, Vehicle, Tour, Time & Amount to selected rows`}
                                            >
                                                ⚡ Copy Full Row → Sel
                                            </button>
                                        </>
                                    )}

                                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: 'rgba(0,0,0,0.35)', padding: '2px 5px', borderRadius: '7px', border: '1px solid rgba(74, 222, 128, 0.3)' }}>
                                        <input
                                            type="number"
                                            min="1"
                                            placeholder="₹ Amt"
                                            value={bulkAmountInput}
                                            onChange={e => setBulkAmountInput(e.target.value)}
                                            style={{ width: '74px', background: 'transparent', border: 'none', color: '#4ade80', fontSize: '11px', fontWeight: '800', outline: 'none' }}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => handleApplyBulkAmountToSelected(bulkAmountInput)}
                                            style={{
                                                padding: '3px 7px',
                                                background: 'rgba(74, 222, 128, 0.2)',
                                                border: '1px solid rgba(74, 222, 128, 0.45)',
                                                color: '#4ade80',
                                                borderRadius: '5px',
                                                fontSize: '10.5px',
                                                fontWeight: '900',
                                                cursor: 'pointer'
                                            }}
                                        >
                                            Apply ₹
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.45)', fontWeight: '600' }}>
                                    Tip: Check rows to bulk-remove Driver/Cab (e.g. leave dates), copy an edited row to selected days, or fill Amount quickly.
                                </span>
                            )}
                        </div>
                    )}

                    {/* Column Headers */}
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: '132px 1.15fr 1.15fr 145px 1.15fr 112px 175px',
                        gap: '10px',
                        padding: '0 12px 8px 12px',
                        fontSize: '11px',
                        fontWeight: '800',
                        color: '#94a3b8',
                        textTransform: 'uppercase',
                        letterSpacing: '0.4px'
                    }}>
                        <div>Select / Date</div>
                        <div style={{ color: '#34d399' }}>1. Assign Driver</div>
                        <div style={{ color: '#38bdf8' }}>2. Assign Vehicle</div>
                        <div style={{ color: '#fbbf24' }}>3. Time & Stay</div>
                        <div style={{ color: '#c084fc' }}>4. Guest Tour / Duty Details</div>
                        <div style={{ color: '#4ade80' }}>5. Amount (₹) *</div>
                        <div style={{ textAlign: 'right' }}>Action</div>
                    </div>

                    {/* Day Rows */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {assignItinerary.map((day, idx) => {
                            const allDrivers = driversList || [];
                            const allVehicles = (vehiclesList || []).filter(v => !v.isOutsideCar);
                            const matchedFleetDriver = allDrivers.find(d => String(d._id) === String(day.driverId));
                            const isCustomDriver = day.driverId === 'custom' || (!matchedFleetDriver && Boolean(day.driverName));
                            const isExplicitOutside = Boolean(day.isOutsideCar) || day.vehicleId === 'custom' || (day.buyAmount !== undefined && day.buyAmount !== '' && Number(day.buyAmount) > 0);
                            const matchedFleetVehicle = isExplicitOutside ? null : matchFleetVehicle(day.vehicleId, day.vehicleNumber, allVehicles);
                            const isCustomVehicle = isExplicitOutside || (!matchedFleetVehicle && (Boolean(day.vehicleNumber) || Boolean(day.ownerName)));

                            const dStr = day.date ? String(day.date).slice(0, 10) : '';
                            const sameDateItems = assignItinerary.filter(d => (d.date ? String(d.date).slice(0, 10) : '') === dStr);
                            const carIndex = sameDateItems.indexOf(day) + 1;
                            const totalCarsForDate = sameDateItems.length;

                            const distinctDates = [];
                            assignItinerary.forEach(d => {
                                const ds = d.date ? String(d.date).slice(0, 10) : '';
                                if (ds && !distinctDates.includes(ds)) distinctDates.push(ds);
                            });
                            const dayNumber = dStr && distinctDates.includes(dStr) ? (distinctDates.indexOf(dStr) + 1) : (day.dayNo || idx + 1);
                            const isRowSelected = selectedIndices.includes(idx);
                            const isMissingAmt = !(Number(day.amount) > 0);
                            const hasAssignedDriverOrCar = Boolean(day.driverName || day.vehicleNumber || day.isOutsideCar || day.driverId === 'custom');
                            const otherSelectedCount = selectedIndices.filter(i => i !== idx).length;

                            return (
                                <div
                                    key={idx}
                                    style={{
                                        background: isRowSelected ? 'rgba(245, 158, 11, 0.08)' : 'rgba(15, 23, 42, 0.75)',
                                        border: isRowSelected
                                            ? '1.5px solid rgba(245, 158, 11, 0.6)'
                                            : ((day.driverName && day.vehicleNumber) ? '1px solid rgba(16, 185, 129, 0.35)' : '1px solid rgba(255,255,255,0.1)'),
                                        borderRadius: '10px',
                                        padding: '10px 12px',
                                        display: 'grid',
                                        gridTemplateColumns: '132px 1.15fr 1.15fr 145px 1.15fr 112px 175px',
                                        gap: '10px',
                                        alignItems: 'start'
                                    }}
                                >
                                    {/* Select + Day & Date */}
                                    <div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '4px', flexWrap: 'wrap' }}>
                                            <input
                                                type="checkbox"
                                                checked={isRowSelected}
                                                onChange={() => toggleRowSelect(idx)}
                                                title="Select row for bulk clear or copy"
                                                style={{ width: '15px', height: '15px', accentColor: '#f59e0b', cursor: 'pointer', margin: 0 }}
                                            />
                                            <span style={{
                                                background: isRowSelected ? '#f59e0b' : '#1e3a8a',
                                                color: isRowSelected ? '#090d16' : '#93c5fd',
                                                padding: '2px 7px',
                                                borderRadius: '5px',
                                                fontSize: '10.5px',
                                                fontWeight: '800'
                                            }}>
                                                Day {dayNumber}
                                            </span>
                                            {totalCarsForDate > 1 && (
                                                <span style={{
                                                    background: carIndex === 1 ? 'rgba(56, 189, 248, 0.2)' : 'rgba(168, 85, 247, 0.2)',
                                                    color: carIndex === 1 ? '#38bdf8' : '#c084fc',
                                                    border: carIndex === 1 ? '1px solid rgba(56, 189, 248, 0.4)' : '1px solid rgba(168, 85, 247, 0.4)',
                                                    padding: '2px 6px',
                                                    borderRadius: '5px',
                                                    fontSize: '10px',
                                                    fontWeight: '800'
                                                }}>
                                                    🚗 Car {carIndex}
                                                </span>
                                            )}
                                        </div>
                                        <div style={{ color: 'white', fontSize: '12px', fontWeight: '700', paddingLeft: '20px' }}>
                                            {day.date ? new Date(day.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Pending'}
                                        </div>
                                    </div>

                                    {/* 1. Assign Driver */}
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        <DriverSelectDropdown
                                            day={day}
                                            idx={idx}
                                            driversList={allDrivers}
                                            onSelectDriver={(drv) => {
                                                handleUpdateDayDriver(idx, drv._id);
                                            }}
                                            onSelectCustom={() => {
                                                handleUpdateDayDriver(idx, '__custom__');
                                            }}
                                            onClearDriver={() => handleClearDayDriver(idx)}
                                        />

                                        {isCustomDriver && (
                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
                                                <input
                                                    type="text"
                                                    placeholder="Driver Name"
                                                    value={day.driverName || ''}
                                                    onChange={(e) => handleUpdateDayField(idx, 'driverName', e.target.value)}
                                                    style={{ ...inputStyle, height: '32px', fontSize: '11.5px', padding: '4px 8px' }}
                                                />
                                                <input
                                                    type="text"
                                                    placeholder="Mobile No."
                                                    value={day.driverPhone || ''}
                                                    onChange={(e) => handleUpdateDayField(idx, 'driverPhone', e.target.value)}
                                                    style={{ ...inputStyle, height: '32px', fontSize: '11.5px', padding: '4px 8px' }}
                                                />
                                            </div>
                                        )}
                                    </div>

                                    {/* 2. Assign Vehicle */}
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        <VehicleSelectDropdown
                                            day={day}
                                            idx={idx}
                                            vehiclesList={allVehicles}
                                            outsideVehiclesList={outsideVehiclesList}
                                            getVehicleConflict={getVehicleConflict}
                                            onSelectVehicle={(veh, conflict) => {
                                                setLastEditedRowIdx(idx);
                                                if (conflict) {
                                                    triggerVehicleConflictWarning(veh.carNumber, day.date, conflict);
                                                } else {
                                                    const conf = getVehicleConflict(veh.carNumber || veh._id, day.date);
                                                    if (conf) triggerVehicleConflictWarning(veh.carNumber, day.date, conf);
                                                }
                                                if (veh._id === 'custom' || veh.isOutsideCar) {
                                                    setAssignItinerary(prev => prev.map((d, i) => {
                                                        if (i !== idx) return d;
                                                        return {
                                                            ...d,
                                                            vehicleId: 'custom',
                                                            vehicleNumber: veh.carNumber || veh.plateNumber || '',
                                                            vehicleType: veh.carType || veh.model || d.vehicleType,
                                                            isOutsideCar: true,
                                                            ownerName: veh.ownerName || veh.vendorName || '',
                                                            buyAmount: veh.buyAmount || veh.dailyRate || veh.payout || '',
                                                            driverName: veh.driverName || d.driverName || '',
                                                            driverPhone: veh.driverPhone || d.driverPhone || ''
                                                        };
                                                    }));
                                                } else {
                                                    handleUpdateDayVehicleSelect(idx, veh._id);
                                                }
                                            }}
                                            onSelectCustom={() => {
                                                setLastEditedRowIdx(idx);
                                                setAssignItinerary(prev => prev.map((d, i) => {
                                                    if (i !== idx) return d;
                                                    return {
                                                        ...d,
                                                        vehicleId: 'custom',
                                                        vehicleNumber: '',
                                                        vehicleType: d.vehicleType || 'Cab',
                                                        isOutsideCar: true,
                                                        ownerName: '',
                                                        buyAmount: ''
                                                    };
                                                }));
                                            }}
                                            onClearVehicle={() => handleClearDayVehicle(idx)}
                                        />

                                        {isCustomVehicle && (
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '2px' }}>
                                                <input
                                                    type="text"
                                                    placeholder="Enter Car No. (e.g. RJ27 TA 1234)"
                                                    value={day.vehicleNumber || ''}
                                                    onChange={(e) => {
                                                        setLastEditedRowIdx(idx);
                                                        const val = e.target.value.toUpperCase();
                                                        const matched = matchFleetVehicle(null, val, allVehicles);
                                                        if (matched) {
                                                            setAssignItinerary(prev => prev.map((d, i) => {
                                                                if (i !== idx) return d;
                                                                return {
                                                                    ...d,
                                                                    vehicleId: matched._id,
                                                                    vehicleNumber: matched.carNumber,
                                                                    vehicleType: matched.carType || matched.model || d.vehicleType,
                                                                    isOutsideCar: false,
                                                                    ownerName: '',
                                                                    buyAmount: ''
                                                                };
                                                            }));
                                                        } else {
                                                            const matchOut = findMatchingOutsideVendor(val);
                                                            setAssignItinerary(prev => prev.map((d, i) => {
                                                                if (i !== idx) return d;
                                                                return {
                                                                    ...d,
                                                                    vehicleId: 'custom',
                                                                    vehicleNumber: val,
                                                                    isOutsideCar: true,
                                                                    ownerName: matchOut?.ownerName || d.ownerName,
                                                                    driverName: matchOut?.driverName || d.driverName,
                                                                    vehicleType: matchOut?.vehicleType || d.vehicleType
                                                                };
                                                            }));
                                                        }
                                                    }}
                                                    style={{ ...inputStyle, height: '30px', fontSize: '11px', fontWeight: '700', padding: '3px 8px' }}
                                                />
                                                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '4px' }}>
                                                    <input
                                                        type="text"
                                                        list="assignModalVendorList"
                                                        placeholder="Vendor / Owner Name"
                                                        value={day.ownerName || ''}
                                                        onChange={(e) => handleUpdateDayField(idx, 'ownerName', e.target.value)}
                                                        style={{ ...inputStyle, height: '28px', fontSize: '10.5px', padding: '2px 6px', color: '#c084fc' }}
                                                        title="Outside Vendor / Market Owner"
                                                    />
                                                    <input
                                                        type="number"
                                                        placeholder="Payout (₹)"
                                                        value={day.buyAmount || ''}
                                                        onChange={(e) => handleUpdateDayField(idx, 'buyAmount', e.target.value)}
                                                        style={{ ...inputStyle, height: '28px', fontSize: '10.5px', padding: '2px 6px', color: '#f87171' }}
                                                        title="Buy Amount / Vendor Payout"
                                                    />
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* 3. Time & Stay */}
                                    <div>
                                    <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                                        <input
                                            type="text"
                                            placeholder="09:00 AM"
                                            disabled={Boolean(day.isApg)}
                                            value={day.isApg ? 'APG' : (day.time || '')}
                                            onChange={(e) => handleUpdateDayField(idx, 'time', e.target.value)}
                                            style={{
                                                ...inputStyle,
                                                height: '36px',
                                                fontSize: '12px',
                                                fontWeight: '700',
                                                padding: '4px 8px',
                                                color: day.isApg ? '#fbbf24' : 'white'
                                            }}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const nextApg = !day.isApg;
                                                handleUpdateDayField(idx, 'isApg', nextApg);
                                                if (nextApg) handleUpdateDayField(idx, 'time', 'APG');
                                                else if (day.time === 'APG') handleUpdateDayField(idx, 'time', '09:00 AM');
                                            }}
                                            style={{
                                                height: '36px',
                                                padding: '0 8px',
                                                borderRadius: '7px',
                                                fontSize: '10px',
                                                fontWeight: '800',
                                                cursor: 'pointer',
                                                border: day.isApg ? '1px solid #f59e0b' : '1px solid rgba(255,255,255,0.15)',
                                                background: day.isApg ? 'rgba(245, 158, 11, 0.25)' : 'rgba(255,255,255,0.05)',
                                                color: day.isApg ? '#fbbf24' : 'rgba(255,255,255,0.6)'
                                            }}
                                            title="As Per Guest (APG)"
                                        >
                                            APG
                                        </button>
                                    </div>
                                    <div style={{ display: 'flex', gap: '3px', marginTop: '6px' }}>
                                        <button
                                            type="button"
                                            onClick={() => handleUpdateDayField(idx, 'stayType', 'Local')}
                                            title="Local City Run / Duty"
                                            style={{
                                                flex: 1,
                                                padding: '3px 1px',
                                                fontSize: '9.5px',
                                                fontWeight: '900',
                                                borderRadius: '5px',
                                                border: (day.stayType === 'Local') ? '1px solid #38bdf8' : '1px solid rgba(255,255,255,0.1)',
                                                background: (day.stayType === 'Local') ? 'rgba(56, 189, 248, 0.22)' : 'rgba(255,255,255,0.03)',
                                                color: (day.stayType === 'Local') ? '#38bdf8' : 'rgba(255,255,255,0.4)',
                                                cursor: 'pointer',
                                                whiteSpace: 'nowrap'
                                            }}
                                        >
                                            📍 Local
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleUpdateDayField(idx, 'stayType', 'Same Day Return')}
                                            title="Outstation Same Day Return"
                                            style={{
                                                flex: 1,
                                                padding: '3px 1px',
                                                fontSize: '9.5px',
                                                fontWeight: '900',
                                                borderRadius: '5px',
                                                border: (day.stayType === 'Same Day Return') ? '1px solid #10b981' : '1px solid rgba(255,255,255,0.1)',
                                                background: (day.stayType === 'Same Day Return') ? 'rgba(16, 185, 129, 0.22)' : 'rgba(255,255,255,0.03)',
                                                color: (day.stayType === 'Same Day Return') ? '#4ade80' : 'rgba(255,255,255,0.4)',
                                                cursor: 'pointer',
                                                whiteSpace: 'nowrap'
                                            }}
                                        >
                                            🔄 Return
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleUpdateDayField(idx, 'stayType', 'Night Hold')}
                                            title="Driver stays overnight (Night Hold)"
                                            style={{
                                                flex: 1,
                                                padding: '3px 1px',
                                                fontSize: '9.5px',
                                                fontWeight: '900',
                                                borderRadius: '5px',
                                                border: day.stayType === 'Night Hold' ? '1px solid #f59e0b' : '1px solid rgba(255,255,255,0.1)',
                                                background: day.stayType === 'Night Hold' ? 'rgba(245, 158, 11, 0.25)' : 'rgba(255,255,255,0.03)',
                                                color: day.stayType === 'Night Hold' ? '#fbbf24' : 'rgba(255,255,255,0.4)',
                                                cursor: 'pointer',
                                                whiteSpace: 'nowrap'
                                            }}
                                        >
                                            🌙 Hold
                                        </button>
                                    </div>
                                    </div>

                                    {/* 4. Guest Tour / Duty Details */}
                                    <div>
                                        <input
                                            type="text"
                                            placeholder="Guest Tour / Route / Pickup Details..."
                                            value={day.duty || ''}
                                            onChange={(e) => handleUpdateDayField(idx, 'duty', e.target.value)}
                                            style={{
                                                ...inputStyle,
                                                height: '36px',
                                                fontSize: '12px',
                                                fontWeight: '600',
                                                padding: '4px 10px'
                                            }}
                                        />
                                    </div>

                                    {/* 5. Amount (₹) - Required on every row */}
                                    <div>
                                        <input
                                            type="number"
                                            min="1"
                                            placeholder="₹ Required"
                                            value={day.amount !== undefined && day.amount !== 0 ? day.amount : ''}
                                            onChange={(e) => handleUpdateDayField(idx, 'amount', e.target.value)}
                                            style={{
                                                ...inputStyle,
                                                height: '36px',
                                                fontSize: '12.5px',
                                                fontWeight: '800',
                                                padding: '4px 10px',
                                                color: isMissingAmt ? '#fca5a5' : '#4ade80',
                                                background: isMissingAmt ? 'rgba(239, 68, 68, 0.08)' : '#070d18',
                                                border: isMissingAmt ? '1.5px solid rgba(239, 68, 68, 0.65)' : '1px solid rgba(74, 222, 128, 0.45)'
                                            }}
                                        />
                                        {isMissingAmt && (
                                            <div style={{ fontSize: '9.5px', color: '#f87171', fontWeight: '800', marginTop: '3px', paddingLeft: '2px' }}>
                                                Amount required
                                            </div>
                                        )}
                                    </div>

                                    {/* Action */}
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '4px', minHeight: '36px', flexWrap: 'wrap' }}>
                                        {(() => {
                                            const dayDateKey = day.date ? String(day.date).slice(0, 10) : '';
                                            const bkgIdTarget = String(booking?._id || '');
                                            const bkgCodeTarget = String(booking?.bookingCode || booking?.bookingId || booking?.rawBookingId || '');
                                            const matchedRowDrs = (companyDrsDuties || []).find(dr => {
                                                if (day.drsDutyObj?._id && String(dr._id) === String(day.drsDutyObj._id)) return true;
                                                const drBkgRef = String(dr.bookingRef?._id || dr.bookingRef || '');
                                                const sameBooking = (bkgIdTarget && drBkgRef === bkgIdTarget) || (bkgCodeTarget && dr.bookingId === bkgCodeTarget);
                                                if (!sameBooking) return false;
                                                const drDate = dr.date ? toISTDateString(dr.date) : '';
                                                if (dayDateKey && drDate && drDate !== dayDateKey) return false;
                                                const sameDriver = day.driverName && (dr.driver?.name === day.driverName || dr.customDriverName === day.driverName);
                                                const sameCar = day.vehicleNumber && (dr.vehicle?.carNumber === day.vehicleNumber || dr.customCarNumber === day.vehicleNumber);
                                                return Boolean(sameDriver || sameCar || Number(dr.dayNo) === Number(day.dayNo));
                                            }) || day.drsDutyObj;
                                            const slipSt = matchedRowDrs?.dutySlip?.status;
                                            if (!matchedRowDrs || (slipSt !== 'Opened' && slipSt !== 'Closed')) return null;
                                            const displayKm = matchedRowDrs.dutySlip?.totalWithExtraKm ?? matchedRowDrs.dutySlip?.totalKm ?? 0;
                                            return (
                                                <button
                                                    type="button"
                                                    onClick={() => setViewingDutySlip(matchedRowDrs)}
                                                    style={{
                                                        padding: '5px 7px',
                                                        background: slipSt === 'Closed' ? 'rgba(16, 185, 129, 0.22)' : 'rgba(245, 158, 11, 0.22)',
                                                        color: slipSt === 'Closed' ? '#34d399' : '#fbbf24',
                                                        border: `1px solid ${slipSt === 'Closed' ? 'rgba(16, 185, 129, 0.5)' : 'rgba(245, 158, 11, 0.5)'}`,
                                                        borderRadius: '6px',
                                                        fontSize: '10.5px',
                                                        fontWeight: '900',
                                                        cursor: 'pointer',
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: '3px',
                                                        whiteSpace: 'nowrap'
                                                    }}
                                                    title={slipSt === 'Closed'
                                                        ? `View Signed Duty Slip (${displayKm} KM) & Add Extra Office KM`
                                                        : 'View Live Opened Duty Slip'}
                                                >
                                                    <Eye size={12} />
                                                    {slipSt === 'Closed' ? `${displayKm}km` : 'Live'}
                                                </button>
                                            );
                                        })()}

                                        <button
                                            type="button"
                                            onClick={() => handleAddCarForDate(idx)}
                                            style={{
                                                padding: '5px 7px',
                                                background: 'rgba(16, 185, 129, 0.16)',
                                                color: '#34d399',
                                                border: '1px solid rgba(16, 185, 129, 0.45)',
                                                borderRadius: '6px',
                                                fontSize: '10.5px',
                                                fontWeight: '800',
                                                cursor: 'pointer',
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '3px',
                                                whiteSpace: 'nowrap'
                                            }}
                                            title="Add an additional car for this date"
                                        >
                                            <Plus size={12} /> Car
                                        </button>

                                        {hasAssignedDriverOrCar && (
                                            <button
                                                type="button"
                                                onClick={() => handleClearDayDriverAndVehicle(idx)}
                                                style={{
                                                    padding: '5px 6px',
                                                    background: 'rgba(239, 68, 68, 0.14)',
                                                    color: '#fca5a5',
                                                    border: '1px solid rgba(239, 68, 68, 0.35)',
                                                    borderRadius: '6px',
                                                    fontSize: '10.5px',
                                                    cursor: 'pointer',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center'
                                                }}
                                                title="Remove Driver & Vehicle from this day"
                                            >
                                                <RotateCcw size={12} />
                                            </button>
                                        )}

                                        {otherSelectedCount > 0 && (
                                            <button
                                                type="button"
                                                onClick={() => handleCopyRowToSelected(idx, 'full')}
                                                style={{
                                                    padding: '5px 7px',
                                                    background: 'rgba(245, 158, 11, 0.2)',
                                                    color: '#fbbf24',
                                                    border: '1px solid rgba(245, 158, 11, 0.5)',
                                                    borderRadius: '6px',
                                                    fontSize: '10px',
                                                    fontWeight: '900',
                                                    cursor: 'pointer',
                                                    whiteSpace: 'nowrap'
                                                }}
                                                title={`Copy this row (Driver, Cab, Tour & Amount) to ${otherSelectedCount} selected row(s)`}
                                            >
                                                Copy→Sel ({otherSelectedCount})
                                            </button>
                                        )}

                                        {totalCarsForDate > 1 && (
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveCarRow(idx)}
                                                style={{
                                                    padding: '5px 7px',
                                                    background: 'rgba(239, 68, 68, 0.15)',
                                                    color: '#f87171',
                                                    border: '1px solid rgba(239, 68, 68, 0.4)',
                                                    borderRadius: '6px',
                                                    fontSize: '10.5px',
                                                    cursor: 'pointer',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center'
                                                }}
                                                title="Remove this car row"
                                            >
                                                <Trash2 size={13} />
                                            </button>
                                        )}

                                        {idx === 0 && assignItinerary.length > 1 && otherSelectedCount === 0 ? (
                                            <button
                                                type="button"
                                                onClick={() => handleCopyDayToAll(0, 'all')}
                                                style={{
                                                    padding: '5px 7px',
                                                    background: 'rgba(245, 158, 11, 0.18)',
                                                    color: '#fbbf24',
                                                    border: '1px solid rgba(245, 158, 11, 0.45)',
                                                    borderRadius: '6px',
                                                    fontSize: '10.5px',
                                                    fontWeight: '800',
                                                    cursor: 'pointer',
                                                    whiteSpace: 'nowrap'
                                                }}
                                                title="Copy Day 1 Driver & Vehicle to all days (preserves tour & rate)"
                                            >
                                                Copy Cab ↓
                                            </button>
                                        ) : null}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Footer */}
                <div style={{
                    padding: '14px 22px',
                    background: '#0f172a',
                    borderTop: '1px solid rgba(255,255,255,0.08)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '10px'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '13px', color: 'rgba(255,255,255,0.75)', flexWrap: 'wrap' }}>
                        {agreedBookingTotal > 0 ? (
                            <>
                                <span>
                                    Booking Total: <strong style={{ color: '#fbbf24', fontSize: '14px' }}>
                                        ₹{agreedBookingTotal.toLocaleString('en-IN')}
                                    </strong>
                                </span>
                                <span>
                                    Assigned Total: <strong style={{ color: isTotalMismatch ? '#f87171' : '#4ade80', fontSize: '14px' }}>
                                        ₹{assignedRowsTotal.toLocaleString('en-IN')}
                                    </strong>
                                </span>
                            </>
                        ) : (
                            <span>
                                Package Total: <strong style={{ color: '#4ade80', fontSize: '14px' }}>
                                    ₹{assignedRowsTotal.toLocaleString('en-IN')}
                                </strong>
                            </span>
                        )}
                        {missingAmountRows.length > 0 && (
                            <span style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '4px 10px',
                                borderRadius: '8px',
                                background: 'rgba(239, 68, 68, 0.15)',
                                border: '1px solid rgba(239, 68, 68, 0.45)',
                                color: '#fca5a5',
                                fontSize: '11.5px',
                                fontWeight: '800'
                            }}>
                                <AlertTriangle size={14} color="#f87171" />
                                {missingAmountRows.length} row(s) missing Amount (₹) — Enter Amount in every row
                            </span>
                        )}
                        {isTotalMismatch && (
                            <span style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '4px 10px',
                                borderRadius: '8px',
                                background: amountDifference > 0 ? 'rgba(239, 68, 68, 0.16)' : 'rgba(245, 158, 11, 0.16)',
                                border: amountDifference > 0 ? '1px solid rgba(239, 68, 68, 0.5)' : '1px solid rgba(245, 158, 11, 0.45)',
                                color: amountDifference > 0 ? '#fca5a5' : '#fde68a',
                                fontSize: '11.5px',
                                fontWeight: '800'
                            }}>
                                <AlertTriangle size={14} color={amountDifference > 0 ? '#f87171' : '#fbbf24'} />
                                {amountDifference > 0
                                    ? `₹${amountDifference.toLocaleString('en-IN')} over limit! Max Booking Total is ₹${agreedBookingTotal.toLocaleString('en-IN')}`
                                    : `₹${Math.abs(amountDifference).toLocaleString('en-IN')} remaining (Match exact total ₹${agreedBookingTotal.toLocaleString('en-IN')})`}
                            </span>
                        )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <button
                            type="button"
                            onClick={onClose}
                            style={{
                                padding: '9px 18px',
                                background: 'rgba(255,255,255,0.06)',
                                color: 'white',
                                border: '1px solid rgba(255,255,255,0.15)',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                fontWeight: '700',
                                fontSize: '13px'
                            }}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleSaveDriverAssignments}
                            disabled={savingAssignment || missingAmountRows.length > 0 || isTotalMismatch}
                            title={
                                missingAmountRows.length > 0
                                    ? 'Fill Amount (> 0) in every row before saving & syncing to DRS'
                                    : (isTotalMismatch
                                        ? `Assigned Total (₹${assignedRowsTotal.toLocaleString('en-IN')}) must equal Booking Total (₹${agreedBookingTotal.toLocaleString('en-IN')})`
                                        : 'Save & Sync to Live DRS')
                            }
                            style={{
                                padding: '9px 20px',
                                background: (savingAssignment || missingAmountRows.length > 0 || isTotalMismatch)
                                    ? 'rgba(148, 163, 184, 0.25)'
                                    : 'linear-gradient(135deg, #10b981, #059669)',
                                color: (savingAssignment || missingAmountRows.length > 0 || isTotalMismatch) ? 'rgba(255,255,255,0.45)' : 'white',
                                border: (savingAssignment || missingAmountRows.length > 0 || isTotalMismatch) ? '1px solid rgba(255,255,255,0.15)' : 'none',
                                borderRadius: '8px',
                                cursor: (savingAssignment || missingAmountRows.length > 0 || isTotalMismatch) ? 'not-allowed' : 'pointer',
                                fontWeight: '900',
                                fontSize: '13px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '8px',
                                boxShadow: (savingAssignment || missingAmountRows.length > 0 || isTotalMismatch) ? 'none' : '0 4px 14px rgba(16, 185, 129, 0.4)'
                            }}
                        >
                            <Save size={16} />
                            <span>{savingAssignment ? 'Saving...' : 'Save & Sync to DRS'}</span>
                        </button>
                    </div>
                </div>
            </motion.div>

            <datalist id="assignModalVendorList">
                {uniqueVendorsList.map((vName, vIdx) => (
                    <option key={vIdx} value={vName} />
                ))}
            </datalist>

            {viewingDutySlip && (
                <DutySlipModal
                    duty={viewingDutySlip}
                    company={{
                        _id: companyId || booking?.company?._id || booking?.company,
                        name: booking?.company?.name
                    }}
                    readOnly={true}
                    isAdmin={true}
                    onClose={() => setViewingDutySlip(null)}
                    onUpdated={(updatedSlip) => {
                        setViewingDutySlip((prev) => (prev ? { ...prev, dutySlip: updatedSlip } : null));
                        setCompanyDrsDuties((prev) => prev.map((d) => (d._id === viewingDutySlip._id ? { ...d, dutySlip: updatedSlip } : d)));
                        setAssignItinerary((prev) => prev.map((row) => (
                            row.drsDutyObj?._id === viewingDutySlip._id
                                ? { ...row, drsDutyObj: { ...row.drsDutyObj, dutySlip: updatedSlip } }
                                : row
                        )));
                    }}
                />
            )}
        </div>
    );
}
