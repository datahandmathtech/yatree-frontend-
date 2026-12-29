import { loadJsPDF } from './exportLoaders';

const loadImageAsDataUrl = (url) => {
    return new Promise((resolve) => {
        if (!url) return resolve(null);
        let finalUrl = url;
        if (typeof url === 'string' && !url.startsWith('http') && !url.startsWith('/') && !url.startsWith('data:')) {
            finalUrl = `https://superadmin.yatreedestination.com/uploads/${url}`;
        }
        const img = new Image();
        img.crossOrigin = 'Anonymous';
        img.onload = () => {
            try {
                const canvas = document.createElement('canvas');
                canvas.width = img.naturalWidth || img.width || 400;
                canvas.height = img.naturalHeight || img.height || 300;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0);
                resolve({
                    dataUrl: canvas.toDataURL('image/png'),
                    width: canvas.width,
                    height: canvas.height
                });
            } catch (e) {
                resolve(null);
            }
        };
        img.onerror = () => resolve(null);
        if (finalUrl.startsWith('http')) {
            img.src = `/api/admin/proxy-image?url=${encodeURIComponent(finalUrl)}`;
        } else {
            img.src = finalUrl;
        }
    });
};

const formatISTDateTime = (val) => {
    if (!val) return '—';
    const d = new Date(val);
    if (isNaN(d.getTime())) return String(val);
    return d.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    });
};

const formatDurationText = (mins) => {
    const m = Number(mins) || 0;
    if (m <= 0) return '—';
    const hrs = Math.floor(m / 60);
    const rem = m % 60;
    if (hrs === 0) return `${rem} min`;
    return `${hrs} hr ${rem} min`;
};

