import React from 'react';
import { th, td, matLabel, getSolidBoardOffcuts } from './cutListHelpers.jsx';
import { formatUnit } from '../../../utils/units';
import { getMaterialDisplayColor } from '../../../utils/materialCatalogue';
import { PURCHASE_WIDTH_OPTIONS, NOMINAL_WIDTHS, KERF } from '../../../utils/lumberOptimizer';

export const CutListPurchaseView = ({
    allow10Ft,
    setAndPersistAllow10Ft,
    allowRipping,
    setAndPersistAllowRipping,
    availableWidths = PURCHASE_WIDTH_OPTIONS,
    toggleAvailableWidth,
    handlePrintPurchaseList,
    handlePrintCuttingGuide,
    lumberPlan,
    units
}) => {
    const actualWidthByNom = Object.fromEntries(NOMINAL_WIDTHS.map(w => [w.nomVal, w.actual]));
    const hasSolidBoards = (lumberPlan?.purchasedSolidBoards?.length || 0) > 0;
    const inventoryUsedGroups = (lumberPlan?.plywoodSummary || []).filter(g => g.scrapSheetCount > 0);

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Options Bar */}
            <div style={{
                display: 'flex', flexDirection: 'column', gap: '10px',
                background: 'rgba(255,255,255,0.03)', padding: '10px 14px',
                borderRadius: '8px', border: '1px solid var(--border-color)'
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '18px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.5px' }}>
                        LUMBER OPTIONS:
                    </span>

                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: 'var(--text-main)', cursor: 'pointer', fontWeight: 500, userSelect: 'none' }}>
                        <input
                            type="checkbox"
                            checked={allow10Ft}
                            onChange={(e) => setAndPersistAllow10Ft(e.target.checked)}
                            style={{ accentColor: 'var(--accent-color)', cursor: 'pointer' }}
                        />
                        Include 10 ft Boards (120")
                    </label>

                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: 'var(--text-main)', cursor: 'pointer', fontWeight: 500, userSelect: 'none' }}>
                        <input
                            type="checkbox"
                            checked={allowRipping}
                            onChange={(e) => setAndPersistAllowRipping(e.target.checked)}
                            style={{ accentColor: 'var(--accent-color)', cursor: 'pointer' }}
                        />
                        Rip wider boards into multiple widths
                    </label>

                    <span style={{ marginLeft: 'auto', fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                        ✂ 1/8" saw kerf accounted
                    </span>

                    <button
                        onClick={handlePrintPurchaseList}
                        style={{
                            padding: '4px 10px',
                            borderRadius: '5px',
                            border: '1px solid var(--border-color)',
                            fontSize: '0.72rem',
                            fontWeight: 'bold',
                            background: 'rgba(255,255,255,0.06)',
                            color: 'var(--text-main)',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                        }}
                    >
                        🖨️ Print Purchase List
                    </button>

                    <button
                        onClick={handlePrintCuttingGuide}
                        disabled={!hasSolidBoards}
                        style={{
                            padding: '4px 10px',
                            borderRadius: '5px',
                            border: '1px solid var(--border-color)',
                            fontSize: '0.72rem',
                            fontWeight: 'bold',
                            background: 'rgba(255,255,255,0.06)',
                            color: 'var(--text-main)',
                            cursor: hasSolidBoards ? 'pointer' : 'not-allowed',
                            opacity: hasSolidBoards ? 1 : 0.45,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                        }}
                        title={hasSolidBoards ? 'Print shop cutting guide with cumulative dimensions and pre-rip crosscut marks' : 'No solid lumber boards to cut'}
                    >
                        🪚 Print Cutting Guide
                    </button>
                </div>

                {/* Available Widths Row */}
                <div style={{
                    display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap',
                    borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '8px'
                }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.5px' }}>
                        AVAILABLE WIDTHS:
                    </span>

                    {PURCHASE_WIDTH_OPTIONS.map(w => {
                        const isChecked = availableWidths.includes(w);
                        const isLastChecked = isChecked && availableWidths.length <= 1;
                        const actualW = actualWidthByNom[w];
                        const titleText = isLastChecked
                            ? 'At least one board width must remain selected'
                            : `Nominal ${w}" (${actualW}" actual)`;

                        return (
                            <label
                                key={w}
                                title={titleText}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    fontSize: '0.78rem',
                                    color: 'var(--text-main)',
                                    cursor: isLastChecked ? 'not-allowed' : 'pointer',
                                    opacity: isLastChecked ? 0.75 : 1,
                                    fontWeight: 500,
                                    userSelect: 'none'
                                }}
                            >
                                <input
                                    type="checkbox"
                                    checked={isChecked}
                                    disabled={isLastChecked}
                                    onChange={() => toggleAvailableWidth?.(w)}
                                    style={{
                                        accentColor: 'var(--accent-color)',
                                        cursor: isLastChecked ? 'not-allowed' : 'pointer'
                                    }}
                                />
                                {w}"
                            </label>
                        );
                    })}
                </div>
            </div>

            {/* Metrics Bar */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                gap: '10px'
            }}>
                <div style={{ background: 'rgba(0,0,0,0.15)', padding: '10px 14px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Solid Boards</div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 'bold', color: 'var(--accent-color)', marginTop: '2px' }}>
                        {lumberPlan.metrics.totalSolidBoards} <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 'normal' }}>boards</span>
                    </div>
                </div>
                <div style={{ background: 'rgba(0,0,0,0.15)', padding: '10px 14px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Linear Footage</div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 'bold', color: 'var(--accent-color)', marginTop: '2px' }}>
                        {lumberPlan.metrics.totalLinearFeet} <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 'normal' }}>ft</span>
                    </div>
                </div>
                <div style={{ background: 'rgba(0,0,0,0.15)', padding: '10px 14px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Board Footage</div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 'bold', color: 'var(--accent-color)', marginTop: '2px' }}>
                        {lumberPlan.metrics.totalSolidBoardFeet.toFixed(1)} <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 'normal' }}>bd ft</span>
                    </div>
                </div>
                <div style={{ background: 'rgba(0,0,0,0.15)', padding: '10px 14px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Material Efficiency</div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 'bold', color: 'var(--accent-color)', marginTop: '2px' }}>
                        {lumberPlan.metrics.overallEfficiency.toFixed(1)}%
                    </div>
                </div>
            </div>

            {/* Shopping List Table */}
            <div style={{
                background: 'rgba(255,255,255,0.02)',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                overflow: 'hidden'
            }}>
                <div style={{
                    padding: '10px 14px',
                    background: 'rgba(255,255,255,0.04)',
                    borderBottom: '1px solid var(--border-color)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 'bold', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        🛒 Materials to Purchase at Lumberyard
                    </span>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        {lumberPlan.shoppingList.length} item{lumberPlan.shoppingList.length !== 1 ? 's' : ''}
                    </span>
                </div>

                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                        <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                            <th style={{ ...th, width: '40px', textAlign: 'center' }}>Qty</th>
                            <th style={th}>Item / SKU</th>
                            <th style={th}>Material</th>
                            <th style={th}>Type</th>
                            <th style={{ ...th, textAlign: 'right' }}>Specs / Notes</th>
                        </tr>
                    </thead>
                    <tbody>
                        {lumberPlan.shoppingList.length === 0 ? (
                            <tr>
                                <td colSpan={5} style={{
                                    ...td,
                                    textAlign: 'center',
                                    color: inventoryUsedGroups.length > 0 ? '#34c759' : 'var(--text-muted)',
                                    fontWeight: inventoryUsedGroups.length > 0 ? 600 : 'normal',
                                    padding: '24px'
                                }}>
                                    {inventoryUsedGroups.length > 0
                                        ? '✓ All plywood pieces fulfilled from Scrap Inventory — no new sheets to purchase.'
                                        : 'No boards to purchase.'}
                                </td>
                            </tr>
                        ) : (
                            lumberPlan.shoppingList.map((item, idx) => (
                                <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                    <td style={{ ...td, textAlign: 'center', fontWeight: 'bold', color: 'var(--accent-color)', fontSize: '0.9rem' }}>
                                        {item.qty}×
                                    </td>
                                    <td style={{ ...td, fontWeight: 600 }}>{item.description || item.sku}</td>
                                    <td style={td}>{item.material}</td>
                                    <td style={{ ...td, color: item.type === 'plywood' ? 'var(--accent-color)' : 'var(--text-muted)', fontWeight: 600 }}>
                                        {item.type === 'plywood' ? 'Plywood Sheet' : 'Solid Lumber'}
                                    </td>
                                    <td style={{ ...td, textAlign: 'right', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                        {item.isRipped ? '✂ Rip into narrower widths' : item.details || (item.totalBoardFeet ? `${item.totalBoardFeet.toFixed(1)} bd ft` : '')}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>

                {inventoryUsedGroups.length > 0 && (
                    <div style={{
                        padding: '8px 14px',
                        borderTop: '1px solid var(--border-color)',
                        background: 'rgba(52, 199, 89, 0.06)',
                        fontSize: '0.74rem',
                        color: 'var(--text-muted)',
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '10px',
                        alignItems: 'center'
                    }}>
                        <span style={{ color: '#34c759', fontWeight: 700 }}>🎒 From Scrap Inventory:</span>
                        {inventoryUsedGroups.map((g, idx) => (
                            <span key={idx} style={{ color: 'var(--text-main)' }}>
                                {g.scrapSheetCount}× {g.thicknessLabel} {g.materialLabel} plywood piece{g.scrapSheetCount !== 1 ? 's' : ''}
                                {g.fullSheetCount === 0 ? ' (covered by inventory)' : ''}
                            </span>
                        ))}
                    </div>
                )}
            </div>

            {/* Detailed Stock Board Breakdown */}
            {lumberPlan.purchasedSolidBoards.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '6px' }}>
                    <div style={{ fontSize: '0.82rem', fontWeight: 'bold', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        🪚 Solid Stock Cutting & Ripping Plan
                    </div>

                    {lumberPlan.purchasedSolidBoards.map((board, bIdx) => {
                        const boardColor = getMaterialDisplayColor(board.material);
                        const totalLanes = board.lanes.length;
                        const svgH = totalLanes * 36 + 14;

                        return (
                            <div
                                key={bIdx}
                                style={{
                                    background: 'rgba(255,255,255,0.02)',
                                    border: '1px solid var(--border-color)',
                                    borderRadius: '8px',
                                    padding: '12px 14px',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '10px'
                                }}
                            >
                                {/* Header */}
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '6px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <span style={{
                                            background: 'var(--accent-color)', color: '#fff',
                                            padding: '2px 6px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 'bold'
                                        }}>
                                            Board #{bIdx + 1}
                                        </span>
                                        <strong style={{ fontSize: '0.85rem', color: 'var(--text-main)' }}>
                                            {board.nominal} × {board.lengthFt} ft ({matLabel(board.material)})
                                        </strong>
                                        {board.isRipped && (
                                            <span style={{
                                                fontSize: '0.68rem', background: 'rgba(235, 140, 52, 0.15)',
                                                color: '#eb8c34', padding: '1px 6px', borderRadius: '4px', fontWeight: 600, border: '1px solid rgba(235, 140, 52, 0.3)'
                                            }}>
                                                ✂ Ripped ({board.ripCutsCount} rip cut{board.ripCutsCount > 1 ? 's' : ''})
                                            </span>
                                        )}
                                    </div>
                                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                                        {board.totalBoardFeet.toFixed(2)} bd ft &middot; <span style={{ color: 'var(--accent-color)', fontWeight: 600 }}>{board.efficiency.toFixed(1)}% used</span>
                                    </div>
                                </div>

                                {/* Visual SVG Diagram */}
                                <div style={{
                                    background: '#181818',
                                    border: '1px solid var(--border-color)',
                                    borderRadius: '6px',
                                    padding: '6px 8px',
                                    overflowX: 'auto'
                                }}>
                                    <svg width="100%" height={svgH} viewBox={`0 0 1000 ${svgH}`} preserveAspectRatio="none" style={{ display: 'block' }}>
                                        <defs>
                                            <pattern id={`scrap-${bIdx}`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                                                <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(255,255,255,0.08)" strokeWidth="2" />
                                            </pattern>
                                        </defs>

                                        {board.lanes.map((lane, laneIdx) => {
                                            const laneY = laneIdx * 36 + 6;
                                            const laneH = 26;

                                            return (
                                                <g key={laneIdx}>
                                                    {/* Background scrap lane */}
                                                    <rect
                                                        x={0}
                                                        y={laneY}
                                                        width={1000}
                                                        height={laneH}
                                                        fill={`url(#scrap-${bIdx})`}
                                                        stroke="rgba(255,255,255,0.1)"
                                                        strokeWidth={1}
                                                        rx={3}
                                                    />

                                                    {/* Cuts in this lane */}
                                                    {lane.cuts.map((cut, cIdx) => {
                                                        const cutX = (cut.offset / board.lengthInches) * 1000;
                                                        const cutW = (cut.length / board.lengthInches) * 1000;

                                                        return (
                                                            <g key={cIdx}>
                                                                <rect
                                                                    x={cutX}
                                                                    y={laneY}
                                                                    width={cutW}
                                                                    height={laneH}
                                                                    fill={boardColor}
                                                                    stroke="#bc8a5f"
                                                                    strokeWidth={1.5}
                                                                    rx={2}
                                                                    style={{ fillOpacity: 0.85 }}
                                                                />
                                                                {/* Cut label */}
                                                                {cutW > 40 && (
                                                                    <text
                                                                        x={cutX + cutW / 2}
                                                                        y={laneY + laneH / 2 + 3}
                                                                        textAnchor="middle"
                                                                        fill="#000"
                                                                        fontSize="10px"
                                                                        fontWeight="bold"
                                                                    >
                                                                        {cut.name} ({formatUnit(cut.length, units)})
                                                                    </text>
                                                                )}
                                                            </g>
                                                        );
                                                    })}

                                                    {/* Scrap label at the end */}
                                                    {lane.wasteLength > 3 && (
                                                        <text
                                                            x={((board.lengthInches - lane.wasteLength / 2) / board.lengthInches) * 1000}
                                                            y={laneY + laneH / 2 + 3}
                                                            textAnchor="middle"
                                                            fill="rgba(255,255,255,0.3)"
                                                            fontSize="9px"
                                                            fontFamily="monospace"
                                                        >
                                                            Offcut ({formatUnit(lane.wasteLength, units)})
                                                        </text>
                                                    )}

                                                    {/* Lane width label if ripped */}
                                                    {board.isRipped && (
                                                        <text
                                                            x={6}
                                                            y={laneY - 1}
                                                            fill="var(--text-muted)"
                                                            fontSize="8px"
                                                            fontWeight="bold"
                                                        >
                                                            Lane {laneIdx + 1}: {lane.width}" wide strip
                                                        </text>
                                                    )}
                                                </g>
                                            );
                                        })}
                                    </svg>
                                </div>

                                {/* Cuts summary list for this board */}
                                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                    <span style={{ fontWeight: 600 }}>Components:</span>
                                    {board.lanes.flatMap(l => l.cuts).map((c, i) => (
                                        <span key={i} style={{
                                            background: 'rgba(255,255,255,0.04)',
                                            padding: '1px 6px',
                                            borderRadius: '3px',
                                            border: '1px solid var(--border-color)',
                                            color: 'var(--text-main)'
                                        }}>
                                            <strong>{c.name}</strong> ({formatUnit(c.length, units)} × {formatUnit(c.width, units)})
                                        </span>
                                    ))}
                                    {getSolidBoardOffcuts(board, KERF).map((offcut, i) => (
                                        <span key={`offcut-${i}`} style={{
                                            background: 'rgba(128,128,128,0.15)',
                                            padding: '1px 6px',
                                            borderRadius: '3px',
                                            border: '1px solid rgba(128,128,128,0.35)',
                                            color: '#999'
                                        }}>
                                            <strong>{offcut.label}</strong> ({formatUnit(offcut.length, units)} × {formatUnit(offcut.width, units)})
                                        </span>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default CutListPurchaseView;
