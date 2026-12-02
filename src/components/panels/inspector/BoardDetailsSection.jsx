import React from 'react';
import { normalizeMaterial, getMaterialDisplayColor, WOOD_CATALOGUE } from '../../../utils/materialCatalogue';
import { isPlywoodBoard } from '../../../utils/sheetPacker';
import useStore from '../../../store/useStore';
import ParametricControls from '../ParametricControls';
import NumericInput from '../../NumericInput';
import { getToolSummary } from '../tools/toolHelpers';

const BoardDetailsSection = ({ selectedBoard }) => {
    const {
        groups, setShowToolsPanel,
        removeHardware, updateHardware,
        selectedHardwareId, setSelectedHardwareId,
        updateSelectedBoards,
    } = useStore();

    return (
        <>
            {/* ── Tools ── */}
            <div className="inspector-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h4 style={{ margin: 0 }}>Tools</h4>
                    <button
                        onClick={() => setShowToolsPanel(true)}
                        style={{ background: 'none', border: 'none', color: 'var(--accent-color)', cursor: 'pointer', fontSize: '0.72rem', fontWeight: 600 }}
                    >{(selectedBoard.operations || []).length > 0 ? '🧰 Open Tools Panel' : '+ Add'}</button>
                </div>
                {(selectedBoard.operations || []).length === 0 ? (
                    <div className="hint" style={{ marginTop: '6px' }}>No tools applied.</div>
                ) : (
                    <div style={{ marginTop: '6px', display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                        {(selectedBoard.operations || []).map(op => {
                            const icon = { hole: '◎', cove: '◡', arc: '◠', dado: '✂', miter: '⊿' }[op.type] || '●';
                            return (
                                <span key={op.id} style={{
                                    padding: '2px 8px', fontSize: '0.72rem', fontWeight: 500,
                                    borderRadius: '4px', textTransform: 'capitalize',
                                    background: op.enabled === false ? 'rgba(128,128,128,0.1)' : 'rgba(188,138,95,0.12)',
                                    border: `1px solid ${op.enabled === false ? 'var(--border-color)' : 'rgba(188,138,95,0.3)'}`,
                                    color: op.enabled === false ? 'var(--text-muted)' : 'var(--accent-color)',
                                    opacity: op.enabled === false ? 0.6 : 1,
                                }} title={getToolSummary(op)}>
                                    {icon} {op.type}
                                </span>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* ── Material & Lumber Classification ── */}
            {(() => {
                const mat = normalizeMaterial(selectedBoard.material);
                const matId = mat.type === 'wood' && typeof mat.id === 'string' && mat.id.trim().toLowerCase() === 'plywood' ? 'pine' : mat.id;
                const swatchColor = getMaterialDisplayColor(mat.type === 'wood' ? { type: 'wood', id: matId } : selectedBoard.material);
                const label = mat.type === 'color'
                    ? 'Paint'
                    : (WOOD_CATALOGUE[matId]?.label ?? matId);
                const isPly = isPlywoodBoard(selectedBoard);
                return (
                    <div className="inspector-card">
                        <h4>Material & Lumber</h4>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '4px', marginBottom: '12px' }}>
                            <div style={{
                                width: '28px', height: '28px', borderRadius: '6px', flexShrink: 0,
                                background: swatchColor,
                                border: '1px solid var(--border-color)',
                                boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.15)',
                            }} />
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
                                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>{label}</span>
                                <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                                    {mat.type === 'color' ? mat.hex : 'Wood'}
                                </span>
                            </div>
                        </div>

                        {/* Lumber Type Segmented Control */}
                        <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <div style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.3px' }}>Lumber Type</div>
                            <div style={{ display: 'flex', gap: '4px', background: 'rgba(0,0,0,0.2)', padding: '2px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                                <button
                                    className="nav-btn"
                                    style={{
                                        flex: 1, padding: '4px 0', fontSize: '0.72rem', borderRadius: '4px', border: 'none', cursor: 'pointer',
                                        background: !isPly ? 'var(--accent-color)' : 'transparent',
                                        color: !isPly ? 'white' : 'var(--text-muted)',
                                        fontWeight: !isPly ? 'bold' : 'normal',
                                    }}
                                    onClick={() => updateSelectedBoards('lumberType', 'solid')}
                                >
                                    Solid Wood
                                </button>
                                <button
                                    className="nav-btn"
                                    style={{
                                        flex: 1, padding: '4px 0', fontSize: '0.72rem', borderRadius: '4px', border: 'none', cursor: 'pointer',
                                        background: isPly ? 'var(--accent-color)' : 'transparent',
                                        color: isPly ? 'white' : 'var(--text-muted)',
                                        fontWeight: isPly ? 'bold' : 'normal',
                                    }}
                                    onClick={() => updateSelectedBoards('lumberType', 'plywood')}
                                >
                                    Plywood
                                </button>
                            </div>
                        </div>

                        {/* Grain Direction Segmented Control */}
                        {mat.type !== 'color' && (
                            <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                <div style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.3px' }}>Grain Direction</div>
                                <div style={{ display: 'flex', gap: '4px', background: 'rgba(0,0,0,0.2)', padding: '2px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                                    <button
                                        className="nav-btn"
                                        style={{
                                            flex: 1, padding: '4px 0', fontSize: '0.72rem', borderRadius: '4px', border: 'none', cursor: 'pointer',
                                            background: selectedBoard.grainDirection !== 'width' ? 'var(--accent-color)' : 'transparent',
                                            color: selectedBoard.grainDirection !== 'width' ? 'white' : 'var(--text-muted)',
                                            fontWeight: selectedBoard.grainDirection !== 'width' ? 'bold' : 'normal',
                                        }}
                                        onClick={() => updateSelectedBoards('grainDirection', 'length')}
                                    >
                                        ↕ Along Length
                                    </button>
                                    <button
                                        className="nav-btn"
                                        style={{
                                            flex: 1, padding: '4px 0', fontSize: '0.72rem', borderRadius: '4px', border: 'none', cursor: 'pointer',
                                            background: selectedBoard.grainDirection === 'width' ? 'var(--accent-color)' : 'transparent',
                                            color: selectedBoard.grainDirection === 'width' ? 'white' : 'var(--text-muted)',
                                            fontWeight: selectedBoard.grainDirection === 'width' ? 'bold' : 'normal',
                                        }}
                                        onClick={() => updateSelectedBoards('grainDirection', 'width')}
                                    >
                                        ↔ Along Width
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                );
            })()}

            {/* ── Parent Assembly ── */}
            <div className="inspector-card">
                <h4>Parent Node:</h4>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-main)', marginBottom: '8px' }}><strong>{selectedBoard.parentId}</strong></div>
                {groups[selectedBoard.parentId]?.meta?.builder && (
                    <div style={{ marginTop: '12px', borderTop: '1px dashed var(--border-color)', paddingTop: '12px' }}>
                        <ParametricControls groupId={selectedBoard.parentId} meta={groups[selectedBoard.parentId].meta} />
                    </div>
                )}
            </div>

            {/* ── Hardware ── */}
            <div className="inspector-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h4 style={{ margin: 0 }}>🔩 Hardware</h4>
                    <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{(selectedBoard.hardware || []).length} attached</span>
                </div>
                {(selectedBoard.hardware || []).length === 0 ? (
                    <div className="hint" style={{ marginTop: '6px' }}>No hardware attached. Use the Hardware panel to add hinges, pulls, etc.</div>
                ) : (
                    (selectedBoard.hardware || []).map(hw => {
                        const isHwSelected = selectedHardwareId === hw.id;
                        return (
                            <div key={hw.id}
                                onClick={() => setSelectedHardwareId(isHwSelected ? null : hw.id)}
                                style={{
                                    padding: '8px', marginTop: '6px',
                                    background: isHwSelected ? 'rgba(188,138,95,0.12)' : 'rgba(255,255,255,0.03)',
                                    border: `1px solid ${isHwSelected ? 'var(--accent-color)' : 'var(--border-color)'}`,
                                    borderRadius: '6px',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s',
                                }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                    <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-main)' }}>
                                        {hw.name}
                                    </span>
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            removeHardware(selectedBoard.id, hw.id);
                                        }}
                                        style={{ background: 'none', border: 'none', color: '#ff3b30', cursor: 'pointer', fontSize: '0.72rem', fontWeight: 600, padding: '1px 5px' }}
                                    >✕ Remove</button>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px', fontSize: '0.72rem' }}>
                                    <div>
                                        <div style={{ color: 'var(--text-muted)', marginBottom: '2px' }}>Face</div>
                                        <select
                                            value={hw.face}
                                            onChange={e => updateHardware(selectedBoard.id, hw.id, { face: e.target.value })}
                                            onClick={e => e.stopPropagation()}
                                            style={{ width: '100%', padding: '3px', background: 'var(--bg-color)', color: 'var(--text-main)', border: '1px solid var(--border-color)', borderRadius: '4px', fontSize: '0.75rem' }}
                                        >
                                            {['front','back','left','right','top','bottom'].map(f => (
                                                <option key={f} value={f}>{f}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <div style={{ color: 'var(--text-muted)', marginBottom: '2px' }}>Scale</div>
                                        <input
                                            type="number" step="0.1" min="0.1" max="5"
                                            value={hw.scale || 1}
                                            onChange={e => updateHardware(selectedBoard.id, hw.id, { scale: parseFloat(e.target.value) || 1 })}
                                            onClick={e => e.stopPropagation()}
                                            style={{ width: '100%', padding: '3px', background: 'var(--bg-color)', color: 'var(--text-main)', border: '1px solid var(--border-color)', borderRadius: '4px', fontSize: '0.75rem' }}
                                        />
                                    </div>
                                </div>
                                <div style={{ marginTop: '4px', fontSize: '0.72rem' }}>
                                    <div style={{ color: 'var(--text-muted)', marginBottom: '2px' }}>Offset (X, Y, Standoff)</div>
                                    <div style={{ display: 'flex', gap: '4px', minWidth: 0 }}>
                                        {[0, 1, 2].map(i => (
                                            <NumericInput
                                                key={i}
                                                step="0.125"
                                                value={hw.offset?.[i] || 0}
                                                onChange={val => {
                                                    const newOffset = [...(hw.offset || [0, 0, 0])];
                                                    newOffset[i] = val;
                                                    updateHardware(selectedBoard.id, hw.id, { offset: newOffset });
                                                }}
                                                onClick={e => e.stopPropagation()}
                                                style={{ flex: 1, minWidth: 0, width: 0, padding: '3px', background: 'var(--bg-color)', color: 'var(--text-main)', border: '1px solid var(--border-color)', borderRadius: '4px', fontSize: '0.72rem' }}
                                            />
                                        ))}
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>
        </>
    );
};

export default BoardDetailsSection;