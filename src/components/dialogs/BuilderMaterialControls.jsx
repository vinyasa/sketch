import React from 'react';
import { WOOD_CATALOGUE, normalizeMaterial } from '../../utils/materialCatalogue';

/**
 * Reusable Material (wood species) and Type (Solid / Plywood) controls
 * for builder dialogs.
 */
const BuilderMaterialControls = ({
    material,
    onMaterialChange,
    lumberType,
    onLumberTypeChange,
    showLumberType = true,
    typeLabel = 'Type',
}) => {
    const norm = normalizeMaterial(material || 'pine');
    const selectedWoodId = norm.type === 'wood' && WOOD_CATALOGUE[norm.id] ? norm.id : 'pine';

    const selectStyle = {
        width: '100%',
        padding: '5px 8px',
        background: 'var(--bg-color)',
        color: 'var(--text-main)',
        border: '1px solid var(--border-color)',
        borderRadius: '6px',
        outline: 'none',
        fontSize: '0.88rem',
        cursor: 'pointer',
    };

    const labelStyle = {
        fontSize: '0.72rem',
        color: 'var(--text-muted)',
        marginBottom: '4px',
        fontWeight: 600,
    };

    const segBtnStyle = (active) => ({
        flex: 1,
        padding: '5px 0',
        fontSize: '0.78rem',
        fontWeight: active ? 700 : 500,
        borderRadius: '4px',
        border: 'none',
        cursor: 'pointer',
        background: active ? 'var(--accent-color)' : 'transparent',
        color: active ? 'white' : 'var(--text-muted)',
        transition: 'all 0.15s',
    });

    return (
        <div className="inspector-card" style={{ margin: 0 }}>
            <h4>Material &amp; Type</h4>
            <div style={{ display: 'grid', gridTemplateColumns: showLumberType ? '1fr 1fr' : '1fr', gap: '10px', alignItems: 'end' }}>
                <div>
                    <div style={labelStyle}>Material</div>
                    <select
                        value={selectedWoodId}
                        onChange={(e) => onMaterialChange(e.target.value)}
                        style={selectStyle}
                    >
                        {Object.entries(WOOD_CATALOGUE).map(([id, spec]) => (
                            <option key={id} value={id}>{spec.label}</option>
                        ))}
                    </select>
                </div>
                {showLumberType && (
                    <div>
                        <div style={labelStyle}>{typeLabel}</div>
                        <div style={{
                            display: 'flex',
                            gap: '4px',
                            background: 'rgba(0,0,0,0.2)',
                            padding: '2px',
                            borderRadius: '6px',
                            border: '1px solid var(--border-color)',
                        }}>
                            <button
                                type="button"
                                className="nav-btn"
                                style={segBtnStyle(lumberType !== 'plywood')}
                                onClick={() => onLumberTypeChange('solid')}
                            >
                                Solid
                            </button>
                            <button
                                type="button"
                                className="nav-btn"
                                style={segBtnStyle(lumberType === 'plywood')}
                                onClick={() => onLumberTypeChange('plywood')}
                            >
                                Plywood
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default BuilderMaterialControls;

