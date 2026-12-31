import { loadStyledXLSX } from './exportLoaders';
import { formatDateIST } from './istUtils';

const sanitizeFilePart = (val, fallback = 'All') => {
    const cleaned = String(val || '')
        .trim()
        .replace(/[<>:"/\\|?*\s]+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '');
    return cleaned || fallback;
};

const resolvePartyLabel = (tx) => (
    tx?.vendorName ||
    tx?.guestName ||
    tx?.bookingRef?.clientName ||
    tx?.clientRef?.name ||
    tx?.driverName ||
    tx?.driverRef?.name ||
    '-'
);

const thinBorder = {
    top: { style: 'thin', color: { rgb: 'CBD5E1' } },
    bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
    left: { style: 'thin', color: { rgb: 'E2E8F0' } },
    right: { style: 'thin', color: { rgb: 'E2E8F0' } }
};

const TITLE_STYLE = {
    font: { name: 'Calibri', sz: 14, bold: true, color: { rgb: 'F8BC25' } },
    fill: { fgColor: { rgb: '0F172A' } },
    alignment: { vertical: 'center', horizontal: 'left' }
};

const META_STYLE = {
    font: { name: 'Calibri', sz: 10, italic: true, color: { rgb: 'E2E8F0' } },
    fill: { fgColor: { rgb: '1E293B' } },
    alignment: { vertical: 'center', horizontal: 'left' }
};

const SUMMARY_BAR_STYLE = {
    font: { name: 'Calibri', sz: 10, bold: true, color: { rgb: '0F172A' } },
    fill: { fgColor: { rgb: 'FEF3C7' } },
    alignment: { vertical: 'center', horizontal: 'left' },
    border: thinBorder
};

const HEADER_STYLE = {
    font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
    fill: { fgColor: { rgb: '1E3A5F' } },
    alignment: { vertical: 'center', horizontal: 'center', wrapText: true },
    border: {
        top: { style: 'medium', color: { rgb: '0F172A' } },
        bottom: { style: 'medium', color: { rgb: '0F172A' } },
        left: { style: 'thin', color: { rgb: '334155' } },
        right: { style: 'thin', color: { rgb: '334155' } }
    }
};

const TOTAL_LABEL_STYLE = {
    font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: '0F172A' } },
    fill: { fgColor: { rgb: 'E2E8F0' } },
    alignment: { vertical: 'center', horizontal: 'right' },
    border: {
        top: { style: 'medium', color: { rgb: '475569' } },
        bottom: { style: 'double', color: { rgb: '0F172A' } },
        left: { style: 'thin', color: { rgb: 'CBD5E1' } },
        right: { style: 'thin', color: { rgb: 'CBD5E1' } }
    }
};

