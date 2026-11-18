import React from 'react';
import { th, td, tdMono } from './cutListHelpers.jsx';
import { formatUnit } from '../../../utils/units';

export const CutListGroupedView = ({
    filteredGrouped,
    showPlywood,
    setShowPlywood,
    showSolid,
    setShowSolid,
    units
}) => {
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {/* Checkboxes Row */}
            <div style={{ display: 'flex', gap: '16px', marginBottom: '4px', alignItems: 'center' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.5px' }}>FILTER BY TYPE:</span>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: 'var(--text-main)', cursor: 'pointer', fontWeight: 500 }}>
                    <input
                        type="checkbox"
                        checked={showPlywood}
                        onChange={(e) => setShowPlywood(e.target.checked)}
                        style={{ accentColor: 'var(--accent-color)', cursor: 'pointer' }}
                    />
                    Plywood
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: 'var(--text-main)', cursor: 'pointer', fontWeight: 500 }}>
                    <input
                        type="checkbox"
                        checked={showSolid}
                        onChange={(e) => setShowSolid(e.target.checked)}
                        style={{ accentColor: 'var(--accent-color)', cursor: 'pointer' }}
                    />
                    Solid
                </label>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                    <tr style={{ borderBottom: '2px solid var(--border-color)' }}>
                        <th style={{ ...th, textAlign: 'center', width: '36px' }}>Qty</th>
                        <th style={th}>Material</th>
                        <th style={th}>Type</th>
                        <th style={th}>Dimensions ({units === 'metric' ? 'mm' : 'in'})</th>
                        <th style={th}>Components</th>
                    </tr>
                </thead>
                <tbody>
                    {filteredGrouped.map((g, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid var(--border-color)' }}>
                            <td style={{ ...td, textAlign: 'center', fontWeight: 700, color: 'var(--accent-color)', fontSize: '0.9rem' }}>
                                {g.count}×
                            </td>
                            <td style={td}>{g.label}</td>
                            <td style={{ ...td, fontWeight: 600, color: g.type === 'Plywood' ? 'var(--accent-color)' : 'var(--text-muted)' }}>
                                {g.type}
                            </td>
                            <td style={tdMono}>
                                {formatUnit(g.dims[0], units)} × {formatUnit(g.dims[1], units)} × {formatUnit(g.dims[2], units)}
                            </td>
                            <td style={{ ...td, color: 'var(--text-muted)', fontSize: '0.72rem' }}>
                                {g.names.join(', ')}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export default CutListGroupedView;
