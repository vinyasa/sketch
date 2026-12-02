import React, { useMemo } from 'react';
import useStore from '../../store/useStore';
import { collectChildBoards } from '../../utils/sceneGraph';
import EpoxyTopPanel from './EpoxyTopPanel';
import SmartEdgeProfilerSection from './tools/SmartEdgeProfilerSection';
import CuttingToolSection from './tools/CuttingToolSection';
import DefinePlaneSection from './tools/DefinePlaneSection';
import EdgeJointSection from './tools/EdgeJointSection';
import BooleanSubtractSection from './tools/BooleanSubtractSection';
import ModifierEditorSection from './tools/ModifierEditorSection';

const bbOf = (b) => [0, 1, 2].map(i => ({
    min: b.position[i] - b.size[i] / 2,
    max: b.position[i] + b.size[i] / 2,
}));

const ToolsPanel = () => {
    const boards = useStore(s => s.boards);
    const selectedItemIds = useStore(s => s.selectedItemIds);
    const groups = useStore(s => s.groups);
    const editingToolOpId = useStore(s => s.editingToolOpId);

    const hasSelectedPlane = useMemo(
        () => selectedItemIds.length === 1 && boards.some(b => b.id.toString() === selectedItemIds[0] && b.shape === 'plane'),
        [selectedItemIds, boards]
    );

    // Collect all board IDs from selectedItemIds (including children of selected groups)
    const targetBoardIds = useMemo(() => {
        const ids = [];
        (selectedItemIds || []).forEach(id => {
            if (groups?.[id]) {
                ids.push(...collectChildBoards(id, boards, groups).filter(b => b.shape !== 'plane').map(b => b.id.toString()));
            } else if (boards.some(b => b.id.toString() === id && b.shape !== 'plane')) {
                ids.push(id.toString());
            }
        });
        return Array.from(new Set(ids));
    }, [selectedItemIds, boards, groups]);

    const selectedBoard = selectedItemIds.length === 1 && boards.find(b => b.id.toString() === selectedItemIds[0]);
    const referenceBoard = targetBoardIds.length >= 1 && boards.find(b => b.id.toString() === targetBoardIds[0]);

    // Multi-board selection for joint tools
    const selectedBoards = selectedItemIds.length >= 2
        ? selectedItemIds.map(id => boards.find(b => b.id.toString() === id)).filter(Boolean)
        : [];

    const canShowEdgeJoint = selectedBoards.length >= 2 && selectedBoards.every((b1, i1) =>
        selectedBoards.every((b2, i2) => {
            if (i1 >= i2) return true;
            const b1b = bbOf(b1), b2b = bbOf(b2);
            return [0, 1, 2].every(i => Math.min(b1b[i].max, b2b[i].max) - Math.max(b1b[i].min, b2b[i].min) > -0.05);
        })
    );

    const isEditingOp = Boolean(selectedBoard && editingToolOpId);

    return (
        <div>
            {!isEditingOp && targetBoardIds.length >= 1 && (
                <SmartEdgeProfilerSection targetBoardIds={targetBoardIds} />
            )}

            {!isEditingOp && targetBoardIds.length >= 1 && !hasSelectedPlane && referenceBoard && (
                <CuttingToolSection targetBoardIds={targetBoardIds} referenceBoard={referenceBoard} />
            )}

            {!isEditingOp && targetBoardIds.length >= 1 && !hasSelectedPlane && (
                <DefinePlaneSection targetBoardIds={targetBoardIds} />
            )}

            {canShowEdgeJoint && (
                <EdgeJointSection selectedBoards={selectedBoards} />
            )}

            <BooleanSubtractSection />

            {selectedBoard && selectedBoard.shape !== 'plane' ? (
                <ModifierEditorSection selectedBoard={selectedBoard} />
            ) : !hasSelectedPlane && !canShowEdgeJoint && (
                <EpoxyTopPanel />
            )}
        </div>
    );
};

export default ToolsPanel;