const buildStyledLedgerWorkbook = async ({
    sheetName,
    title,
    metaLine,
    summaryLine,
    columns,
    rows,
    totalRowCells,
    creditColIndex,
    debitColIndex,
    balanceColIndex,
    fileName
}) => {
    const XLSX = await loadStyledXLSX();
    const colCount = columns.length;
    const padRow = (arr) => {
        const out = [...arr];
        while (out.length < colCount) out.push('');
        return out;
    };

    const headerLabels = columns.map((c) => c.label);
    const aoa = [
        padRow([title]),
        padRow([metaLine]),
        padRow([summaryLine]),
        padRow([]),
        headerLabels,
        ...rows,
        padRow(totalRowCells)
    ];

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = columns.map((c) => ({ wch: c.width }));
    ws['!merges'] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: colCount - 1 } },
        { s: { r: 2, c: 0 }, e: { r: 2, c: colCount - 1 } }
    ];
    ws['!rows'] = [
        { hpt: 28 },
        { hpt: 20 },
        { hpt: 22 },
        { hpt: 8 },
        { hpt: 26 }
    ];

    for (let c = 0; c < colCount; c += 1) {
        const r0 = XLSX.utils.encode_cell({ r: 0, c });
        const r1 = XLSX.utils.encode_cell({ r: 1, c });
        const r2 = XLSX.utils.encode_cell({ r: 2, c });
        const r4 = XLSX.utils.encode_cell({ r: 4, c });
        if (ws[r0]) ws[r0].s = TITLE_STYLE;
        if (ws[r1]) ws[r1].s = META_STYLE;
        if (ws[r2]) ws[r2].s = SUMMARY_BAR_STYLE;
        if (ws[r4]) ws[r4].s = HEADER_STYLE;
    }

    const dataStartRow = 5;
    const totalRowIndex = dataStartRow + rows.length;

    for (let rIdx = 0; rIdx < rows.length; rIdx += 1) {
        const excelRow = dataStartRow + rIdx;
        const fillRgb = rIdx % 2 === 1 ? 'F8FAFC' : 'FFFFFF';
        for (let c = 0; c < colCount; c += 1) {
            const addr = XLSX.utils.encode_cell({ r: excelRow, c });
            const cell = ws[addr];
            if (!cell) continue;

            const col = columns[c];
            let fontColor = '0F172A';
            let bold = false;
            let numFmt;

            if (c === creditColIndex && typeof cell.v === 'number') {
                fontColor = '15803D';
                bold = true;
                numFmt = '#,##0';
            } else if (c === debitColIndex && typeof cell.v === 'number') {
                fontColor = 'B91C1C';
                bold = true;
                numFmt = '#,##0';
            } else if (c === balanceColIndex && typeof cell.v === 'number') {
                fontColor = cell.v >= 0 ? '0369A1' : 'B91C1C';
                bold = true;
                numFmt = '#,##0';
            }

            cell.s = {
                font: { name: 'Calibri', sz: 10, bold, color: { rgb: fontColor } },
                fill: { fgColor: { rgb: fillRgb } },
                alignment: { vertical: 'center', horizontal: col.align || 'left', wrapText: Boolean(col.wrap) },
                border: thinBorder,
                ...(numFmt ? { numFmt } : {})
            };
        }
    }

    for (let c = 0; c < colCount; c += 1) {
        const addr = XLSX.utils.encode_cell({ r: totalRowIndex, c });
        const cell = ws[addr];
        if (!cell) continue;

        let fontColor = '0F172A';
        let numFmt;
        if (c === creditColIndex) {
            fontColor = '15803D';
            numFmt = '#,##0';
        } else if (c === debitColIndex) {
            fontColor = 'B91C1C';
            numFmt = '#,##0';
        } else if (c === balanceColIndex) {
            fontColor = typeof cell.v === 'number' && cell.v < 0 ? 'B91C1C' : '0369A1';
            numFmt = '#,##0';
        }

        cell.s = {
            ...TOTAL_LABEL_STYLE,
            font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: fontColor } },
            alignment: { vertical: 'center', horizontal: typeof cell.v === 'number' ? 'right' : 'right' },
            ...(numFmt ? { numFmt } : {})
        };
    }

    const wb = XLSX.utils.book_new();
    const safeSheet = String(sheetName || 'Ledger').slice(0, 31).replace(/[\[\]\*\?\/\\:]/g, '');
    XLSX.utils.book_append_sheet(wb, ws, safeSheet);
    XLSX.writeFile(wb, fileName);
};

/**
 * Exports filtered Bank Book entries to a formatted Excel (.xlsx) workbook.
 */