export const generateDutySlipPDF = async (duty, company = {}, driverInfo = {}) => {
    if (!duty) return;
    const slip = duty.dutySlip || {};
    const { jsPDF, autoTable } = await loadJsPDF();
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    const [logo, openImg, closeImg, signImg] = await Promise.all([
        loadImageAsDataUrl(company?.logoUrl || '/logos/logo.png'),
        loadImageAsDataUrl(slip.openingKmPhoto),
        loadImageAsDataUrl(slip.closingKmPhoto),
        loadImageAsDataUrl(slip.guestSignatureUrl)
    ]);

    // 1. Header Banner
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageWidth, 38, 'F');
    doc.setFillColor(245, 158, 11);
    doc.rect(0, 38, pageWidth, 2, 'F');

    if (logo?.dataUrl) {
        try {
            doc.addImage(logo.dataUrl, 'PNG', 12, 8, 22, 22);
        } catch (e) {}
    }

    const titleX = logo?.dataUrl ? 38 : 14;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.setTextColor(255, 255, 255);
    doc.text((company?.name || 'LOGKARO FLEET').toUpperCase(), titleX, 18);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(203, 213, 225);
    const companyMeta = [
        company?.whatsappNumber ? `Helpline: ${company.whatsappNumber}` : '',
        company?.email ? company.email : '',
        company?.gstNumber ? `GSTIN: ${company.gstNumber}` : ''
    ].filter(Boolean).join('  |  ');
    if (companyMeta) doc.text(companyMeta, titleX, 25);

    // Slip Number Badge
    const slipNo = slip.slipNumber || `DS-${String(duty._id || '').slice(-6).toUpperCase() || '001'}`;
    doc.setFillColor(245, 158, 11);
    doc.roundedRect(pageWidth - 68, 9, 54, 21, 3, 3, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);
    doc.text('DIGITAL DUTY SLIP', pageWidth - 41, 16, { align: 'center' });
    doc.setFontSize(11);
    doc.text(slipNo, pageWidth - 41, 24, { align: 'center' });

    let y = 48;

    // 2. Duty & Guest Information Table
    const driverName = driverInfo?.name || duty.driver?.name || duty.customDriverName || 'Driver';
    const driverMob = driverInfo?.mobile || duty.driver?.mobile || duty.driver?.phone || '';
    const vehNum = duty.vehicleNumber || duty.vehicle?.carNumber || duty.customCarNumber || 'Assigned Cab';
    const vehModel = duty.carType || duty.vehicle?.carType || duty.vehicle?.model || 'Cab';

    autoTable(doc, {
        startY: y,
        theme: 'grid',
        styles: { fontSize: 9, cellPadding: 3, textColor: [30, 41, 59], lineColor: [203, 213, 225] },
        headStyles: { fillColor: [30, 58, 138], textColor: 255, fontStyle: 'bold', fontSize: 9.5 },
        head: [['Trip & Assignment Details', '']],
        body: [
            ['Guest Name', `${duty.clientName || 'Guest'}${duty.mobileNumber ? ` (${duty.mobileNumber})` : ''}`],
            ['Booking Ref / Status', `${duty.bookingId || duty.bookingRef?.bookingId || 'Direct'}  |  Slip Status: ${slip.status || 'Pending'}`],
            ['Duty Date & Time', `${duty.dateFormatted || (duty.date ? formatISTDateTime(duty.date) : '—')}  •  ${duty.time || '09:00 AM'}`],
            ['Vehicle & Driver', `${vehNum} (${vehModel})  •  Driver: ${driverName}${driverMob ? ` (${driverMob})` : ''}`],
            ['Pickup / Hotel', duty.hotel || duty.pickupPoint || '—'],
            ['Duty / Route', duty.duty || duty.itineraryText || duty.itinerary || 'Tour Duty']
        ],
        columnStyles: {
            0: { fontStyle: 'bold', fillColor: [241, 245, 249], cellWidth: 48 },
            1: { cellWidth: 'auto' }
        },
        margin: { left: 14, right: 14 }
    });

    y = doc.lastAutoTable.finalY + 6;

    // 3. Odometer & Distance Summary Table
    const openKmText = slip.openingKm !== null && slip.openingKm !== undefined ? `${Number(slip.openingKm).toLocaleString('en-IN')} KM` : '—';
    const closeKmText = slip.closingKm !== null && slip.closingKm !== undefined ? `${Number(slip.closingKm).toLocaleString('en-IN')} KM` : '—';
    const totalKmText = `${Number(slip.totalKm || 0).toLocaleString('en-IN')} KM`;
    const durationText = formatDurationText(slip.durationMinutes);

    autoTable(doc, {
        startY: y,
        theme: 'grid',
        styles: { fontSize: 9, cellPadding: 3.5, halign: 'center', lineColor: [203, 213, 225] },
        headStyles: { fillColor: [5, 150, 105], textColor: 255, fontStyle: 'bold' },
        head: [['Opening KM', 'Opening Time (IST)', 'Closing KM', 'Closing Time (IST)', 'Total KM', 'Duration']],
        body: [[
            openKmText,
            formatISTDateTime(slip.openedAt),
            closeKmText,
            formatISTDateTime(slip.closedAt),
            totalKmText,
            durationText
        ]],
        margin: { left: 14, right: 14 }
    });

    y = doc.lastAutoTable.finalY + 6;

    // 4. Optional Cash, Extra Office KM & Remarks Table
    const extrasRows = [];
    if (Number(slip.extraKm) > 0) {
        const tripKmVal = Number(slip.totalKm || 0);
        const extraKmVal = Number(slip.extraKm || 0);
        const grandKmVal = Number(slip.totalWithExtraKm) || (tripKmVal + extraKmVal);
        if (Number(slip.extraPickupKm) > 0) extrasRows.push(['Office -> Pickup Extra KM', `${Number(slip.extraPickupKm).toLocaleString('en-IN')} KM`]);
        if (Number(slip.extraReturnKm) > 0) extrasRows.push(['Drop -> Office Extra KM', `${Number(slip.extraReturnKm).toLocaleString('en-IN')} KM`]);
        extrasRows.push(['Total Extra Office KM', `+${extraKmVal.toLocaleString('en-IN')} KM`]);
        extrasRows.push(['Grand Total Vehicle KM', `${grandKmVal.toLocaleString('en-IN')} KM (${tripKmVal} Trip + ${extraKmVal} Office)`]);
        if (slip.extraKmNote) extrasRows.push(['Extra KM Note', slip.extraKmNote]);
    }
    if (Number(slip.cashCollected) > 0) extrasRows.push(['Cash Collected From Guest', `Rs. ${Number(slip.cashCollected).toLocaleString('en-IN')}`]);
    if (Number(slip.guestRating) > 0) extrasRows.push(['Guest Rating', `${slip.guestRating} / 5 Stars`]);
    if (slip.openLocation?.address) extrasRows.push(['Open GPS', slip.openLocation.address]);
    if (slip.closeLocation?.address) extrasRows.push(['Close GPS', slip.closeLocation.address]);
    if (slip.driverRemarks) extrasRows.push(['Remarks', slip.driverRemarks]);

    if (extrasRows.length > 0) {
        autoTable(doc, {
            startY: y,
            theme: 'grid',
            styles: { fontSize: 8.5, cellPadding: 2.5, lineColor: [203, 213, 225] },
            headStyles: { fillColor: [71, 85, 105], textColor: 255, fontStyle: 'bold' },
            head: [['Trip Verification, Charges & Notes', 'Value']],
            body: extrasRows,
            columnStyles: {
                0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 55 }
            },
            margin: { left: 14, right: 14 }
        });
        y = doc.lastAutoTable.finalY + 7;
    }

    // Check remaining vertical space before Proof Photos + Guest Signature box
    if (y > pageHeight - 72) {
        doc.addPage();
        y = 18;
    }

    // 5. Proof Photos & Guest Digital Signature Boxes
    const boxWidth = (pageWidth - 36) / 3;
    const boxHeight = 48;

    const drawProofCard = (x, label, imgObj, subText) => {
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(203, 213, 225);
        doc.roundedRect(x, y, boxWidth, boxHeight, 2, 2, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(15, 23, 42);
        doc.text(label, x + boxWidth / 2, y + 5.5, { align: 'center' });

        if (imgObj?.dataUrl) {
            try {
                const maxW = boxWidth - 6;
                const maxH = boxHeight - 16;
                const ratio = Math.min(maxW / (imgObj.width || 1), maxH / (imgObj.height || 1));
                const w = (imgObj.width || maxW) * ratio;
                const h = (imgObj.height || maxH) * ratio;
                doc.addImage(imgObj.dataUrl, 'PNG', x + (boxWidth - w) / 2, y + 8 + (maxH - h) / 2, w, h);
            } catch (e) {}
        } else {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(148, 163, 184);
            doc.text('Not captured', x + boxWidth / 2, y + 26, { align: 'center' });
        }

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(71, 85, 105);
        doc.text(subText || '', x + boxWidth / 2, y + boxHeight - 3, { align: 'center', maxWidth: boxWidth - 4 });
    };

    drawProofCard(14, 'OPENING KM PHOTO', openImg, openKmText);
    drawProofCard(14 + boxWidth + 4, 'CLOSING KM PHOTO', closeImg, closeKmText);
    drawProofCard(
        14 + (boxWidth + 4) * 2,
        'GUEST DIGITAL SIGNATURE',
        signImg,
        slip.signedByName ? `Signed: ${slip.signedByName}` : (duty.clientName || 'Guest')
    );

    // Footer Note
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
        `Digitally recorded via LogKaro Fleet CRM  |  Generated: ${formatISTDateTime(new Date())}`,
        pageWidth / 2,
        pageHeight - 8,
        { align: 'center' }
    );

    doc.save(`DutySlip_${slipNo.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
};
