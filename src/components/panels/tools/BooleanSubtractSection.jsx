import React from 'react';
import * as THREE from 'three';
import { OBB } from 'three/addons/math/OBB.js';
import useStore from '../../../store/useStore';
import { collectChildBoards } from '../../../utils/sceneGraph';

const getItemChildBoards = (itemId, targetBoards, targetGroups) => {
    if (!itemId) return [];
    if (targetGroups?.[itemId]) {
        return collectChildBoards(itemId, targetBoards, targetGroups);
    }
    const b = targetBoards.find(x => x.id.toString() === itemId.toString());
    return b ? [b] : [];
};

const isDescendant = (childId, parentId, boards, groups) => {
    if (!childId || !parentId) return false;
    if (childId.toString() === parentId.toString()) return true;
    let pid = groups[childId]?.parentId || boards.find(b => b.id.toString() === childId.toString())?.parentId;
    while (pid) {
        if (pid.toString() === parentId.toString()) return true;
        pid = groups[pid]?.parentId;
    }
    return false;
};

const BooleanSubtractSection = () => {
    const boards = useStore(s => s.boards);
    const groups = useStore(s => s.groups);
    const selectedItemIds = useStore(s => s.selectedItemIds);
    const applySubtraction = useStore(s => s.applySubtraction);

    if (selectedItemIds.length !== 2) return null;

    const item1 = selectedItemIds[0];
    const item2 = selectedItemIds[1];

    const b1Direct = boards.find(b => b.id.toString() === item1.toString());
    const b2Direct = boards.find(b => b.id.toString() === item2.toString());
    const isMiterJoint = Boolean(
        b1Direct && b2Direct && b1Direct.edgeJoints?.some(j => j.partnerId === b2Direct.id.toString() && j.type === 'miter')
    );
    if (isMiterJoint) return null;

    if (isDescendant(item1, item2, boards, groups) || isDescendant(item2, item1, boards, groups)) return null;

    const boards1 = getItemChildBoards(item1, boards, groups);
    const boards2 = getItemChildBoards(item2, boards, groups);
    if (boards1.length === 0 || boards2.length === 0) return null;

    let overlaps = false;
    try {
        const getOBB = (b) => {
            const rot = b.orientation || b.rotation || [0, 0, 0];
            const euler = new THREE.Euler(rot[0], rot[1], rot[2], 'YXZ');
            const quaternion = new THREE.Quaternion().setFromEuler(euler);
            const position = new THREE.Vector3(...b.position);

            let matrix = new THREE.Matrix4();
            if (b.pivot) {
                const pivotPos = new THREE.Vector3(...b.pivot);
                const rotationMatrix = new THREE.Matrix4().makeRotationFromQuaternion(quaternion);
                const invPivotMatrix = new THREE.Matrix4().makeTranslation(-pivotPos.x, -pivotPos.y, -pivotPos.z);
                const translationMatrix = new THREE.Matrix4().makeTranslation(position.x, position.y, position.z);
                matrix.multiply(translationMatrix).multiply(rotationMatrix).multiply(invPivotMatrix);
            } else {
                matrix.compose(position, quaternion, new THREE.Vector3(1, 1, 1));
            }

            const obb = new OBB();
            const epsilon = 0.05; // Shrink slightly to avoid false positive on flush
            obb.halfSize.set(
                Math.max(0, b.size[0] / 2 - epsilon),
                Math.max(0, b.size[1] / 2 - epsilon),
                Math.max(0, b.size[2] / 2 - epsilon)
            );
            obb.applyMatrix4(matrix);
            return obb;
        };

        overlaps = boards1.some(b1 => {
            const obb1 = getOBB(b1);
            return boards2.some(b2 => {
                const obb2 = getOBB(b2);
                return obb1.intersectsOBB(obb2);
            });
        });
    } catch {
        overlaps = false;
    }

    if (!overlaps) return null;

    const getName = (id) => {
        if (groups?.[id]) return groups[id].name || `Assembly ${id}`;
        return boards.find(b => b.id.toString() === id.toString())?.name || `Board ${id}`;
    };
    const nameA = getName(item1);
    const nameB = getName(item2);

    return (
        <div className="inspector-card" style={{
            background: 'rgba(255, 140, 50, 0.06)',
            borderColor: 'rgba(255, 140, 50, 0.3)',
        }}>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#ff8c32', marginBottom: '8px' }}>
                🔪 Boolean Subtract
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '8px' }}>
                Carve one item's shape out of another. The cutter item will be hidden.
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
                <button
                    onClick={() => applySubtraction(item1, item2)}
                    title={`"${nameB}" carves into "${nameA}"`}
                    style={{
                        flex: 1, padding: '7px', fontSize: '0.75rem', fontWeight: 600,
                        background: 'rgba(255, 140, 50, 0.12)', border: '1px solid rgba(255, 140, 50, 0.4)',
                        borderRadius: '6px', color: '#ff8c32', cursor: 'pointer', transition: 'all 0.15s',
                    }}
                    onMouseEnter={e => e.target.style.filter = 'brightness(1.2)'}
                    onMouseLeave={e => e.target.style.filter = ''}
                >{nameA} − {nameB}</button>
                <button
                    onClick={() => applySubtraction(item2, item1)}
                    title={`"${nameA}" carves into "${nameB}"`}
                    style={{
                        flex: 1, padding: '7px', fontSize: '0.75rem', fontWeight: 600,
                        background: 'rgba(255, 140, 50, 0.12)', border: '1px solid rgba(255, 140, 50, 0.4)',
                        borderRadius: '6px', color: '#ff8c32', cursor: 'pointer', transition: 'all 0.15s',
                    }}
                    onMouseEnter={e => e.target.style.filter = 'brightness(1.2)'}
                    onMouseLeave={e => e.target.style.filter = ''}
                >{nameB} − {nameA}</button>
            </div>
        </div>
    );
};

export default BooleanSubtractSection;
