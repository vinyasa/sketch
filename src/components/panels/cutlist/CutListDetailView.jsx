import React from 'react';
import { th, td, tdMono, matLabel } from './cutListHelpers.jsx';
import { formatUnit } from '../../../utils/units';
import { isPlywoodBoard } from '../../../utils/sheetPacker';

export const CutListDetailView = ({ sortedDetailBoards, units }) => {
    return (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
                <tr style={{ borderBottom: '2px solid var(--border-color)' }}>
                    <th style={th}>Material</th>
                    <th style={th}>Type</th>
                    <th style={th}>Component</th>
                    <th style={{ ...th, textAlign: 'right' }}>Length ({units === 'metric' ? 'mm' : 'in'})</th>
                    <th style={{ ...th, textAlign: 'right' }}>Width ({units === 'metric' ? 'mm' : 'in'})</th>
                    <th style={{ ...th, textAlign: 'right' }}>Thickness ({units === 'metric' ? 'mm' : 'in'})</th>
                </tr>
            </thead>
            <tbody>
                {sortedDetailBoards.map(b => {
                    const dims = [...b.size].sort((a, c) => c - a);
                    const isPly = isPlywoodBoard(b);
                    return (
                        <tr key={b.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                            <td style={td}>{matLabel(b.material, b)}</td>
                            <td style={{ ...td, fontWeight: 600, color: isPly ? 'var(--accent-color)' : 'var(--text-muted)' }}>
                                {isPly ? 'Plywood' : 'Solid'}
                            </td>
                            <td style={td}>{b.name}</td>
                            <td style={{ ...tdMono, textAlign: 'right' }}>{formatUnit(dims[0], units)}</td>
                            <td style={{ ...tdMono, textAlign: 'right' }}>{formatUnit(dims[1], units)}</td>
                            <td style={{ ...tdMono, textAlign: 'right' }}>{formatUnit(dims[2], units)}</td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
};

export default CutListDetailView;
