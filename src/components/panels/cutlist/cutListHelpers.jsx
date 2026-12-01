import React from 'react';
import { normalizeMaterial, WOOD_CATALOGUE } from '../../../utils/materialCatalogue';
import { formatUnit } from '../../../utils/units';

export const fmt4 = (v) => parseFloat(v.toFixed(4));

export const matLabel = (material, board) => {
    if (board && board.name && board.name.includes('Slide')) {
        return 'Slides';
    }
    const m = normalizeMaterial(material);
    if (m.type === 'color') return `Paint ${m.hex}`;
    if (m.type === 'wood' && typeof m.id === 'string' && m.id.trim().toLowerCase() === 'plywood') {
        return 'Pine';
    }
    return WOOD_CATALOGUE[m.id]?.label ?? m.id;
};

// ─── Styles ───────────────────────────────────────────────────────────────────
export const th = {
    padding: '8px 10px',
    textAlign: 'left',
    fontWeight: 600,
    fontSize: '0.75rem',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    color: 'var(--text-muted)',
    whiteSpace: 'nowrap'
};

export const td = {
    padding: '8px 10px',
    fontSize: '0.82rem',
    color: 'var(--text-main)'
};

export const tdMono = {
    ...td,
    fontFamily: 'ui-monospace, monospace',
    fontSize: '0.78rem'
};

export const btnBase = {
    padding: '6px 14px',
    borderRadius: '6px',
    border: '1px solid var(--border-color)',
    fontSize: '0.76rem',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
    outline: 'none'
};

export const btnActive = {
    ...btnBase,
    background: 'var(--accent-color)',
    color: 'white',
    borderColor: 'var(--accent-color)'
};

export const btnIdle = {
    ...btnBase,
    background: 'rgba(255, 255, 255, 0.04)',
    color: 'var(--text-muted)',
    borderColor: 'var(--border-color)'
};

export const EXCLUDED_HARDWARE_KEYWORDS = ['slide', 'hardware', 'hinge', 'pull', 'knob', 'handle', 'bracket'];

export const isHardwareBoard = (name) => {
    if (!name) return false;
    const lower = name.toLowerCase();
    return EXCLUDED_HARDWARE_KEYWORDS.some(kw => lower.includes(kw));
};

export const renderPartLabel = (p, idx, scale, units, isHtmlString = false) => {
    const partW = p.w * scale;
    const partH = p.h * scale;
    const pieceCode = String.fromCharCode(65 + (idx % 26)) + (idx >= 26 ? Math.floor(idx / 26) + 1 : '');
    const showHorizontal = partW > 45 && partH > 22;
    const showVertical = !showHorizontal && partH > 45 && partW > 22;
    const showCodeOnly = !showHorizontal && !showVertical && partW > 12 && partH > 12;

    const formattedDim = `${formatUnit(p.w, units)}×${formatUnit(p.h, units)}`;

    if (isHtmlString) {
        if (showHorizontal) {
            return `
                <text x="${partW / 2}" y="${partH / 2 - 2}" text-anchor="middle" fill="#000000" font-size="8px" font-weight="bold" font-family="sans-serif">${p.board.name}</text>
                <text x="${partW / 2}" y="${partH / 2 + 7}" text-anchor="middle" fill="rgba(0,0,0,0.7)" font-size="7px" font-family="monospace">${formattedDim}</text>
            `;
        } else if (showVertical) {
            return `
                <g transform="rotate(90, ${partW / 2}, ${partH / 2})">
                    <text x="${partW / 2}" y="${partH / 2 - 2}" text-anchor="middle" fill="#000000" font-size="8px" font-weight="bold" font-family="sans-serif">${p.board.name}</text>
                    <text x="${partW / 2}" y="${partH / 2 + 7}" text-anchor="middle" fill="rgba(0,0,0,0.7)" font-size="7px" font-family="monospace">${formattedDim}</text>
                </g>
            `;
        } else if (showCodeOnly) {
            return `
                <text x="${partW / 2}" y="${partH / 2 + 3}" text-anchor="middle" fill="#000000" font-size="9px" font-weight="bold" font-family="sans-serif">${pieceCode}</text>
            `;
        }
        return '';
    } else {
        if (showHorizontal) {
            return (
                <>
                    <text
                        x={partW / 2}
                        y={partH / 2 - 2}
                        textAnchor="middle"
                        fill="#000000"
                        fontSize="7.5px"
                        fontWeight="bold"
                    >
                        {p.board.name}
                    </text>
                    <text
                        x={partW / 2}
                        y={partH / 2 + 7}
                        textAnchor="middle"
                        fill="rgba(0,0,0,0.65)"
                        fontSize="6.5px"
                        fontFamily="monospace"
                    >
                        {formattedDim}
                    </text>
                </>
            );
        } else if (showVertical) {
            return (
                <g transform={`rotate(90, ${partW / 2}, ${partH / 2})`}>
                    <text
                        x={partW / 2}
                        y={partH / 2 - 2}
                        textAnchor="middle"
                        fill="#000000"
                        fontSize="7.5px"
                        fontWeight="bold"
                    >
                        {p.board.name}
                    </text>
                    <text
                        x={partW / 2}
                        y={partH / 2 + 7}
                        textAnchor="middle"
                        fill="rgba(0,0,0,0.65)"
                        fontSize="6.5px"
                        fontFamily="monospace"
                    >
                        {formattedDim}
                    </text>
                </g>
            );
        } else if (showCodeOnly) {
            return (
                <text
                    x={partW / 2}
                    y={partH / 2 + 3}
                    textAnchor="middle"
                    fill="#000000"
                    fontSize="8.5px"
                    fontWeight="bold"
                >
                    {pieceCode}
                </text>
            );
        }
        return null;
    }
};

/**
 * Computes leftover length offcuts (per lane) and rip width offcuts for a
 * purchased solid stock board.
 */
export const getSolidBoardOffcuts = (board, kerf = 0.125) => {
    if (!board || !Array.isArray(board.lanes)) return [];
    const offcuts = [];

    board.lanes.forEach((lane, idx) => {
        if ((lane?.wasteLength || 0) > 0.01) {
            offcuts.push({
                label: board.lanes.length > 1 ? `Offcut (Lane ${idx + 1})` : 'Offcut',
                length: lane.wasteLength,
                width: lane.width
            });
        }
    });

    const usedWidth =
        board.lanes.reduce((sum, l) => sum + (l.width || 0), 0) +
        Math.max(0, board.lanes.length - 1) * kerf;
    const ripOffcutWidth = (board.actualWidth || 0) - usedWidth - kerf;
    if (ripOffcutWidth > 0.01 && (board.lengthInches || 0) > 0) {
        offcuts.push({
            label: 'Offcut (Rip)',
            length: board.lengthInches,
            width: ripOffcutWidth
        });
    }

    return offcuts;
};