export const exportBankBookExcel = async ({
    transactions,
    companyName,
    accountLabel,
    periodLabel,
    periodSlug,
    typeFilter,
    searchTerm,
    formatParticulars,
    formatTourDate,
    resolveReceiptUrl
}) => {
    const columns = [
        { label: '#', width: 6, align: 'center' },
        { label: 'Date', width: 14, align: 'center' },
        { label: 'Bank Account', width: 22, align: 'left' },
        { label: 'Type', width: 13, align: 'center' },
        { label: 'Particulars', width: 28, align: 'left', wrap: true },
        { label: 'Narration / Notes', width: 32, align: 'left', wrap: true },
        { label: 'Category', width: 20, align: 'left' },
        { label: 'Payment Mode', width: 16, align: 'center' },
        { label: 'Party / Vendor', width: 22, align: 'left' },
        { label: 'Tour Date', width: 18, align: 'center' },
        { label: 'UTR / Ref', width: 18, align: 'left' },
        { label: 'Credit (IN) (₹)', width: 16, align: 'right' },
        { label: 'Debit (OUT) (₹)', width: 16, align: 'right' },
        { label: 'Receipt URL', width: 26, align: 'left' }
    ];

    let totalIn = 0;
    let totalOut = 0;

    const rows = transactions.map((tx, idx) => {
        const isIn = tx.type === 'IN';
        const amt = Number(tx.amount) || 0;
        if (isIn) totalIn += amt;
        else totalOut += amt;

        const bankTitle = tx.bankAccount?.bankName || tx.bankName || 'Bank';
        const acctLast4 = tx.bankAccount?.accountNumber ? ` (•••• ${tx.bankAccount.accountNumber.slice(-4)})` : '';
        const particulars = formatParticulars(tx);
        const rawDesc = String(tx.description || '').trim();
        const notes = rawDesc && rawDesc !== particulars ? rawDesc : '-';
        const receipt = resolveReceiptUrl(tx.paymentScreenshot || tx.receiptPhoto) || '-';

        return [
            idx + 1,
            formatDateIST(tx.date) || '-',
            `${bankTitle}${acctLast4}`,
            isIn ? 'CREDIT (IN)' : 'DEBIT (OUT)',
            particulars,
            notes,
            tx.category || 'General',
            tx.paymentMode || '-',
            resolvePartyLabel(tx),
            formatTourDate(tx) || '-',
            tx.reference || '-',
            isIn ? amt : '',
            !isIn ? amt : '',
            receipt
        ];
    });

    const filterParts = [`Account: ${accountLabel}`];
    if (typeFilter && typeFilter !== 'ALL') filterParts.push(`Type: ${typeFilter === 'IN' ? 'Credit (IN)' : 'Debit (OUT)'}`);
    if (searchTerm?.trim()) filterParts.push(`Search: "${searchTerm.trim()}"`);

    const totalRowCells = new Array(columns.length).fill('');
    totalRowCells[10] = `TOTAL (${transactions.length} entries)`;
    totalRowCells[11] = totalIn;
    totalRowCells[12] = totalOut;
    totalRowCells[13] = `Net: ₹${(totalIn - totalOut).toLocaleString('en-IN')}`;

    await buildStyledLedgerWorkbook({
        sheetName: 'Bank Book Ledger',
        title: `${companyName || 'Company'} — Bank Book & Multi-Account Ledger`,
        metaLine: `Period: ${periodLabel}  |  ${filterParts.join('  |  ')}  |  Exported on ${formatDateIST(new Date())}`,
        summaryLine: `Total Credit (IN): ₹${totalIn.toLocaleString('en-IN')}    |    Total Debit (OUT): ₹${totalOut.toLocaleString('en-IN')}    |    Net Period Flow: ₹${(totalIn - totalOut).toLocaleString('en-IN')}`,
        columns,
        rows,
        totalRowCells,
        creditColIndex: 11,
        debitColIndex: 12,
        balanceColIndex: -1,
        fileName: `Bank_Book_${sanitizeFilePart(companyName, 'Company')}_${sanitizeFilePart(accountLabel, 'All_Banks')}_${sanitizeFilePart(periodSlug, 'Export')}.xlsx`
    });
};

/**
 * Exports filtered Cash Book entries to a formatted Excel (.xlsx) workbook with running balance.
 */
