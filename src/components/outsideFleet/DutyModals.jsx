import React, { useMemo, useState } from 'react';
import { ModalShell, Chip } from './OutsideFleetUI';
import {
    cents,
    dateFmt,
    getBillForDuty,
    getSellVoucherForDuty,
    money,
    normPlate,
    normSymbol,
    rateRowMode,
    rupees
} from './outsideFleetMath';
import { MarginsTablePanel } from './VendorLedgerTab';
import BankSelector from '../common/BankSelector';

const SuggestInput = ({
    label,
    value,
    onChange,
    suggestions = [],
    onSelectSuggestion,
    renderSuggestion,
    required = false,
    maxLength = 100,
    placeholder = '',
    type = 'text',
    uppercase = false,
    dropUp = false
}) => {
    const [open, setOpen] = useState(false);

    return (
        <div className="of-field" style={{ zIndex: open && suggestions.length > 0 ? 45 : 1 }}>
            <label>{label}</label>
            <input
                type={type}
                className="of-input"
                required={required}
                maxLength={maxLength}
                autoComplete="off"
                placeholder={placeholder}
                style={uppercase ? { textTransform: 'uppercase' } : undefined}
                value={value}
                onFocus={() => setOpen(true)}
                onBlur={() => setTimeout(() => setOpen(false), 180)}
                onChange={(e) => {
                    const nextVal = uppercase ? e.target.value.toUpperCase() : e.target.value;
                    onChange(nextVal);
                    setOpen(true);
                }}
            />
            {open && suggestions.length > 0 && (
                <div className={`of-suggest-menu ${dropUp ? 'up' : ''}`} role="listbox">
                    {suggestions.map((item, idx) => (
                        <button
                            key={item.key || idx}
                            type="button"
                            className="of-suggest-item"
                            onMouseDown={(e) => {
                                e.preventDefault();
                                onSelectSuggestion(item);
                                setOpen(false);
                            }}
                        >
                            {renderSuggestion(item)}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

const VendorPicker = ({ vendors, vendorId, isCasual, casualOptionValue, onSelect }) => {
    const selectedObj = vendors.find((v) => v.id === vendorId);
    const displayLabel = isCasual
        ? (selectedObj?.name || 'One-time casual hire')
        : (selectedObj?.name || '');

    const [open, setOpen] = useState(false);
    const [text, setText] = useState(displayLabel);
    const [typing, setTyping] = useState(false);

    React.useEffect(() => {
        if (!typing) setText(displayLabel);
    }, [displayLabel, typing]);

    const matches = useMemo(() => {
        const q = typing ? text.trim().toLowerCase() : '';
        const qNorm = normPlate(q);
        return (vendors || [])
            .filter((v) => {
                if (!q) return true;
                if (v.name.toLowerCase().includes(q) || (v.mobile && v.mobile.includes(q))) return true;
                return qNorm && (v.rememberedCars || []).some((c) => normPlate(c.plate).includes(qNorm));
            })
            .slice(0, 30);
    }, [vendors, text, typing]);

    const showCasualOption = !vendors.some((v) => v.type === 'casual') &&
        (!typing || 'one-time casual hire'.includes(text.trim().toLowerCase()));

    return (
        <div className="of-field" style={{ flex: 1, minWidth: '220px', zIndex: open ? 48 : 1 }}>
            <label>Vendor / Owner *</label>
            <input
                type="text"
                className="of-input"
                required
                autoComplete="off"
                placeholder="Search vendor by name or plate…"
                value={typing ? text : displayLabel}
                onFocus={() => {
                    setText(displayLabel);
                    setTyping(false);
                    setOpen(true);
                }}
                onBlur={() => {
                    setTimeout(() => {
                        setOpen(false);
                        setTyping(false);
                        setText(displayLabel);
                    }, 180);
                }}
                onChange={(e) => {
                    const val = e.target.value;
                    setTyping(true);
                    setText(val);
                    setOpen(true);
                    if (!val.trim()) onSelect('');
                }}
            />
            {open && (matches.length > 0 || showCasualOption) && (
                <div className="of-suggest-menu" role="listbox">
                    {matches.map((v) => (
                        <button
                            key={v.id}
                            type="button"
                            className="of-suggest-item"
                            onMouseDown={(e) => {
                                e.preventDefault();
                                setTyping(false);
                                setText(v.name);
                                onSelect(v.id);
                                setOpen(false);
                            }}
                        >
                            <strong>{v.name}</strong>
                            <small>
                                {v.rememberedCars?.length
                                    ? `${v.rememberedCars.length} car${v.rememberedCars.length === 1 ? '' : 's'}`
                                    : (v.type === 'casual' ? 'Casual' : v.code)}
                            </small>
                        </button>
                    ))}
                    {showCasualOption && (
                        <button
                            key={casualOptionValue}
                            type="button"
                            className="of-suggest-item"
                            onMouseDown={(e) => {
                                e.preventDefault();
                                setTyping(false);
                                setText('One-time casual hire');
                                onSelect('__casual__');
                                setOpen(false);
                            }}
                        >
                            <strong style={{ color: '#ffc226' }}>One-time casual hire</strong>
                            <small>Temporary provider</small>
                        </button>
                    )}
                </div>
            )}
        </div>
    );
};

const rankFrequentValues = (items, extractFn, extraValues = []) => {
    const counts = new Map();
    const display = new Map();
    const add = (raw) => {
        const val = String(raw || '').trim();
        if (!val) return;
        const k = val.toLowerCase();
        if (!display.has(k)) display.set(k, val);
        counts.set(k, (counts.get(k) || 0) + 1);
    };
    items.forEach((it) => add(extractFn(it)));
    extraValues.forEach(add);
    return Array.from(display.entries())
        .sort((a, b) => (counts.get(b[0]) || 0) - (counts.get(a[0]) || 0) || a[1].localeCompare(b[1]))
        .map(([, val]) => val);
};

export const DutyFormModal = ({
    editingDuty,
    initialVendorId = '',
    initialPreset = null,
    defaultDate,
    vendors = [],
    duties = [],
    sharedEvents = [],
    companyFleet = [],
    bankAccounts = [],
    onSave,
    onRegisterVendorFromDraft,
    onClose
}) => {
    const p = initialPreset || {};
    const existingCasualVendor = vendors.find((v) => v.type === 'casual');
    const casualOptionValue = existingCasualVendor ? existingCasualVendor.id : '__casual__';

    const [vendorId, setVendorId] = useState(
        editingDuty?.vendorId || p.vendorId || initialVendorId || ''
    );
    const [date, setDate] = useState(editingDuty?.date || p.date || defaultDate);
    const [client, setClient] = useState(editingDuty?.client || p.client || '');
    const [provider, setProvider] = useState(editingDuty?.provider || p.provider || '');
    const [category, setCategory] = useState(editingDuty?.category || p.category || 'Regular supply');
    const [newCategory, setNewCategory] = useState(p.newCategory || '');
    const [saveCategoryForAll, setSaveCategoryForAll] = useState(true);
    const [plate, setPlate] = useState(editingDuty?.plate || p.plate || '');
    const [model, setModel] = useState(editingDuty?.model || p.model || '');
    const [driver, setDriver] = useState(editingDuty?.driver || p.driver || '');
    const [mobile, setMobile] = useState(editingDuty?.mobile || p.mobile || '');
    const [side, setSide] = useState(editingDuty?.side || p.side || 'buy');
    const [carTypeName, setCarTypeName] = useState(editingDuty?.carTypeName || p.carTypeName || '');
    const [tourType, setTourType] = useState(editingDuty?.tourType || p.tourType || '');
    const [cardRateRupees, setCardRateRupees] = useState(
        editingDuty?.cardRateCents ? rupees(editingDuty.cardRateCents) : p.cardRate ?? null
    );
    const [service, setService] = useState(editingDuty?.service || p.service || '');
    const [amount, setAmount] = useState(
        editingDuty ? String(rupees(editingDuty.amountCents)) : p.amount ?? ''
    );
    const [revenue, setRevenue] = useState(
        editingDuty?.revenueCents !== null && editingDuty?.revenueCents !== undefined
            ? String(rupees(editingDuty.revenueCents))
            : p.revenue ?? ''
    );
    const [casualMode, setCasualMode] = useState(p.casualMode || 'unbilled');
    const [casualPaymentMode, setCasualPaymentMode] = useState('Cash');
    const [casualBankAccountId, setCasualBankAccountId] = useState(bankAccounts?.[0]?._id || '');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const isCasual = vendorId === casualOptionValue || vendorId === '__casual__';
    const selectedVendor = vendors.find((v) => v.id === vendorId);

    // ── HISTORICAL POOLS FOR LIVE AUTOCOMPLETE SUGGESTIONS ──
    const platePool = useMemo(() => {
        const seen = new Set();
        const fleetItems = [];
        const outsideItems = [];

        (companyFleet || []).forEach((fc) => {
            const pClean = String(fc.plate || '').split('#')[0].trim().toUpperCase();
            const np = normPlate(pClean);
            if (!np || np === 'OUTSIDECAR' || seen.has(`FLT_${np}`)) return;
            seen.add(`FLT_${np}`);
            fleetItems.push({
                key: `flt-${np}`,
                plate: pClean,
                normPlate: np,
                model: fc.model || '',
                driver: '',
                mobile: '',
                vendorId: '',
                vendorName: 'Company Fleet',
                side: 'sell',
                isCompanyCar: true
            });
        });

        const sortedDuties = [...(duties || [])].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        sortedDuties.forEach((d) => {
            const pClean = String(d.plate || '').split('#')[0].trim().toUpperCase();
            const np = normPlate(pClean);
            if (!np || np === 'OUTSIDECAR') return;
            const dVid = String(d.vendorId || '');
            const dSide = d.side || 'buy';
            const dedupeKey = `OUT_${dSide}_${dVid}_${np}`;
            if (seen.has(dedupeKey)) return;
            seen.add(dedupeKey);
            outsideItems.push({
                key: `out-${dSide}-${dVid}-${np}`,
                plate: pClean,
                normPlate: np,
                model: d.model || '',
                driver: d.driver || '',
                mobile: d.mobile || '',
                vendorId: dVid,
                vendorName: d.vendorName || '',
                side: dSide,
                isCompanyCar: false
            });
        });

        vendors.forEach((v) => {
            if (v.type === 'casual') return;
            (v.rememberedCars || []).forEach((c) => {
                const pClean = String(c.plate || '').trim().toUpperCase();
                const np = normPlate(pClean);
                const vid = String(v.id || '');
                if (!np || np === 'OUTSIDECAR' || seen.has(`OUT_buy_${vid}_${np}`)) return;
                seen.add(`OUT_buy_${vid}_${np}`);
                outsideItems.push({
                    key: `rem-${vid}-${np}`,
                    plate: pClean,
                    normPlate: np,
                    model: c.model || '',
                    driver: c.driver || '',
                    mobile: c.mobile || '',
                    vendorId: vid,
                    vendorName: v.name,
                    side: 'buy',
                    isCompanyCar: false
                });
            });
        });

        return side === 'sell' ? [...fleetItems, ...outsideItems] : [...outsideItems, ...fleetItems];
    }, [companyFleet, duties, vendors, side]);

    const scopedPlatePool = useMemo(() => {
        if (side === 'sell') {
            return platePool.filter((m) => m.isCompanyCar || (vendorId && m.vendorId === vendorId && m.side === 'sell'));
        }
        if (isCasual) {
            return existingCasualVendor
                ? platePool.filter((m) => !m.isCompanyCar && m.vendorId === existingCasualVendor.id)
                : [];
        }
        if (vendorId) {
            return platePool.filter((m) => !m.isCompanyCar && m.vendorId === vendorId);
        }
        return platePool.filter((m) => !m.isCompanyCar);
    }, [platePool, side, vendorId, isCasual, existingCasualVendor]);

    const plateSuggestions = useMemo(() => {
        const qNorm = normPlate(plate);
        const qTrim = plate.trim().toUpperCase();
        // When no vendor is selected yet on Buy, don't flood the input with all vendors on empty focus
        if (side === 'buy' && !vendorId && !isCasual && !qTrim) {
            return [];
        }
        const matched = qTrim
            ? scopedPlatePool.filter(
                  (m) =>
                      (qNorm && m.normPlate.includes(qNorm)) ||
                      m.plate.includes(qTrim) ||
                      (m.model && m.model.toUpperCase().includes(qTrim))
              )
            : scopedPlatePool;

        // Deduplicate by plate within the scoped list
        const uniqByPlate = [];
        const seenPlates = new Set();
        for (const item of matched) {
            if (seenPlates.has(item.normPlate)) continue;
            seenPlates.add(item.normPlate);
            uniqByPlate.push(item);
        }
        return uniqByPlate.slice(0, 18);
    }, [plate, scopedPlatePool, side, vendorId, isCasual]);

    const scopedDutiesForVendor = useMemo(() => {
        if (side === 'buy' && vendorId && !isCasual) {
            return (duties || []).filter((d) => String(d.vendorId || '') === String(vendorId));
        }
        if (side === 'buy' && isCasual) {
            return existingCasualVendor
                ? (duties || []).filter((d) => String(d.vendorId || '') === String(existingCasualVendor.id))
                : [];
        }
        return duties || [];
    }, [duties, side, vendorId, isCasual, existingCasualVendor]);

    const clientPool = useMemo(() => rankFrequentValues(duties, (d) => d.client), [duties]);
    const modelPool = useMemo(() => {
        const rememberedModels = (side === 'buy' && selectedVendor && !isCasual)
            ? (selectedVendor.rememberedCars || []).map((c) => c.model)
            : [];
        const extra = side === 'sell' ? companyFleet.map((f) => f.model) : rememberedModels;
        return rankFrequentValues(scopedDutiesForVendor, (d) => d.model, extra);
    }, [scopedDutiesForVendor, side, selectedVendor, isCasual, companyFleet]);
    const servicePool = useMemo(() => rankFrequentValues(scopedDutiesForVendor, (d) => d.service), [scopedDutiesForVendor]);
    const driverPool = useMemo(() => {
        const map = new Map();
        const addDriver = (rawName, rawMobile) => {
            const nm = String(rawName || '').trim();
            if (!nm) return;
            const k = nm.toLowerCase();
            if (!map.has(k)) {
                map.set(k, { key: k, name: nm, mobile: rawMobile || '' });
            } else if (rawMobile && !map.get(k).mobile) {
                map.get(k).mobile = rawMobile;
            }
        };
        scopedDutiesForVendor.forEach((d) => addDriver(d.driver, d.mobile));
        if (side === 'buy' && selectedVendor && !isCasual) {
            (selectedVendor.rememberedCars || []).forEach((c) => addDriver(c.driver, c.mobile));
        }
        return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
    }, [scopedDutiesForVendor, side, selectedVendor, isCasual]);

    const matchTextList = (pool, query) => {
        const q = String(query || '').trim().toLowerCase();
        return (q ? pool.filter((x) => x.toLowerCase().includes(q)) : pool)
            .slice(0, 15)
            .map((val) => ({ key: val, value: val }));
    };

    const clientSuggestions = useMemo(() => matchTextList(clientPool, client), [clientPool, client]);
    const modelSuggestions = useMemo(() => matchTextList(modelPool, model), [modelPool, model]);
    const serviceSuggestions = useMemo(() => matchTextList(servicePool, service), [servicePool, service]);
    const driverSuggestions = useMemo(() => {
        const q = driver.trim().toLowerCase();
        return (q
            ? driverPool.filter((d) => d.name.toLowerCase().includes(q) || d.mobile.includes(q))
            : driverPool
        ).slice(0, 15);
    }, [driverPool, driver]);

    const categoryOptions = useMemo(() => {
        const activeNames = (sharedEvents || []).filter((t) => !t.closed).map((t) => t.name);
        const list = ['Regular supply', ...activeNames];
        if (category && category !== '__new' && !list.includes(category)) {
            list.push(category);
        }
        return [...new Set(list)];
    }, [sharedEvents, category]);

    const applySavedCar = (car) => {
        if (!car) return;
        setPlate(car.plate || '');
        setModel(car.model || '');
        setDriver(car.driver || '');
        setMobile(car.mobile || '');
        if (!car.isCompanyCar && car.vendorId && side === 'buy' && !isCasual && !vendorId) {
            setVendorId(car.vendorId);
        }
    };

    const handlePlateInput = (nextPlate) => {
        setPlate(nextPlate);
        const np = normPlate(nextPlate);
        if (np) {
            const exact = scopedPlatePool.find((m) => m.normPlate === np);
            if (exact) {
                if (exact.model) setModel(exact.model);
                setDriver(exact.driver || '');
                setMobile(exact.mobile || '');
                if (!exact.isCompanyCar && exact.vendorId && side === 'buy' && !isCasual && !vendorId) {
                    setVendorId(exact.vendorId);
                }
            }
        }
    };

    const handleVendorSelect = (nextVid) => {
        const vendorChanged = String(nextVid || '') !== String(vendorId || '');
        setVendorId(nextVid);
        setCarTypeName('');
        setTourType('');
        setCardRateRupees(null);
        const willBeCasual = nextVid === casualOptionValue || nextVid === '__casual__';
        if (willBeCasual) {
            setSide('buy');
        }
        // Reset vehicle & driver details whenever switching vendor on Add Duty (unless keeping own Company Fleet car on Sell)
        if (vendorChanged && !editingDuty) {
            const isOwnFleetOnSell = side === 'sell' && Boolean(nextVid) && (companyFleet || []).some((fc) => normPlate(fc.plate) === normPlate(plate));
            if (!isOwnFleetOnSell) {
                setPlate('');
                setModel('');
                setDriver('');
                setMobile('');
                setAmount('');
            }
        }
    };

    const handleApplyRate = (nextCarType, nextTour) => {
        setCarTypeName(nextCarType);
        setTourType(nextTour);
        const c = selectedVendor?.card;
        if (!c) return;
        const row = (c.rows || []).find((r) => r.name === nextTour);
        const idx = (c.cars || []).indexOf(nextCarType);
        const val = row && idx >= 0 ? row.prices?.[idx] : '';
        setCardRateRupees(val ? Number(val) : null);
        if (val) setAmount(String(val));
        if (nextTour) setService(nextTour);
        if (nextCarType) setModel(nextCarType);
    };

    const activeRateRow = selectedVendor?.card?.rows?.find((r) => r.name === tourType);
    const cardRateCents = cardRateRupees ? cents(cardRateRupees) : null;
    const rateHintText = [
        activeRateRow ? (rateRowMode(activeRateRow) === 'fixed' ? 'Fixed duty' : 'Hourly package') : '',
        activeRateRow?.hours ? `${activeRateRow.hours} h` : '',
        activeRateRow?.km ? `${activeRateRow.km} km` : '',
        cardRateCents == null
            ? 'Enter an agreed rate manually'
            : `Card ${money(cardRateCents)}${
                  cents(amount) !== cardRateCents ? ' · Override for this duty only' : ' · Editable below'
              }`
    ]
        .filter(Boolean)
        .join(' · ');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        const effSide = isCasual ? 'buy' : side;
        const effCategory = category === '__new' ? newCategory.trim() : category;
        const amtCents = cents(amount);

        if (!vendorId || !date || !client.trim() || !plate.trim() || !model.trim() || !effCategory || !Number.isFinite(amtCents) || amtCents <= 0) {
            setError('Complete all required fields with a positive agreed amount.');
            return;
        }
        if (isCasual && !provider.trim()) {
            setError('Enter the one-time provider name.');
            return;
        }

        setSubmitting(true);
        try {
            await onSave({
                id: editingDuty?.id,
                vendorId: isCasual ? existingCasualVendor?.id || '' : vendorId,
                isCasual,
                provider: isCasual ? provider.trim() : '',
                casualMode: isCasual ? casualMode : 'unbilled',
                casualPaymentMode,
                casualBankAccountId,
                date,
                client: client.trim(),
                plate: plate.trim().toUpperCase(),
                model: model.trim(),
                driver: driver.trim(),
                mobile: mobile.trim(),
                side: effSide,
                category: effCategory,
                saveCategoryForAll: category === '__new' && saveCategoryForAll,
                service: service.trim(),
                amount: Number(amount),
                revenue: effSide === 'buy' && revenue !== '' ? Number(revenue) : null,
                cardRate: effSide === 'buy' ? cardRateRupees : null,
                carTypeName,
                tourType
            });
        } catch (err) {
            setError(err?.response?.data?.message || err.message || 'Unable to save duty.');
        } finally {
            setSubmitting(false);
        }
    };

    const showRateBox = !isCasual && side === 'buy' && (selectedVendor?.card?.rows?.length || 0) > 0;

    return (
        <ModalShell
            title={editingDuty ? 'Edit unbilled duty' : 'Add Duty Entry'}
            wide
            error={error}
            submitLabel={editingDuty ? 'Save duty' : 'Submit duty'}
            submitting={submitting}
            onClose={onClose}
            onSubmit={handleSubmit}
        >
            <div className="of-form-grid">
                <div className="of-field">
                    <label>Assignment date *</label>
                    <input className="of-input" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
                </div>

                <SuggestInput
                    label="Client / Property *"
                    value={client}
                    onChange={setClient}
                    required
                    maxLength={100}
                    placeholder="Customer or property name"
                    suggestions={clientSuggestions}
                    onSelectSuggestion={(item) => setClient(item.value)}
                    renderSuggestion={(item) => (
                        <>
                            <strong>{item.value}</strong>
                            <small>Property / Client</small>
                        </>
                    )}
                />

                <div className="of-span2" style={{ display: 'flex', gap: '10px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                    <VendorPicker
                        vendors={vendors}
                        vendorId={vendorId}
                        isCasual={isCasual}
                        casualOptionValue={casualOptionValue}
                        onSelect={handleVendorSelect}
                    />
                    <button
                        type="button"
                        className="of-btn outline"
                        onClick={() =>
                            onRegisterVendorFromDraft({
                                date,
                                client,
                                plate,
                                model,
                                driver,
                                mobile,
                                side,
                                category,
                                newCategory,
                                service,
                                amount,
                                revenue
                            })
                        }
                    >
                        + Register vendor
                    </button>
                </div>

                <div className="of-span2">
                    <div className="of-form-grid">
                        <div className="of-field">
                            <label>Duty category *</label>
                            <select className="of-select" value={category} onChange={(e) => setCategory(e.target.value)}>
                                {categoryOptions.map((c) => (
                                    <option key={c} value={c}>{c}</option>
                                ))}
                                <option value="__new">+ Create new event category</option>
                            </select>
                        </div>
                        {category === '__new' && (
                            <div className="of-field">
                                <label>New event name *</label>
                                <input
                                    className="of-input"
                                    required
                                    maxLength={80}
                                    placeholder="e.g. Mr. X Conference"
                                    value={newCategory}
                                    onChange={(e) => setNewCategory(e.target.value)}
                                />
                                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', cursor: 'pointer' }}>
                                    <input
                                        type="checkbox"
                                        checked={saveCategoryForAll}
                                        onChange={(e) => setSaveCategoryForAll(e.target.checked)}
                                    />
                                    Save for all vendors
                                </label>
                            </div>
                        )}
                        {isCasual && (
                            <div className="of-field of-span2">
                                <label>One-time provider name *</label>
                                <input
                                    className="of-input"
                                    required
                                    maxLength={80}
                                    value={provider}
                                    onChange={(e) => setProvider(e.target.value)}
                                />
                            </div>
                        )}
                    </div>
                </div>

                <SuggestInput
                    label="Vehicle plate *"
                    value={plate}
                    onChange={handlePlateInput}
                    required
                    uppercase
                    maxLength={20}
                    placeholder="RJ27 TB 0668"
                    suggestions={plateSuggestions}
                    onSelectSuggestion={applySavedCar}
                    renderSuggestion={(item) => (
                        <>
                            <div>
                                <strong style={{ color: '#ffc226' }}>{item.plate}</strong>
                                {item.model ? <span style={{ marginLeft: '8px', color: '#cbd5e1' }}>{item.model}</span> : null}
                            </div>
                            <small style={{ color: item.isCompanyCar ? '#60baf4' : '#38d6a0' }}>
                                {item.isCompanyCar
                                    ? 'Company Fleet'
                                    : vendorId
                                        ? (item.driver ? `${item.driver}${item.mobile ? ` · ${item.mobile}` : ''}` : item.vendorName || 'Saved car')
                                        : (item.vendorName || 'Outside')}
                            </small>
                        </>
                    )}
                />

                <SuggestInput
                    label="Vehicle model *"
                    value={model}
                    onChange={setModel}
                    required
                    maxLength={45}
                    placeholder="Innova / Traveller"
                    suggestions={modelSuggestions}
                    onSelectSuggestion={(item) => setModel(item.value)}
                    renderSuggestion={(item) => (
                        <>
                            <strong>{item.value}</strong>
                            <small>Model</small>
                        </>
                    )}
                />

                <SuggestInput
                    label="Driver name"
                    value={driver}
                    onChange={setDriver}
                    maxLength={75}
                    placeholder="Optional"
                    suggestions={driverSuggestions}
                    onSelectSuggestion={(item) => {
                        setDriver(item.name);
                        setMobile(item.mobile || '');
                    }}
                    renderSuggestion={(item) => (
                        <>
                            <strong>{item.name}</strong>
                            <small>{item.mobile || 'Driver'}</small>
                        </>
                    )}
                />

                <div className="of-field">
                    <label>Driver mobile</label>
                    <input className="of-input" type="tel" maxLength={10} placeholder="10 digits" value={mobile} onChange={(e) => setMobile(e.target.value)} />
                </div>

                <div className="of-field of-span2">
                    <label>Transaction type *</label>
                    <div className="of-choice-group">
                        <label className={side === 'buy' ? 'checked' : ''}>
                            <input
                                type="radio"
                                name="of_side"
                                value="buy"
                                checked={side === 'buy'}
                                onChange={() => {
                                    setSide('buy');
                                    if (!editingDuty) setAmount('');
                                }}
                            />
                            Buy · Vendor supplies car
                        </label>
                        <label className={side === 'sell' ? 'checked' : ''} style={isCasual ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}>
                            <input
                                type="radio"
                                name="of_side"
                                value="sell"
                                disabled={isCasual}
                                checked={side === 'sell'}
                                onChange={() => {
                                    setSide('sell');
                                    if (!editingDuty) setAmount('');
                                }}
                            />
                            Sell · We supply car
                        </label>
                    </div>
                </div>

                {showRateBox && (
                    <div className="of-span2 of-form-box">
                        <div className="of-form-grid">
                            <div className="of-field">
                                <label>Vehicle category</label>
                                <select
                                    className="of-select"
                                    value={carTypeName}
                                    onChange={(e) => handleApplyRate(e.target.value, tourType)}
                                >
                                    <option value="">Manual</option>
                                    {(selectedVendor.card.cars || []).map((t) => (
                                        <option key={t} value={t}>{t}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="of-field">
                                <label>Tour type</label>
                                <select
                                    className="of-select"
                                    value={tourType}
                                    onChange={(e) => handleApplyRate(carTypeName, e.target.value)}
                                >
                                    <option value="">Manual</option>
                                    {(selectedVendor.card.rows || []).map((r) => (
                                        <option key={r.name} value={r.name}>
                                            {r.name} · {rateRowMode(r) === 'fixed' ? 'Fixed duty' : `Hourly · ${r.hours} h${r.km ? ` / ${r.km} km` : ''}`}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                        <div style={{ color: '#ffca34', fontSize: '12px', marginTop: '8px' }}>{rateHintText}</div>
                    </div>
                )}

                <SuggestInput
                    label="Service type / Ride detail"
                    value={service}
                    onChange={setService}
                    maxLength={150}
                    placeholder="Local duty / Airport transfer"
                    dropUp
                    suggestions={serviceSuggestions}
                    onSelectSuggestion={(item) => setService(item.value)}
                    renderSuggestion={(item) => (
                        <>
                            <strong>{item.value}</strong>
                            <small>Service</small>
                        </>
                    )}
                />

                <div className="of-field">
                    <label>Agreed amount (₹) *</label>
                    <input
                        className="of-input"
                        type="number"
                        required
                        min="0.01"
                        max="100000000"
                        step="0.01"
                        placeholder="0.00"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                    />
                </div>

                {side === 'buy' && (
                    <div className="of-field of-span2">
                        <label>Customer revenue (₹) · optional</label>
                        <input
                            className="of-input"
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="Leave blank if unknown"
                            value={revenue}
                            onChange={(e) => setRevenue(e.target.value)}
                        />
                        <div className="help">For duty margin only. This does not create a sell settlement.</div>
                    </div>
                )}

                <div className={`of-span2 of-callout ${side === 'sell' ? 'info' : ''}`}>
                    {side === 'sell'
                        ? 'Sell entry posts one non-cash debit settlement to the vendor ledger immediately. It can be allocated to a bill later.'
                        : 'Buy entry stays unbilled until finalized into a Vendor Bill, while safely reflecting in Unbilled & Closing payable.'}
                </div>

                {isCasual && side === 'buy' && !editingDuty && (
                    <div className="of-span2 of-form-box">
                        <div className="of-form-grid">
                            <div className="of-field">
                                <label>Casual hire settlement</label>
                                <select className="of-select" value={casualMode} onChange={(e) => setCasualMode(e.target.value)}>
                                    <option value="unbilled">Keep unbilled</option>
                                    <option value="bill">Finalize one-time bill · pending payment</option>
                                    <option value="paid">Finalize and mark paid immediately</option>
                                </select>
                                <div className="help">No permanent vehicle record is created.</div>
                            </div>
                            {casualMode === 'paid' && (
                                <div className="of-field">
                                    <label>Immediate Payment Method</label>
                                    <select className="of-select" value={casualPaymentMode} onChange={(e) => setCasualPaymentMode(e.target.value)}>
                                        <option value="Cash">Cash</option>
                                        <option value="Bank Transfer">Bank Transfer</option>
                                        <option value="UPI">UPI</option>
                                    </select>
                                </div>
                            )}
                        </div>
                        {casualMode === 'paid' && casualPaymentMode !== 'Cash' && (
                            <div style={{ marginTop: '10px' }}>
                                <BankSelector
                                    bankAccounts={bankAccounts}
                                    value={casualBankAccountId}
                                    amount={amount}
                                    onChange={setCasualBankAccountId}
                                    label="Deduct from Company Bank Account"
                                />
                            </div>
                        )}
                    </div>
                )}
            </div>
        </ModalShell>
    );
};

export const DutyDetailModal = ({
    duty,
    workspace,
    onClose,
    onShowInvoice,
    onShowVoucher,
    onEditDuty,
    onDeleteDuty
}) => {
    const billed = getBillForDuty(duty.id, workspace.invoices);
    const sellVoucher = getSellVoucherForDuty(duty.id, workspace.vouchers);
    const statusChip =
        duty.side === 'sell'
            ? <Chip tone="cyan">Settlement posted</Chip>
            : billed
            ? <Chip tone="green">Billed · {billed.number}</Chip>
            : <Chip tone="gold">Unbilled</Chip>;

    return (
        <ModalShell title="Duty detail" onClose={onClose}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <div>
                    <h2 style={{ margin: 0 }}>{duty.client}</h2>
                    <p className="of-sub">{dateFmt(duty.date)} · {duty.provider || duty.vendorName}</p>
                </div>
                {statusChip}
            </div>

            <div className="of-form-box">
                <div className="of-form-grid">
                    <div>
                        <small className="of-sub">Vehicle</small>
                        <div className="of-strong">{duty.plate} · {duty.model}</div>
                    </div>
                    <div>
                        <small className="of-sub">Driver / mobile</small>
                        <div className="of-strong">{duty.driver || '—'} · {duty.mobile || '—'}</div>
                    </div>
                    <div>
                        <small className="of-sub">Category</small>
                        <div className="of-strong">{duty.category || 'Regular supply'}</div>
                    </div>
                    <div>
                        <small className="of-sub">Service</small>
                        <div className="of-strong">{duty.service || '—'}</div>
                    </div>
                </div>
                <div className="of-summary-line" style={{ marginTop: '12px' }}>
                    <span>Rate card · {duty.cardRateCents == null ? 'Manual' : money(duty.cardRateCents)}</span>
                    <strong>Agreed amount</strong>
                    <h3 className="of-gold" style={{ margin: 0 }}>{money(duty.amountCents)}</h3>
                </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {billed ? (
                    <button type="button" className="of-btn outline" onClick={() => onShowInvoice(billed)}>
                        Open final bill
                    </button>
                ) : sellVoucher ? (
                    <>
                        <button type="button" className="of-btn outline" onClick={() => onShowVoucher(sellVoucher)}>
                            View sell voucher
                        </button>
                        <button type="button" className="of-btn danger" onClick={() => onDeleteDuty(duty)}>
                            Delete sell duty
                        </button>
                    </>
                ) : (
                    <>
                        <button type="button" className="of-btn outline" onClick={() => onEditDuty(duty)}>
                            Edit duty
                        </button>
                        <button type="button" className="of-btn danger" onClick={() => onDeleteDuty(duty)}>
                            Delete unbilled duty
                        </button>
                    </>
                )}
            </div>
        </ModalShell>
    );
};

export const RevenueEditModal = ({ duty, onSave, onClose }) => {
    const [val, setVal] = useState(
        duty.revenueCents !== null && duty.revenueCents !== undefined ? String(rupees(duty.revenueCents)) : ''
    );
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            await onSave(duty.id, val === '' ? null : Number(val));
        } catch (err) {
            setError(err?.response?.data?.message || err.message || 'Unable to update revenue.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <ModalShell
            title={`Customer revenue · ${duty.plate}`}
            submitLabel="Save"
            submitting={saving}
            error={error}
            onClose={onClose}
            onSubmit={handleSubmit}
        >
            <div className="of-field">
                <label>Duty revenue (₹)</label>
                <input
                    className="of-input"
                    type="number"
                    min="0"
                    step="0.01"
                    value={val}
                    onChange={(e) => setVal(e.target.value)}
                />
                <div className="help">Leave blank for unknown revenue.</div>
            </div>
        </ModalShell>
    );
};

export const DutyMarginsModal = ({ periodLabel, duties, invoices, onEditRevenue, onClose }) => (
    <ModalShell title={`Outside Fleet · ${periodLabel}`} wide onClose={onClose}>
        <MarginsTablePanel duties={duties} invoices={invoices} vendorObj={null} onEditRevenue={onEditRevenue} />
    </ModalShell>
);

export const SharedEventsModal = ({ sharedEvents, onCreate, onToggle, onClose }) => {
    const [name, setName] = useState('');
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        if (!name.trim()) {
            setError('Enter event name.');
            return;
        }
        setSaving(true);
        try {
            await onCreate(name.trim());
            setName('');
        } catch (err) {
            setError(err?.response?.data?.message || err.message || 'Unable to save event.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <ModalShell
            title="Shared events"
            submitLabel="Save event"
            submitting={saving}
            error={error}
            onClose={onClose}
            onSubmit={handleSubmit}
        >
            <p className="of-sub">
                Archive completed events to hide them from new duties. Existing records stay searchable.
            </p>
            <div className="of-form-box" style={{ maxHeight: '260px', overflow: 'auto' }}>
                {sharedEvents.length === 0 ? (
                    <p className="of-sub">No shared event categories yet.</p>
                ) : (
                    sharedEvents.map((ev) => (
                        <div key={ev.id} className="of-summary-line">
                            <div>
                                <span>{ev.name}</span>
                                {ev.source === 'crm' && (
                                    <span className="of-chip neutral" style={{ marginLeft: '8px' }}>Event Management</span>
                                )}
                            </div>
                            {ev.source === 'outside' ? (
                                <button type="button" className="of-btn sm outline" onClick={() => onToggle(ev.id)}>
                                    {ev.closed ? 'Restore' : 'Archive'}
                                </button>
                            ) : (
                                <span className="of-chip cyan">{ev.closed ? 'Closed' : 'Active'}</span>
                            )}
                        </div>
                    ))
                )}
            </div>
            <div className="of-field">
                <label>New event</label>
                <input
                    className="of-input"
                    required
                    maxLength={80}
                    placeholder="e.g. Udaipur Wedding Nov"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                />
            </div>
        </ModalShell>
    );
};
