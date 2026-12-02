import React, { useState } from 'react';
import useStore from '../../../store/useStore';

const BoardConstraintsSection = ({ selectedBoard }) => {
    const [alignmentsOpen, setAlignmentsOpen] = useState(false);

    const {
        boards, constraints,
        toggleConstraint, removeConstraint,
        visibleAlignmentIds, toggleVisibleAlignment,
        constraintTargetMode, setConstraintTargetMode,
    } = useStore();

    const boardConstraints = Object.entries(constraints || {}).filter(([, c]) =>
        c.boardAId === selectedBoard.id.toString() || c.boardBId === selectedBoard.id.toString()
    );
    const glueConstraints = boardConstraints.filter(([, c]) => c.type === 'Glue');
    const flushConstraints = boardConstraints.filter(([, c]) => c.type === 'Flush');

    return (
        <>
            {/* ── Active Constraints ── */}
            <div className="inspector-card">
                <h4>Active Constraints</h4>
                {glueConstraints.length === 0 ? (
                    <div className="hint" style={{ marginTop: 0 }}>No relational constraints set.</div>
                ) : (
                    <ul style={{ margin: '8px 0 16px 0', padding: 0, listStyle: 'none' }}>
                        {glueConstraints.map(([cId, c]) => {
                            const isA = c.boardAId === selectedBoard.id.toString();
                            const partnerId = isA ? c.boardBId : c.boardAId;
                            const partner = boards.find(b => b.id.toString() === partnerId);
                            const partnerName = partner?.name ?? partnerId;
                            return (
                                <li key={cId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(0,0,0,0.1)', padding: '6px 10px', borderRadius: '6px', marginBottom: '4px', fontSize: '0.74rem', color: 'var(--text-muted)', border: '1px solid var(--border-color)', opacity: c.enabled === false ? 0.5 : 1 }}>
                                    <span><strong>{c.type}</strong> ↔ {partnerName}</span>
                                    <div style={{ display: 'flex', gap: '8px' }}>
                                        <button onClick={() => toggleConstraint(cId)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1rem', lineHeight: 1 }} title={c.enabled === false ? 'Enable' : 'Disable'}>{c.enabled === false ? '🔓' : '🔒'}</button>
                                        <button onClick={() => removeConstraint(cId)} style={{ background: 'none', border: 'none', color: '#ff3b30', cursor: 'pointer', fontSize: '1.2rem', lineHeight: 1 }}>×</button>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}

                {constraintTargetMode && constraintTargetMode.active && constraintTargetMode.type === 'Glue' ? (
                    <div style={{ padding: '12px', background: 'rgba(188, 138, 95, 0.1)', border: '1px dashed var(--accent-color)', borderRadius: '6px', textAlign: 'center', fontSize: '0.85rem', color: 'var(--accent-color)' }}>
                        <div style={{ marginBottom: '8px', fontWeight: 'bold' }}>
                            Click another board to glue to "{selectedBoard.name}"...
                        </div>
                        <button className="nav-btn" style={{ fontSize: '0.75rem', padding: '4px 8px' }} onClick={() => setConstraintTargetMode(null)}>Cancel</button>
                    </div>
                ) : !(constraintTargetMode && constraintTargetMode.active) ? (
                    <button
                        className="primary-btn"
                        style={{ width: '100%', marginTop: '8px', fontSize: '0.8rem', padding: '6px 12px' }}
                        onClick={() => setConstraintTargetMode({ active: true, type: 'Glue', step: 1, sourceId: selectedBoard.id.toString(), sourceFace: null })}
                    >
                        + Add Glue
                    </button>
                ) : null}
            </div>

            {/* ── Alignments ── */}
            <div className="inspector-card">
                <div
                    onClick={() => setAlignmentsOpen(!alignmentsOpen)}
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        cursor: 'pointer',
                        userSelect: 'none',
                    }}
                    onMouseEnter={e => e.currentTarget.style.opacity = 0.8}
                    onMouseLeave={e => e.currentTarget.style.opacity = 1}
                >
                    <h4 style={{ margin: 0 }}>Alignments ({flushConstraints.length})</h4>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {alignmentsOpen ? '▼' : '▶'}
                    </div>
                </div>
                {alignmentsOpen && (
                    <div style={{ marginTop: '10px' }}>
                        {flushConstraints.length === 0 ? (
                            <div className="hint" style={{ marginTop: 0 }}>No active alignments.</div>
                        ) : (
                            <ul style={{ margin: '8px 0 0 0', padding: 0, listStyle: 'none' }}>
                                {flushConstraints.map(([cId, c]) => {
                                    const isA = c.boardAId === selectedBoard.id.toString();
                                    const partnerId = isA ? c.boardBId : c.boardAId;
                                    const partner = boards.find(b => b.id.toString() === partnerId);
                                    const partnerName = partner?.name ?? partnerId;
                                    const axisLabel = ` (${['X', 'Y', 'Z'][c.axis]} axis)`;
                                    const isShown = visibleAlignmentIds.includes(cId);
                                    return (
                                        <li key={cId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: isShown ? 'rgba(0, 255, 255, 0.08)' : 'rgba(0,0,0,0.1)', padding: '6px 10px', borderRadius: '6px', marginBottom: '4px', fontSize: '0.74rem', color: 'var(--text-muted)', border: `1px solid ${isShown ? 'rgba(0, 255, 255, 0.45)' : 'var(--border-color)'}`, opacity: c.enabled === false ? 0.5 : 1 }}>
                                            <span><strong>{c.type}</strong>{axisLabel} ↔ {partnerName}</span>
                                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                                <button
                                                    onClick={() => toggleVisibleAlignment(cId)}
                                                    style={{
                                                        background: 'none',
                                                        border: 'none',
                                                        cursor: 'pointer',
                                                        padding: '2px',
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        color: isShown ? '#00ffff' : 'var(--text-main)',
                                                        opacity: isShown ? 1 : 0.6,
                                                    }}
                                                    title={isShown ? 'Hide alignment on board' : 'Show alignment on board'}
                                                >
                                                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                                        <circle cx="12" cy="12" r="3" />
                                                    </svg>
                                                </button>
                                                <button onClick={() => removeConstraint(cId)} style={{ background: 'none', border: 'none', color: '#ff3b30', cursor: 'pointer', fontSize: '1.2rem', lineHeight: 1 }} title="Remove alignment">×</button>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </div>
                )}
                {constraintTargetMode && constraintTargetMode.active && constraintTargetMode.type === 'Flush' ? (
                    <div style={{ padding: '12px', background: 'rgba(188, 138, 95, 0.1)', border: '1px dashed var(--accent-color)', borderRadius: '6px', textAlign: 'center', fontSize: '0.85rem', color: 'var(--accent-color)', marginTop: '8px' }}>
                        <div style={{ marginBottom: '8px', fontWeight: 'bold' }}>
                            {constraintTargetMode.step === 1
                                ? `Select Source Face on ${selectedBoard.name}...`
                                : `Select Target Face on another board...`
                            }
                        </div>
                        <button className="nav-btn" style={{ fontSize: '0.75rem', padding: '4px 8px' }} onClick={() => setConstraintTargetMode(null)}>Cancel</button>
                    </div>
                ) : !(constraintTargetMode && constraintTargetMode.active) ? (
                    <button
                        className="primary-btn"
                        style={{ width: '100%', marginTop: '8px', fontSize: '0.8rem', padding: '6px 12px' }}
                        onClick={() => setConstraintTargetMode({ active: true, type: 'Flush', step: 1, sourceId: selectedBoard.id.toString(), sourceFace: null })}
                    >
                        + Add Flush Alignment
                    </button>
                ) : null}
            </div>

        </>
    );
};

export default BoardConstraintsSection;