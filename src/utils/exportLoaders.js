/**
 * Dynamically loads heavy export libraries only when a user triggers an export,
 * keeping initial page loads fast.
 */
export const loadXLSX = async () => {
    const mod = await import('xlsx');
    return mod?.utils ? mod : (mod?.default || mod);
};

export const loadStyledXLSX = async () => {
    const mod = await import('xlsx-js-style');
    return mod?.utils ? mod : (mod?.default || mod);
};

export const loadJsPDF = async () => {
    const [jsPdfMod, autoTableMod] = await Promise.all([
        import('jspdf'),
        import('jspdf-autotable')
    ]);
    return {
        jsPDF: jsPdfMod.jsPDF || jsPdfMod.default,
        autoTable: autoTableMod.default || autoTableMod
    };
};

export const loadHtml2Canvas = async () => {
    const mod = await import('html2canvas');
    return mod.default || mod;
};
