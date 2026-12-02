import React, { useState, useEffect, useMemo } from 'react';
import useStore from '../../../store/useStore';
import NumericInput from '../../NumericInput';

const SmartEdgeProfilerSection = ({ targetBoardIds }) => {
    const boards = useStore(s => s.boards);
    const applyAssemblyProfile = useStore(s => s.applyAssemblyProfile);
    const clearAssemblyProfile = useStore(s => s.clearAssemblyProfile);

    const [profileType, setProfileType] = useState('roundover');
    const [faceDirection, setFaceDirection] = useState('top');
    const [radius, setRadius] = useState(0.25);
    const [width, setWidth] = useState(0.25);
    const [rabbetWidth, setRabbetWidth] = useState(0.75);
    const [rabbetDepth, setRabbetDepth] = useState(0.375);

    const selectedBoardsForProfile = useMemo(() => {
        return boards.filter(b => targetBoardIds.includes(b.id.toString()));
    }, [boards, targetBoardIds]);

    const defaultMaterialThickness = useMemo(() => {
        const ref = selectedBoardsForProfile[0];
        if (!ref || !Array.isArray(ref.size) || ref.size.length !== 3) return 0.75;
        const t = Math.min(...ref.size);
        return t > 0 ? parseFloat(t.toFixed(4)) : 0.75;
    }, [selectedBoardsForProfile]);

    let hasExistingProfile = false;
    let existingVal = 0.25;
    let existingDepth = defaultMaterialThickness / 2;
    let existingType = 'roundover';

    for (const b of selectedBoardsForProfile) {
        const found = b.operations?.find(op => op.source === 'assembly-profile' && op.meta?.faceDirection === faceDirection);
        if (found) {
            hasExistingProfile = true;
            existingVal = found.profile === 'roundover' ? found.radius : found.width;
            existingDepth = found.depth ?? (defaultMaterialThickness / 2);
            existingType = found.profile;
            break;
        }
    }

    useEffect(() => {
        if (hasExistingProfile) {
            setProfileType(existingType);
            if (existingType === 'roundover') setRadius(existingVal);
            else if (existingType === 'rabbet') {
                setRabbetWidth(existingVal);
                setRabbetDepth(existingDepth);
            } else {
                setWidth(existingVal);
            }
        }
    }, [faceDirection, hasExistingProfile, existingVal, existingDepth, existingType]);

    useEffect(() => {
        if (!hasExistingProfile && profileType === 'rabbet') {
            setRabbetWidth(defaultMaterialThickness);
            setRabbetDepth(parseFloat((defaultMaterialThickness / 2).toFixed(4)));
        }
    }, [profileType, hasExistingProfile, defaultMaterialThickness]);

    const handleApplyAssemblyProfile = () => {
        const params =
            profileType === 'roundover'
                ? { radius }
                : profileType === 'rabbet'
                    ? { width: rabbetWidth, depth: rabbetDepth }
                    : { width };
        applyAssemblyProfile(targetBoardIds, faceDirection, profileType, params);
    };

    const handleClearAssemblyProfile = () => {
        clearAssemblyProfile(targetBoardIds, faceDirection);
    };

    return (
        <div className="inspector-card" style={{
            background: 'rgba(188, 138, 95, 0.06)',
            borderColor: 'rgba(188, 138, 95, 0.3)',
            marginBottom: '12px',
        }}>
            <h4 style={{ color: 'var(--accent-color)', margin: '0 0 6px 0', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                ⌸ Smart Edge Profiler
            </h4>
            <p className="hint" style={{ marginTop: '2px', marginBottom: '8px', fontSize: '0.66rem' }}>
                Applies a non-destructive profile around the outer perimeter edges of the selection.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', gap: '6px' }}>
                    <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '0.64rem', color: 'var(--text-muted)', marginBottom: '3px', fontWeight: 'bold', textTransform: 'uppercase' }}>Profile</div>
                        <select
                            value={profileType}
                            onChange={e => setProfileType(e.target.value)}
                            style={{
                                width: '100%', padding: '4px 6px', background: 'var(--bg-color)', color: 'var(--text-main)',
                                border: '1px solid var(--border-color)', borderRadius: '6px', outline: 'none', fontSize: '0.75rem', cursor: 'pointer'
                            }}
                        >
                            <option value="roundover">Roundover</option>
                            <option value="chamfer">Chamfer</option>
                            <option value="rabbet">Rabbet</option>
                        </select>
                    </div>

                    <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '0.64rem', color: 'var(--text-muted)', marginBottom: '3px', fontWeight: 'bold', textTransform: 'uppercase' }}>Target Face</div>
                        <select
                            value={faceDirection}
                            onChange={e => setFaceDirection(e.target.value)}
                            style={{
                                width: '100%', padding: '4px 6px', background: 'var(--bg-color)', color: 'var(--text-main)',
                                border: '1px solid var(--border-color)', borderRadius: '6px', outline: 'none', fontSize: '0.75rem', cursor: 'pointer'
                            }}
                        >
                            <option value="top">Top Face (Y+)</option>
                            <option value="bottom">Bottom Face (Y-)</option>
                            <option value="front">Front Face (Z+)</option>
                            <option value="back">Back Face (Z-)</option>
                            <option value="left">Left Face (X-)</option>
                            <option value="right">Right Face (X+)</option>
                        </select>
                    </div>
                </div>

                {profileType === 'rabbet' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.64rem', color: 'var(--text-muted)', marginBottom: '3px', fontWeight: 'bold', textTransform: 'uppercase' }}>
                                <span>Rabbet Width (in)</span>
                                <NumericInput
                                    min="0.0625" step="0.0625"
                                    value={parseFloat((rabbetWidth ?? defaultMaterialThickness).toFixed(4))}
                                    onChange={val => setRabbetWidth(Math.max(0.01, val))}
                                    style={{ width: '64px', padding: '2px 5px', background: 'var(--bg-color)', color: 'var(--text-main)', border: '1px solid var(--border-color)', borderRadius: '4px', fontSize: '0.72rem' }}
                                />
                            </div>
                            <input
                                type="range" min="0.0625" max={Math.max(2, defaultMaterialThickness * 2)} step="0.0625"
                                value={rabbetWidth}
                                onChange={e => setRabbetWidth(parseFloat(e.target.value))}
                                style={{ width: '100%', accentColor: 'var(--accent-color)', height: '4px', cursor: 'pointer', outline: 'none' }}
                            />
                        </div>
                        <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.64rem', color: 'var(--text-muted)', marginBottom: '3px', fontWeight: 'bold', textTransform: 'uppercase' }}>
                                <span>Rabbet Depth (in)</span>
                                <NumericInput
                                    min="0.0625" step="0.0625"
                                    value={parseFloat((rabbetDepth ?? (defaultMaterialThickness / 2)).toFixed(4))}
                                    onChange={val => setRabbetDepth(Math.max(0.01, val))}
                                    style={{ width: '64px', padding: '2px 5px', background: 'var(--bg-color)', color: 'var(--text-main)', border: '1px solid var(--border-color)', borderRadius: '4px', fontSize: '0.72rem' }}
                                />
                            </div>
                            <input
                                type="range" min="0.0625" max={Math.max(1.5, defaultMaterialThickness)} step="0.0625"
                                value={rabbetDepth}
                                onChange={e => setRabbetDepth(parseFloat(e.target.value))}
                                style={{ width: '100%', accentColor: 'var(--accent-color)', height: '4px', cursor: 'pointer', outline: 'none' }}
                            />
                        </div>
                    </div>
                ) : (
                    <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.64rem', color: 'var(--text-muted)', marginBottom: '3px', fontWeight: 'bold', textTransform: 'uppercase' }}>
                            <span>{profileType === 'roundover' ? 'Roundover Radius' : 'Chamfer Width'}</span>
                            <span style={{ color: 'var(--text-main)' }}>{profileType === 'roundover' ? radius : width}”</span>
                        </div>
                        <input
                            type="range" min="0.0625" max="1.5" step="0.0625"
                            value={profileType === 'roundover' ? radius : width}
                            onChange={e => {
                                const val = parseFloat(e.target.value);
                                if (profileType === 'roundover') setRadius(val);
                                else setWidth(val);
                            }}
                            style={{ width: '100%', accentColor: 'var(--accent-color)', height: '4px', cursor: 'pointer', outline: 'none' }}
                        />
                    </div>
                )}

                <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
                    <button
                        className="primary-btn"
                        style={{ flex: 1, padding: '5px 10px', fontSize: '0.72rem', fontWeight: 'bold' }}
                        onClick={handleApplyAssemblyProfile}
                    >
                        {hasExistingProfile ? 'Update Profile' : 'Apply Perimeter Profile'}
                    </button>
                    {hasExistingProfile && (
                        <button
                            className="nav-btn"
                            style={{ padding: '5px 10px', fontSize: '0.72rem', color: '#ff3b30', borderColor: 'rgba(255, 59, 48, 0.3)', background: 'rgba(255, 59, 48, 0.05)', cursor: 'pointer' }}
                            onClick={handleClearAssemblyProfile}
                        >
                            Remove
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SmartEdgeProfilerSection;
