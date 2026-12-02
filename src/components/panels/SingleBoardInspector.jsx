import React, { useEffect } from 'react';
import useStore from '../../store/useStore';
import BoardGeometrySection from './inspector/BoardGeometrySection';
import BoardConstraintsSection from './inspector/BoardConstraintsSection';
import BoardDetailsSection from './inspector/BoardDetailsSection';
import BoardCloneSection from './inspector/BoardCloneSection';
import { PlaneInspector } from './inspector/PlaneInspector';

const SingleBoardInspector = ({ selectedBoard }) => {
    const {
        boards, selectedItemIds,
        setBoards, handleComponentDelete,
        constraintTargetMode, setConstraintTargetMode,
        selectedBoardFace, setSelectedBoardFace,
    } = useStore();

    // Cancel constraint mode if selection no longer includes the source board
    useEffect(() => {
        if (constraintTargetMode?.active && constraintTargetMode.sourceId) {
            const sourceStillSelected = selectedItemIds.includes(constraintTargetMode.sourceId);
            if (!sourceStillSelected) setConstraintTargetMode(null);
        }
    }, [selectedItemIds, constraintTargetMode, setConstraintTargetMode]);

    // Escape key cancels constraint mode or clears face selection
    useEffect(() => {
        const onKey = (e) => {
            if (e.key !== 'Escape') return;
            if (constraintTargetMode?.active) {
                setConstraintTargetMode(null);
            } else if (selectedBoardFace) {
                setSelectedBoardFace(null);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [constraintTargetMode, setConstraintTargetMode, selectedBoardFace, setSelectedBoardFace]);

    // Sticky banner — always rendered when constraint pick mode is active
    const ConstraintBanner = constraintTargetMode?.active ? (
        <div style={{
            padding: '10px 12px', marginBottom: '12px',
            background: 'rgba(188, 138, 95, 0.12)',
            border: '1px dashed var(--accent-color)',
            borderRadius: '8px', textAlign: 'center',
        }}>
            <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--accent-color)', marginBottom: '6px' }}>
                {constraintTargetMode.type === 'Glue'
                    ? `Click a board to glue to…`
                    : constraintTargetMode.step === 1
                        ? `Click a face on the source board…`
                        : `Click a face on the target board…`
                }
            </div>
            <button className="nav-btn"
                style={{ fontSize: '0.72rem', padding: '3px 10px', border: '1px solid var(--accent-color)' }}
                onClick={() => setConstraintTargetMode(null)}>
                Cancel (Esc)
            </button>
        </div>
    ) : null;

    return (
        <>
            {ConstraintBanner}
            <div className="inspector-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Board:</span>
                <input
                    type="text"
                    value={selectedBoard.name || ''}
                    onChange={(e) => {
                        const newName = e.target.value;
                        setBoards(boards.map(b =>
                            b.id === selectedBoard.id ? { ...b, name: newName } : b
                        ));
                    }}
                    style={{ flex: 1, width: '100%', background: 'rgba(128,128,128,0.15)', padding: '6px 12px', borderRadius: '6px', border: '1px solid var(--border-color)', color: 'var(--accent-color)', fontSize: 'inherit', fontWeight: 'inherit', outline: 'none' }}
                />
            </div>

            <BoardGeometrySection selectedBoard={selectedBoard} />
            <BoardConstraintsSection selectedBoard={selectedBoard} />
            <BoardDetailsSection selectedBoard={selectedBoard} />
            <BoardCloneSection selectedBoard={selectedBoard} />

            {/* ── Delete Component ── */}
            <div style={{ marginTop: '16px' }}>
                <button
                    className="nav-btn"
                    style={{ width: '100%', padding: '8px', color: '#ff3b30', border: '1px solid rgba(255, 59, 48, 0.3)', background: 'rgba(255, 59, 48, 0.05)', fontWeight: 'bold', transition: 'background 0.2s' }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(255, 59, 48, 0.15)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'rgba(255, 59, 48, 0.05)'}
                    onClick={handleComponentDelete}
                >
                    Delete Component
                </button>
            </div>
        </>
    );
};

export { PlaneInspector };
export default SingleBoardInspector;
