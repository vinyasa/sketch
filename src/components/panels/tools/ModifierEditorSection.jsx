import React, { useState, useEffect } from 'react';
import useStore from '../../../store/useStore';
import NumericInput from '../../NumericInput';
import {
    inputStyle,
    getToolSummary,
    getPerpDirections,
    convertHoleOffsets,
} from './toolHelpers';

const addToolBtnStyle = {
    flex: 1, padding: '8px 6px', background: 'var(--bg-color)',
    border: '1px solid var(--border-color)', borderRadius: '6px',
    color: 'var(--text-main)', fontSize: '0.78rem', cursor: 'pointer',
    transition: 'all 0.15s', fontWeight: 600,
};

const TOOL_ICONS = {
    hole: '◎', cove: '◡', arc: '◠', dado: '✂', miter: '⊿',
    subtract: '🔪', 'pocket-holes': '✙', 'dowel-holes': '⚎', 'edge-profile': '⌸',
};

const ModifierEditorSection = ({ selectedBoard }) => {
    const boards = useStore(s => s.boards);
    const setBoards = useStore(s => s.setBoards);
    const pushHistory = useStore(s => s.pushHistory);
    const removeOperation = useStore(s => s.removeOperation);
    const updateOperation = useStore(s => s.updateOperation);
    const editingToolOpId = useStore(s => s.editingToolOpId);
    const setEditingToolOpId = useStore(s => s.setEditingToolOpId);
    const toggleBoardVisibility = useStore(s => s.toggleBoardVisibility);

    const [stagedOps, setStagedOps] = useState({});
    const [pendingNewOps, setPendingNewOps] = useState([]);

    const selectedBoardId = selectedBoard?.id;
    useEffect(() => {
        setStagedOps({});
        setPendingNewOps([]);
        setEditingToolOpId(null);
    }, [selectedBoardId, setEditingToolOpId]);

    if (!selectedBoard || selectedBoard.shape === 'plane') return null;

    const handleAddTool = (newOp) => {
        setPendingNewOps(prev => [...prev, newOp]);
        setEditingToolOpId(newOp.id);
    };

    const committedOps = selectedBoard.operations || [];
    const pendingIds = new Set(pendingNewOps.map(o => o.id));
    const allOps = [...committedOps, ...pendingNewOps];
    const editingOp = editingToolOpId ? allOps.find(o => o.id === editingToolOpId) : null;

    return (
        <>
            {/* ── Tool Type Buttons ── */}
            <div className="inspector-card" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                <button
                    onClick={() => handleAddTool({ id: Date.now(), type: 'hole', radius: 1, offsetX: 0, offsetY: 0, axis: 'y' })}
                    style={addToolBtnStyle}
                    onMouseEnter={e => e.target.style.background = 'rgba(188,138,95,0.12)'}
                    onMouseLeave={e => e.target.style.background = 'var(--bg-color)'}
                >◎ Hole</button>
                <button
                    onClick={() => handleAddTool({ id: Date.now() + 1, type: 'cove', edge: 'top', depth: 1, axis: 'y' })}
                    style={addToolBtnStyle}
                    onMouseEnter={e => e.target.style.background = 'rgba(188,138,95,0.12)'}
                    onMouseLeave={e => e.target.style.background = 'var(--bg-color)'}
                >◡ Cove</button>
                <button
                    onClick={() => handleAddTool({ id: Date.now() + 2, type: 'arc', startAngle: 0, endAngle: 90, innerRadius: 0, axis: 'y' })}
                    style={addToolBtnStyle}
                    onMouseEnter={e => e.target.style.background = 'rgba(188,138,95,0.12)'}
                    onMouseLeave={e => e.target.style.background = 'var(--bg-color)'}
                >◠ Arc</button>
                <button
                    onClick={() => handleAddTool({ id: Date.now() + 3, type: 'dado', face: 'top', width: 0.75, depth: 0.375, offset: 0, direction: 'x', length: 0, lengthOffset: 0 })}
                    style={addToolBtnStyle}
                    onMouseEnter={e => e.target.style.background = 'rgba(188,138,95,0.12)'}
                    onMouseLeave={e => e.target.style.background = 'var(--bg-color)'}
                >✂ Dado</button>
                <button
                    onClick={() => handleAddTool({ id: Date.now() + 4, type: 'miter', face: 'x+', fenceEdge: 'z-', angle: 45, bevel: 0 })}
                    style={addToolBtnStyle}
                    onMouseEnter={e => e.target.style.background = 'rgba(188,138,95,0.12)'}
                    onMouseLeave={e => e.target.style.background = 'var(--bg-color)'}
                >⊿ Miter</button>
                <button
                    onClick={() => handleAddTool({ id: Date.now() + 5, type: 'pocket-holes', face: 'bottom', edge: 'left', count: 2, spacing: 'auto' })}
                    style={addToolBtnStyle}
                    onMouseEnter={e => e.target.style.background = 'rgba(188,138,95,0.12)'}
                    onMouseLeave={e => e.target.style.background = 'var(--bg-color)'}
                >🧰 Pocket</button>
                <button
                    onClick={() => handleAddTool({ id: Date.now() + 6, type: 'dowel-holes', face: 'top', count: 2, diameter: 0.375, depth: 0.75, spacing: 'auto' })}
                    style={addToolBtnStyle}
                    onMouseEnter={e => e.target.style.background = 'rgba(188,138,95,0.12)'}
                    onMouseLeave={e => e.target.style.background = 'var(--bg-color)'}
                >⚎ Dowels</button>
                <button
                    onClick={() => handleAddTool({ id: Date.now() + 7, type: 'edge-profile', profile: 'roundover', edge: 'y+z+', radius: 0.25, width: 0.25 })}
                    style={addToolBtnStyle}
                    onMouseEnter={e => e.target.style.background = 'rgba(188,138,95,0.12)'}
                    onMouseLeave={e => e.target.style.background = 'var(--bg-color)'}
                >⌸ Profile</button>
            </div>

            {/* ── Tool summaries (when not editing a specific tool) ── */}
            {!editingOp && allOps.length > 0 && (
                <div className="inspector-card">
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px' }}>Applied Tools</div>
                    {allOps.map((op) => {
                        const isNew = pendingIds.has(op.id);
                        const icon = TOOL_ICONS[op.type] || '●';
                        const summary = getToolSummary(op);
                        return (
                            <div key={op.id} style={{
                                padding: '8px 10px', marginBottom: '4px',
                                background: isNew ? 'rgba(188,138,95,0.06)' : 'rgba(255,255,255,0.03)',
                                border: isNew ? '1px solid rgba(188,138,95,0.4)' : '1px solid var(--border-color)',
                                borderRadius: '6px', transition: 'all 0.2s',
                                opacity: op.enabled === false ? 0.4 : 1
                            }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)', textTransform: 'capitalize' }}>
                                        {icon} {op.type}
                                    </span>
                                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                        <button
                                            onClick={() => updateOperation(selectedBoard.id, op.id, { enabled: op.enabled === false ? true : false })}
                                            title={op.enabled === false ? 'Enable Cut' : 'Disable Cut'}
                                            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '1rem', padding: '0 4px', transition: 'color 0.2s' }}
                                            onMouseEnter={e => e.target.style.color = 'var(--text-main)'}
                                            onMouseLeave={e => e.target.style.color = 'var(--text-muted)'}
                                        >
                                            {op.enabled === false ? '⊘' : '👁'}
                                        </button>
                                        <button
                                            onClick={() => setEditingToolOpId(op.id)}
                                            style={{ background: 'none', border: 'none', color: 'var(--accent-color)', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 600, padding: '2px 6px' }}
                                        >✎ Edit</button>
                                        <button
                                            onClick={() => {
                                                if (isNew) {
                                                    setPendingNewOps(prev => prev.filter(p => p.id !== op.id));
                                                } else {
                                                    removeOperation(selectedBoard.id, op.id);
                                                }
                                                setStagedOps(prev => { const next = { ...prev }; delete next[op.id]; return next; });
                                            }}
                                            style={{ background: 'none', border: 'none', color: '#ff3b30', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 600, padding: '2px 6px' }}
                                        >✕</button>
                                    </div>
                                </div>
                                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px' }}>{summary}</div>
                            </div>
                        );
                    })}
                </div>
            )}

            {!editingOp && allOps.length === 0 && (
                <div className="hint">No tools applied. Use the buttons above to add a tool.</div>
            )}

            {/* ── Full Tool Editor (when editing a specific tool) ── */}
            {editingOp && (() => {
                const op = editingOp;
                const isNew = pendingIds.has(op.id);
                const staged = stagedOps[op.id] || {};
                const displayOp = { ...op, ...staged };
                const hasPending = isNew || Object.keys(staged).length > 0;

                const upd = (patch) => {
                    if (isNew) {
                        setPendingNewOps(prev => prev.map(p =>
                            p.id === op.id ? { ...p, ...patch } : p
                        ));
                    }
                    setStagedOps(prev => ({
                        ...prev,
                        [op.id]: { ...(prev[op.id] || {}), ...patch }
                    }));
                };

                const applyStaged = () => {
                    if (!hasPending) return;
                    pushHistory();
                    if (isNew) {
                        const finalOp = { ...op, ...staged };
                        setBoards(prev => prev.map(b =>
                            b.id.toString() === selectedBoard.id.toString()
                                ? { ...b, operations: [...(b.operations || []), finalOp] }
                                : b
                        ));
                        setPendingNewOps(prev => prev.filter(p => p.id !== op.id));
                    } else {
                        setBoards(prev => prev.map(b =>
                            b.id.toString() === selectedBoard.id.toString()
                                ? { ...b, operations: (b.operations || []).map(o => o.id === op.id ? { ...o, ...staged } : o) }
                                : b
                        ));
                    }
                    setStagedOps(prev => { const next = { ...prev }; delete next[op.id]; return next; });
                    setEditingToolOpId(null);
                };

                const cancelEdit = () => {
                    if (isNew) {
                        setPendingNewOps(prev => prev.filter(p => p.id !== op.id));
                    }
                    setStagedOps(prev => { const next = { ...prev }; delete next[op.id]; return next; });
                    setEditingToolOpId(null);
                };

                const del = () => {
                    if (isNew) {
                        setPendingNewOps(prev => prev.filter(p => p.id !== op.id));
                    } else {
                        removeOperation(selectedBoard.id, op.id);
                    }
                    setStagedOps(prev => { const next = { ...prev }; delete next[op.id]; return next; });
                    setEditingToolOpId(null);
                };

                const icon = TOOL_ICONS[op.type] || '●';

                return (
                    <div className="inspector-card" style={{
                        background: 'rgba(188,138,95,0.06)',
                        borderColor: 'rgba(188,138,95,0.4)',
                    }}>
                        {/* Header */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                            <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--accent-color)', textTransform: 'capitalize' }}>
                                {icon} {displayOp.type} Tool
                            </span>
                            <button onClick={cancelEdit} style={{
                                background: 'none', border: 'none', color: 'var(--text-muted)',
                                cursor: 'pointer', fontSize: '0.75rem', fontWeight: 600
                            }}>← Back</button>
                        </div>

                        {/* ── Arc Editor ── */}
                        {op.type === 'arc' && (
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                                <div>
                                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Start Angle (°)</div>
                                    <input type="number" step="1" value={displayOp.startAngle} onChange={e => upd({ startAngle: parseFloat(e.target.value) || 0 })} style={inputStyle} />
                                </div>
                                <div>
                                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>End Angle (°)</div>
                                    <input type="number" step="1" value={displayOp.endAngle} onChange={e => upd({ endAngle: parseFloat(e.target.value) || 0 })} style={inputStyle} />
                                </div>
                                <div>
                                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Cutout to Leave (in)</div>
                                    <NumericInput min="0" step="0.25" value={parseFloat((displayOp.innerRadius ?? 0).toFixed(4))} onChange={val => upd({ innerRadius: Math.max(0, val) })} style={inputStyle} />
                                </div>
                                <div>
                                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Extrude Axis</div>
                                    <div style={{ display: 'flex', gap: '2px' }}>
                                        {['x', 'y', 'z'].map(a => {
                                            const axisColor = { x: 'rgba(255, 60, 60', y: 'rgba(60, 200, 90', z: 'rgba(60, 150, 255' }[a];
                                            const isActive = displayOp.axis === a;
                                            return (
                                                <button key={a} onClick={() => upd({ axis: a })} style={{ flex: 1, padding: '5px', fontSize: '0.8rem', borderRadius: '4px', border: isActive ? `1px solid ${axisColor}, 0.8)` : '1px solid var(--border-color)', background: isActive ? `${axisColor}, 0.25)` : `${axisColor}, 0.07)`, color: isActive ? '#fff' : 'var(--text-muted)', cursor: 'pointer', fontWeight: isActive ? 700 : 400, transition: 'all 0.15s' }}>{a.toUpperCase()}</button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ── Cove Editor ── */}
                        {op.type === 'cove' && (
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                                <div>
                                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Edge</div>
                                    <select value={displayOp.edge} onChange={e => upd({ edge: e.target.value })} style={{ ...inputStyle, cursor: 'pointer' }}>
                                        <option value="top">Top</option><option value="bottom">Bottom</option><option value="left">Left</option><option value="right">Right</option>
                                    </select>
                                </div>
                                <div>
                                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Depth (in)</div>
                                    <NumericInput min="0" step="0.25" value={parseFloat((displayOp.depth ?? 0).toFixed(4))} onChange={val => upd({ depth: Math.max(0, val) })} style={inputStyle} />
                                </div>
                                <div style={{ gridColumn: '1 / -1' }}>
                                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Axis</div>
                                    <div style={{ display: 'flex', gap: '2px' }}>
                                        {['x', 'y', 'z'].map(a => {
                                            const axisColor = { x: 'rgba(255, 60, 60', y: 'rgba(60, 200, 90', z: 'rgba(60, 150, 255' }[a];
                                            const isActive = displayOp.axis === a;
                                            return (
                                                <button key={a} onClick={() => upd({ axis: a })} style={{ flex: 1, padding: '5px', fontSize: '0.8rem', borderRadius: '4px', border: isActive ? `1px solid ${axisColor}, 0.8)` : '1px solid var(--border-color)', background: isActive ? `${axisColor}, 0.25)` : `${axisColor}, 0.07)`, color: isActive ? '#fff' : 'var(--text-muted)', cursor: 'pointer', fontWeight: isActive ? 700 : 400, transition: 'all 0.15s' }}>{a.toUpperCase()}</button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ── Hole Editor ── */}
                        {op.type === 'hole' && (() => {
                            const holeAxis = displayOp.axis || 'y';
                            let labelX = 'Offset X';
                            let labelY = 'Offset Y';
                            if (holeAxis === 'x') {
                                labelX = 'Offset Z';
                                labelY = 'Offset Y';
                            } else if (holeAxis === 'y') {
                                labelX = 'Offset X';
                                labelY = 'Offset Z';
                            }
                            return (
                                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '8px' }}>
                                    <div style={{ gridColumn: '1 / -1' }}>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Hole Diameter (in)</div>
                                        <NumericInput min="0.25" step="0.125" value={parseFloat(((displayOp.radius ?? 0) * 2).toFixed(4))} onChange={val => upd({ radius: Math.max(0, val / 2) })} style={inputStyle} />
                                    </div>
                                    <div>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>{labelX} (in)</div>
                                        <NumericInput step="0.25" value={parseFloat((displayOp.offsetX ?? 0).toFixed(4))} onChange={val => upd({ offsetX: val })} style={inputStyle} />
                                    </div>
                                    <div>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>{labelY} (in)</div>
                                        <NumericInput step="0.25" value={parseFloat((displayOp.offsetY ?? 0).toFixed(4))} onChange={val => upd({ offsetY: val })} style={inputStyle} />
                                    </div>
                                    <div style={{ gridColumn: '1 / -1' }}>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Axis</div>
                                        <div style={{ display: 'flex', gap: '2px' }}>
                                            {['x', 'y', 'z'].map(a => {
                                                const axisColor = { x: 'rgba(255, 60, 60', y: 'rgba(60, 200, 90', z: 'rgba(60, 150, 255' }[a];
                                                const isActive = displayOp.axis === a;
                                                return (
                                                    <button key={a} onClick={() => {
                                                        const nextOffsets = convertHoleOffsets(displayOp.offsetX || 0, displayOp.offsetY || 0, displayOp.axis || 'y', a);
                                                        upd({ axis: a, ...nextOffsets });
                                                    }} style={{ flex: 1, padding: '5px', fontSize: '0.8rem', borderRadius: '4px', border: isActive ? `1px solid ${axisColor}, 0.8)` : '1px solid var(--border-color)', background: isActive ? `${axisColor}, 0.25)` : `${axisColor}, 0.07)`, color: isActive ? '#fff' : 'var(--text-muted)', cursor: 'pointer', fontWeight: isActive ? 700 : 400, transition: 'all 0.15s' }}>{a.toUpperCase()}</button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            );
                        })()}

                        {/* ── Dado Editor ── */}
                        {op.type === 'dado' && (() => {
                            const faceMap = {
                                top:    { depthAxis: 'y', faceAxes: ['x', 'z'] },
                                bottom: { depthAxis: 'y', faceAxes: ['x', 'z'] },
                                front:  { depthAxis: 'z', faceAxes: ['x', 'y'] },
                                back:   { depthAxis: 'z', faceAxes: ['x', 'y'] },
                                right:  { depthAxis: 'x', faceAxes: ['y', 'z'] },
                                left:   { depthAxis: 'x', faceAxes: ['y', 'z'] },
                            };
                            const currentFace = displayOp.face || 'top';
                            const { faceAxes } = faceMap[currentFace];
                            const currentDir = displayOp.direction || faceAxes[0];
                            const axisColor = a => ({ x: 'rgba(255, 60, 60', y: 'rgba(60, 200, 90', z: 'rgba(60, 150, 255' }[a]);
                            const faceColor = f => ({ top: 'y', bottom: 'y', front: 'z', back: 'z', left: 'x', right: 'x' }[f]);
                            const isThrough = (displayOp.length ?? 0) <= 0;

                            return (
                                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '8px' }}>
                                    <div style={{ gridColumn: '1 / -1' }}>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Face</div>
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '2px' }}>
                                            {['top', 'bottom', 'front', 'back', 'left', 'right'].map(f => {
                                                const ac = axisColor(faceColor(f));
                                                const active = currentFace === f;
                                                return (
                                                    <button key={f} onClick={() => {
                                                        const newFaceAxes = faceMap[f].faceAxes;
                                                        const patch = { face: f };
                                                        if (!newFaceAxes.includes(currentDir)) patch.direction = newFaceAxes[0];
                                                        upd(patch);
                                                    }} style={{ padding: '4px', fontSize: '0.72rem', borderRadius: '4px', border: active ? `1px solid ${ac}, 0.8)` : '1px solid var(--border-color)', background: active ? `${ac}, 0.25)` : `${ac}, 0.07)`, color: active ? '#fff' : 'var(--text-muted)', cursor: 'pointer', fontWeight: active ? 700 : 400, transition: 'all 0.15s', textTransform: 'capitalize' }}>{f}</button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div style={{ gridColumn: '1 / -1' }}>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Channel Direction</div>
                                        <div style={{ display: 'flex', gap: '2px' }}>
                                            {faceAxes.map(a => {
                                                const ac = axisColor(a);
                                                const active = currentDir === a;
                                                return (
                                                    <button key={a} onClick={() => upd({ direction: a })} style={{ flex: 1, padding: '5px', fontSize: '0.8rem', borderRadius: '4px', border: active ? `1px solid ${ac}, 0.8)` : '1px solid var(--border-color)', background: active ? `${ac}, 0.25)` : `${ac}, 0.07)`, color: active ? '#fff' : 'var(--text-muted)', cursor: 'pointer', fontWeight: active ? 700 : 400, transition: 'all 0.15s' }}>Along {a.toUpperCase()}</button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Width (in)</div>
                                        <NumericInput min="0.0625" step="0.0625" value={parseFloat((displayOp.width ?? 0.75).toFixed(4))} onChange={val => upd({ width: Math.max(0.0625, val) })} style={inputStyle} />
                                    </div>

                                    <div>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Depth (in)</div>
                                        <NumericInput min="0.0625" step="0.0625" value={parseFloat((displayOp.depth ?? 0.375).toFixed(4))} onChange={val => upd({ depth: Math.max(0.0625, val) })} style={inputStyle} />
                                    </div>

                                    <div>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Offset (in)</div>
                                        <NumericInput step="0.125" value={parseFloat((displayOp.offset ?? 0).toFixed(4))} onChange={val => upd({ offset: val })} style={inputStyle} />
                                    </div>

                                    <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: '2px' }}>
                                        <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                                            <input type="checkbox" checked={isThrough} onChange={e => upd({ length: e.target.checked ? 0 : 2 })} style={{ accentColor: 'var(--accent-color)', cursor: 'pointer' }} />
                                            Through
                                        </label>
                                    </div>

                                    {!isThrough && (
                                        <>
                                            <div>
                                                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Length (in)</div>
                                                <NumericInput min="0.125" step="0.125" value={parseFloat((displayOp.length ?? 2).toFixed(4))} onChange={val => upd({ length: Math.max(0.125, val) })} style={inputStyle} />
                                            </div>
                                            <div>
                                                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Length Offset (in)</div>
                                                <NumericInput step="0.125" value={parseFloat((displayOp.lengthOffset ?? 0).toFixed(4))} onChange={val => upd({ lengthOffset: val })} style={inputStyle} />
                                            </div>
                                        </>
                                    )}
                                </div>
                            );
                        })()}

                        {/* ── Miter Editor ── */}
                        {op.type === 'miter' && (() => {
                            const currentAngle = displayOp.angle ?? 45;
                            const faceLabels = {
                                'x+': 'Right End', 'x-': 'Left End',
                                'y+': 'Top End', 'y-': 'Bottom End',
                                'z+': 'Front End', 'z-': 'Back End',
                            };
                            const curFace = displayOp.face || 'x+';

                            return (
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                                    <div style={{ gridColumn: '1 / -1' }}>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '2px' }}>Cut End</div>
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px' }}>
                                            {['x+', 'x-', 'y+', 'y-', 'z-', 'z+'].map(f => {
                                                const active = curFace === f;
                                                const defaultFence = f.startsWith('x') ? 'z-' : (f.startsWith('y') ? 'z-' : 'x-');
                                                return (
                                                    <button key={f} onClick={() => upd({ face: f, fenceEdge: defaultFence })} style={{
                                                        padding: '6px', fontSize: '0.75rem', borderRadius: '4px',
                                                        border: active ? '1px solid rgba(188,138,95,0.8)' : '1px solid var(--border-color)',
                                                        background: active ? 'rgba(188,138,95,0.25)' : 'rgba(255,255,255,0.04)',
                                                        color: active ? '#fff' : 'var(--text-muted)', cursor: 'pointer',
                                                        fontWeight: active ? 700 : 400, transition: 'all 0.15s',
                                                    }}>{faceLabels[f]}</button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div style={{ gridColumn: '1 / -1' }}>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Miter (°) — turntable swing, 0 = square</div>
                                        <input type="number" min="0" max="60" step="1" value={currentAngle}
                                            onChange={e => upd({ angle: Math.max(0, Math.min(60, parseFloat(e.target.value) || 0)) })}
                                            style={inputStyle} />
                                        <input type="range" min="0" max="60" step="1" value={currentAngle}
                                            onChange={e => upd({ angle: parseFloat(e.target.value) })}
                                            style={{ width: '100%', marginTop: '4px', accentColor: 'var(--accent-color)' }} />
                                    </div>

                                    {(() => {
                                        const rawBevel = displayOp.bevel ?? 0;
                                        const bevelDir = rawBevel >= 0 ? 'left' : 'right';
                                        const bevelAngle = Math.abs(rawBevel);

                                        const changeBevel = (angle, dir) => {
                                            const sign = dir === 'right' ? -1 : 1;
                                            upd({ bevel: sign * angle });
                                        };

                                        return (
                                            <div style={{ gridColumn: '1 / -1', marginTop: '6px' }}>
                                                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '4px' }}>
                                                    Bevel Angle (°) & Direction
                                                </div>
                                                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '8px' }}>
                                                    <input type="number" min="0" max="60" step="1" value={bevelAngle}
                                                        onChange={e => {
                                                            const val = Math.max(0, Math.min(60, parseFloat(e.target.value) || 0));
                                                            changeBevel(val, bevelDir);
                                                        }}
                                                        style={{ ...inputStyle, flex: 1, minWidth: '0' }} />

                                                    <div style={{ display: 'flex', gap: '2px', background: 'rgba(255,255,255,0.05)', padding: '2px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                                                        <button
                                                            type="button"
                                                            onClick={() => changeBevel(bevelAngle, 'left')}
                                                            style={{
                                                                padding: '4px 8px', fontSize: '0.72rem', borderRadius: '4px', border: 'none', cursor: 'pointer', transition: 'all 0.15s',
                                                                background: bevelDir === 'left' ? 'var(--accent-color)' : 'transparent',
                                                                color: bevelDir === 'left' ? '#fff' : 'var(--text-muted)',
                                                                fontWeight: bevelDir === 'left' ? 700 : 400
                                                            }}
                                                            title="Blade tilts left: the top face gets cut shorter, bottom stays the same."
                                                        >
                                                            ⬅ Tilt Left
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => changeBevel(bevelAngle, 'right')}
                                                            style={{
                                                                padding: '4px 8px', fontSize: '0.72rem', borderRadius: '4px', border: 'none', cursor: 'pointer', transition: 'all 0.15s',
                                                                background: bevelDir === 'right' ? 'var(--accent-color)' : 'transparent',
                                                                color: bevelDir === 'right' ? '#fff' : 'var(--text-muted)',
                                                                fontWeight: bevelDir === 'right' ? 700 : 400
                                                            }}
                                                            title="Blade tilts right: the top stays the same, bottom gets cut shorter."
                                                        >
                                                            Tilt Right ➡
                                                        </button>
                                                    </div>
                                                </div>

                                                <input type="range" min="0" max="60" step="1" value={bevelAngle}
                                                    onChange={e => {
                                                        const val = parseFloat(e.target.value);
                                                        changeBevel(val, bevelDir);
                                                    }}
                                                    style={{ width: '100%', accentColor: 'var(--accent-color)', height: '4px', background: 'rgba(255,255,255,0.1)', borderRadius: '2px', outline: 'none', margin: '4px 0' }} />

                                                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontStyle: 'italic', marginTop: '2px' }}>
                                                    {bevelDir === 'left'
                                                        ? '💡 Left tilt: top face gets cut shorter, bottom stays original length.'
                                                        : '💡 Right tilt: top stays original length, bottom gets cut shorter.'}
                                                </div>
                                            </div>
                                        );
                                    })()}

                                    <p className="hint" style={{ gridColumn: '1 / -1', marginTop: '0' }}>
                                        Miter swings the cut across the face. Bevel tilts the blade sideways. Combine both for a compound miter.
                                    </p>
                                </div>
                            );
                        })()}

                        {/* ── Pocket Holes Editor ── */}
                        {op.type === 'pocket-holes' && (() => {
                            const currentFace = displayOp.face || 'bottom';
                            const perpEdges = getPerpDirections(currentFace);
                            const currentEdge = perpEdges.includes(displayOp.edge) ? displayOp.edge : perpEdges[0];
                            const isAutoSpacing = displayOp.spacing === 'auto';

                            return (
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                                    <div>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Face</div>
                                        <select value={currentFace} onChange={e => {
                                            const nextFace = e.target.value;
                                            const nextPerps = getPerpDirections(nextFace);
                                            upd({ face: nextFace, edge: nextPerps[0] });
                                        }} style={{ ...inputStyle, cursor: 'pointer' }}>
                                            <option value="top">Top</option>
                                            <option value="bottom">Bottom</option>
                                            <option value="left">Left</option>
                                            <option value="right">Right</option>
                                            <option value="front">Front</option>
                                            <option value="back">Back</option>
                                        </select>
                                    </div>
                                    <div>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Pointing Toward</div>
                                        <select value={currentEdge} onChange={e => upd({ edge: e.target.value })} style={{ ...inputStyle, cursor: 'pointer' }}>
                                            {perpEdges.map(pe => (
                                                <option key={pe} value={pe}>{pe.charAt(0).toUpperCase() + pe.slice(1)}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Hole Count</div>
                                        <input type="number" min="1" step="1" value={displayOp.count ?? 2} onChange={e => upd({ count: Math.max(1, parseInt(e.target.value) || 2) })} style={inputStyle} />
                                    </div>
                                    <div>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Spacing Mode</div>
                                        <select value={isAutoSpacing ? 'auto' : 'custom'} onChange={e => upd({ spacing: e.target.value === 'auto' ? 'auto' : 2 })} style={{ ...inputStyle, cursor: 'pointer' }}>
                                            <option value="auto">Auto (Even)</option>
                                            <option value="custom">Custom Spacing</option>
                                        </select>
                                    </div>
                                    {!isAutoSpacing && (
                                        <div style={{ gridColumn: '1 / -1' }}>
                                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Custom Spacing (in)</div>
                                            <NumericInput min="0.5" step="0.25" value={parseFloat((displayOp.spacing ?? 2).toFixed(4))} onChange={val => upd({ spacing: Math.max(0.5, val) })} style={inputStyle} />
                                        </div>
                                    )}
                                    <p className="hint" style={{ gridColumn: '1 / -1', marginTop: '0' }}>
                                        Pocket holes are drilled at a 15° angle into the selected face, exiting exactly at the center of the pointing edge.
                                    </p>
                                </div>
                            );
                        })()}

                        {/* ── Dowel Holes Editor ── */}
                        {op.type === 'dowel-holes' && (() => {
                            const isAutoSpacing = displayOp.spacing === 'auto';
                            const diameter = displayOp.diameter ?? (displayOp.radius ? displayOp.radius * 2 : 0.375);
                            return (
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                                    <div style={{ gridColumn: '1 / -1' }}>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Edge Face</div>
                                        <select value={displayOp.face || 'top'} onChange={e => upd({ face: e.target.value })} style={{ ...inputStyle, cursor: 'pointer' }}>
                                            <option value="top">Top</option>
                                            <option value="bottom">Bottom</option>
                                            <option value="left">Left</option>
                                            <option value="right">Right</option>
                                            <option value="front">Front</option>
                                            <option value="back">Back</option>
                                        </select>
                                    </div>
                                    <div>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Hole Count</div>
                                        <input type="number" min="1" step="1" value={displayOp.count ?? 2} onChange={e => upd({ count: Math.max(1, parseInt(e.target.value) || 2) })} style={inputStyle} />
                                    </div>
                                    <div>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Hole Diameter (in)</div>
                                        <NumericInput min="0.02" step="0.0625" value={parseFloat(diameter.toFixed(4))} onChange={val => upd({ diameter: Math.max(0.01, val) })} style={inputStyle} />
                                    </div>
                                    <div>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Hole Depth (in)</div>
                                        <NumericInput min="0.1" step="0.125" value={parseFloat((displayOp.depth ?? 0.75).toFixed(4))} onChange={val => upd({ depth: Math.max(0.01, val) })} style={inputStyle} />
                                    </div>
                                    <div>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Spacing Mode</div>
                                        <select value={isAutoSpacing ? 'auto' : 'custom'} onChange={e => upd({ spacing: e.target.value === 'auto' ? 'auto' : 2 })} style={{ ...inputStyle, cursor: 'pointer' }}>
                                            <option value="auto">Auto (Even)</option>
                                            <option value="custom">Custom Spacing</option>
                                        </select>
                                    </div>
                                    {!isAutoSpacing && (
                                        <div style={{ gridColumn: '1 / -1' }}>
                                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Custom Spacing (in)</div>
                                            <NumericInput min="0.5" step="0.25" value={parseFloat((displayOp.spacing ?? 2).toFixed(4))} onChange={val => upd({ spacing: Math.max(0.5, val) })} style={inputStyle} />
                                        </div>
                                    )}
                                    <p className="hint" style={{ gridColumn: '1 / -1', marginTop: '0' }}>
                                        Dowel holes are blind holes centered along the thin axis centerline of the selected face and spaced out along the wide axis.
                                    </p>
                                </div>
                            );
                        })()}

                        {/* ── Edge Profile Editor ── */}
                        {op.type === 'edge-profile' && (() => {
                            const activeProfile = displayOp.profile || 'roundover';
                            const isRoundover = activeProfile === 'roundover';
                            const isRabbet = activeProfile === 'rabbet';
                            const boardThick = selectedBoard ? Math.min(...selectedBoard.size) : 0.75;

                            const edgesList = [
                                { val: 'y+z+', label: 'Top-Front Edge (X)' },
                                { val: 'y+z-', label: 'Top-Back Edge (X)' },
                                { val: 'y-z+', label: 'Bottom-Front Edge (X)' },
                                { val: 'y-z-', label: 'Bottom-Back Edge (X)' },
                                { val: 'z+x+', label: 'Front-Right Edge (Y)' },
                                { val: 'z+x-', label: 'Front-Left Edge (Y)' },
                                { val: 'z-x+', label: 'Back-Right Edge (Y)' },
                                { val: 'z-x-', label: 'Back-Left Edge (Y)' },
                                { val: 'x+y+', label: 'Top-Right Edge (Z)' },
                                { val: 'x+y-', label: 'Bottom-Right Edge (Z)' },
                                { val: 'x-y+', label: 'Top-Left Edge (Z)' },
                                { val: 'x-y-', label: 'Bottom-Left Edge (Z)' },
                            ];

                            return (
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                                    <div style={{ gridColumn: '1 / -1' }}>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Profile Type</div>
                                        <div style={{ display: 'flex', gap: '2px' }}>
                                            {['roundover', 'chamfer', 'rabbet'].map(p => {
                                                const isActive = activeProfile === p;
                                                return (
                                                    <button key={p} onClick={() => {
                                                        if (p === 'rabbet') {
                                                            upd({
                                                                profile: p,
                                                                width: displayOp.profile === 'rabbet' ? (displayOp.width ?? boardThick) : boardThick,
                                                                depth: displayOp.profile === 'rabbet' ? (displayOp.depth ?? (boardThick / 2)) : parseFloat((boardThick / 2).toFixed(4)),
                                                            });
                                                        } else {
                                                            upd({ profile: p });
                                                        }
                                                    }} style={{
                                                        flex: 1, padding: '5px', fontSize: '0.8rem', borderRadius: '4px',
                                                        border: isActive ? '1px solid var(--accent-color)' : '1px solid var(--border-color)',
                                                        background: isActive ? 'rgba(188,138,95,0.25)' : 'rgba(255,255,255,0.04)',
                                                        color: isActive ? '#fff' : 'var(--text-muted)', cursor: 'pointer',
                                                        fontWeight: isActive ? 700 : 400, transition: 'all 0.15s',
                                                        textTransform: 'capitalize'
                                                    }}>{p}</button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                    <div style={{ gridColumn: '1 / -1' }}>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Select Edge</div>
                                        <select value={displayOp.edge || 'y+z+'} onChange={e => upd({ edge: e.target.value })} style={{ ...inputStyle, cursor: 'pointer' }}>
                                            {edgesList.map(item => (
                                                <option key={item.val} value={item.val}>{item.label}</option>
                                            ))}
                                        </select>
                                    </div>
                                    {isRoundover ? (
                                        <div style={{ gridColumn: '1 / -1' }}>
                                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Roundover Radius (in)</div>
                                            <NumericInput min="0.0625" step="0.0625" value={parseFloat((displayOp.radius ?? 0.25).toFixed(4))} onChange={val => upd({ radius: Math.max(0.01, val) })} style={inputStyle} />
                                            <input type="range" min="0.0625" max="2" step="0.0625" value={displayOp.radius ?? 0.25} onChange={e => upd({ radius: parseFloat(e.target.value) })} style={{ width: '100%', marginTop: '4px', accentColor: 'var(--accent-color)' }} />
                                        </div>
                                    ) : isRabbet ? (
                                        <>
                                            <div>
                                                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Rabbet Width (in)</div>
                                                <NumericInput min="0.0625" step="0.0625" value={parseFloat((displayOp.width ?? boardThick).toFixed(4))} onChange={val => upd({ width: Math.max(0.01, val) })} style={inputStyle} />
                                                <input type="range" min="0.0625" max={Math.max(2, boardThick * 2)} step="0.0625" value={displayOp.width ?? boardThick} onChange={e => upd({ width: parseFloat(e.target.value) })} style={{ width: '100%', marginTop: '4px', accentColor: 'var(--accent-color)' }} />
                                            </div>
                                            <div>
                                                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Rabbet Depth (in)</div>
                                                <NumericInput min="0.0625" step="0.0625" value={parseFloat((displayOp.depth ?? (boardThick / 2)).toFixed(4))} onChange={val => upd({ depth: Math.max(0.01, val) })} style={inputStyle} />
                                                <input type="range" min="0.0625" max={Math.max(1.5, boardThick)} step="0.0625" value={displayOp.depth ?? (boardThick / 2)} onChange={e => upd({ depth: parseFloat(e.target.value) })} style={{ width: '100%', marginTop: '4px', accentColor: 'var(--accent-color)' }} />
                                            </div>
                                        </>
                                    ) : (
                                        <div style={{ gridColumn: '1 / -1' }}>
                                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Chamfer Width (in)</div>
                                            <NumericInput min="0.0625" step="0.0625" value={parseFloat((displayOp.width ?? 0.25).toFixed(4))} onChange={val => upd({ width: Math.max(0.01, val) })} style={inputStyle} />
                                            <input type="range" min="0.0625" max="2" step="0.0625" value={displayOp.width ?? 0.25} onChange={e => upd({ width: parseFloat(e.target.value) })} style={{ width: '100%', marginTop: '4px', accentColor: 'var(--accent-color)' }} />
                                        </div>
                                    )}
                                    <p className="hint" style={{ gridColumn: '1 / -1', marginTop: '0' }}>
                                        Edge profiles apply a non-destructive {isRoundover ? 'radius roundover' : isRabbet ? '90° rabbet step' : '45° bevel chamfer'} along the selected panel edge.
                                    </p>
                                </div>
                            );
                        })()}

                        {/* ── Subtract Editor ── */}
                        {op.type === 'subtract' && (
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '8px' }}>
                                <div>
                                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Cutter Board</div>
                                    <div style={{
                                        padding: '6px 10px', borderRadius: '6px',
                                        background: 'rgba(255, 140, 50, 0.08)',
                                        border: '1px solid rgba(255, 140, 50, 0.2)',
                                        fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)',
                                    }}>
                                        {displayOp.cutterName || 'Unknown'}
                                    </div>
                                </div>
                                <div>
                                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Cutter Size</div>
                                    <div style={{ fontSize: '0.78rem', color: 'var(--text-main)' }}>
                                        {displayOp.cutterSize ? `${displayOp.cutterSize[0]}" × ${displayOp.cutterSize[1]}" × ${displayOp.cutterSize[2]}"` : '—'}
                                    </div>
                                </div>
                                <div>
                                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>Shape</div>
                                    <div style={{ fontSize: '0.78rem', color: 'var(--text-main)', textTransform: 'capitalize' }}>
                                        {displayOp.cutterShape || 'box'}
                                    </div>
                                </div>
                                {displayOp.cutterId && (() => {
                                    const cutterBoard = boards.find(bd => bd.id.toString() === displayOp.cutterId);
                                    if (!cutterBoard) return null;
                                    return (
                                        <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                                            <input
                                                type="checkbox"
                                                checked={cutterBoard.visible !== false}
                                                onChange={() => toggleBoardVisibility(cutterBoard.id)}
                                                style={{ accentColor: '#ff8c32', cursor: 'pointer' }}
                                            />
                                            Show cutter board
                                        </label>
                                    );
                                })()}
                                <p className="hint" style={{ marginTop: '0' }}>
                                    This is a frozen snapshot. The cut shape won't change if you move the cutter board.
                                </p>
                            </div>
                        )}

                        <div style={{ display: 'flex', gap: '6px', marginTop: '12px' }}>
                            <button onClick={applyStaged} disabled={!hasPending} style={{
                                flex: 1, padding: '7px',
                                background: hasPending ? 'rgba(60,200,90,0.12)' : 'transparent',
                                border: hasPending ? '1px solid rgba(60,200,90,0.5)' : '1px solid var(--border-color)',
                                borderRadius: '6px',
                                color: hasPending ? '#34c759' : 'var(--text-muted)',
                                cursor: hasPending ? 'pointer' : 'default',
                                fontSize: '0.8rem', fontWeight: 700,
                                opacity: hasPending ? 1 : 0.4,
                                transition: 'all 0.15s',
                            }}>✓ Apply</button>
                            <button onClick={del} style={{
                                padding: '7px 14px',
                                background: 'rgba(255,59,48,0.08)',
                                border: '1px solid rgba(255,59,48,0.3)',
                                borderRadius: '6px',
                                color: '#ff3b30',
                                cursor: 'pointer',
                                fontSize: '0.8rem', fontWeight: 600,
                                transition: 'all 0.15s',
                            }}>✕ Remove</button>
                        </div>
                    </div>
                );
            })()}
        </>
    );
};

export default ModifierEditorSection;
