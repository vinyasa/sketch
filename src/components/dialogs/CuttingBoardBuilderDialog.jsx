import React from 'react';
import useStore from '../../store/useStore';
import { parseNum } from '../../utils/units';
import NumericInput from '../NumericInput';

const CuttingBoardBuilderDialog = () => {
    const { cuttingBoardDialog: dialog, setCuttingBoardDialog: setDialog, buildCuttingBoard, units } = useStore();
    if (!dialog) return null;

    const isMetric = units === 'metric';

    const W_in = parseNum(dialog.width, 12);
    const D_in = parseNum(dialog.depth, 20);
    const thickness_in = parseNum(dialog.thickness, 1.0);
    const boardWidth_in = parseNum(dialog.boardWidth, 1.0);

    const W = isMetric ? parseFloat((W_in * 25.4).toFixed(1)) : W_in;
    const D = isMetric ? parseFloat((D_in * 25.4).toFixed(1)) : D_in;
    const thickness = isMetric ? parseFloat((thickness_in * 25.4).toFixed(1)) : thickness_in;
    const boardWidth = isMetric ? parseFloat((boardWidth_in * 25.4).toFixed(1)) : boardWidth_in;

    const slatCount = Math.max(1, Math.round(W_in / boardWidth_in));
    const valid = W_in > 0 && D_in > 0 && thickness_in > 0 && boardWidth_in > 0;

    const inputStyle = {
        width: '100%', padding: '5px 8px',
        background: 'var(--bg-color)', color: 'var(--text-main)',
        border: '1px solid var(--border-color)', borderRadius: '6px',
        outline: 'none', fontSize: '0.9rem',
    };

    const labelStyle = {
        fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px',
    };

    const fmt = (v) => v.toFixed(v % 1 === 0 ? 0 : (isMetric ? 1 : 3));
    const unitLabel = isMetric ? 'mm' : '"';

    const handleBuild = () => {
        if (!valid) return;
        if (buildCuttingBoard) buildCuttingBoard(dialog);
        setDialog(null);
    };

    return (
        <div className="app-overlay" style={{
            background: 'rgba(0,0,0,0.6)', zIndex: 10000,
            display: 'flex', justifyContent: 'center', alignItems: 'center',
            position: 'fixed', inset: 0,
        }} onClick={() => setDialog(null)}>
            <div className="glass-panel" style={{
                padding: '24px', width: '440px', borderRadius: '12px',
                display: 'flex', flexDirection: 'column', gap: '16px',
                maxHeight: '90vh', overflowY: 'auto',
            }} onClick={e => e.stopPropagation()}>

                <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '1.2rem' }}>🪵</span> Cutting Board Builder
                </h2>

                {/* Overall Dimensions */}
                <div className="inspector-card" style={{ margin: 0 }}>
                    <h4>Overall Dimensions ({isMetric ? 'mm' : 'in'})</h4>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '8px' }}>
                        <div>
                            <div style={labelStyle}>Total Width (X)</div>
                            <NumericInput step={isMetric ? "10" : "0.5"} min="1" value={W}
                                onChange={val => setDialog(p => ({ ...p, width: isMetric ? val / 25.4 : val }))}
                                style={inputStyle} />
                        </div>
                        <div>
                            <div style={labelStyle}>Length (Z)</div>
                            <NumericInput step={isMetric ? "10" : "0.5"} min="1" value={D}
                                onChange={val => setDialog(p => ({ ...p, depth: isMetric ? val / 25.4 : val }))}
                                style={inputStyle} />
                        </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                        <div>
                            <div style={labelStyle}>Thickness (Y)</div>
                            <NumericInput step={isMetric ? "2" : "0.125"} min="0.125" value={thickness}
                                onChange={val => setDialog(p => ({ ...p, thickness: isMetric ? val / 25.4 : val }))}
                                style={inputStyle} />
                        </div>
                        <div>
                            <div style={labelStyle}>Strip Width</div>
                            <NumericInput step={isMetric ? "2" : "0.125"} min="0.125" value={boardWidth}
                                onChange={val => setDialog(p => ({ ...p, boardWidth: isMetric ? val / 25.4 : val }))}
                                style={inputStyle} />
                        </div>
                    </div>
                </div>

                {/* Material Selection */}
                <div className="inspector-card" style={{ margin: 0 }}>
                    <h4>Wood Species</h4>
                    <div>
                        <div style={labelStyle}>Material</div>
                        <select 
                            value={dialog.material || 'maple'} 
                            onChange={e => setDialog(p => ({ ...p, material: e.target.value }))}
                            style={{ 
                                width: '100%', padding: '5px 8px', 
                                background: 'var(--bg-color)', color: 'var(--text-main)', 
                                border: '1px solid var(--border-color)', borderRadius: '6px', 
                                outline: 'none', fontSize: '0.9rem', cursor: 'pointer'
                            }}
                        >
                            <option value="maple">Maple</option>
                            <option value="cherry">Cherry</option>
                            <option value="walnut">Walnut</option>
                            <option value="oak">Oak</option>
                            <option value="pine">Pine</option>
                        </select>
                    </div>
                </div>

                {/* Summary */}
                <div className="inspector-card" style={{ 
                    margin: 0, 
                    background: valid ? 'rgba(60,200,90,0.06)' : 'rgba(255,59,48,0.06)', 
                    border: valid ? '1px solid rgba(60,200,90,0.2)' : '1px solid rgba(255,59,48,0.3)' 
                }}>
                    <h4 style={{ color: valid ? '#34c759' : '#ff3b30' }}>
                        {valid ? '✓ Construction Summary' : '⚠ Invalid Dimensions'}
                    </h4>
                    {valid ? (
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-main)', lineHeight: 1.6 }}>
                            <div><strong>Number of strips:</strong> {slatCount}</div>
                            <div><strong>Each strip size:</strong> {fmt(boardWidth)}{unitLabel} × {fmt(thickness)}{unitLabel} × {fmt(D)}{unitLabel}</div>
                            <div><strong>Actual built width:</strong> {fmt(slatCount * boardWidth)}{unitLabel}</div>
                        </div>
                    ) : (
                        <div style={{ fontSize: '0.78rem', color: '#ff3b30' }}>
                            Please specify valid dimensions to proceed.
                        </div>
                    )}
                </div>

                {/* Action Buttons */}
                <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                    <button className="nav-btn" style={{ flex: 1, padding: '10px' }}
                        onClick={() => setDialog(null)}>
                        Cancel
                    </button>
                    <button className="primary-btn" style={{
                        flex: 1, padding: '10px',
                        opacity: valid ? 1 : 0.4,
                        cursor: valid ? 'pointer' : 'default',
                    }}
                        disabled={!valid}
                        onClick={handleBuild}>
                        🪵 Build Board
                    </button>
                </div>
            </div>
        </div>
    );
};

export default CuttingBoardBuilderDialog;

