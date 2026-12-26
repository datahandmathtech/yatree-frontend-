import React, { useState } from 'react';
import { ModalShell } from './OutsideFleetUI';
import { normSymbol, rateRowMode, rupees } from './outsideFleetMath';

const cloneCard = (raw) => {
    if (raw && Array.isArray(raw.cars) && Array.isArray(raw.rows) && (raw.cars.length || raw.rows.length)) {
        return JSON.parse(JSON.stringify({
            cars: raw.cars.length ? raw.cars : [''],
            rows: raw.rows.length
                ? raw.rows.map((r) => ({
                      name: r.name || '',
                      mode: r.mode || (Number(r.hours) > 0 ? 'hourly' : 'fixed'),
                      hours: r.hours || '',
                      km: r.km || '',
                      prices: (r.prices || []).map((p) => (p === null || p === undefined ? '' : String(p)))
                  }))
                : [{ name: '', mode: 'fixed', hours: '', km: '', prices: [''] }]
        }));
    }
    return { cars: [''], rows: [{ name: '', mode: 'fixed', hours: '', km: '', prices: [''] }] };
};

const VendorFormModal = ({
    editingVendor,
    vendors,
    defaultDate,
    hasPriorEntries,
    onSave,
    onClose
}) => {
    const isEdit = Boolean(editingVendor);
    const [name, setName] = useState(editingVendor?.name || '');
    const [mobile, setMobile] = useState(editingVendor?.mobile || '');
    const [contact, setContact] = useState(editingVendor?.contact || '');
    const [city, setCity] = useState(editingVendor?.city || '');
    const [gstin, setGstin] = useState(editingVendor?.gstin || '');
    const [address, setAddress] = useState(editingVendor?.address || '');

    const initOpenAmt = editingVendor?.opening?.amountCents ? String(rupees(editingVendor.opening.amountCents)) : '';
    const [openingAmount, setOpeningAmount] = useState(initOpenAmt);
    const [openingSide, setOpeningSide] = useState(editingVendor?.opening?.side || 'cr');
    const [openingDate, setOpeningDate] = useState(editingVendor?.opening?.date || defaultDate);

    const [card, setCard] = useState(() => cloneCard(editingVendor?.card));
    const [copyVendorId, setCopyVendorId] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const copyCandidates = (vendors || []).filter(
        (v) => v.id !== editingVendor?.id && v.card?.rows?.length > 0
    );

    const addVehicleCol = () => {
        setCard((prev) => ({
            cars: [...prev.cars, ''],
            rows: prev.rows.map((r) => ({ ...r, prices: [...r.prices, ''] }))
        }));
    };

    const dropVehicleCol = (j) => {
        if (!window.confirm('Remove vehicle column and its rates from this draft?')) return;
        setCard((prev) => ({
            cars: prev.cars.filter((_, idx) => idx !== j),
            rows: prev.rows.map((r) => ({ ...r, prices: r.prices.filter((_, idx) => idx !== j) }))
        }));
    };

    const addTourRow = () => {
        setCard((prev) => ({
            ...prev,
            rows: [...prev.rows, { name: '', mode: 'fixed', hours: '', km: '', prices: prev.cars.map(() => '') }]
        }));
    };

    const updateCarName = (j, val) => {
        setCard((prev) => {
            const cars = [...prev.cars];
            cars[j] = val;
            return { ...prev, cars };
        });
    };

    const updateRow = (i, patch) => {
        setCard((prev) => {
            const rows = [...prev.rows];
            rows[i] = { ...rows[i], ...patch };
            return { ...prev, rows };
        });
    };

    const updatePrice = (i, j, val) => {
        setCard((prev) => {
            const rows = [...prev.rows];
            const prices = [...rows[i].prices];
            prices[j] = val;
            rows[i] = { ...rows[i], prices };
            return { ...prev, rows };
        });
    };

    const handleCopyRates = () => {
        const src = vendors.find((v) => v.id === copyVendorId);
        if (!src) return;
        if (window.confirm(`Replace this draft rate card with ${src.name}'s rate card?`)) {
            setCard(cloneCard(src.card));
        }
    };

    const validateAndCleanCard = () => {
        const c = JSON.parse(JSON.stringify(card));
        for (const r of c.rows) {
            r.mode = rateRowMode(r);
            if (r.mode === 'fixed') {
                r.hours = '';
                r.km = '';
            } else if (!(Number(r.hours) > 0)) {
                throw new Error(`Enter included hours for ${r.name || 'the hourly package'}.`);
            }
        }
        c.rows = c.rows.filter(
            (r) => String(r.name || '').trim() || r.hours || r.km || r.prices.some((p) => String(p || '').trim() !== '')
        );
        for (let j = c.cars.length - 1; j >= 0; j--) {
            if (!String(c.cars[j] || '').trim() && !c.rows.some((r) => String(r.prices[j] || '').trim() !== '')) {
                c.cars.splice(j, 1);
                c.rows.forEach((r) => r.prices.splice(j, 1));
            }
        }
        const rNames = c.rows.map((r) => r.name);
        for (const list of [c.cars, rNames]) {
            if (list.some((x) => !normSymbol(x)) || new Set(list.map(normSymbol)).size !== list.length) {
                throw new Error('Use distinct names for each vehicle column and tour row.');
            }
        }
        if (c.rows.length > 0 && c.cars.length === 0) {
            throw new Error('Add a vehicle category to your rate card.');
        }
        return c;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        const cleanName = name.trim();
        if (!cleanName) {
            setError('Enter the vendor name.');
            return;
        }
        let cleanedCard;
        try {
            cleanedCard = validateAndCleanCard();
        } catch (err) {
            setError(err.message);
            return;
        }

        const numOpen = Number(openingAmount || 0);
        if (!Number.isFinite(numOpen) || numOpen < 0 || !openingDate) {
            setError('Enter a valid opening balance, balance type and date.');
            return;
        }

        const oldOpenAmt = editingVendor?.opening?.amountCents ? rupees(editingVendor.opening.amountCents) : 0;
        const oldOpenSide = editingVendor?.opening?.side || 'cr';
        const oldOpenDate = editingVendor?.opening?.date || openingDate;
        const openingChanged = isEdit && (numOpen !== oldOpenAmt || openingSide !== oldOpenSide || openingDate !== oldOpenDate);

        if (openingChanged && hasPriorEntries) {
            const ok = window.confirm(
                'Correct the original opening balance? This recalculates historical ledger balances but leaves existing bills, payments and settlements unchanged.'
            );
            if (!ok) return;
        }

        setSubmitting(true);
        try {
            await onSave({
                id: editingVendor?.id,
                name: cleanName,
                mobile: mobile.trim(),
                contact: contact.trim(),
                city: city.trim(),
                gstin: gstin.trim().toUpperCase(),
                address: address.trim(),
                openingAmount: numOpen,
                openingSide,
                openingDate,
                card: cleanedCard
            });
        } catch (err) {
            setError(err?.response?.data?.message || err.message || 'Unable to save vendor details.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <ModalShell
            title={isEdit ? 'Edit vendor details' : 'Register vendor'}
            wide
            error={error}
            submitLabel={isEdit ? 'Save changes' : 'Create vendor'}
            submitting={submitting}
            onClose={onClose}
            onSubmit={handleSubmit}
        >
            <div className="of-form-grid">
                <div className="of-field">
                    <label>Vendor / owner name *</label>
                    <input className="of-input" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="of-field">
                    <label>Mobile number</label>
                    <input
                        className="of-input"
                        type="tel"
                        maxLength={10}
                        inputMode="numeric"
                        placeholder="10 digits"
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value)}
                    />
                </div>
                <div className="of-field">
                    <label>Contact person</label>
                    <input className="of-input" maxLength={75} value={contact} onChange={(e) => setContact(e.target.value)} />
                </div>
                <div className="of-field">
                    <label>City</label>
                    <input className="of-input" maxLength={80} value={city} onChange={(e) => setCity(e.target.value)} />
                </div>
                <div className="of-field">
                    <label>GSTIN (optional)</label>
                    <input className="of-input" maxLength={15} value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} />
                </div>
                <div className="of-field of-span2">
                    <label>Billing address</label>
                    <textarea className="of-textarea" maxLength={250} value={address} onChange={(e) => setAddress(e.target.value)} />
                </div>

                <div className="of-span2 of-form-box">
                    <div className="of-form-title">Opening balance (optional)</div>
                    <div className="of-form-grid">
                        <div className="of-field">
                            <label>Existing balance (₹)</label>
                            <input
                                className="of-input"
                                type="number"
                                min="0"
                                step="0.01"
                                max="100000000"
                                placeholder="0"
                                value={openingAmount}
                                onChange={(e) => setOpeningAmount(e.target.value)}
                            />
                        </div>
                        <div className="of-field">
                            <label>Balance type</label>
                            <select className="of-select" value={openingSide} onChange={(e) => setOpeningSide(e.target.value)}>
                                <option value="cr">Payable · Cr</option>
                                <option value="dr">Advance / receivable · Dr</option>
                            </select>
                        </div>
                        <div className="of-field">
                            <label>Opening entry date</label>
                            <input className="of-input" type="date" required value={openingDate} onChange={(e) => setOpeningDate(e.target.value)} />
                        </div>
                        <div className="of-field">
                            <label>{isEdit ? 'Opening balance correction' : 'For starting balance'}</label>
                            <p className="help">
                                {isEdit
                                    ? 'This is the original migrated balance, not the current ledger outstanding. Updating it replaces the opening entry only.'
                                    : 'Leave opening amount blank or zero if starting without previous dues.'}
                            </p>
                        </div>
                    </div>
                    {isEdit && (
                        <div className="of-callout info" style={{ marginTop: '12px' }}>
                            Changing the opening amount or date will recalculate the running ledger balance. Existing duty, bill and payment records remain unchanged.
                        </div>
                    )}
                </div>

                <div className="of-span2 of-form-box">
                    <div className="of-form-title">
                        <span>Purchase rate card</span>
                        <div style={{ display: 'flex', gap: '8px' }}>
                            <button type="button" className="of-btn sm outline" onClick={addVehicleCol}>+ Vehicle</button>
                            <button type="button" className="of-btn sm outline" onClick={addTourRow}>+ Tour</button>
                        </div>
                    </div>
                    <p className="of-sub">
                        Fixed duty is priced per trip. For hourly packages, enter the full package rate in ₹ and the included hours and km.
                    </p>

                    <div className="of-rate-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Tour type</th>
                                    <th>Rate basis</th>
                                    <th>Hours</th>
                                    <th>Km</th>
                                    {card.cars.map((cName, j) => (
                                        <th key={j}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                <input
                                                    className="of-input"
                                                    placeholder="Vehicle type"
                                                    maxLength={60}
                                                    value={cName}
                                                    onChange={(e) => updateCarName(j, e.target.value)}
                                                />
                                                <button type="button" className="of-btn sm ghost" onClick={() => dropVehicleCol(j)}>
                                                    −
                                                </button>
                                            </div>
                                        </th>
                                    ))}
                                    <th></th>
                                </tr>
                            </thead>
                            <tbody>
                                {card.rows.map((r, i) => {
                                    const mode = rateRowMode(r);
                                    return (
                                        <tr key={i}>
                                            <td>
                                                <input
                                                    className="of-input"
                                                    placeholder="Tour / package"
                                                    maxLength={60}
                                                    value={r.name}
                                                    onChange={(e) => updateRow(i, { name: e.target.value })}
                                                />
                                            </td>
                                            <td>
                                                <select
                                                    className="of-select"
                                                    style={{ minWidth: '115px', minHeight: '36px', padding: '6px' }}
                                                    value={mode}
                                                    onChange={(e) => updateRow(i, { mode: e.target.value })}
                                                >
                                                    <option value="fixed">Fixed duty</option>
                                                    <option value="hourly">Hourly</option>
                                                </select>
                                            </td>
                                            {mode === 'hourly' ? (
                                                <>
                                                    <td>
                                                        <input
                                                            className="of-input"
                                                            type="number"
                                                            min="0"
                                                            step="0.5"
                                                            placeholder="Hrs"
                                                            style={{ minWidth: '68px' }}
                                                            value={r.hours}
                                                            onChange={(e) => updateRow(i, { hours: e.target.value })}
                                                        />
                                                    </td>
                                                    <td>
                                                        <input
                                                            className="of-input"
                                                            type="number"
                                                            min="0"
                                                            step="1"
                                                            placeholder="Km"
                                                            style={{ minWidth: '68px' }}
                                                            value={r.km}
                                                            onChange={(e) => updateRow(i, { km: e.target.value })}
                                                        />
                                                    </td>
                                                </>
                                            ) : (
                                                <td colSpan={2} style={{ color: '#93a3ba', textAlign: 'center' }}>
                                                    Per trip
                                                </td>
                                            )}
                                            {r.prices.map((val, j) => (
                                                <td key={j}>
                                                    <input
                                                        className="of-input"
                                                        type="number"
                                                        min="0"
                                                        step="0.01"
                                                        placeholder="Rate"
                                                        value={val}
                                                        onChange={(e) => updatePrice(i, j, e.target.value)}
                                                    />
                                                </td>
                                            ))}
                                            <td>
                                                <button
                                                    type="button"
                                                    className="of-btn sm ghost"
                                                    onClick={() =>
                                                        setCard((prev) => ({
                                                            ...prev,
                                                            rows: prev.rows.filter((_, idx) => idx !== i)
                                                        }))
                                                    }
                                                >
                                                    ×
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {copyCandidates.length > 0 && (
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                            <div className="of-field" style={{ flex: 1, minWidth: '200px' }}>
                                <label>Copy another rate card</label>
                                <select className="of-select" value={copyVendorId} onChange={(e) => setCopyVendorId(e.target.value)}>
                                    <option value="">Select vendor</option>
                                    {copyCandidates.map((cv) => (
                                        <option key={cv.id} value={cv.id}>{cv.name}</option>
                                    ))}
                                </select>
                            </div>
                            <button type="button" className="of-btn sm outline" onClick={handleCopyRates}>
                                Copy rates
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </ModalShell>
    );
};

export default VendorFormModal;
