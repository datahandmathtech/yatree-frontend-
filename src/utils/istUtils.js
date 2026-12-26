/**
 * IST (Indian Standard Time) Utility Functions
 * =============================================
 * IST = UTC + 5:30 (offset = 330 minutes)
 *
 * Problem: JavaScript's `new Date().toISOString()` always returns UTC time.
 * In India when it's 11:30 PM IST, UTC is 6:00 PM — the DATE is different!
 * This causes wrong date defaults in forms and filters.
 *
 * Solution: Always correct for the IST offset before calling .toISOString().
 */

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000; // 5 hours 30 minutes in ms

/**
 * Safely parses a Date, timestamp, ISO string, or DD-MM-YYYY / DD/MM/YYYY string.
 * Returns a valid Date instance or null (never throws RangeError on invalid inputs).
 */
const parseSafeDate = (date) => {
    if (date === null || date === undefined || date === '') return null;
    if (date instanceof Date) {
        return isNaN(date.getTime()) ? null : date;
    }

    const direct = new Date(date);
    if (!isNaN(direct.getTime())) return direct;

    if (typeof date === 'string') {
        const trimmed = date.trim();
        const dmyMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
        if (dmyMatch) {
            const day = parseInt(dmyMatch[1], 10);
            const month = parseInt(dmyMatch[2], 10);
            let year = parseInt(dmyMatch[3], 10);
            if (dmyMatch[3].length === 2) year += 2000;
            if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
                const utc = new Date(Date.UTC(year, month - 1, day, 0, 0, 0));
                if (
                    !isNaN(utc.getTime()) &&
                    utc.getUTCFullYear() === year &&
                    utc.getUTCMonth() === month - 1 &&
                    utc.getUTCDate() === day
                ) {
                    return utc;
                }
            }
        }
    }

    return null;
};

/**
 * Returns today's date string in IST as "YYYY-MM-DD".
 * Use this everywhere instead of: new Date().toISOString().split('T')[0]
 */
export const todayIST = () => {
    return new Date(Date.now() + IST_OFFSET_MS).toISOString().split('T')[0];
};

/**
 * Returns the first day of the current month in IST as "YYYY-MM-DD".
 * Use this instead of: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]
 */
export const firstDayOfMonthIST = (date = new Date()) => {
    const d = parseSafeDate(date) || new Date();
    const now = new Date(d.getTime() + IST_OFFSET_MS);
    const y = now.getUTCFullYear();
    const m = String(now.getUTCMonth() + 1).padStart(2, '0');
    return `${y}-${m}-01`;
};

/**
 * Converts a Date object to IST date string "YYYY-MM-DD".
 * Use this instead of: someDate.toISOString().split('T')[0]
 */
export const toISTDateString = (date) => {
    const d = parseSafeDate(date);
    if (!d) return '';
    return new Date(d.getTime() + IST_OFFSET_MS).toISOString().split('T')[0];
};

/**
 * Converts a timestamp/Date to IST datetime string "YYYY-MM-DDTHH:MM".
 * Use this for datetime-local inputs.
 */
export const toISTDateTimeString = (date) => {
    const d = parseSafeDate(date);
    if (!d) return '';
    return new Date(d.getTime() + IST_OFFSET_MS).toISOString().slice(0, 16);
};

/**
 * Formats a date/timestamp to IST time string like "10:30 AM".
 * Use this instead of: new Date(t).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
 */
export const formatTimeIST = (dateOrStr) => {
    const d = parseSafeDate(dateOrStr);
    if (!d) return '--:--';
    return d.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone: 'Asia/Kolkata'
    });
};

/**
 * Formats a date/timestamp to IST date string like "11/03/26".
 */
export const formatDateIST = (dateOrStr) => {
    const d = parseSafeDate(dateOrStr);
    if (!d) return '--';
    return d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: '2-digit',
        timeZone: 'Asia/Kolkata'
    });
};

/**
 * Formats a date/timestamp to IST date + time string like "11/03/26, 10:30 AM".
 */
export const formatDateTimeIST = (dateOrStr) => {
    const d = parseSafeDate(dateOrStr);
    if (!d) return '--';
    return d.toLocaleString('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone: 'Asia/Kolkata'
    });
};

/**
 * Returns the current IST time as "HH:MM" string (24-hour format).
 * Useful for default time values in forms.
 */
export const currentTimeIST = () => {
    return new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: 'Asia/Kolkata'
    });
};

/**
 * Returns full current IST datetime as "YYYY-MM-DDTHH:MM" string.
 * Use for datetime-local input defaults.
 */
export const nowISTDateTimeString = () => {
    return toISTDateTimeString(new Date());
};

/**
 * Returns a New Date object that is normalized to IST.
 * When you use .getUTC* methods on this date, you get IST values.
 */
export const nowIST = (date = new Date()) => {
    const d = parseSafeDate(date) || new Date();
    return new Date(d.getTime() + IST_OFFSET_MS);
};

/**
 * Calculates Indian Financial Year string (e.g. 'FY 26-27', 'FY 27-28') for any date.
 * Financial Year in India runs from 1 April of year Y to 31 March of year Y+1.
 */
export const getFinancialYear = (dateOrStr) => {
    const d = parseSafeDate(dateOrStr);
    if (!d) return null;

    const ist = new Date(d.getTime() + IST_OFFSET_MS);
    const month = ist.getUTCMonth(); // 0 = Jan, 3 = Apr, 11 = Dec
    const year = ist.getUTCFullYear();

    const startYear = month >= 3 ? year : year - 1;
    const endYear = startYear + 1;
    return `FY ${String(startYear).slice(-2)}-${String(endYear).slice(-2)}`;
};

