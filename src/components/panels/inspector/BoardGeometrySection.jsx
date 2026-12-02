import React, { useState } from 'react';
import useStore from '../../../store/useStore';
import NumericInput from '../../NumericInput';

const fmt4 = (v) => parseFloat(v.toFixed(4));

const BoardGeometrySection = ({ selectedBoard }) => {
    const [rotationStep, setRotationStep] = useState(5.0);
    const [faceMoveDirection, setFaceMoveDirection] = useState('extend');
    const [faceMoveAmount, setFaceMoveAmount] = useState(1);

    const {
        units, updateVector, setBoards, pushHistory,
        dropBoardToFloor, selectedBoardFace, setSelectedBoardFace,
        moveBoardFace, incrementRotation, resetRotation,
        constraintTargetMode, setConstraintTargetMode,
    } = useStore();

    const sorted = [...selectedBoard.size].map((v, i) => ({ val: v, idx: i })).sort((a, b) => b.val - a.val);
    const dimLabels = ['Length', 'Width', 'Thickness'];

    return (
        <>
            <div className="inspector-card">
                <h4>Size ({units === 'metric' ? 'mm' : 'in'})</h4>
                <div className="vec3-inputs">
                    <div style={{ backgroundColor: 'rgba(255, 60, 60, 0.15)' }}>X<NumericInput step={units === 'metric' ? '1' : '0.125'} value={units === 'metric' ? fmt4(selectedBoard.size[0] * 25.4) : fmt4(selectedBoard.size[0])} onChange={val => updateVector('size', 0, units === 'metric' ? val / 25.4 : val)} /></div>
                    <div style={{ backgroundColor: 'rgba(60, 200, 90, 0.15)' }}>Y<NumericInput step={units === 'metric' ? '1' : '0.125'} value={units === 'metric' ? fmt4(selectedBoard.size[1] * 25.4) : fmt4(selectedBoard.size[1])} onChange={val => updateVector('size', 1, units === 'metric' ? val / 25.4 : val)} /></div>
                    <div style={{ backgroundColor: 'rgba(60, 150, 255, 0.15)' }}>Z<NumericInput step={units === 'metric' ? '1' : '0.125'} value={units === 'metric' ? fmt4(selectedBoard.size[2] * 25.4) : fmt4(selectedBoard.size[2])} onChange={val => updateVector('size', 2, units === 'metric' ? val / 25.4 : val)} /></div>
                </div>
                <div className="hint" style={{ marginTop: '6px', fontSize: '0.75rem' }}>
                    {sorted.map((d, i) => {
                        const val = units === 'metric' ? `${(d.val * 25.4).toFixed(1)}mm` : `${d.val.toFixed(2)}"`;
                        return `${dimLabels[i]}: ${val} (${['X', 'Y', 'Z'][d.idx]})`;
                    }).join(' · ')}
                </div>
            </div>

            {selectedBoardFace && selectedBoardFace.boardId === selectedBoard.id.toString() && (() => {
                const faceStr = selectedBoardFace.faceStr;
                const faceNames = {
                    'x+': 'Right (X+)',
                    'x-': 'Left (X-)',
                    'y+': 'Top (Y+)',
                    'y-': 'Bottom (Y-)',
                    'z+': 'Front (Z+)',
                    'z-': 'Back (Z-)',
                };
                const faceLabel = faceNames[faceStr] || faceStr;
                const axisIdx = faceStr[0] === 'x' ? 0 : faceStr[0] === 'y' ? 1 : 2;
                const axisLetter = ['X', 'Y', 'Z'][axisIdx];
                const signedDelta = faceMoveDirection === 'extend' ? faceMoveAmount : -faceMoveAmount;
                const isExtending = signedDelta > 0;
                const currentAxisSize = selectedBoard.size[axisIdx];
                const nextAxisSize = Math.max(0.0625, Math.min(1000, currentAxisSize + signedDelta));
                const fmtUnit = (inches) => units === 'metric'
                    ? `${fmt4(inches * 25.4)}mm`
                    : `${fmt4(inches)}"`;

                const handleApplyFaceMove = () => {
                    if (!signedDelta || isNaN(signedDelta)) return;
                    moveBoardFace(selectedBoard.id, faceStr, signedDelta);
                };

                return (
                    <div className="inspector-card" style={{ borderColor: 'rgba(0, 119, 255, 0.45)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                            <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span style={{
                                    display: 'inline-block',
                                    width: '10px',
                                    height: '10px',
                                    borderRadius: '2px',
                                    backgroundColor: '#0077ff',
                                    border: '1px solid rgba(255,255,255,0.4)'
                                }} />
                                Move Face — {faceLabel}
                            </h4>
                            <button
                                className="nav-btn"
                                onClick={() => setSelectedBoardFace(null)}
                                title="Clear face selection (Esc)"
                                style={{ padding: '1px 6px', fontSize: '0.75rem', lineHeight: 1.2 }}
                            >
                                ×
                            </button>
                        </div>

                        <div style={{ display: 'flex', gap: '6px', marginBottom: '8px' }}>
                            <button
                                className="nav-btn"
                                onClick={() => setFaceMoveDirection('extend')}
                                style={{
                                    flex: 1,
                                    padding: '4px 0',
                                    fontSize: '0.78rem',
                                    fontWeight: 600,
                                    backgroundColor: faceMoveDirection === 'extend' ? 'rgba(52, 199, 89, 0.22)' : 'transparent',
                                    color: faceMoveDirection === 'extend' ? '#34c759' : 'var(--text-main)',
                                    border: `1px solid ${faceMoveDirection === 'extend' ? '#34c759' : 'var(--border-color)'}`,
                                }}
                            >
                                + Extend
                            </button>
                            <button
                                className="nav-btn"
                                onClick={() => setFaceMoveDirection('reduce')}
                                style={{
                                    flex: 1,
                                    padding: '4px 0',
                                    fontSize: '0.78rem',
                                    fontWeight: 600,
                                    backgroundColor: faceMoveDirection === 'reduce' ? 'rgba(255, 149, 0, 0.22)' : 'transparent',
                                    color: faceMoveDirection === 'reduce' ? '#ff9500' : 'var(--text-main)',
                                    border: `1px solid ${faceMoveDirection === 'reduce' ? '#ff9500' : 'var(--border-color)'}`,
                                }}
                            >
                                − Reduce
                            </button>
                        </div>

                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                Distance ({units === 'metric' ? 'mm' : 'in'}):
                            </span>
                            <NumericInput
                                step={units === 'metric' ? '1' : '0.125'}
                                value={units === 'metric' ? fmt4(faceMoveAmount * 25.4) : fmt4(faceMoveAmount)}
                                onChange={val => setFaceMoveAmount(units === 'metric' ? val / 25.4 : val)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleApplyFaceMove();
                                    }
                                }}
                                style={{
                                    width: '72px',
                                    padding: '4px 6px',
                                    background: 'var(--bg-color)',
                                    color: 'var(--text-main)',
                                    border: '1px solid var(--border-color)',
                                    borderRadius: '4px',
                                }}
                            />
                            <button
                                className="primary-btn"
                                onClick={handleApplyFaceMove}
                                disabled={!signedDelta}
                                style={{ flex: 1, padding: '5px 8px', fontSize: '0.82rem', opacity: signedDelta ? 1 : 0.5 }}
                            >
                                Apply
                            </button>
                        </div>

                        <div
                            className="hint"
                            style={{
                                marginTop: '6px',
                                fontSize: '0.74rem',
                                color: signedDelta === 0
                                    ? 'var(--text-muted)'
                                    : isExtending
                                        ? '#34c759'
                                        : '#ff9500',
                            }}
                        >
                            {signedDelta === 0
                                ? 'Enter a non-zero distance to extend or reduce.'
                                : `${isExtending ? '→ Extends' : '← Reduces'} ${faceLabel} ${isExtending ? 'outward' : 'inward'} by ${fmtUnit(Math.abs(signedDelta))} (${axisLetter}: ${fmtUnit(currentAxisSize)} → ${fmtUnit(nextAxisSize)})`}
                        </div>
                    </div>
                );
            })()}

            <div className="inspector-card">
                <h4>Position ({units === 'metric' ? 'mm' : 'in'})</h4>
                <div className="vec3-inputs">
                    <div style={{ backgroundColor: 'rgba(255, 60, 60, 0.15)' }}>X<NumericInput step={units === 'metric' ? '1' : '0.125'} value={units === 'metric' ? fmt4(selectedBoard.position[0] * 25.4) : fmt4(selectedBoard.position[0])} onChange={val => updateVector('position', 0, units === 'metric' ? val / 25.4 : val)} /></div>
                    <div style={{ backgroundColor: 'rgba(60, 200, 90, 0.15)' }}>Y<NumericInput step={units === 'metric' ? '1' : '0.125'} value={units === 'metric' ? fmt4(selectedBoard.position[1] * 25.4) : fmt4(selectedBoard.position[1])} onChange={val => updateVector('position', 1, units === 'metric' ? val / 25.4 : val)} /></div>
                    <div style={{ backgroundColor: 'rgba(60, 150, 255, 0.15)' }}>Z<NumericInput step={units === 'metric' ? '1' : '0.125'} value={units === 'metric' ? fmt4(selectedBoard.position[2] * 25.4) : fmt4(selectedBoard.position[2])} onChange={val => updateVector('position', 2, units === 'metric' ? val / 25.4 : val)} /></div>
                </div>
                <button style={{ marginTop: '8px', width: '100%' }} className="primary-btn" onClick={dropBoardToFloor}>↓ Set on Floor</button>
            </div>

            {/* ── Pivot Point ── */}
            <div className="inspector-card">
                <h4>Pivot Point ({units === 'metric' ? 'mm' : 'in'})</h4>
                {(() => {
                    const pivot = selectedBoard.pivot || [0, 0, 0];
                    const hasPivot = pivot[0] !== 0 || pivot[1] !== 0 || pivot[2] !== 0;
                    const hx = selectedBoard.size[0] / 2;
                    const hy = selectedBoard.size[1] / 2;
                    const hz = selectedBoard.size[2] / 2;

                    // Build preset list: [label, [px, py, pz]]
                    const presets = [
                        ['Center', [0, 0, 0]],
                        // Face centers
                        ['Top Face',    [0,  hy, 0]],
                        ['Bottom Face', [0, -hy, 0]],
                        ['Front Face',  [0, 0,  hz]],
                        ['Back Face',   [0, 0, -hz]],
                        ['Right Face',  [ hx, 0, 0]],
                        ['Left Face',   [-hx, 0, 0]],
                        // Bottom corners
                        ['Bottom-Left-Front',   [-hx, -hy,  hz]],
                        ['Bottom-Right-Front',  [ hx, -hy,  hz]],
                        ['Bottom-Left-Back',    [-hx, -hy, -hz]],
                        ['Bottom-Right-Back',   [ hx, -hy, -hz]],
                        // Top corners
                        ['Top-Left-Front',      [-hx,  hy,  hz]],
                        ['Top-Right-Front',     [ hx,  hy,  hz]],
                        ['Top-Left-Back',       [-hx,  hy, -hz]],
                        ['Top-Right-Back',      [ hx,  hy, -hz]],
                    ];

                    // Find which preset matches the current pivot
                    const matchIdx = presets.findIndex(([, p]) =>
                        Math.abs(p[0] - pivot[0]) < 0.001 &&
                        Math.abs(p[1] - pivot[1]) < 0.001 &&
                        Math.abs(p[2] - pivot[2]) < 0.001
                    );

                    const handlePresetChange = (e) => {
                        const idx = parseInt(e.target.value);
                        if (isNaN(idx) || idx < 0) return;
                        const [_, newPivot] = presets[idx];
                        pushHistory();
                        setBoards(prev => prev.map(bd => {
                            if (bd.id !== selectedBoard.id) return bd;
                            const oldPiv = bd.pivot || [0, 0, 0];
                            const np = newPivot[0] === 0 && newPivot[1] === 0 && newPivot[2] === 0 ? undefined : [...newPivot];
                            const dx = (np ? np[0] : 0) - oldPiv[0];
                            const dy = (np ? np[1] : 0) - oldPiv[1];
                            const dz = (np ? np[2] : 0) - oldPiv[2];
                            // Rotate the delta through the board's orientation so position stays correct
                            const [rx, ry, rz] = bd.orientation || [0, 0, 0];
                            let wx = dx, wy = dy, wz = dz;
                            if (rx !== 0 || ry !== 0 || rz !== 0) {
                                const a = Math.cos(rx), sb = Math.sin(rx);
                                const c = Math.cos(ry), d = Math.sin(ry);
                                const ce = Math.cos(rz), f = Math.sin(rz);
                                const cce = c*ce, ccf = c*f, de = d*ce, df = d*f;
                                wx = (cce+df*sb)*dx + (de*sb-ccf)*dy + (a*d)*dz;
                                wy = (a*f)*dx + (a*ce)*dy + (-sb)*dz;
                                wz = (ccf*sb-de)*dx + (df+cce*sb)*dy + (a*c)*dz;
                            }
                            return {
                                ...bd,
                                pivot: np,
                                position: [bd.position[0] + wx, bd.position[1] + wy, bd.position[2] + wz],
                            };
                        }));
                    };

                    const handleReset = () => {
                        pushHistory();
                        setBoards(prev => prev.map(bd => {
                            if (bd.id !== selectedBoard.id) return bd;
                            const oldPiv = bd.pivot || [0, 0, 0];
                            // Reverse: new pivot is [0,0,0], so delta = -oldPiv
                            const dx = -oldPiv[0], dy = -oldPiv[1], dz = -oldPiv[2];
                            const [rx, ry, rz] = bd.orientation || [0, 0, 0];
                            let wx = dx, wy = dy, wz = dz;
                            if (rx !== 0 || ry !== 0 || rz !== 0) {
                                const a = Math.cos(rx), sb = Math.sin(rx);
                                const c = Math.cos(ry), d = Math.sin(ry);
                                const ce = Math.cos(rz), f = Math.sin(rz);
                                const cce = c*ce, ccf = c*f, de = d*ce, df = d*f;
                                wx = (cce+df*sb)*dx + (de*sb-ccf)*dy + (a*d)*dz;
                                wy = (a*f)*dx + (a*ce)*dy + (-sb)*dz;
                                wz = (ccf*sb-de)*dx + (df+cce*sb)*dy + (a*c)*dz;
                            }
                            return {
                                ...bd,
                                pivot: undefined,
                                position: [bd.position[0] + wx, bd.position[1] + wy, bd.position[2] + wz],
                            };
                        }));
                    };

                    return (
                        <>
                            <select
                                value={matchIdx >= 0 ? matchIdx : -1}
                                onChange={handlePresetChange}
                                style={{
                                    width: '100%', padding: '6px 8px', marginTop: '4px',
                                    background: 'var(--bg-color)', color: 'var(--text-main)',
                                    border: `1px solid ${hasPivot ? 'rgba(255, 0, 255, 0.5)' : 'var(--border-color)'}`,
                                    borderRadius: '6px', fontSize: '0.82rem', outline: 'none',
                                    cursor: 'pointer',
                                }}
                            >
                                {matchIdx < 0 && <option value={-1} disabled>Custom ({pivot.map(v => (units === 'metric' ? (v * 25.4).toFixed(1) : v.toFixed(2))).join(', ')}{units === 'metric' ? ' mm' : ''})</option>}
                                {presets.map(([label], idx) => (
                                    <option key={idx} value={idx}>{label}</option>
                                ))}
                            </select>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginTop: '6px' }}>
                                <button
                                    className="primary-btn"
                                    style={{
                                        height: '24px',
                                        lineHeight: '22px',
                                        padding: '0 8px',
                                        fontSize: '0.72rem',
                                        borderColor: constraintTargetMode && constraintTargetMode.active && constraintTargetMode.type === 'PivotPick' ? 'var(--accent-color)' : undefined,
                                        background: constraintTargetMode && constraintTargetMode.active && constraintTargetMode.type === 'PivotPick' ? 'rgba(188, 138, 95, 0.15)' : undefined,
                                        color: constraintTargetMode && constraintTargetMode.active && constraintTargetMode.type === 'PivotPick' ? 'var(--accent-color)' : undefined
                                    }}
                                    onClick={() => {
                                        if (constraintTargetMode && constraintTargetMode.active && constraintTargetMode.type === 'PivotPick') {
                                            setConstraintTargetMode(null);
                                        } else {
                                            setConstraintTargetMode({ active: true, type: 'PivotPick', sourceId: selectedBoard.id.toString() });
                                        }
                                    }}
                                >
                                    🎯 {constraintTargetMode && constraintTargetMode.active && constraintTargetMode.type === 'PivotPick' ? 'Picking Point...' : 'Pick Point on Board'}
                                </button>
                                <button
                                    className="nav-btn"
                                    style={{ height: '24px', lineHeight: '22px', padding: '0 8px', fontSize: '0.72rem', border: '1px solid var(--border-color)' }}
                                    onClick={handleReset}
                                    disabled={!hasPivot}
                                >
                                    Reset to Center
                                </button>
                            </div>
                        </>
                    );
                })()}
            </div>

            {/* ── Orientation (Local rotation increments) ── */}
            <div className="inspector-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <h4 style={{ margin: 0 }}>Local Orientation</h4>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)' }}>Step:</span>
                        <select
                            value={[5, 10, 15, 22.5, 30, 45, 90].includes(rotationStep) ? rotationStep : ''}
                            onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                if (!isNaN(val)) setRotationStep(val);
                            }}
                            style={{
                                width: '50px', padding: '2px', background: 'var(--bg-color)', color: 'var(--text-main)',
                                border: '1px solid var(--border-color)', borderRadius: '4px', fontSize: '0.65rem',
                                cursor: 'pointer', outline: 'none'
                            }}
                        >
                            {[5, 10, 15, 22.5, 30, 45, 90].map(s => (
                                <option key={s} value={s}>{s}°</option>
                            ))}
                            {![5, 10, 15, 22.5, 30, 45, 90].includes(rotationStep) && (
                                <option value="" disabled>Custom</option>
                            )}
                        </select>
                        <NumericInput 
                            step="1" 
                            value={rotationStep} 
                            onChange={val => setRotationStep(val)} 
                            style={{ width: '50px', padding: '2px', background: 'var(--bg-color)', color: 'var(--text-main)', border: '1px solid var(--border-color)', borderRadius: '4px', fontSize: '0.65rem' }} 
                        />
                        <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)' }}>°</span>
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '4px', marginTop: '6px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <div style={{ fontSize: '0.62rem', textAlign: 'center', color: '#ff3b30', fontWeight: 'bold' }} title="Pitch (X)">Tilt Front/Back</div>
                        <div style={{ display: 'flex', gap: '2px' }}>
                            <button className="nav-btn" style={{ flex: 1, padding: '4px 0' }} onClick={() => incrementRotation(0, -rotationStep)}>-</button>
                            <button className="nav-btn" style={{ flex: 1, padding: '4px 0' }} onClick={() => incrementRotation(0, rotationStep)}>+</button>
                        </div>
                        <button className="nav-btn" style={{ padding: '2px 0', fontSize: '0.6rem' }} onClick={() => incrementRotation(0, 180)}>Flip 180</button>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <div style={{ fontSize: '0.62rem', textAlign: 'center', color: '#3cc85a', fontWeight: 'bold' }} title="Yaw (Y)">Spin Flat</div>
                        <div style={{ display: 'flex', gap: '2px' }}>
                            <button className="nav-btn" style={{ flex: 1, padding: '4px 0' }} onClick={() => incrementRotation(1, -rotationStep)}>-</button>
                            <button className="nav-btn" style={{ flex: 1, padding: '4px 0' }} onClick={() => incrementRotation(1, rotationStep)}>+</button>
                        </div>
                        <button className="nav-btn" style={{ padding: '2px 0', fontSize: '0.6rem' }} onClick={() => incrementRotation(1, 180)}>Spin 180</button>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <div style={{ fontSize: '0.62rem', textAlign: 'center', color: '#3c96ff', fontWeight: 'bold' }} title="Roll (Z)">Tilt Left/Right</div>
                        <div style={{ display: 'flex', gap: '2px' }}>
                            <button className="nav-btn" style={{ flex: 1, padding: '4px 0' }} onClick={() => incrementRotation(2, -rotationStep)}>-</button>
                            <button className="nav-btn" style={{ flex: 1, padding: '4px 0' }} onClick={() => incrementRotation(2, rotationStep)}>+</button>
                        </div>
                        <button className="nav-btn" style={{ padding: '2px 0', fontSize: '0.6rem' }} onClick={() => incrementRotation(2, 180)}>Flip 180</button>
                    </div>
                </div>
                
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '6px' }}>
                    <button className="nav-btn"
                        title="Reset orientation to 0° on all axes"
                        style={{ padding: '3px 7px', fontSize: '0.68rem', border: '1px solid var(--border-color)' }}
                        onClick={resetRotation}>
                        Reset Orientation
                    </button>
                </div>
                <p className="hint" style={{ marginTop: '6px' }}>Orientation is local — operations (miter, dado, etc.) stay on their original faces.</p>
            </div>
        </>
    );
};

export default BoardGeometrySection;