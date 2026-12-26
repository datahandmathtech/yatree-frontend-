import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Chip } from './OutsideFleetUI';
import { normSymbol } from './outsideFleetMath';

const VendorDirectoryDrawer = ({
    vendors,
    onClose,
    onRegisterNew,
    onEditVendor,
    onOpenAccount
}) => {
    const [query, setQuery] = useState('');

    const filtered = useMemo(() => {
        const q = normSymbol(query);
        return (vendors || [])
            .filter((v) => {
                if (v.type === 'casual') return false;
                if (!q) return true;
                if (normSymbol(`${v.name} ${v.code} ${v.mobile} ${v.contact} ${v.city} ${v.gstin}`).includes(q)) {
                    return true;
                }
                return (v.rememberedCars || []).some((c) =>
                    normSymbol(`${c.plate} ${c.driver} ${c.mobile}`).includes(q)
                );
            })
            .sort((a, b) => a.name.localeCompare(b.name));
    }, [vendors, query]);

    return (
        <div
            className="of-drawer-backdrop"
            onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
            <aside className="of-drawer" aria-label="Vendor Directory">
                <div className="of-drawer-head">
                    <div>
                        <h2>Vendor Directory</h2>
                        <p className="of-sub">Registration & account management</p>
                    </div>
                    <button type="button" className="of-btn icononly ghost" onClick={onClose} aria-label="Close">
                        <X size={18} />
                    </button>
                </div>

                <div className="of-drawer-tools">
                    <button
                        type="button"
                        className="of-btn primary"
                        style={{ width: '100%' }}
                        onClick={() => {
                            setQuery('');
                            onRegisterNew();
                        }}
                    >
                        + Register New Vendor
                    </button>
                    <div className="of-search">
                        <span className="of-search-icon"><Search size={16} /></span>
                        <input
                            type="search"
                            className="of-input"
                            aria-label="Search vendors"
                            placeholder="Search name, mobile, GSTIN or car…"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                        />
                    </div>
                </div>

                <div style={{ padding: '10px 20px 4px', color: '#93a3ba', fontSize: '12px' }}>
                    {filtered.length} registered vendor{filtered.length === 1 ? '' : 's'}
                </div>

                <div className="of-drawer-list">
                    {filtered.length === 0 ? (
                        <div className="of-empty">
                            <div className="of-square">▣</div>
                            <h3>{vendors.some((v) => v.type !== 'casual') ? 'No matching vendors' : 'No vendors registered'}</h3>
                            <p className="of-sub">
                                {vendors.some((v) => v.type !== 'casual')
                                    ? 'Try a different search.'
                                    : 'Use Register New Vendor to start.'}
                            </p>
                        </div>
                    ) : (
                        filtered.map((v) => (
                            <article key={v.id} className="of-directory-row">
                                <div className="of-square">▣</div>
                                <div style={{ minWidth: 0, flex: 1 }}>
                                    <div style={{ fontWeight: 700, fontSize: '15px', overflowWrap: 'anywhere' }}>{v.name}</div>
                                    <div style={{ marginTop: '3px' }}>
                                        <Chip tone={v.type === 'casual' ? 'gold' : 'cyan'}>
                                            {v.type === 'casual' ? 'Casual hires' : 'Regular vendor'}
                                        </Chip>
                                    </div>
                                    <div className="of-sub" style={{ marginTop: '3px' }}>
                                        {v.mobile || 'No mobile'}{v.city ? ` · ${v.city}` : ''}
                                    </div>
                                </div>
                                <div style={{ display: 'grid', justifyItems: 'end', gap: '6px' }}>
                                    <button type="button" className="of-btn sm ghost" onClick={() => onEditVendor(v)}>
                                        Edit
                                    </button>
                                    <button type="button" className="of-btn sm outline" onClick={() => onOpenAccount(v.id)}>
                                        Open account ›
                                    </button>
                                </div>
                            </article>
                        ))
                    )}
                </div>
            </aside>
        </div>
    );
};

export default VendorDirectoryDrawer;