/**
 * Returns a dynamically computed list of Financial Years.
 * Automatically includes past 2 years, current FY, and next 2 future FYs (e.g., FY 27-28, FY 28-29),
 * PLUS any extra years found in booking/lead dates!
 * Example return: ['FY 28-29', 'FY 27-28', 'FY 26-27', 'FY 25-26', 'FY 24-25']
 */
export const getAvailableFinancialYears = (items = []) => {
    const today = new Date();
    const todayIst = new Date(today.getTime() + IST_OFFSET_MS);
    const curYear = todayIst.getUTCFullYear();

    const fySet = new Set();

    // Base list: 2 past FYs, current FY, and 2 future FYs
    for (let offset = -2; offset <= 2; offset++) {
        const y = curYear + offset;
        const fy = getFinancialYear(new Date(Date.UTC(y, 6, 1)));
        if (fy) fySet.add(fy);
    }

    // Dynamic scan: any booking / lead date beyond the base list
    if (Array.isArray(items)) {
        items.forEach(item => {
            const d = item?.travelStartDate || item?.travelEndDate || item?.createdAt || item?.date || item?.leadDate;
            if (d) {
                const fy = getFinancialYear(d);
                if (fy) fySet.add(fy);
            }
        });
    }

    // Sort descending by starting year: highest future FY first down to oldest
    return Array.from(fySet).sort((a, b) => {
        const yearA = parseInt(a.replace('FY ', '').split('-')[0], 10) || 0;
        const yearB = parseInt(b.replace('FY ', '').split('-')[0], 10) || 0;
        return yearB - yearA;
    });
};

/**
 * Returns month options (April to March) for a given Financial Year string (e.g. 'FY 26-27' -> 2026-2027).
 */
export const getSidebarMonthOptions = (fyString) => {
    let startYear = 2026;
    if (fyString && fyString.startsWith('FY ')) {
        const parts = fyString.replace('FY ', '').split('-');
        if (parts.length === 2) {
            const yy = parseInt(parts[0], 10);
            if (!isNaN(yy)) {
                startYear = 2000 + yy;
            }
        }
    }
    const endYear = startYear + 1;
    return [
        { label: `April ${startYear}`, tab: 'Apr', monthIdx: 3, year: startYear, days: 30 },
        { label: `May ${startYear}`, tab: 'May', monthIdx: 4, year: startYear, days: 31 },
        { label: `June ${startYear}`, tab: 'Jun', monthIdx: 5, year: startYear, days: 30 },
        { label: `July ${startYear}`, tab: 'Jul', monthIdx: 6, year: startYear, days: 31 },
        { label: `August ${startYear}`, tab: 'Aug', monthIdx: 7, year: startYear, days: 31 },
        { label: `September ${startYear}`, tab: 'Sep', monthIdx: 8, year: startYear, days: 30 },
        { label: `October ${startYear}`, tab: 'Oct', monthIdx: 9, year: startYear, days: 31 },
        { label: `November ${startYear}`, tab: 'Nov', monthIdx: 10, year: startYear, days: 30 },
        { label: `December ${startYear}`, tab: 'Dec', monthIdx: 11, year: startYear, days: 31 },
        { label: `January ${endYear}`, tab: 'Jan', monthIdx: 0, year: endYear, days: 31 },
        { label: `February ${endYear}`, tab: 'Feb', monthIdx: 1, year: endYear, days: (endYear % 4 === 0 ? 29 : 28) },
        { label: `March ${endYear}`, tab: 'Mar', monthIdx: 2, year: endYear, days: 31 }
    ];
};

/**
 * Parses a time string into minutes since midnight (0..1439) for 24-hour chronological sorting:
 *   12:00 AM (00:00) = 0 ... 11:59 AM = 719
 *   12:00 PM (12:00) = 720 ... 11:59 PM = 1439
 * Supports 12h AM/PM ("12:30 AM", "01:30 PM", "9 AM", "17:15 PM"), 24h ("00:30", "14:15", "14:15 HRs"),
 * and places APG / TBA / unknown strings after timed duties.
 */
export const parseTimeToMinutes = (timeStr) => {
    if (!timeStr) return 99999;
    const s = String(timeStr).trim().toUpperCase();
    if (!s) return 99999;
    if (s === 'APG') return 99000;
    if (s === 'TBA' || s === 'TBD' || s === 'N/A' || s === 'ON DUTY') return 99900;

    const match = s.match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(AM|PM)?(?:\s*(?:HRS?|HR|H))?(?:\s|$)/i);
    if (match) {
        let hours = parseInt(match[1], 10);
        const hasMinutes = match[2] !== undefined;
        const minutes = hasMinutes ? parseInt(match[2], 10) : 0;
        const meridiem = match[3] ? match[3].toUpperCase() : null;

        if (!Number.isNaN(hours) && !Number.isNaN(minutes) && minutes >= 0 && minutes < 60 && hours >= 0 && hours <= 24) {
            if (meridiem === 'AM') {
                if (hours === 12) hours = 0;
            } else if (meridiem === 'PM') {
                if (hours >= 1 && hours < 12) hours += 12;
            } else if (!hasMinutes && hours >= 1 && hours <= 6) {
                hours += 12;
            }
            if (hours === 24 && minutes === 0) return 1440;
            if (hours >= 0 && hours < 24) {
                return hours * 60 + minutes;
            }
        }
    }

    return 80000;
};

export default {
    todayIST,
    firstDayOfMonthIST,
    toISTDateString,
    toISTDateTimeString,
    formatTimeIST,
    formatDateIST,
    formatDateTimeIST,
    currentTimeIST,
    nowISTDateTimeString,
    nowIST,
    getFinancialYear,
    getAvailableFinancialYears,
    getSidebarMonthOptions,
    parseTimeToMinutes,
};
