import React from 'react';
import useStore from '../../../store/useStore';

const CuttingToolSection = ({ targetBoardIds, referenceBoard }) => {
    const ripCutActive = useStore(s => s.ripCutActive);
    const setRipCutActive = useStore(s => s.setRipCutActive);
    const ripCutParams = useStore(s => s.ripCutParams);
    const setRipCutParams = useStore(s => s.setRipCutParams);
    const ripCutBoard = useStore(s => s.ripCutBoard);
    const units = useStore(s => s.units);

    const isXLonger = referenceBoard.size[0] >= referenceBoard.size[2];
    const ripAxis = isXLonger ? 'z' : 'x';
    const crossAxis = isXLonger ? 'x' : 'z';
    const activeCutAxis = ripCutParams.cutAxis || 'x';
    const isZCut = activeCutAxis === 'z';
    const fenceSpan = isZCut ? referenceBoard.size[2] : referenceBoard.size[0];

    const switchCutAxis = (nextAxis) => {
        const nextSpan = nextAxis === 'z' ? referenceBoard.size[2] : referenceBoard.size[0];
        setRipCutParams({ cutAxis: nextAxis, ripX: nextSpan / 2 });
    };

    return (
        <div className="inspector-card" style={{
            background: 'rgba(255, 59, 48, 0.04)',
            borderColor: 'rgba(255, 59, 48, 0.25)',
            marginBottom: '12px',
        }}>
            <h4 style={{ color: '#ff453a', margin: '0 0 6px 0', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                🪚 Cutting Tool
            </h4>
            <p className="hint" style={{ marginTop: '2px', marginBottom: '8px', fontSize: '0.66rem' }}>
                Cut selected boards or assemblies into two pieces at a specified bevel angle, reference position, and kerf alignment.
            </p>

            {!ripCutActive ? (
                <button
                    className="primary-btn"
                    style={{
                        width: '100%', padding: '6px 12px', fontSize: '0.75rem', fontWeight: 'bold',
                        background: 'rgba(255, 59, 48, 0.15)', borderColor: 'rgba(255, 59, 48, 0.35)', color: '#ff453a'
                    }}
                    onClick={() => {
                        const defaultCutAxis = referenceBoard.size[0] >= referenceBoard.size[2] ? 'z' : 'x';
                        const axisSpan = defaultCutAxis === 'z' ? referenceBoard.size[2] : referenceBoard.size[0];
                        setRipCutParams({
                            cutAxis: defaultCutAxis,
                            ripX: axisSpan / 2,
                            ripY: referenceBoard.size[1] / 2,
                            angle: 0.0,
                            kerf: 0.125,
                            kerfSide: 'left'
                        });
                        setRipCutActive(true);
                    }}
                >
                    Start Cut
                </button>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '10px' }}>
                    {/* Cut Direction Toggle */}
                    <div>
                        <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: '4px' }}>CUT DIRECTION</div>
                        <div style={{ display: 'flex', gap: '4px' }}>
                            <button
                                onClick={() => switchCutAxis(ripAxis)}
                                style={{
                                    flex: 1, padding: '5px', fontSize: '0.72rem', fontWeight: 'bold',
                                    background: activeCutAxis === ripAxis ? 'rgba(255, 59, 48, 0.15)' : 'var(--bg-color)',
                                    border: `1px solid ${activeCutAxis === ripAxis ? '#ff453a' : 'var(--border-color)'}`,
                                    borderRadius: '6px', color: activeCutAxis === ripAxis ? '#ff453a' : 'var(--text-muted)',
                                    cursor: 'pointer'
                                }}
                            >
                                Rip Cut (Along {isXLonger ? 'X' : 'Z'})
                            </button>
                            <button
                                onClick={() => switchCutAxis(crossAxis)}
                                style={{
                                    flex: 1, padding: '5px', fontSize: '0.72rem', fontWeight: 'bold',
                                    background: activeCutAxis === crossAxis ? 'rgba(255, 59, 48, 0.15)' : 'var(--bg-color)',
                                    border: `1px solid ${activeCutAxis === crossAxis ? '#ff453a' : 'var(--border-color)'}`,
                                    borderRadius: '6px', color: activeCutAxis === crossAxis ? '#ff453a' : 'var(--text-muted)',
                                    cursor: 'pointer'
                                }}
                            >
                                Cross Cut (Across {isXLonger ? 'X' : 'Z'})
                            </button>
                        </div>
                    </div>

                    {/* Fence Distance Slider */}
                    <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: '4px' }}>
                            <span>FENCE DISTANCE ({isZCut ? 'Z' : 'X'})</span>
                            <span>
                                {units === 'metric'
                                    ? `${(ripCutParams.ripX * 25.4).toFixed(1)} mm`
                                    : `${ripCutParams.ripX.toFixed(3)}"`}
                            </span>
                        </div>
                        <input
                            type="range"
                            min="0"
                            max={units === 'metric' ? fenceSpan * 25.4 : fenceSpan}
                            step={units === 'metric' ? 0.5 : 0.03125}
                            value={units === 'metric' ? ripCutParams.ripX * 25.4 : ripCutParams.ripX}
                            onChange={(e) => {
                                const v = parseFloat(e.target.value);
                                setRipCutParams({ ripX: units === 'metric' ? v / 25.4 : v });
                            }}
                            style={{ width: '100%', accentColor: '#ff453a' }}
                        />
                    </div>

                    {/* Rip Y Slider */}
                    <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: '4px' }}>
                            <span>BLADE HEIGHT (Y)</span>
                            <span>
                                {units === 'metric'
                                    ? `${(ripCutParams.ripY * 25.4).toFixed(1)} mm`
                                    : `${ripCutParams.ripY.toFixed(3)}"`}
                            </span>
                        </div>
                        <input
                            type="range"
                            min="0"
                            max={units === 'metric' ? referenceBoard.size[1] * 25.4 : referenceBoard.size[1]}
                            step={units === 'metric' ? 0.5 : 0.03125}
                            value={units === 'metric' ? ripCutParams.ripY * 25.4 : ripCutParams.ripY}
                            onChange={(e) => {
                                const v = parseFloat(e.target.value);
                                setRipCutParams({ ripY: units === 'metric' ? v / 25.4 : v });
                            }}
                            style={{ width: '100%', accentColor: '#ff453a' }}
                        />
                    </div>

                    {/* Angle Slider */}
                    <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: '4px' }}>
                            <span>BEVEL ANGLE</span>
                            <span>{ripCutParams.angle}°</span>
                        </div>
                        <input
                            type="range"
                            min="-60"
                            max="60"
                            step="1"
                            value={ripCutParams.angle}
                            onChange={(e) => setRipCutParams({ angle: parseInt(e.target.value) })}
                            style={{ width: '100%', accentColor: '#ff453a' }}
                        />
                    </div>

                    {/* Kerf Slider */}
                    <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: '4px' }}>
                            <span>BLADE KERF</span>
                            <span>
                                {units === 'metric'
                                    ? `${(ripCutParams.kerf * 25.4).toFixed(2)} mm`
                                    : `${ripCutParams.kerf.toFixed(3)}"`}
                            </span>
                        </div>
                        <input
                            type="range"
                            min={units === 'metric' ? 0.25 : 0.01}
                            max={units === 'metric' ? 12.7 : 0.5}
                            step={units === 'metric' ? 0.25 : 0.005}
                            value={units === 'metric' ? ripCutParams.kerf * 25.4 : ripCutParams.kerf}
                            onChange={(e) => {
                                const v = parseFloat(e.target.value);
                                setRipCutParams({ kerf: units === 'metric' ? v / 25.4 : v });
                            }}
                            style={{ width: '100%', accentColor: '#ff453a' }}
                        />
                    </div>

                    {/* Kerf Side Alignment Segmented Control */}
                    <div>
                        <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: '6px' }}>BLADE ALIGNMENT (KERF SIDE)</div>
                        <div style={{ display: 'flex', gap: '6px' }}>
                            <button
                                type="button"
                                onClick={() => setRipCutParams({ kerfSide: 'left' })}
                                style={{
                                    flex: 1, padding: '5px 8px', fontSize: '0.7rem', fontWeight: 'bold',
                                    background: ripCutParams.kerfSide === 'left' ? 'rgba(255, 59, 48, 0.15)' : 'var(--bg-color)',
                                    border: `1px solid ${ripCutParams.kerfSide === 'left' ? '#ff453a' : 'var(--border-color)'}`,
                                    borderRadius: '6px', color: ripCutParams.kerfSide === 'left' ? '#ff453a' : 'var(--text-muted)',
                                    cursor: 'pointer', transition: 'all 0.15s'
                                }}
                            >
                                {isZCut ? 'Back (Z-)' : 'Left (X-)'}
                            </button>
                            <button
                                type="button"
                                onClick={() => setRipCutParams({ kerfSide: 'centered' })}
                                style={{
                                    flex: 1, padding: '5px 8px', fontSize: '0.7rem', fontWeight: 'bold',
                                    background: ripCutParams.kerfSide === 'centered' ? 'rgba(255, 59, 48, 0.15)' : 'var(--bg-color)',
                                    border: `1px solid ${ripCutParams.kerfSide === 'centered' ? '#ff453a' : 'var(--border-color)'}`,
                                    borderRadius: '6px', color: ripCutParams.kerfSide === 'centered' ? '#ff453a' : 'var(--text-muted)',
                                    cursor: 'pointer', transition: 'all 0.15s'
                                }}
                            >
                                Centered
                            </button>
                            <button
                                type="button"
                                onClick={() => setRipCutParams({ kerfSide: 'right' })}
                                style={{
                                    flex: 1, padding: '5px 8px', fontSize: '0.7rem', fontWeight: 'bold',
                                    background: ripCutParams.kerfSide === 'right' ? 'rgba(255, 59, 48, 0.15)' : 'var(--bg-color)',
                                    border: `1px solid ${ripCutParams.kerfSide === 'right' ? '#ff453a' : 'var(--border-color)'}`,
                                    borderRadius: '6px', color: ripCutParams.kerfSide === 'right' ? '#ff453a' : 'var(--text-muted)',
                                    cursor: 'pointer', transition: 'all 0.15s'
                                }}
                            >
                                {isZCut ? 'Front (Z+)' : 'Right (X+)'}
                            </button>
                        </div>
                    </div>

                    {/* Execution buttons */}
                    <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                        <button
                            className="primary-btn"
                            style={{
                                flex: 1, padding: '6px 12px', fontSize: '0.75rem', fontWeight: 'bold',
                                background: 'rgba(255, 59, 48, 0.15)', borderColor: 'rgba(255, 59, 48, 0.35)', color: '#ff453a'
                            }}
                            onClick={() => ripCutBoard(targetBoardIds, ripCutParams.ripX, ripCutParams.ripY, ripCutParams.angle, ripCutParams.kerf, ripCutParams.kerfSide, activeCutAxis)}
                        >
                            Execute Cut
                        </button>
                        <button
                            className="nav-btn"
                            style={{ padding: '6px 12px', fontSize: '0.75rem' }}
                            onClick={() => setRipCutActive(false)}
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CuttingToolSection;
