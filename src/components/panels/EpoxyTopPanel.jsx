import React, { useState, useEffect } from 'react';
import useStore from '../../store/useStore';
import NumericInput from '../NumericInput';

const EpoxyTopPanel = () => {
    const [isExpanded, setIsExpanded] = useState(false);
    const {
        epoxyParams: params,
        setEpoxyParams: setParams,
        setShowEpoxyDialog: setShow,
        setEpoxyPieces: setPieces,
        setEpoxyTracePoints: setTracePoints,
        setEpoxyIsClosed: setIsClosed,
        showToast
    } = useStore();

    const {
        woodLength,
        woodWidth,
        woodThickness,
        tableLength,
        tableWidth,
        epoxyColor,
        woodSpecies,
        imageUrl
    } = params;

    // Preset color list for epoxy (bright backlit colors)
    const epoxyPresets = [
        { name: 'Ocean Blue', hex: '#00d2ff' },
        { name: 'Jade Green', hex: '#00ff87' },
        { name: 'Lava Crimson', hex: '#ff007f' },
        { name: 'Amber Gold', hex: '#ffbe0f' },
        { name: 'Violet Glow', hex: '#bd00ff' }
    ];

    // Helper to generate initial procedural slab boundary
    const generateInitialProceduralSlab = () => {
        const poly = [];
        const segments = 30;
        // Wavy top edge
        for (let i = 0; i <= segments; i++) {
            const x = (i / segments) * woodLength;
            const wY = 0.4 * Math.sin((i / segments) * Math.PI * 4) + 0.15 * Math.cos((i / segments) * Math.PI * 9) + 0.4;
            poly.push([x, Math.max(0, wY)]);
        }
        // Wavy bottom edge
        for (let i = segments; i >= 0; i--) {
            const x = (i / segments) * woodLength;
            const wY = woodWidth - (0.4 * Math.sin((i / segments) * Math.PI * 4.5) + 0.15 * Math.sin((i / segments) * Math.PI * 8) + 0.4);
            poly.push([x, Math.min(woodWidth, wY)]);
        }

        let area = 0;
        let cx = 0;
        let cy = 0;
        const n = poly.length;
        for (let i = 0; i < n; i++) {
            const p1 = poly[i];
            const p2 = poly[(i + 1) % n];
            const factor = p1[0] * p2[1] - p2[0] * p1[1];
            area += factor;
            cx += (p1[0] + p2[0]) * factor;
            cy += (p1[1] + p2[1]) * factor;
        }
        area = area / 2;
        cx = cx / (6 * area);
        cy = cy / (6 * area);

        const initialPiece = {
            id: 'slab-orig-' + Date.now(),
            polygon: poly,
            cx: cx,
            cy: cy,
            x: 0,
            y: 0,
            rotation: 0,
            flippedH: false,
            flippedV: false
        };

        setPieces([initialPiece]);
        setTracePoints(poly);
        setIsClosed(true);
    };

    const handleImageUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                setParams({
                    imageObj: img,
                    imageUrl: event.target.result
                });
                // Clear pieces and tracePoints so they get re-outlined in trace mode
                setPieces([]);
                setTracePoints([]);
                setIsClosed(false);

                // Open the dialog workbench
                setShow(true);
                showToast('Image uploaded! Outline the slab boundary.');
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);
        e.target.value = '';
    };

    // Open workbench with default/procedural wood slab
    const openWorkbench = () => {
        if (!imageUrl) {
            generateInitialProceduralSlab();
        }
        setShow(true);
    };

    return (
        <div className="inspector-card" style={{ background: 'rgba(26, 92, 138, 0.06)', borderColor: 'rgba(26, 92, 138, 0.25)', margin: 0, padding: isExpanded ? '16px' : '10px 16px' }}>
            <h4 
                style={{ 
                    color: '#64b4ff', 
                    margin: 0, 
                    fontSize: '0.95rem', 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    userSelect: 'none'
                }}
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    🧪 Epoxy Table Creator
                </span>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    {isExpanded ? '▲' : '▼'}
                </span>
            </h4>

            {isExpanded && (
                <>
                    <p className="hint" style={{ marginTop: '8px', marginBottom: '14px', fontSize: '0.72rem', lineHeight: '1.4' }}>
                        Specify slab stock dimensions and upload a wood photo to outline, cut, and arrange it inside an epoxy casting mold.
                    </p>

                    {/* Slab Stock Dimensions */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '14px' }}>
                        <div>
                            <label style={{ fontSize: '0.64rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>Slab Length (in)</label>
                            <NumericInput min="12" max="180" step="1" value={woodLength} onChange={val => setParams({ woodLength: val })} style={{ width: '100%', fontSize: '0.8rem' }} />
                        </div>
                        <div>
                            <label style={{ fontSize: '0.64rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>Slab Width (in)</label>
                            <NumericInput min="3" max="60" step="0.5" value={woodWidth} onChange={val => setParams({ woodWidth: val })} style={{ width: '100%', fontSize: '0.8rem' }} />
                        </div>
                        <div>
                            <label style={{ fontSize: '0.64rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>Thickness (in)</label>
                            <NumericInput min="0.5" max="4" step="0.25" value={woodThickness} onChange={val => setParams({ woodThickness: val })} style={{ width: '100%', fontSize: '0.8rem' }} />
                        </div>
                        <div>
                            <label style={{ fontSize: '0.64rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>Wood Species</label>
                            <select value={woodSpecies} onChange={e => setParams({ woodSpecies: e.target.value })} style={{ width: '100%', padding: '5px', background: 'var(--bg-color)', color: 'var(--text-main)', border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '0.8rem', outline: 'none', cursor: 'pointer' }}>
                                <option value="walnut">Walnut</option>
                                <option value="cherry">Cherry</option>
                                <option value="white-oak">White Oak</option>
                                <option value="cedar">Cedar</option>
                            </select>
                        </div>
                    </div>

                    {/* Target Table Dimensions */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '14px', borderTop: '1px solid var(--border-color)', paddingTop: '14px' }}>
                        <div>
                            <label style={{ fontSize: '0.64rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>Table Length (in)</label>
                            <NumericInput min="12" max="180" step="1" value={tableLength} onChange={val => setParams({ tableLength: val })} style={{ width: '100%', fontSize: '0.8rem' }} />
                        </div>
                        <div>
                            <label style={{ fontSize: '0.64rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>Table Width (in)</label>
                            <NumericInput min="12" max="90" step="1" value={tableWidth} onChange={val => setParams({ tableWidth: val })} style={{ width: '100%', fontSize: '0.8rem' }} />
                        </div>
                        <div style={{ gridColumn: 'span 2' }}>
                            <label style={{ fontSize: '0.64rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 'bold', display: 'block', marginBottom: '6px' }}>Epoxy Color Presets</label>
                            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' }}>
                                {epoxyPresets.map(preset => {
                                    const isSelected = epoxyColor === preset.hex;
                                    return (
                                        <button
                                            key={preset.hex}
                                            onClick={() => setParams({ epoxyColor: preset.hex })}
                                            style={{
                                                flex: '1 1 auto',
                                                padding: '5px 8px',
                                                fontSize: '0.68rem',
                                                borderRadius: '20px',
                                                border: isSelected ? '2px solid #fff' : '1px solid rgba(255,255,255,0.15)',
                                                background: preset.hex,
                                                color: '#fff',
                                                textShadow: '0 1px 2px rgba(0,0,0,0.8)',
                                                fontWeight: 'bold',
                                                cursor: 'pointer',
                                                boxShadow: isSelected
                                                    ? `0 0 14px ${preset.hex}, 0 0 4px ${preset.hex}`
                                                    : `0 0 4px ${preset.hex}80`,
                                                transition: 'all 0.2s ease',
                                                transform: isSelected ? 'scale(1.05)' : 'scale(1)',
                                            }}
                                        >
                                            {preset.name}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Photo Upload Area */}
                    <div style={{ padding: '12px', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-color)', borderRadius: '8px', marginBottom: '16px', borderTop: '1px solid var(--border-color)', paddingTop: '14px' }}>
                        <span style={{ fontSize: '0.7rem', fontWeight: 'bold', color: 'var(--text-muted)', display: 'block', marginBottom: '6px', textTransform: 'uppercase' }}>Wood Slab Photo</span>
                        <input
                            type="file"
                            id="epoxy-image-uploader"
                            accept="image/*"
                            onChange={handleImageUpload}
                            style={{ display: 'none' }}
                        />
                        <div style={{ display: 'flex', gap: '6px' }}>
                            <button
                                onClick={() => document.getElementById('epoxy-image-uploader').click()}
                                style={{ flex: 1, padding: '6px 10px', fontSize: '0.75rem', background: 'var(--bg-color)', border: '1px solid var(--border-color)', color: 'var(--text-main)', borderRadius: '6px', cursor: 'pointer', fontWeight: 600 }}
                            >
                                📸 Upload Slab Photo
                            </button>
                            {imageUrl && (
                                <button
                                    onClick={() => {
                                        setParams({ imageUrl: null, imageObj: null });
                                        setPieces([]);
                                        setTracePoints([]);
                                        setIsClosed(false);
                                    }}
                                    style={{ padding: '6px 12px', fontSize: '0.75rem', background: 'rgba(255,59,48,0.1)', border: '1px solid rgba(255,59,48,0.4)', color: '#ff3b30', borderRadius: '6px', cursor: 'pointer' }}
                                >
                                    Reset
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Trigger Button */}
                    <button
                        className="primary-btn"
                        onClick={openWorkbench}
                        style={{
                            width: '100%', padding: '10px 16px', fontSize: '0.85rem', fontWeight: 'bold',
                            background: 'rgba(100, 180, 255, 0.15)', borderColor: 'rgba(100, 180, 255, 0.4)', color: '#64b4ff'
                        }}
                    >
                        🖥️ Open Layout Workbench
                    </button>
                </>
            )}
        </div>
    );
};

export default EpoxyTopPanel;
