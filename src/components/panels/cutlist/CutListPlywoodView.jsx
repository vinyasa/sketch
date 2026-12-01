import React from 'react';
import { SHEET_SIZES } from '../../../utils/sheetPacker';
import { WOOD_CATALOGUE, getMaterialDisplayColor } from '../../../utils/materialCatalogue';
import { formatUnit } from '../../../utils/units';
import { matLabel, renderPartLabel } from './cutListHelpers.jsx';

export const CutListPlywoodView = ({
    sheetSize,
    setSheetSize,
    prioritizeInventory,
    setAndPersistPrioritizeInventory,
    showInvManager,
    setShowInvManager,
    plywoodInventory,
    invMaterial,
    setInvMaterial,
    invThickness,
    setInvThickness,
    invWidth,
    setInvWidth,
    invHeight,
    setInvHeight,
    invLabel,
    setInvLabel,
    handleAddInventoryItem,
    handleRemoveInventoryItem,
    packedGroups,
    units,
    handlePrintSheet,
    toggleGrainDirection
}) => {
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Selector card */}
            <div style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                background: 'rgba(255,255,255,0.03)', padding: '10px 14px',
                borderRadius: '8px', border: '1px solid var(--border-color)'
            }}>
                <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>SHEET SIZE:</span>
                <select
                    value={sheetSize}
                    onChange={(e) => setSheetSize(e.target.value)}
                    style={{
                        padding: '4px 8px', background: 'var(--bg-color)', color: 'var(--text-main)',
                        border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '0.8rem',
                        cursor: 'pointer', outline: 'none'
                    }}
                >
                    {Object.entries(SHEET_SIZES).map(([k, cfg]) => (
                        <option key={k} value={k}>{cfg.label}</option>
                    ))}
                </select>
                <span style={{ marginLeft: 'auto', fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                    ✂ 1/8" saw kerf accounted
                </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '10px', flexWrap: 'wrap' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: 'var(--text-main)', cursor: 'pointer', fontWeight: 500 }}>
                    <input
                        type="checkbox"
                        checked={prioritizeInventory}
                        onChange={(e) => setAndPersistPrioritizeInventory(e.target.checked)}
                        style={{ accentColor: 'var(--accent-color)', cursor: 'pointer' }}
                    />
                    Prioritize Plywood Inventory
                </label>

                <button
                    onClick={() => setShowInvManager(!showInvManager)}
                    style={{
                        marginLeft: 'auto',
                        padding: '4px 10px',
                        borderRadius: '5px',
                        border: '1px solid var(--border-color)',
                        fontSize: '0.74rem',
                        fontWeight: 'bold',
                        background: showInvManager ? 'var(--accent-color)' : 'rgba(255,255,255,0.04)',
                        color: showInvManager ? 'white' : 'var(--text-main)',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                    }}
                >
                    🎒 Scrap Inventory ({(plywoodInventory || []).length} pc{(plywoodInventory || []).length !== 1 ? 's' : ''})
                </button>
            </div>

            {/* Inventory Manager Panel */}
            {showInvManager && (
                <div style={{
                    borderTop: '1px dashed var(--border-color)',
                    paddingTop: '12px',
                    marginTop: '4px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px'
                }}>
                    {/* Add item form */}
                    <div style={{
                        background: 'rgba(0, 0, 0, 0.2)',
                        padding: '10px 12px',
                        borderRadius: '6px',
                        border: '1px solid rgba(255,255,255,0.03)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px'
                    }}>
                        <div style={{ fontSize: '0.74rem', fontWeight: 'bold', color: 'var(--accent-color)', textTransform: 'uppercase', letterSpacing: '0.3px' }}>
                            Add Plywood Scrap to Inventory
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: '8px' }}>
                            <div>
                                <div style={{ fontSize: '0.64rem', color: 'var(--text-muted)', marginBottom: '3px', fontWeight: 600 }}>MATERIAL</div>
                                <select
                                    value={invMaterial}
                                    onChange={e => setInvMaterial(e.target.value)}
                                    style={{ width: '100%', padding: '4px 6px', background: 'var(--bg-color)', color: 'var(--text-main)', border: '1px solid var(--border-color)', borderRadius: '4px', fontSize: '0.76rem' }}
                                >
                                    <option value="any">Any Material</option>
                                    {Object.entries(WOOD_CATALOGUE).map(([k, cfg]) => (
                                        <option key={k} value={k}>{cfg.label}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <div style={{ fontSize: '0.64rem', color: 'var(--text-muted)', marginBottom: '3px', fontWeight: 600 }}>THICKNESS</div>
                                <select
                                    value={invThickness}
                                    onChange={e => setInvThickness(e.target.value)}
                                    style={{ width: '100%', padding: '4px 6px', background: 'var(--bg-color)', color: 'var(--text-main)', border: '1px solid var(--border-color)', borderRadius: '4px', fontSize: '0.76rem' }}
                                >
                                    {units === 'metric' ? (
                                        <>
                                            <option value="0.2362">6mm (≈1/4")</option>
                                            <option value="0.3543">9mm (≈3/8")</option>
                                            <option value="0.4724">12mm (≈1/2")</option>
                                            <option value="0.5906">15mm (≈5/8")</option>
                                            <option value="0.7087">18mm (≈3/4")</option>
                                            <option value="0.9843">25mm (≈1")</option>
                                        </>
                                    ) : (
                                        <>
                                            <option value="0.25">1/4" (0.25")</option>
                                            <option value="0.375">3/8" (0.375")</option>
                                            <option value="0.5">1/2" (0.50")</option>
                                            <option value="0.625">5/8" (0.625")</option>
                                            <option value="0.75">3/4" (0.75")</option>
                                            <option value="1.0">1" (1.00")</option>
                                        </>
                                    )}
                                </select>
                            </div>
                            <div>
                                <div style={{ fontSize: '0.64rem', color: 'var(--text-muted)', marginBottom: '3px', fontWeight: 600 }}>WIDTH ({units === 'metric' ? 'mm' : 'in'})</div>
                                <input
                                    type="number"
                                    step="any"
                                    value={invWidth}
                                    onChange={e => setInvWidth(e.target.value)}
                                    placeholder="Width"
                                    style={{ width: '100%', padding: '4px 6px', background: 'var(--bg-color)', color: 'var(--text-main)', border: '1px solid var(--border-color)', borderRadius: '4px', fontSize: '0.76rem' }}
                                />
                            </div>
                            <div>
                                <div style={{ fontSize: '0.64rem', color: 'var(--text-muted)', marginBottom: '3px', fontWeight: 600 }}>LENGTH (Grain Dir) ({units === 'metric' ? 'mm' : 'in'})</div>
                                <input
                                    type="number"
                                    step="any"
                                    value={invHeight}
                                    onChange={e => setInvHeight(e.target.value)}
                                    placeholder="Length (Grain)"
                                    style={{ width: '100%', padding: '4px 6px', background: 'var(--bg-color)', color: 'var(--text-main)', border: '1px solid var(--border-color)', borderRadius: '4px', fontSize: '0.76rem' }}
                                />
                            </div>
                        </div>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <input
                                type="text"
                                value={invLabel}
                                onChange={e => setInvLabel(e.target.value)}
                                placeholder="Label / Note (optional, e.g. Leftover back)"
                                style={{ flex: 1, padding: '4px 6px', background: 'var(--bg-color)', color: 'var(--text-main)', border: '1px solid var(--border-color)', borderRadius: '4px', fontSize: '0.76rem' }}
                            />
                            <button
                                onClick={handleAddInventoryItem}
                                style={{
                                    padding: '4px 14px',
                                    borderRadius: '4px',
                                    background: 'var(--accent-color)',
                                    color: 'white',
                                    border: 'none',
                                    fontWeight: 'bold',
                                    fontSize: '0.76rem',
                                    cursor: 'pointer'
                                }}
                            >
                                Add Piece
                            </button>
                        </div>
                    </div>

                    {/* Inventory list */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '160px', overflowY: 'auto', paddingRight: '4px' }}>
                        <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 'bold' }}>CURRENT STOCK:</div>
                        {(plywoodInventory || []).length === 0 ? (
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontStyle: 'italic', padding: '6px 0' }}>
                                No scrap pieces in inventory. Add some above!
                            </div>
                        ) : (
                            (plywoodInventory || []).map((item) => (
                                <div key={item.id} style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    background: 'rgba(255,255,255,0.02)',
                                    padding: '5px 8px',
                                    borderRadius: '4px',
                                    border: '1px solid rgba(255,255,255,0.04)',
                                    fontSize: '0.74rem'
                                }}>
                                    <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                                        {item.label ? `"${item.label}" - ` : ''}
                                        {formatUnit(parseFloat(item.thickness), units)} {item.material === 'any' ? 'Any Material' : (WOOD_CATALOGUE[item.material]?.label || item.material)}
                                    </span>
                                    <span style={{ fontFamily: 'monospace', color: 'var(--text-muted)', marginLeft: '8px' }}>
                                        {formatUnit(parseFloat(item.width), units)} × {formatUnit(parseFloat(item.height), units)}
                                    </span>
                                    <button
                                        onClick={() => handleRemoveInventoryItem(item.id)}
                                        style={{
                                            background: 'transparent',
                                            color: '#e06c75',
                                            border: 'none',
                                            cursor: 'pointer',
                                            marginLeft: '12px',
                                            padding: '2px 4px',
                                            fontSize: '0.8rem'
                                        }}
                                        title="Delete from stock"
                                    >
                                        ❌
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}

            {packedGroups.length === 0 ? (
                <div style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                    padding: '40px 20px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px',
                    border: '1px dashed var(--border-color)', textAlign: 'center'
                }}>
                    <span style={{ fontSize: '2.5rem', marginBottom: '8px' }}>📋</span>
                    <h4 style={{ margin: '0 0 6px 0', color: 'var(--text-main)' }}>No Plywood Components</h4>
                    <p className="hint" style={{ maxWidth: '280px', margin: 0, fontSize: '0.74rem', lineHeight: '1.4' }}>
                        Select components in the inspector, classify them as **Plywood**, and they will automatically lay out here to calculate sheets.
                    </p>
                </div>
            ) : (
                packedGroups.map((grp, grpIdx) => {
                    const materialLabel = matLabel(grp.material);
                    const thickLabel = formatUnit(grp.thickness, units);

                    return (
                        <div key={grpIdx} style={{
                            border: '1px solid var(--border-color)', borderRadius: '8px',
                            background: 'rgba(0,0,0,0.1)', padding: '14px', marginBottom: '8px'
                        }}>
                            {/* Subheader */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px', marginBottom: '14px' }}>
                                <h4 style={{ margin: 0, color: 'var(--accent-color)', fontSize: '0.9rem' }}>
                                    {thickLabel} {materialLabel} Plywood
                                </h4>
                                <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                                    Total Sheets: {grp.sheets.length}
                                </span>
                            </div>

                            {/* Sheets list */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                {grp.sheets.map((sheet) => {
                                    const svgW = 220;
                                    const svgH = (sheet.height / sheet.width) * svgW;
                                    const scale = svgW / sheet.width;
                                    const speciesColor = getMaterialDisplayColor(sheet.material);

                                    return (
                                        <div key={sheet.id} style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
                                            
                                            {/* Vector Sheet Diagram Thumbnail (Enlargeable on Click) */}
                                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '4px', fontWeight: 'bold' }}>
                                                    {sheet.isInventory ? `Scrap Piece Layout: ${sheet.label}` : `Sheet ${sheet.id} (${formatUnit(sheet.width, units)} × ${formatUnit(sheet.height, units)})`}
                                                </div>
                                                <div 
                                                    title="Click to enlarge & print layout sheet"
                                                    onClick={() => handlePrintSheet(grp, sheet, false)}
                                                    style={{
                                                        cursor: 'pointer', borderRadius: '4px',
                                                        boxShadow: '0 4px 8px rgba(0,0,0,0.3)',
                                                        overflow: 'hidden', transition: 'transform 0.15s ease, border-color 0.15s ease',
                                                        border: '1.5px solid var(--border-color)'
                                                    }}
                                                    onMouseEnter={e => {
                                                        e.currentTarget.style.transform = 'scale(1.02)';
                                                        e.currentTarget.style.borderColor = 'var(--accent-color)';
                                                    }}
                                                    onMouseLeave={e => {
                                                        e.currentTarget.style.transform = 'scale(1)';
                                                        e.currentTarget.style.borderColor = 'var(--border-color)';
                                                    }}
                                                >
                                                    <svg width={svgW} height={svgH} style={{
                                                        background: '#1a1a1a', display: 'block', pointerEvents: 'none'
                                                    }}>
                                                        {/* Faint native vertical sheet grain lines */}
                                                        {!grp.isPaint && (
                                                            <g opacity="0.08">
                                                                {[0.2, 0.4, 0.6, 0.8].map((xp, idx) => (
                                                                    <line key={idx} x1={svgW * xp} y1={0} x2={svgW * xp} y2={svgH} stroke="#ffffff" strokeWidth={1} />
                                                                ))}
                                                            </g>
                                                        )}

                                                        {/* Part Placements */}
                                                        {sheet.placements.map((p, pIdx) => {
                                                            const partW = p.w * scale;
                                                            const partH = p.h * scale;
                                                            const px = p.x * scale;
                                                            const py = p.y * scale;

                                                            const showGrain = !grp.isPaint;
                                                            const numLines = Math.max(2, Math.round((p.rotated ? p.h : p.w) / 3));
                                                            const grainLines = [];
                                                            if (showGrain) {
                                                                for (let i = 1; i < numLines; i++) {
                                                                    if (p.rotated) {
                                                                        const lineY = (i / numLines) * partH;
                                                                        grainLines.push(
                                                                            <line key={i} x1={2} y1={lineY} x2={partW - 2} y2={lineY} stroke="rgba(0,0,0,0.14)" strokeDasharray="3,6" strokeWidth={1} />
                                                                        );
                                                                    } else {
                                                                        const lineX = (i / numLines) * partW;
                                                                        grainLines.push(
                                                                            <line key={i} x1={lineX} y1={2} x2={lineX} y2={partH - 2} stroke="rgba(0,0,0,0.14)" strokeDasharray="3,6" strokeWidth={1} />
                                                                        );
                                                                    }
                                                                }
                                                            }

                                                            return (
                                                                <g key={pIdx} transform={`translate(${px}, ${py})`}>
                                                                    <rect
                                                                        width={partW}
                                                                        height={partH}
                                                                        fill={speciesColor}
                                                                        stroke="var(--accent-color)"
                                                                        strokeWidth={1}
                                                                        style={{ fillOpacity: 0.85 }}
                                                                    />
                                                                    {grainLines}
                                                                    {renderPartLabel(p, pIdx, scale, units, false)}
                                                                </g>
                                                            );
                                                        })}
                                                    </svg>
                                                </div>
                                            </div>

                                            {/* Efficiency Metrics & Inventory */}
                                            <div style={{ flex: 1, minWidth: '180px', display: 'flex', flexDirection: 'column', gap: '6px', alignSelf: 'center' }}>
                                                <div style={{
                                                    fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--text-main)',
                                                    display: 'flex', justifyContent: 'space-between'
                                                }}>
                                                    <span>Efficiency:</span>
                                                    <span style={{ color: 'var(--accent-color)' }}>
                                                        {sheet.efficiency.toFixed(1)}% used
                                                    </span>
                                                </div>
                                                <div style={{ height: '4px', background: 'rgba(255,255,255,0.05)', borderRadius: '2px', overflow: 'hidden' }}>
                                                    <div style={{ height: '100%', background: 'var(--accent-color)', width: `${sheet.efficiency}%` }} />
                                                </div>
                                                <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                                                    <button
                                                        className="primary-btn"
                                                        style={{ flex: 1, padding: '3px 6px', fontSize: '0.68rem', fontWeight: 'bold', cursor: 'pointer' }}
                                                        onClick={() => handlePrintSheet(grp, sheet, false)}
                                                    >
                                                        🔍 Zoom Detail
                                                    </button>
                                                    <button
                                                        className="nav-btn"
                                                        style={{ padding: '3px 8px', fontSize: '0.68rem', border: '1px solid var(--border-color)', cursor: 'pointer' }}
                                                        onClick={() => handlePrintSheet(grp, sheet, true)}
                                                    >
                                                        🖨️ Print Sheet
                                                    </button>
                                                </div>
                                                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                                                    <div style={{ fontWeight: 'bold', marginBottom: '2px', textTransform: 'uppercase', fontSize: '0.64rem', letterSpacing: '0.3px' }}>Nested Components:</div>
                                                    <ul style={{ margin: 0, paddingLeft: '14px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                                        {sheet.placements.map((p, idx) => {
                                                            const isWidthGrain = p.board.grainDirection === 'width';
                                                            const pieceCode = String.fromCharCode(65 + (idx % 26)) + (idx >= 26 ? Math.floor(idx / 26) + 1 : '');
                                                            return (
                                                                <li key={idx} style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
                                                                    <span style={{
                                                                        background: 'rgba(255,255,255,0.08)',
                                                                        padding: '1px 5px',
                                                                        borderRadius: '3px',
                                                                        fontSize: '0.66rem',
                                                                        fontFamily: 'monospace',
                                                                        fontWeight: 'bold',
                                                                        color: 'var(--accent-color)',
                                                                        marginRight: '2px'
                                                                    }}>{pieceCode}</span>
                                                                    <strong>{p.board.name}</strong>: {formatUnit(p.w, units)} × {formatUnit(p.h, units)}{p.rotated ? ' (rotated)' : ''}
                                                                    <button
                                                                        onClick={() => toggleGrainDirection(p.board.id)}
                                                                        title={isWidthGrain ? "Grain: Widthwise (↔). Click to change to Lengthwise (↕)." : "Grain: Lengthwise (↕). Click to change to Widthwise (↔)."}
                                                                        style={{
                                                                            background: 'rgba(255,255,255,0.06)',
                                                                            border: '1px solid var(--border-color)',
                                                                            borderRadius: '4px',
                                                                            padding: '0px 5px',
                                                                            fontSize: '0.74rem',
                                                                            color: 'var(--accent-color)',
                                                                            cursor: 'pointer',
                                                                            display: 'inline-flex',
                                                                            alignItems: 'center',
                                                                            marginLeft: '6px',
                                                                            height: '18px',
                                                                            transition: 'all 0.15s ease'
                                                                        }}
                                                                        onMouseEnter={e => {
                                                                            e.currentTarget.style.background = 'var(--accent-color)';
                                                                            e.currentTarget.style.color = '#fff';
                                                                        }}
                                                                        onMouseLeave={e => {
                                                                            e.currentTarget.style.background = 'rgba(255,255,255,0.06)';
                                                                            e.currentTarget.style.color = 'var(--accent-color)';
                                                                        }}
                                                                    >
                                                                        {isWidthGrain ? '↔' : '↕'}
                                                                    </button>
                                                                </li>
                                                            );
                                                        })}
                                                    </ul>
                                                </div>
                                            </div>

                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })
            )}
        </div>
    );
};

export default CutListPlywoodView;
