import React, { useState, useRef, useEffect } from 'react';
import {
    X, Camera, CheckCircle, Car, Clock, MapPin, Phone, Download,
    RotateCcw, Upload, FileText, Star, PenTool, AlertTriangle, Navigation
} from 'lucide-react';
import axios from '../../api/axios';
import { useLanguage } from '../../context/LanguageContext';
import { generateDutySlipPDF } from '../../utils/dutySlipPdf';

const GuestSignaturePad = ({ onChange, guestName }) => {
    const { t } = useLanguage();
    const canvasRef = useRef(null);
    const isDrawingRef = useRef(false);
    const hasInkRef = useRef(false);
    const [hasInk, setHasInk] = useState(false);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const dpr = Math.max(window.devicePixelRatio || 1, 2);
        const rect = canvas.getBoundingClientRect();
        const width = rect.width || 320;
        const height = rect.height || 170;
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.6;
    }, []);

    const getPoint = (e) => {
        const canvas = canvasRef.current;
        const rect = canvas.getBoundingClientRect();
        const touch = e.touches?.[0] || e.changedTouches?.[0];
        const clientX = touch ? touch.clientX : e.clientX;
        const clientY = touch ? touch.clientY : e.clientY;
        return {
            x: clientX - rect.left,
            y: clientY - rect.top
        };
    };

    const startDraw = (e) => {
        e.preventDefault();
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const pt = getPoint(e);
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        isDrawingRef.current = true;
    };

    const draw = (e) => {
        if (!isDrawingRef.current) return;
        e.preventDefault();
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const pt = getPoint(e);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
        if (!hasInkRef.current) {
            hasInkRef.current = true;
            setHasInk(true);
        }
    };

    const endDraw = () => {
        if (!isDrawingRef.current) return;
        isDrawingRef.current = false;
        const canvas = canvasRef.current;
        if (!canvas || !hasInkRef.current) return;
        canvas.toBlob((blob) => {
            if (blob && hasInkRef.current) {
                const file = new File([blob], `guestSignature_${Date.now()}.png`, { type: 'image/png' });
                onChange && onChange(file);
            }
        }, 'image/png');
    };

    const handleClear = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, rect.width || canvas.width, rect.height || canvas.height);
        hasInkRef.current = false;
        setHasInk(false);
        onChange && onChange(null);
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: '800', color: '#e2e8f0', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <PenTool size={14} color="#fbbf24" />
                    {t('guestSignature') || 'Guest Digital Signature'} *
                </span>
                <button
                    type="button"
                    onClick={handleClear}
                    style={{
                        background: 'rgba(239, 68, 68, 0.14)',
                        border: '1px solid rgba(239, 68, 68, 0.35)',
                        color: '#fca5a5',
                        borderRadius: '6px',
                        padding: '3px 9px',
                        fontSize: '11px',
                        fontWeight: '800',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                    }}
                >
                    <RotateCcw size={11} /> {t('clearSignature') || 'Clear Sign'}
                </button>
            </div>
            <div style={{ position: 'relative', borderRadius: '12px', overflow: 'hidden', border: hasInk ? '2px solid #10b981' : '2px dashed rgba(251, 191, 36, 0.5)', background: '#ffffff' }}>
                <canvas
                    ref={canvasRef}
                    onMouseDown={startDraw}
                    onMouseMove={draw}
                    onMouseUp={endDraw}
                    onMouseLeave={endDraw}
                    onTouchStart={startDraw}
                    onTouchMove={draw}
                    onTouchEnd={endDraw}
                    style={{
                        width: '100%',
                        height: '165px',
                        display: 'block',
                        touchAction: 'none',
                        cursor: 'crosshair'
                    }}
                />
                {!hasInk && (
                    <div style={{
                        position: 'absolute',
                        inset: 0,
                        pointerEvents: 'none',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#94a3b8',
                        padding: '10px',
                        textAlign: 'center'
                    }}>
                        <span style={{ fontSize: '12.5px', fontWeight: '700' }}>
                            ✍️ {t('signHerePrompt') || 'Please ask Guest to sign cleanly inside this box'}
                        </span>
                        {guestName && (
                            <span style={{ fontSize: '11px', color: '#64748b', marginTop: '3px' }}>
                                ({guestName})
                            </span>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default function DutySlipModal({
    duty,
    company,
    driverInfo,
    token,
    onClose,
    onUpdated,
    readOnly = false,
    isAdmin = false
}) {
    const { t } = useLanguage();
    const slip = duty?.dutySlip || {};
    const slipStatus = slip.status || 'Pending';

    // Shared form states for Open / Close steps
    const [openingKmInput, setOpeningKmInput] = useState(
        slip.openingKm !== null && slip.openingKm !== undefined ? String(slip.openingKm) : ''
    );
    const [openKmPhotoFile, setOpenKmPhotoFile] = useState(null);
    const [openKmPhotoPreview, setOpenKmPhotoPreview] = useState(slip.openingKmPhoto || '');

    const [closingKmInput, setClosingKmInput] = useState(
        slip.closingKm !== null && slip.closingKm !== undefined ? String(slip.closingKm) : ''
    );
    const [closeKmPhotoFile, setCloseKmPhotoFile] = useState(null);
    const [closeKmPhotoPreview, setCloseKmPhotoPreview] = useState(slip.closingKmPhoto || '');

    const [signatureFile, setSignatureFile] = useState(null);
    const [signedByName, setSignedByName] = useState(slip.signedByName || duty?.clientName || '');
    const [guestRating, setGuestRating] = useState(slip.guestRating || 5);
    const [cashCollected, setCashCollected] = useState(slip.cashCollected ? String(slip.cashCollected) : '');
    const [driverRemarks, setDriverRemarks] = useState(slip.driverRemarks || '');

    // Admin Extra KM (Office -> Pickup & Drop -> Office) states
    const [extraPickupKm, setExtraPickupKm] = useState(slip.extraPickupKm ? String(slip.extraPickupKm) : '');
    const [extraReturnKm, setExtraReturnKm] = useState(slip.extraReturnKm ? String(slip.extraReturnKm) : '');
    const [extraKmManual, setExtraKmManual] = useState(
        slip.extraKm && !(Number(slip.extraPickupKm) > 0 || Number(slip.extraReturnKm) > 0)
            ? String(slip.extraKm)
            : ''
    );
    const [extraKmNote, setExtraKmNote] = useState(slip.extraKmNote || '');
    const [savingExtraKm, setSavingExtraKm] = useState(false);
    const [extraKmSavedMsg, setExtraKmSavedMsg] = useState('');

    const [showLiveCamera, setShowLiveCamera] = useState(false);
    const [cameraTarget, setCameraTarget] = useState('open'); // 'open' | 'close'
    const [zoomImageUrl, setZoomImageUrl] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [downloadingPdf, setDownloadingPdf] = useState(false);

    // Inline rear camera refs
    const videoRef = useRef(null);
    const camCanvasRef = useRef(null);
    const streamRef = useRef(null);
    const [camErr, setCamErr] = useState('');

    useEffect(() => {
        if (!showLiveCamera) return;
        let cancelled = false;
        (async () => {
            try {
                setCamErr('');
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: 'environment', width: { ideal: 1024 }, height: { ideal: 768 } }
                });
                if (cancelled) {
                    stream.getTracks().forEach(tr => tr.stop());
                    return;
                }
                streamRef.current = stream;
                if (videoRef.current) videoRef.current.srcObject = stream;
            } catch (err) {
                setCamErr(t('cameraError') || 'Camera permission denied or unavailable. Use Gallery / File option below.');
            }
        })();
        return () => {
            cancelled = true;
            if (streamRef.current) {
                streamRef.current.getTracks().forEach(tr => tr.stop());
                streamRef.current = null;
            }
        };
    }, [showLiveCamera]);

    if (!duty) return null;

    const handleCaptureCamera = () => {
        const video = videoRef.current;
        const canvas = camCanvasRef.current;
        if (!video || !canvas) return;
        canvas.width = video.videoWidth || 800;
        canvas.height = video.videoHeight || 600;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
            if (!blob) return;
            const file = new File([blob], `${cameraTarget}_km_${Date.now()}.jpg`, { type: 'image/jpeg' });
            const preview = canvas.toDataURL('image/jpeg', 0.7);
            if (cameraTarget === 'open') {
                setOpenKmPhotoFile(file);
                setOpenKmPhotoPreview(preview);
            } else {
                setCloseKmPhotoFile(file);
                setCloseKmPhotoPreview(preview);
            }
            setShowLiveCamera(false);
        }, 'image/jpeg', 0.72);
    };

    const handleFileSelect = (target, e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            if (target === 'open') {
                setOpenKmPhotoFile(file);
                setOpenKmPhotoPreview(reader.result);
            } else {
                setCloseKmPhotoFile(file);
                setCloseKmPhotoPreview(reader.result);
            }
        };
        reader.readAsDataURL(file);
    };

    const getGPSLocation = async () => {
        let latitude = 0;
        let longitude = 0;
        let address = '';
        try {
            const pos = await new Promise((resolve, reject) => {
                const timer = setTimeout(() => reject(new Error('GPS timeout')), 3500);
                navigator.geolocation.getCurrentPosition(
                    (p) => { clearTimeout(timer); resolve(p); },
                    (err) => { clearTimeout(timer); reject(err); },
                    { enableHighAccuracy: true, maximumAge: 10000, timeout: 3500 }
                );
            });
            latitude = pos.coords.latitude;
            longitude = pos.coords.longitude;
            address = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
        } catch (_) {}
        return { latitude, longitude, address };
    };

    const handleSubmitOpen = async (e) => {
        e.preventDefault();
        setErrorMsg('');
        const kmVal = Number(openingKmInput);
        if (openingKmInput === '' || Number.isNaN(kmVal) || kmVal < 0) {
            setErrorMsg('Please enter valid Opening KM reading.');
            return;
        }
        if (!openKmPhotoFile) {
            setErrorMsg('Please capture/upload Opening KM meter photo.');
            return;
        }
        try {
            setSubmitting(true);
            const gps = await getGPSLocation();
            const fd = new FormData();
            fd.append('openingKm', String(kmVal));
            fd.append('kmPhoto', openKmPhotoFile);
            fd.append('driverRemarks', driverRemarks);
            fd.append('latitude', String(gps.latitude));
            fd.append('longitude', String(gps.longitude));
            fd.append('address', gps.address);

            const { data } = await axios.post(`/api/driver/duty-slip/${duty._id}/open`, fd, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'multipart/form-data'
                }
            });
            onUpdated && onUpdated(data.dutySlip);
        } catch (err) {
            setErrorMsg(err.response?.data?.message || 'Failed to open ride.');
        } finally {
            setSubmitting(false);
        }
    };

    const openKmNumeric = slip.openingKm !== null && slip.openingKm !== undefined ? Number(slip.openingKm) : null;
    const closeKmNumeric = closingKmInput !== '' ? Number(closingKmInput) : null;
    const liveTotalKm = (openKmNumeric !== null && closeKmNumeric !== null && !Number.isNaN(closeKmNumeric))
        ? (closeKmNumeric - openKmNumeric)
        : null;

    const handleSubmitClose = async (e) => {
        e.preventDefault();
        setErrorMsg('');
        const kmVal = Number(closingKmInput);
        if (closingKmInput === '' || Number.isNaN(kmVal) || kmVal < 0) {
            setErrorMsg('Please enter valid Closing KM reading.');
            return;
        }
        if (openKmNumeric !== null && kmVal < openKmNumeric) {
            setErrorMsg(`Closing KM (${kmVal}) cannot be less than Opening KM (${openKmNumeric}).`);
            return;
        }
        if (!closeKmPhotoFile) {
            setErrorMsg('Please capture/upload Closing KM meter photo.');
            return;
        }
        if (!signatureFile) {
            setErrorMsg('Guest Digital Signature is mandatory to close the duty slip.');
            return;
        }
        try {
            setSubmitting(true);
            const gps = await getGPSLocation();
            const fd = new FormData();
            fd.append('closingKm', String(kmVal));
            fd.append('kmPhoto', closeKmPhotoFile);
            fd.append('guestSignature', signatureFile);
            fd.append('signedByName', signedByName || duty.clientName || 'Guest');
            fd.append('guestRating', String(guestRating || 5));
            fd.append('cashCollected', String(Number(cashCollected) || 0));
            fd.append('driverRemarks', driverRemarks || '');
            fd.append('latitude', String(gps.latitude));
            fd.append('longitude', String(gps.longitude));
            fd.append('address', gps.address);

            const { data } = await axios.post(`/api/driver/duty-slip/${duty._id}/close`, fd, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'multipart/form-data'
                }
            });
            onUpdated && onUpdated(data.dutySlip);
        } catch (err) {
            setErrorMsg(err.response?.data?.message || 'Failed to close duty slip.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDownloadPDF = async () => {
        try {
            setDownloadingPdf(true);
            await generateDutySlipPDF(duty, company, driverInfo);
        } finally {
            setDownloadingPdf(false);
        }
    };

    const handleShareWhatsApp = () => {
        const phone = (duty.mobileNumber || '').replace(/\D/g, '').slice(-10);
        const s = slip;
        const tripKmVal = Number(s.totalKm || 0);
        const extraKmVal = Number(s.extraKm || 0);
        const grandTotalKm = tripKmVal + extraKmVal;
        const msg = `*Digital Duty Slip — ${company?.name || 'LogKaro'}*\n` +
            `Slip No: *${s.slipNumber || 'N/A'}*\n` +
            `Guest: *${duty.clientName || 'Guest'}*\n` +
            `Vehicle: *${duty.vehicleNumber || duty.vehicle?.carNumber || 'Cab'}*\n` +
            `Duty: ${duty.duty || duty.itinerary || 'Tour'}\n\n` +
            `Opening KM: *${s.openingKm ?? '—'} KM*\n` +
            `Closing KM: *${s.closingKm ?? '—'} KM*\n` +
            `Guest Trip KM: *${tripKmVal} KM*\n` +
            (extraKmVal > 0 ? `Extra Office KM: *+${extraKmVal} KM*\nTotal Vehicle KM: *${grandTotalKm} KM*\n` : '') +
            (Number(s.cashCollected) > 0 ? `Cash Collected: ₹${s.cashCollected}\n` : '') +
            `\nDigitally Signed & Completed ✅`;
        const waUrl = phone
            ? `https://wa.me/91${phone}?text=${encodeURIComponent(msg)}`
            : `https://wa.me/?text=${encodeURIComponent(msg)}`;
        window.open(waUrl, '_blank', 'noreferrer');
    };

    const computedSplitExtra = (Math.max(0, Number(extraPickupKm) || 0)) + (Math.max(0, Number(extraReturnKm) || 0));
    const effectiveExtraKm = computedSplitExtra > 0 ? computedSplitExtra : Math.max(0, Number(extraKmManual) || 0);
    const guestTripKm = Number(slip.totalKm || 0);
    const liveGrandTotalKm = guestTripKm + effectiveExtraKm;

    const handleSaveExtraKm = async (e) => {
        e.preventDefault();
        setErrorMsg('');
        setExtraKmSavedMsg('');
        try {
            setSavingExtraKm(true);
            const config = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
            const { data } = await axios.put(
                `/api/drs/${duty._id}/duty-slip-extra-km`,
                {
                    extraPickupKm: Math.max(0, Number(extraPickupKm) || 0),
                    extraReturnKm: Math.max(0, Number(extraReturnKm) || 0),
                    extraKm: effectiveExtraKm,
                    extraKmNote
                },
                config
            );
            setExtraKmSavedMsg('Extra Office KM saved!');
            onUpdated && onUpdated(data.dutySlip);
        } catch (err) {
            setErrorMsg(err.response?.data?.message || 'Failed to save Extra Office KM.');
        } finally {
            setSavingExtraKm(false);
        }
    };

    const formatTimeOnly = (val) => {
        if (!val) return '—';
        const d = new Date(val);
        if (isNaN(d.getTime())) return '—';
        return d.toLocaleString('en-IN', {
            timeZone: 'Asia/Kolkata',
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        });
    };

    const inputStyle = {
        width: '100%',
        padding: '11px 12px',
        borderRadius: '10px',
        background: '#070d1a',
        border: '1px solid rgba(255,255,255,0.16)',
        color: '#ffffff',
        fontSize: '15px',
        fontWeight: '800',
        outline: 'none',
        boxSizing: 'border-box'
    };

    return (
        <div
            style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(0,0,0,0.82)',
                backdropFilter: 'blur(6px)',
                zIndex: 100005,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '12px'
            }}
            onClick={onClose}
        >
            <div
                style={{
                    width: '100%',
                    maxWidth: '540px',
                    maxHeight: '92vh',
                    background: 'linear-gradient(155deg, #0f172a 0%, #090e1a 100%)',
                    border: '1px solid rgba(255,255,255,0.15)',
                    borderRadius: '20px',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    boxShadow: '0 25px 60px rgba(0,0,0,0.8)',
                    color: '#ffffff'
                }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div style={{
                    padding: '14px 18px',
                    borderBottom: '1px solid rgba(255,255,255,0.1)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    background: 'rgba(255,255,255,0.03)'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{
                            width: '38px',
                            height: '38px',
                            borderRadius: '11px',
                            background: slipStatus === 'Closed' ? 'rgba(16,185,129,0.2)' : (slipStatus === 'Opened' ? 'rgba(245,158,11,0.2)' : 'rgba(56,189,248,0.2)'),
                            border: `1px solid ${slipStatus === 'Closed' ? 'rgba(16,185,129,0.45)' : (slipStatus === 'Opened' ? 'rgba(245,158,11,0.45)' : 'rgba(56,189,248,0.45)')}`,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }}>
                            <FileText size={18} color={slipStatus === 'Closed' ? '#34d399' : (slipStatus === 'Opened' ? '#fbbf24' : '#38bdf8')} />
                        </div>
                        <div>
                            <div style={{ fontSize: '15px', fontWeight: '900' }}>
                                {slip.slipNumber ? `Duty Slip #${slip.slipNumber}` : 'Digital Duty Slip'}
                            </div>
                            <div style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '700' }}>
                                {duty.clientName || 'Guest'} • {duty.vehicleNumber || duty.vehicle?.carNumber || 'Cab'}
                            </div>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '8px',
                            border: 'none',
                            background: 'rgba(255,255,255,0.08)',
                            color: '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer'
                        }}
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Body */}
                <div style={{ padding: '16px 18px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    {/* Trip Summary Strip */}
                    <div style={{
                        padding: '10px 12px',
                        borderRadius: '12px',
                        background: 'rgba(56, 189, 248, 0.07)',
                        border: '1px solid rgba(56, 189, 248, 0.22)',
                        fontSize: '12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px'
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                            <span style={{ fontWeight: '800', color: '#bae6fd' }}>📅 {duty.dateFormatted || 'Today'} • {duty.time || '09:00 AM'}</span>
                            <span style={{
                                padding: '2px 8px',
                                borderRadius: '6px',
                                fontSize: '10.5px',
                                fontWeight: '900',
                                background: slipStatus === 'Closed' ? 'rgba(16,185,129,0.22)' : (slipStatus === 'Opened' ? 'rgba(245,158,11,0.22)' : 'rgba(56,189,248,0.2)'),
                                color: slipStatus === 'Closed' ? '#34d399' : (slipStatus === 'Opened' ? '#fbbf24' : '#38bdf8')
                            }}>
                                {slipStatus === 'Closed' ? '✅ CLOSED & SIGNED' : (slipStatus === 'Opened' ? '🚗 RIDE RUNNING' : '🟡 READY TO OPEN')}
                            </span>
                        </div>
                        <div style={{ color: '#e2e8f0', fontWeight: '700' }}>
                            Route: {duty.duty || duty.itinerary || 'Tour Duty'}
                        </div>
                        {(duty.hotel || duty.pickupPoint) && (
                            <div style={{ color: '#94a3b8', fontSize: '11px' }}>
                                📍 Pickup: {duty.hotel || duty.pickupPoint}
                            </div>
                        )}
                    </div>

                    {errorMsg && (
                        <div style={{
                            padding: '10px 12px',
                            borderRadius: '10px',
                            background: 'rgba(239, 68, 68, 0.16)',
                            border: '1px solid rgba(239, 68, 68, 0.45)',
                            color: '#fca5a5',
                            fontSize: '12px',
                            fontWeight: '800',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px'
                        }}>
                            <AlertTriangle size={16} />
                            <span>{errorMsg}</span>
                        </div>
                    )}

                    {/* Live Camera Capture Overlay */}
                    {showLiveCamera && (
                        <div style={{
                            padding: '12px',
                            borderRadius: '14px',
                            background: '#050811',
                            border: '1px solid rgba(56,189,248,0.4)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '10px'
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontSize: '12.5px', fontWeight: '900', color: '#38bdf8' }}>
                                    📷 {cameraTarget === 'open' ? (t('openingKmPhoto') || 'Opening KM Photo') : (t('closingKmPhoto') || 'Closing KM Photo')}
                                </span>
                                <button type="button" onClick={() => setShowLiveCamera(false)} style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
                                    <X size={16} />
                                </button>
                            </div>
                            {camErr ? (
                                <div style={{ color: '#fca5a5', fontSize: '12px', textAlign: 'center', padding: '16px' }}>{camErr}</div>
                            ) : (
                                <>
                                    <video ref={videoRef} autoPlay playsInline style={{ width: '100%', borderRadius: '10px', background: '#000', maxHeight: '260px', objectFit: 'cover' }} />
                                    <button
                                        type="button"
                                        onClick={handleCaptureCamera}
                                        style={{
                                            padding: '12px',
                                            borderRadius: '10px',
                                            background: 'linear-gradient(135deg, #0ea5e9, #2563eb)',
                                            color: '#fff',
                                            fontWeight: '900',
                                            fontSize: '13.5px',
                                            border: 'none',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '8px'
                                        }}
                                    >
                                        <Camera size={16} /> {t('capture') || 'Capture KM Meter'}
                                    </button>
                                </>
                            )}
                            <canvas ref={camCanvasRef} style={{ display: 'none' }} />
                        </div>
                    )}

                    {/* STATE 1: OPEN RIDE */}
                    {!readOnly && slipStatus === 'Pending' && (
                        <form onSubmit={handleSubmitOpen} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '800', color: '#93c5fd', marginBottom: '6px', textTransform: 'uppercase' }}>
                                    1. {t('openingKm') || 'Opening KM Reading'} *
                                </label>
                                <input
                                    type="number"
                                    inputMode="numeric"
                                    min="0"
                                    required
                                    placeholder="e.g. 42580"
                                    value={openingKmInput}
                                    onChange={(e) => setOpeningKmInput(e.target.value)}
                                    style={inputStyle}
                                />
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '800', color: '#93c5fd', marginBottom: '6px', textTransform: 'uppercase' }}>
                                    2. {t('openingKmPhoto') || 'Opening KM Odometer Photo'} *
                                </label>
                                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                    <button
                                        type="button"
                                        onClick={() => { setCameraTarget('open'); setShowLiveCamera(true); }}
                                        style={{
                                            flex: 1,
                                            minWidth: '140px',
                                            padding: '11px',
                                            borderRadius: '10px',
                                            background: 'rgba(14, 165, 233, 0.16)',
                                            border: '1px solid rgba(14, 165, 233, 0.45)',
                                            color: '#38bdf8',
                                            fontWeight: '800',
                                            fontSize: '12.5px',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '6px'
                                        }}
                                    >
                                        <Camera size={16} /> Live Camera
                                    </button>
                                    <label style={{
                                        flex: 1,
                                        minWidth: '140px',
                                        padding: '11px',
                                        borderRadius: '10px',
                                        background: 'rgba(255,255,255,0.06)',
                                        border: '1px solid rgba(255,255,255,0.16)',
                                        color: '#e2e8f0',
                                        fontWeight: '800',
                                        fontSize: '12.5px',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '6px'
                                    }}>
                                        <Upload size={16} /> Upload / Phone Cam
                                        <input
                                            type="file"
                                            accept="image/*"
                                            capture="environment"
                                            onChange={(e) => handleFileSelect('open', e)}
                                            style={{ display: 'none' }}
                                        />
                                    </label>
                                </div>
                                {openKmPhotoPreview && (
                                    <div style={{ marginTop: '8px', position: 'relative', borderRadius: '10px', overflow: 'hidden', border: '1px solid rgba(16,185,129,0.5)' }}>
                                        <img src={openKmPhotoPreview} alt="Opening KM" style={{ width: '100%', maxHeight: '180px', objectFit: 'cover', display: 'block' }} />
                                        <span style={{ position: 'absolute', bottom: '6px', left: '8px', background: 'rgba(0,0,0,0.7)', color: '#34d399', padding: '2px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '800' }}>
                                            ✅ Photo Attached
                                        </span>
                                    </div>
                                )}
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '800', color: '#94a3b8', marginBottom: '6px', textTransform: 'uppercase' }}>
                                    Opening Remarks (Optional)
                                </label>
                                <input
                                    type="text"
                                    placeholder="e.g. Guest picked up from Airport on time"
                                    value={driverRemarks}
                                    onChange={(e) => setDriverRemarks(e.target.value)}
                                    style={{ ...inputStyle, fontSize: '13px', fontWeight: '600' }}
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={submitting}
                                style={{
                                    padding: '13px',
                                    borderRadius: '12px',
                                    background: submitting ? '#334155' : 'linear-gradient(135deg, #10b981, #059669)',
                                    color: '#ffffff',
                                    border: 'none',
                                    fontWeight: '900',
                                    fontSize: '14px',
                                    cursor: submitting ? 'not-allowed' : 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '8px',
                                    boxShadow: '0 6px 20px rgba(16, 185, 129, 0.35)'
                                }}
                            >
                                <Car size={18} />
                                <span>{submitting ? 'Opening Ride...' : (t('submitOpenRide') || 'Open Ride & Save Start KM')}</span>
                            </button>
                        </form>
                    )}

                    {/* STATE 2: CLOSE RIDE + GUEST DIGITAL SIGNATURE */}
                    {!readOnly && slipStatus === 'Opened' && (
                        <form onSubmit={handleSubmitClose} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                            {/* Recorded Opening Summary */}
                            <div style={{
                                padding: '10px 12px',
                                borderRadius: '12px',
                                background: 'rgba(16, 185, 129, 0.08)',
                                border: '1px solid rgba(16, 185, 129, 0.3)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '10px'
                            }}>
                                <div>
                                    <div style={{ fontSize: '10.5px', color: '#34d399', fontWeight: '800', textTransform: 'uppercase' }}>
                                        Opened Record
                                    </div>
                                    <div style={{ fontSize: '14px', fontWeight: '900', color: '#ffffff' }}>
                                        Open KM: {slip.openingKm?.toLocaleString('en-IN')} KM
                                    </div>
                                    <div style={{ fontSize: '11px', color: '#cbd5e1' }}>
                                        At {formatTimeOnly(slip.openedAt)}
                                    </div>
                                </div>
                                {slip.openingKmPhoto && (
                                    <img
                                        src={slip.openingKmPhoto}
                                        alt="Open KM"
                                        onClick={() => setZoomImageUrl(slip.openingKmPhoto)}
                                        style={{ width: '58px', height: '46px', borderRadius: '8px', objectFit: 'cover', cursor: 'pointer', border: '1px solid rgba(255,255,255,0.2)' }}
                                        title="Tap to zoom Opening KM Photo"
                                    />
                                )}
                            </div>

                            {/* Closing KM Reading + Live Total KM */}
                            <div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                    <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#fbbf24', textTransform: 'uppercase' }}>
                                        1. {t('closingKm') || 'Closing KM Reading'} *
                                    </label>
                                    {liveTotalKm !== null && (
                                        <span style={{
                                            fontSize: '11.5px',
                                            fontWeight: '900',
                                            color: liveTotalKm >= 0 ? '#4ade80' : '#f87171',
                                            background: liveTotalKm >= 0 ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.16)',
                                            padding: '2px 8px',
                                            borderRadius: '6px'
                                        }}>
                                            {liveTotalKm >= 0 ? `Total Run: ${liveTotalKm.toLocaleString('en-IN')} KM` : 'Invalid (< Open KM)'}
                                        </span>
                                    )}
                                </div>
                                <input
                                    type="number"
                                    inputMode="numeric"
                                    min={openKmNumeric || 0}
                                    required
                                    placeholder={openKmNumeric !== null ? `Must be >= ${openKmNumeric}` : 'Enter Closing KM'}
                                    value={closingKmInput}
                                    onChange={(e) => setClosingKmInput(e.target.value)}
                                    style={inputStyle}
                                />
                            </div>

                            {/* Closing KM Photo */}
                            <div>
                                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '800', color: '#fbbf24', marginBottom: '6px', textTransform: 'uppercase' }}>
                                    2. {t('closingKmPhoto') || 'Closing KM Odometer Photo'} *
                                </label>
                                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                    <button
                                        type="button"
                                        onClick={() => { setCameraTarget('close'); setShowLiveCamera(true); }}
                                        style={{
                                            flex: 1,
                                            minWidth: '140px',
                                            padding: '11px',
                                            borderRadius: '10px',
                                            background: 'rgba(245, 158, 11, 0.16)',
                                            border: '1px solid rgba(245, 158, 11, 0.45)',
                                            color: '#fbbf24',
                                            fontWeight: '800',
                                            fontSize: '12.5px',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '6px'
                                        }}
                                    >
                                        <Camera size={16} /> Live Camera
                                    </button>
                                    <label style={{
                                        flex: 1,
                                        minWidth: '140px',
                                        padding: '11px',
                                        borderRadius: '10px',
                                        background: 'rgba(255,255,255,0.06)',
                                        border: '1px solid rgba(255,255,255,0.16)',
                                        color: '#e2e8f0',
                                        fontWeight: '800',
                                        fontSize: '12.5px',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '6px'
                                    }}>
                                        <Upload size={16} /> Upload / Phone Cam
                                        <input
                                            type="file"
                                            accept="image/*"
                                            capture="environment"
                                            onChange={(e) => handleFileSelect('close', e)}
                                            style={{ display: 'none' }}
                                        />
                                    </label>
                                </div>
                                {closeKmPhotoPreview && (
                                    <div style={{ marginTop: '8px', position: 'relative', borderRadius: '10px', overflow: 'hidden', border: '1px solid rgba(16,185,129,0.5)' }}>
                                        <img src={closeKmPhotoPreview} alt="Closing KM" style={{ width: '100%', maxHeight: '170px', objectFit: 'cover', display: 'block' }} />
                                        <span style={{ position: 'absolute', bottom: '6px', left: '8px', background: 'rgba(0,0,0,0.7)', color: '#34d399', padding: '2px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '800' }}>
                                            ✅ Closing Photo Attached
                                        </span>
                                    </div>
                                )}
                            </div>

                            {/* Cash Collected & Remarks */}
                            <div style={{
                                padding: '12px',
                                borderRadius: '12px',
                                background: 'rgba(255,255,255,0.03)',
                                border: '1px solid rgba(255,255,255,0.08)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '10px'
                            }}>
                                <div style={{ fontSize: '11px', fontWeight: '800', color: '#94a3b8', textTransform: 'uppercase' }}>
                                    3. Cash Collected & Remarks (Optional)
                                </div>
                                <div>
                                    <label style={{ fontSize: '10.5px', color: '#86efac', display: 'block', marginBottom: '3px' }}>Cash From Guest (₹)</label>
                                    <input type="number" min="0" placeholder="0" value={cashCollected} onChange={e => setCashCollected(e.target.value)} style={{ ...inputStyle, padding: '8px 10px', fontSize: '13px', borderColor: 'rgba(74,222,128,0.35)' }} />
                                </div>
                                <input
                                    type="text"
                                    placeholder="Driver / Guest Remarks (Optional)"
                                    value={driverRemarks}
                                    onChange={(e) => setDriverRemarks(e.target.value)}
                                    style={{ ...inputStyle, padding: '8px 10px', fontSize: '12.5px', fontWeight: '600' }}
                                />
                            </div>

                            {/* Guest Name & Rating */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '10px', alignItems: 'end' }}>
                                <div>
                                    <label style={{ fontSize: '11px', fontWeight: '800', color: '#cbd5e1', display: 'block', marginBottom: '4px' }}>
                                        Signed By (Guest Name)
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="Guest Name"
                                        value={signedByName}
                                        onChange={(e) => setSignedByName(e.target.value)}
                                        style={{ ...inputStyle, padding: '8px 10px', fontSize: '13px' }}
                                    />
                                </div>
                                <div>
                                    <label style={{ fontSize: '11px', fontWeight: '800', color: '#cbd5e1', display: 'block', marginBottom: '4px' }}>
                                        Guest Rating
                                    </label>
                                    <div style={{ display: 'flex', gap: '3px', padding: '7px 8px', background: '#070d1a', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.14)' }}>
                                        {[1, 2, 3, 4, 5].map(st => (
                                            <Star
                                                key={st}
                                                size={18}
                                                onClick={() => setGuestRating(st)}
                                                fill={st <= guestRating ? '#fbbf24' : 'none'}
                                                color={st <= guestRating ? '#fbbf24' : '#475569'}
                                                style={{ cursor: 'pointer' }}
                                            />
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Guest Digital Signature Pad */}
                            <GuestSignaturePad
                                guestName={signedByName || duty.clientName}
                                onChange={setSignatureFile}
                            />

                            <button
                                type="submit"
                                disabled={submitting}
                                style={{
                                    padding: '13px',
                                    borderRadius: '12px',
                                    background: submitting ? '#334155' : 'linear-gradient(135deg, #10b981, #059669)',
                                    color: '#ffffff',
                                    border: 'none',
                                    fontWeight: '900',
                                    fontSize: '14px',
                                    cursor: submitting ? 'not-allowed' : 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '8px',
                                    boxShadow: '0 6px 20px rgba(16, 185, 129, 0.35)'
                                }}
                            >
                                <CheckCircle size={18} />
                                <span>{submitting ? 'Submitting Slip...' : (t('submitCloseRide') || 'Submit & Close Duty Slip')}</span>
                            </button>
                        </form>
                    )}

                    {/* STATE 3: CLOSED RECEIPT VIEW (OR READ-ONLY VIEW FOR ADMIN / OPENED SLIP) */}
                    {(slipStatus === 'Closed' || readOnly) && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            {/* Distance & Time Stats */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                                <div style={{ padding: '10px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', textAlign: 'center' }}>
                                    <div style={{ fontSize: '10px', color: '#94a3b8', fontWeight: '800' }}>OPENING KM</div>
                                    <div style={{ fontSize: '15px', fontWeight: '950', color: '#38bdf8', marginTop: '2px' }}>
                                        {slip.openingKm !== null && slip.openingKm !== undefined ? slip.openingKm.toLocaleString('en-IN') : '—'}
                                    </div>
                                    <div style={{ fontSize: '10px', color: '#64748b' }}>{formatTimeOnly(slip.openedAt)}</div>
                                </div>
                                <div style={{ padding: '10px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', textAlign: 'center' }}>
                                    <div style={{ fontSize: '10px', color: '#94a3b8', fontWeight: '800' }}>CLOSING KM</div>
                                    <div style={{ fontSize: '15px', fontWeight: '950', color: '#fbbf24', marginTop: '2px' }}>
                                        {slip.closingKm !== null && slip.closingKm !== undefined ? slip.closingKm.toLocaleString('en-IN') : '—'}
                                    </div>
                                    <div style={{ fontSize: '10px', color: '#64748b' }}>{formatTimeOnly(slip.closedAt)}</div>
                                </div>
                                <div style={{ padding: '10px', borderRadius: '12px', background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.35)', textAlign: 'center' }}>
                                    <div style={{ fontSize: '10px', color: '#34d399', fontWeight: '800' }}>TOTAL KM</div>
                                    <div style={{ fontSize: '16px', fontWeight: '950', color: '#4ade80', marginTop: '2px' }}>
                                        {Number(slip.totalKm || 0).toLocaleString('en-IN')}
                                    </div>
                                    <div style={{ fontSize: '10px', color: '#a7f3d0' }}>
                                        {slip.durationMinutes ? `${Math.floor(slip.durationMinutes / 60)}h ${slip.durationMinutes % 60}m` : '—'}
                                    </div>
                                </div>
                            </div>

                            {/* Extra Office KM Breakdown + Admin Editor (Office -> Pickup & Drop -> Office) */}
                            {(isAdmin || Number(slip.extraKm) > 0) && (
                                <div style={{
                                    padding: '12px',
                                    borderRadius: '12px',
                                    background: 'rgba(245, 158, 11, 0.08)',
                                    border: '1px solid rgba(245, 158, 11, 0.35)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '10px'
                                }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                        <span style={{ fontSize: '11.5px', fontWeight: '900', color: '#fbbf24', textTransform: 'uppercase' }}>
                                            🏢 Extra Office / Garage KM (Office → Pickup & Drop → Office)
                                        </span>
                                        <span style={{
                                            fontSize: '12px',
                                            fontWeight: '950',
                                            color: '#4ade80',
                                            background: 'rgba(16, 185, 129, 0.16)',
                                            border: '1px solid rgba(16, 185, 129, 0.4)',
                                            padding: '3px 9px',
                                            borderRadius: '7px'
                                        }}>
                                            Grand Total: {(isAdmin ? liveGrandTotalKm : (Number(slip.totalWithExtraKm) || (Number(slip.totalKm || 0) + Number(slip.extraKm || 0)))).toLocaleString('en-IN')} KM
                                        </span>
                                    </div>

                                    {isAdmin ? (
                                        <form onSubmit={handleSaveExtraKm} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                                                <div>
                                                    <label style={{ fontSize: '10px', color: '#cbd5e1', display: 'block', marginBottom: '3px' }}>Office → Pickup (KM)</label>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="0.1"
                                                        placeholder="0"
                                                        value={extraPickupKm}
                                                        onChange={(e) => setExtraPickupKm(e.target.value)}
                                                        style={{ ...inputStyle, padding: '7px 9px', fontSize: '13px' }}
                                                    />
                                                </div>
                                                <div>
                                                    <label style={{ fontSize: '10px', color: '#cbd5e1', display: 'block', marginBottom: '3px' }}>Drop → Office (KM)</label>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="0.1"
                                                        placeholder="0"
                                                        value={extraReturnKm}
                                                        onChange={(e) => setExtraReturnKm(e.target.value)}
                                                        style={{ ...inputStyle, padding: '7px 9px', fontSize: '13px' }}
                                                    />
                                                </div>
                                                <div>
                                                    <label style={{ fontSize: '10px', color: '#fbbf24', display: 'block', marginBottom: '3px' }}>Total Extra (KM)</label>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="0.1"
                                                        placeholder="0"
                                                        disabled={computedSplitExtra > 0}
                                                        value={computedSplitExtra > 0 ? String(computedSplitExtra) : extraKmManual}
                                                        onChange={(e) => setExtraKmManual(e.target.value)}
                                                        style={{
                                                            ...inputStyle,
                                                            padding: '7px 9px',
                                                            fontSize: '13px',
                                                            color: '#fbbf24',
                                                            opacity: computedSplitExtra > 0 ? 0.8 : 1
                                                        }}
                                                        title={computedSplitExtra > 0 ? 'Auto-summed from Office -> Pickup + Drop -> Office' : 'Enter combined extra KM'}
                                                    />
                                                </div>
                                            </div>

                                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                                <input
                                                    type="text"
                                                    placeholder="Extra KM Remark (e.g. Office to Udaipur Airport pickup & back)"
                                                    value={extraKmNote}
                                                    onChange={(e) => setExtraKmNote(e.target.value)}
                                                    style={{ ...inputStyle, flex: 1, padding: '7px 10px', fontSize: '12px', fontWeight: '600' }}
                                                />
                                                <button
                                                    type="submit"
                                                    disabled={savingExtraKm}
                                                    style={{
                                                        padding: '8px 14px',
                                                        borderRadius: '9px',
                                                        border: 'none',
                                                        background: savingExtraKm ? '#475569' : 'linear-gradient(135deg, #f59e0b, #d97706)',
                                                        color: '#000',
                                                        fontWeight: '900',
                                                        fontSize: '12px',
                                                        cursor: savingExtraKm ? 'not-allowed' : 'pointer',
                                                        whiteSpace: 'nowrap'
                                                    }}
                                                >
                                                    {savingExtraKm ? 'Saving...' : 'Save Extra KM'}
                                                </button>
                                            </div>
                                            {extraKmSavedMsg && (
                                                <div style={{ fontSize: '11px', fontWeight: '800', color: '#4ade80' }}>
                                                    ✅ {extraKmSavedMsg} ({guestTripKm} Trip KM + {effectiveExtraKm} Extra KM = {liveGrandTotalKm} Total KM)
                                                </div>
                                            )}
                                        </form>
                                    ) : (
                                        <div style={{ fontSize: '12px', color: '#e2e8f0', display: 'flex', gap: '12px', flexWrap: 'wrap', fontWeight: '700' }}>
                                            {Number(slip.extraPickupKm) > 0 && <span>Office → Pickup: <strong style={{ color: '#fbbf24' }}>{slip.extraPickupKm} KM</strong></span>}
                                            {Number(slip.extraReturnKm) > 0 && <span>Drop → Office: <strong style={{ color: '#fbbf24' }}>{slip.extraReturnKm} KM</strong></span>}
                                            <span>Total Extra: <strong style={{ color: '#fbbf24' }}>+{slip.extraKm} KM</strong></span>
                                            {slip.extraKmNote && <span style={{ color: '#94a3b8' }}>({slip.extraKmNote})</span>}
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Odometer Proofs + Guest Signature */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
                                <div style={{ padding: '8px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
                                    <div style={{ fontSize: '10.5px', fontWeight: '800', color: '#93c5fd', marginBottom: '6px' }}>📷 Opening KM Photo</div>
                                    {slip.openingKmPhoto ? (
                                        <img
                                            src={slip.openingKmPhoto}
                                            alt="Opening KM"
                                            onClick={() => setZoomImageUrl(slip.openingKmPhoto)}
                                            style={{ width: '100%', height: '110px', objectFit: 'cover', borderRadius: '8px', cursor: 'pointer' }}
                                        />
                                    ) : (
                                        <div style={{ height: '110px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: '11px' }}>Not captured</div>
                                    )}
                                </div>
                                <div style={{ padding: '8px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
                                    <div style={{ fontSize: '10.5px', fontWeight: '800', color: '#fde68a', marginBottom: '6px' }}>📷 Closing KM Photo</div>
                                    {slip.closingKmPhoto ? (
                                        <img
                                            src={slip.closingKmPhoto}
                                            alt="Closing KM"
                                            onClick={() => setZoomImageUrl(slip.closingKmPhoto)}
                                            style={{ width: '100%', height: '110px', objectFit: 'cover', borderRadius: '8px', cursor: 'pointer' }}
                                        />
                                    ) : (
                                        <div style={{ height: '110px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: '11px' }}>Not captured</div>
                                    )}
                                </div>
                            </div>

                            {slip.guestSignatureUrl && (
                                <div style={{ padding: '10px 12px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.1)' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                        <span style={{ fontSize: '11px', fontWeight: '800', color: '#4ade80' }}>
                                            ✍️ Guest Signature ({slip.signedByName || duty.clientName})
                                        </span>
                                        {Number(slip.guestRating) > 0 && (
                                            <span style={{ fontSize: '11px', color: '#fbbf24', fontWeight: '800' }}>
                                                {'⭐'.repeat(slip.guestRating)} ({slip.guestRating}/5)
                                            </span>
                                        )}
                                    </div>
                                    <div style={{ background: '#ffffff', borderRadius: '8px', padding: '6px', textAlign: 'center' }}>
                                        <img
                                            src={slip.guestSignatureUrl}
                                            alt="Guest Signature"
                                            onClick={() => setZoomImageUrl(slip.guestSignatureUrl)}
                                            style={{ maxHeight: '95px', maxWidth: '100%', objectFit: 'contain', cursor: 'pointer' }}
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Cash, Remarks & GPS Summary */}
                            {(Number(slip.cashCollected) > 0 || slip.driverRemarks || slip.openLocation?.address || slip.closeLocation?.address) && (
                                <div style={{ padding: '10px 12px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', fontSize: '12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                    {Number(slip.cashCollected) > 0 && (
                                        <div style={{ fontWeight: '700' }}>
                                            Cash Collected: <strong style={{ color: '#4ade80' }}>₹{slip.cashCollected}</strong>
                                        </div>
                                    )}
                                    {slip.driverRemarks && (
                                        <div style={{ color: '#cbd5e1' }}>📝 Note: {slip.driverRemarks}</div>
                                    )}
                                    {(slip.openLocation?.address || slip.closeLocation?.address) && (
                                        <div style={{ color: '#94a3b8', fontSize: '10.5px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                                            {slip.openLocation?.address && <span><Navigation size={10} style={{ display: 'inline' }} /> Open GPS: {slip.openLocation.address}</span>}
                                            {slip.closeLocation?.address && <span><Navigation size={10} style={{ display: 'inline' }} /> Close GPS: {slip.closeLocation.address}</span>}
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Download PDF & WhatsApp Receipt Actions */}
                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                <button
                                    type="button"
                                    onClick={handleDownloadPDF}
                                    disabled={downloadingPdf}
                                    style={{
                                        flex: 1,
                                        minWidth: '160px',
                                        padding: '11px',
                                        borderRadius: '10px',
                                        background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
                                        color: '#ffffff',
                                        border: 'none',
                                        fontWeight: '900',
                                        fontSize: '13px',
                                        cursor: downloadingPdf ? 'wait' : 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '7px'
                                    }}
                                >
                                    <Download size={16} />
                                    <span>{downloadingPdf ? 'Preparing PDF...' : (t('downloadDutySlipPdf') || 'Download Slip PDF')}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={handleShareWhatsApp}
                                    style={{
                                        flex: 1,
                                        minWidth: '160px',
                                        padding: '11px',
                                        borderRadius: '10px',
                                        background: '#16a34a',
                                        color: '#ffffff',
                                        border: 'none',
                                        fontWeight: '900',
                                        fontSize: '13px',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '7px'
                                    }}
                                >
                                    💬 WhatsApp Slip Summary
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Zoom Overlay */}
                {zoomImageUrl && (
                    <div
                        style={{
                            position: 'fixed',
                            inset: 0,
                            background: 'rgba(0,0,0,0.92)',
                            zIndex: 100020,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '16px'
                        }}
                        onClick={() => setZoomImageUrl(null)}
                    >
                        <img src={zoomImageUrl} alt="Proof" style={{ maxWidth: '95vw', maxHeight: '88vh', borderRadius: '12px', objectFit: 'contain' }} />
                    </div>
                )}
            </div>
        </div>
    );
}