export const exportCashBookExcel = async ({
    transactions,
    cashBalanceMap,
    cashStats,
    hasActiveFilters,
    companyName,
    periodLabel,
    periodSlug,
    typeFilter,
    cashCategoryFilter,
    cashPartyFilter,
    searchTerm,
    formatParticulars,
    formatTourDate,
    resolveReceiptUrl
}) => {
    const columns = [
        { label: '#', width: 6, align: 'center' },
        { label: 'Date', width: 14, align: 'center' },
        { label: 'Type', width: 13, align: 'center' },
        { label: 'Category', width: 22, align: 'left' },
        { label: 'Party / Source', width: 22, align: 'left' },
        { label: 'Particulars', width: 28, align: 'left', wrap: true },
        { label: 'Narration / Notes', width: 32, align: 'left', wrap: true },
        { label: 'Tour Date', width: 18, align: 'center' },
        { label: 'Bank Linked', width: 18, align: 'left' },
        { label: 'Voucher / Slip Ref', width: 18, align: 'left' },
        { label: 'Cash Credit (IN) (₹)', width: 17, align: 'right' },
        { label: 'Cash Debit (OUT) (₹)', width: 17, align: 'right' },
        { label: 'Balance (₹)', width: 16, align: 'right' },
        { label: 'Receipt URL', width: 26, align: 'left' }
    ];

    let filteredIn = 0;
    let filteredOut = 0;

    const rows = transactions.map((tx, idx) => {
        const isIn = tx.type === 'IN';
        const amt = Number(tx.amount) || 0;
        if (isIn) filteredIn += amt;
        else filteredOut += amt;

        const particulars = formatParticulars(tx);
        const rawDesc = String(tx.description || '').trim();
        const notes = rawDesc && rawDesc !== particulars ? rawDesc : '-';
        const rowBalance = cashBalanceMap?.get(String(tx._id)) ?? 0;
        const receipt = resolveReceiptUrl(tx.receiptPhoto || tx.paymentScreenshot) || '-';

        return [
            idx + 1,
            formatDateIST(tx.date) || '-',
            isIn ? 'CREDIT (IN)' : 'DEBIT (OUT)',
            tx.category || 'General Cash',
            resolvePartyLabel(tx),
            particulars,
            notes,
            formatTourDate(tx) || '-',
            tx.bankAccount?.bankName || tx.bankName || '-',
            tx.reference || '-',
            isIn ? amt : '',
            !isIn ? amt : '',
            rowBalance,
            receipt
        ];
    });

    const sumIn = hasActiveFilters ? filteredIn : (cashStats?.totalIn ?? filteredIn);
    const sumOut = hasActiveFilters ? filteredOut : (cashStats?.totalOut ?? filteredOut);
    const openingBal = Number(cashStats?.openingBalance) || 0;
    const netOrClosing = hasActiveFilters
        ? (sumIn - sumOut)
        : (cashStats?.closingBalance ?? (openingBal + sumIn - sumOut));

    const filterParts = [];
    if (typeFilter && typeFilter !== 'ALL') filterParts.push(`Type: ${typeFilter === 'IN' ? 'Credit (IN)' : 'Debit (OUT)'}`);
    if (cashCategoryFilter && cashCategoryFilter !== 'All') filterParts.push(`Category: ${cashCategoryFilter}`);
    if (cashPartyFilter && cashPartyFilter !== 'All') filterParts.push(`Party: ${cashPartyFilter.replace(/^__|__$/g, '')}`);
    if (searchTerm?.trim()) filterParts.push(`Search: "${searchTerm.trim()}"`);

    const summaryText = hasActiveFilters
        ? `Filtered Summary (${transactions.length} entries)  |  Cash IN: ₹${sumIn.toLocaleString('en-IN')}  |  Cash OUT: ₹${sumOut.toLocaleString('en-IN')}  |  Filtered Net: ₹${netOrClosing.toLocaleString('en-IN')}`
        : `Opening Balance: ₹${openingBal.toLocaleString('en-IN')}  |  Total Cash IN: ₹${sumIn.toLocaleString('en-IN')}  |  Total Cash OUT: ₹${sumOut.toLocaleString('en-IN')}  |  Closing Balance: ₹${netOrClosing.toLocaleString('en-IN')}`;

    const totalRowCells = new Array(columns.length).fill('');
    totalRowCells[9] = hasActiveFilters ? `FILTERED TOTAL (${transactions.length})` : `PERIOD TOTAL (${transactions.length})`;
    totalRowCells[10] = sumIn;
    totalRowCells[11] = sumOut;
    totalRowCells[12] = netOrClosing;

    await buildStyledLedgerWorkbook({
        sheetName: 'Cash Book Ledger',
        title: `${companyName || 'Company'} — Cash Book & Cash in Hand Ledger`,
        metaLine: `Period: ${periodLabel}${filterParts.length ? `  |  ${filterParts.join('  |  ')}` : ''}  |  Exported on ${formatDateIST(new Date())}`,
        summaryLine: summaryText,
        columns,
        rows,
        totalRowCells,
        creditColIndex: 10,
        debitColIndex: 11,
        balanceColIndex: 12,
        fileName: `Cash_Book_${sanitizeFilePart(companyName, 'Company')}_${sanitizeFilePart(periodSlug, 'Export')}.xlsx`
    });
};
