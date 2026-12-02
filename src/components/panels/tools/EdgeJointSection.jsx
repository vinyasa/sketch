import React, { useState } from 'react';
import useStore from '../../../store/useStore';

const EdgeJointSection = ({ selectedBoards }) => {
    const applyBulkEdgeJoints = useStore(s => s.applyBulkEdgeJoints);

    const [, setBulkJointType] = useState('rabbet');
    const [bulkSideOverTop, setBulkSideOverTop] = useState(true);

    const boardIds = selectedBoards.map(b => b.id.toString());

    // Count how many joints exist among selection
    let existingJoints = 0;
    let firstJointType = null;

    selectedBoards.forEach(b => {
        if (b.edgeJoints) {
            b.edgeJoints.forEach(j => {
                if (boardIds.includes(j.partnerId)) {
                    existingJoints++;
                    if (!firstJointType) firstJointType = j.type;
                }
            });
        }
    });

    // Since each joint is tracked on both boards, existingJoints is 2x the actual joint count
    const actualJointCount = existingJoints / 2;

    const activeType = actualJointCount > 0 ? (firstJointType || 'rabbet') : 'butt';

    const handleTypeClick = (type) => {
        setBulkJointType(type);
        applyBulkEdgeJoints(boardIds, type, bulkSideOverTop);
    };

    let overBoardName = 'Sides';
    let underBoardName = 'T/B';
    let overBoardId2 = null;
    let underBoardId2 = null;

    if (selectedBoards.length === 2) {
        const [bA, bB] = selectedBoards;
        if (actualJointCount > 0 && bA.edgeJoints) {
            const joint = bA.edgeJoints.find(j => j.partnerId === bB.id.toString());
            if (joint) {
                const overId = joint.overBoardId;
                if (bA.id.toString() === overId) {
                    overBoardName = bA.name; underBoardName = bB.name;
                    overBoardId2 = bA.id.toString(); underBoardId2 = bB.id.toString();
                } else {
                    overBoardName = bB.name; underBoardName = bA.name;
                    overBoardId2 = bB.id.toString(); underBoardId2 = bA.id.toString();
                }
            }
        } else {
            // Guess based on geometric extension
            const thinB = bB.size.indexOf(Math.min(...bB.size));
            const A_bounds_in_B = [bA.position[thinB] - bA.size[thinB] / 2, bA.position[thinB] + bA.size[thinB] / 2];
            const B_pos_in_B = bB.position[thinB];

            if (B_pos_in_B >= A_bounds_in_B[0] - 0.1 && B_pos_in_B <= A_bounds_in_B[1] + 0.1) {
                overBoardName = bA.name; underBoardName = bB.name;
                overBoardId2 = bA.id.toString(); underBoardId2 = bB.id.toString();
            } else {
                overBoardName = bB.name; underBoardName = bA.name;
                overBoardId2 = bB.id.toString(); underBoardId2 = bA.id.toString();
            }
        }
    }

    const handleFlip = () => {
        if (selectedBoards.length === 2) {
            const [bA, bB] = selectedBoards;
            const currentOverId = overBoardId2 || bA.id.toString();
            const currentUnderId = underBoardId2 || (currentOverId === bA.id.toString() ? bB.id.toString() : bA.id.toString());

            const { removeEdgeJoint, applyEdgeJoint } = useStore.getState();
            removeEdgeJoint(bA.id.toString(), bB.id.toString(), true, true);
            setTimeout(() => {
                applyEdgeJoint(currentUnderId, currentOverId, activeType, false, false, true);
            }, 10);
        } else {
            const newSideOverTop = !bulkSideOverTop;
            setBulkSideOverTop(newSideOverTop);
            applyBulkEdgeJoints(boardIds, activeType, newSideOverTop);
        }
    };

    let isBoxSelection = false;
    let topBottomBoard = null;
    let sideBoards = [];
    if (selectedBoards.length === 5) {
        const thinAxes = selectedBoards.map(b => b.size.indexOf(Math.min(...b.size)));
        const yCount = thinAxes.filter(a => a === 1).length;
        const xzCount = thinAxes.filter(a => a === 0 || a === 2).length;
        if (yCount === 1 && xzCount === 4) {
            isBoxSelection = true;
            topBottomBoard = selectedBoards[thinAxes.indexOf(1)];
            sideBoards = selectedBoards.filter(b => b.id !== topBottomBoard.id);
        }
    }

    const handleBoxPanelClick = (type) => {
        if (isBoxSelection) {
            const { applyBoxPanelJoint } = useStore.getState();
            if (applyBoxPanelJoint) {
                applyBoxPanelJoint(topBottomBoard.id.toString(), sideBoards.map(b => b.id.toString()), type);
            }
        }
    };

    return (
        <div className="inspector-card" style={{
            background: 'rgba(100, 180, 255, 0.06)',
            borderColor: 'rgba(100, 180, 255, 0.3)',
        }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#64b4ff' }}>
                    🔗 Edge Joints {selectedBoards.length > 2 && `(${selectedBoards.length} boards)`}
                </div>
                {actualJointCount > 0 && (
                    <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                        {actualJointCount} active joint{actualJointCount > 1 ? 's' : ''}
                    </div>
                )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {/* Row 1: Type Selection */}
                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                    {[
                        { id: 'butt', label: 'Butt' },
                        { id: 'single-rabbet', label: 'Single Rabbet' },
                        { id: 'rabbet', label: 'Dual Rabbet' },
                        { id: 'miter', label: 'Miter / Bevel' },
                    ].map(({ id, label }) => (
                        <button
                            key={id}
                            onClick={() => handleTypeClick(id)}
                            style={{
                                flex: '1 1 calc(50% - 4px)', padding: '6px', fontSize: '0.72rem', fontWeight: 600,
                                background: activeType === id ? 'rgba(100, 180, 255, 0.2)' : 'rgba(100, 180, 255, 0.05)',
                                border: `1px solid rgba(100, 180, 255, ${activeType === id ? '0.6' : '0.2'})`,
                                borderRadius: '6px', color: activeType === id ? '#64b4ff' : 'var(--text-muted)',
                                cursor: 'pointer', transition: 'all 0.15s', whiteSpace: 'nowrap',
                            }}
                        >{label}</button>
                    ))}
                </div>

                {isBoxSelection ? (
                    <>
                        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64b4ff', marginTop: '4px' }}>Panel Inset Options</div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            {[
                                { id: 'sit-on', label: 'Sit On (Butt)' },
                                { id: 'rabbeted-inset', label: 'Rabbeted Inset' },
                                { id: 'full-inset', label: 'Full Inset' },
                            ].map(({ id, label }) => (
                                <button
                                    key={id}
                                    onClick={() => handleBoxPanelClick(id)}
                                    style={{
                                        width: '100%', padding: '7px', fontSize: '0.75rem', fontWeight: 600,
                                        background: 'rgba(100, 180, 255, 0.12)', border: '1px solid rgba(100, 180, 255, 0.4)',
                                        borderRadius: '6px', color: '#64b4ff', cursor: 'pointer', transition: 'all 0.15s',
                                    }}
                                >{label}</button>
                            ))}
                        </div>
                    </>
                ) : (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(0,0,0,0.1)', padding: '6px 10px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-main)', fontWeight: 500 }}>
                            {selectedBoards.length === 2 ? `${overBoardName} over ${underBoardName}` : (bulkSideOverTop ? 'Sides over T/B' : 'T/B over Sides')}
                        </div>
                        <button
                            onClick={handleFlip}
                            style={{
                                padding: '4px 10px', fontSize: '0.72rem', fontWeight: 600,
                                background: 'rgba(100, 180, 255, 0.12)', border: '1px solid rgba(100, 180, 255, 0.4)',
                                borderRadius: '4px', color: '#64b4ff', cursor: 'pointer', transition: 'all 0.15s',
                            }}
                        >⇄ Flip</button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default EdgeJointSection;
