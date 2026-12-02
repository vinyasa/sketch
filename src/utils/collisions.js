import * as THREE from 'three';
import { OBB } from 'three/addons/math/OBB.js';

const EPSILON = 0.001;

/**
 * Subtract axis-aligned cutout box `cut` from `box` ({ min: [x,y,z], max: [x,y,z] }),
 * returning 0..6 non-overlapping remainder boxes.
 */
function subtractLocalBox(box, cut) {
    if (
        cut.max[0] <= box.min[0] + 1e-6 || cut.min[0] >= box.max[0] - 1e-6 ||
        cut.max[1] <= box.min[1] + 1e-6 || cut.min[1] >= box.max[1] - 1e-6 ||
        cut.max[2] <= box.min[2] + 1e-6 || cut.min[2] >= box.max[2] - 1e-6
    ) {
        return [box];
    }

    const remainders = [];
    const curMin = [...box.min];
    const curMax = [...box.max];

    for (let axis = 0; axis < 3; axis++) {
        if (cut.min[axis] > curMin[axis] + 1e-6) {
            const subMax = [...curMax];
            subMax[axis] = Math.min(curMax[axis], cut.min[axis]);
            remainders.push({ min: [...curMin], max: subMax });
            curMin[axis] = subMax[axis];
        }
        if (cut.max[axis] < curMax[axis] - 1e-6) {
            const subMin = [...curMin];
            subMin[axis] = Math.max(curMin[axis], cut.max[axis]);
            remainders.push({ min: subMin, max: [...curMax] });
            curMax[axis] = subMin[axis];
        }
    }

    return remainders;
}

/**
 * Compute local AABB cutout boxes for all enabled rabbet `edge-profile` operations on a board.
 */
function getRabbetCutouts(board) {
    const ops = (board.operations || []).filter(
        op => op.enabled !== false && op.type === 'edge-profile' && op.profile === 'rabbet'
    );
    if (ops.length === 0) return [];

    const axes = ['x', 'y', 'z'];
    const half = [board.size[0] / 2, board.size[1] / 2, board.size[2] / 2];
    const cutouts = [];

    for (const op of ops) {
        const match = (op.edge || '').match(/^([xyz])([+-])([xyz])([+-])$/);
        if (!match) continue;
        const a1Idx = axes.indexOf(match[1]);
        const s1 = match[2] === '+' ? 1 : -1;
        const a2Idx = axes.indexOf(match[3]);
        const s2 = match[4] === '+' ? 1 : -1;
        if (a1Idx === -1 || a2Idx === -1 || a1Idx === a2Idx) continue;

        const D = Math.max(0.01, op.depth ?? 0.375);
        const W = Math.max(0.01, op.width ?? 0.75);

        const min = [-half[0], -half[1], -half[2]];
        const max = [half[0], half[1], half[2]];

        if (s1 > 0) {
            min[a1Idx] = Math.max(-half[a1Idx], half[a1Idx] - D);
        } else {
            max[a1Idx] = Math.min(half[a1Idx], -half[a1Idx] + D);
        }

        if (s2 > 0) {
            min[a2Idx] = Math.max(-half[a2Idx], half[a2Idx] - W);
        } else {
            max[a2Idx] = Math.min(half[a2Idx], -half[a2Idx] + W);
        }

        cutouts.push({ min, max });
    }

    return cutouts;
}

/**
 * Decompose a board into world-space solid sub-OBBs by subtracting its enabled
 * rabbet edge-profile cutouts from its local box.
 */
function buildSolidSubObbs(entry) {
    if (entry.subObbs) return entry.subObbs;
    const cutouts = getRabbetCutouts(entry.board);
    if (cutouts.length === 0) {
        entry.subObbs = [entry.obb];
        return entry.subObbs;
    }

    const half = [entry.board.size[0] / 2, entry.board.size[1] / 2, entry.board.size[2] / 2];
    let boxes = [{ min: [-half[0], -half[1], -half[2]], max: [half[0], half[1], half[2]] }];

    for (const cut of cutouts) {
        const next = [];
        for (const box of boxes) {
            next.push(...subtractLocalBox(box, cut));
        }
        boxes = next;
    }

    const subObbs = [];
    const localCenter = new THREE.Vector3();
    const localMat = new THREE.Matrix4();
    const worldMat = new THREE.Matrix4();

    for (const box of boxes) {
        const sx = box.max[0] - box.min[0];
        const sy = box.max[1] - box.min[1];
        const sz = box.max[2] - box.min[2];
        if (sx <= 2 * EPSILON || sy <= 2 * EPSILON || sz <= 2 * EPSILON) continue;

        localCenter.set(
            (box.min[0] + box.max[0]) / 2,
            (box.min[1] + box.max[1]) / 2,
            (box.min[2] + box.max[2]) / 2
        );
        localMat.makeTranslation(localCenter.x, localCenter.y, localCenter.z);
        worldMat.multiplyMatrices(entry.matrix, localMat);

        const obb = new OBB();
        obb.halfSize.set(sx / 2 - EPSILON, sy / 2 - EPSILON, sz / 2 - EPSILON);
        obb.applyMatrix4(worldMat);
        subObbs.push(obb);
    }

    entry.subObbs = subObbs;
    return subObbs;
}

export function getOverlappingBoards(boards) {
    if (!boards || boards.length < 2) return { pairs: [], overlappingIds: [] };

    // We consider all physical boards, even if hidden by group, because geometry still exists.
    const obbs = boards.filter(b => b.shape !== 'plane').map(b => {
        const rot = b.orientation || b.rotation || [0, 0, 0];
        const euler = new THREE.Euler(
            rot[0],
            rot[1],
            rot[2],
            'YXZ'
        );
        const quaternion = new THREE.Quaternion().setFromEuler(euler);
        const position = new THREE.Vector3(...b.position);
        
        let matrix = new THREE.Matrix4();
        
        if (b.pivot) {
             const pivotPos = new THREE.Vector3(...b.pivot);
             const rotationMatrix = new THREE.Matrix4().makeRotationFromQuaternion(quaternion);
             const invPivotMatrix = new THREE.Matrix4().makeTranslation(-pivotPos.x, -pivotPos.y, -pivotPos.z);
             const translationMatrix = new THREE.Matrix4().makeTranslation(position.x, position.y, position.z);
             
             matrix.multiply(translationMatrix)
                   .multiply(rotationMatrix)
                   .multiply(invPivotMatrix);
        } else {
             matrix.compose(position, quaternion, new THREE.Vector3(1, 1, 1));
        }

        const obb = new OBB();
        // Shrink the OBB by epsilon to prevent perfectly flush boards from triggering overlap
        obb.halfSize.set(
            Math.max(0, b.size[0]/2 - EPSILON), 
            Math.max(0, b.size[1]/2 - EPSILON), 
            Math.max(0, b.size[2]/2 - EPSILON)
        );
        obb.applyMatrix4(matrix);

        const hasRabbetProfile = (b.operations || []).some(
            op => op.enabled !== false && op.type === 'edge-profile' && op.profile === 'rabbet'
        );

        return { id: b.id.toString(), obb, matrix, board: b, hasRabbetProfile, subObbs: null };
    });

    const pairs = [];
    const overlappingIds = new Set();

    for (let i = 0; i < obbs.length; i++) {
        for (let j = i + 1; j < obbs.length; j++) {
            const b1 = obbs[i];
            const b2 = obbs[j];

            // Ignore if they have an active edge joint relationship
            if (b1.board.edgeJoints?.some(j => j.partnerId === b2.id)) continue;
            if (b2.board.edgeJoints?.some(j => j.partnerId === b1.id)) continue;

            // Ignore if either board is a visual joint fastener (dowel, Domino, tenon, pocket plug, or wood screw)
            const isB1Fastener = b1.board.meta?.isFastenerElement ||
                                 b1.board.name?.includes('Dowel') ||
                                 b1.board.name?.includes('Domino') ||
                                 b1.board.name?.includes('Tenon') ||
                                 b1.board.name?.includes('Plug') ||
                                 b1.board.name?.includes('Screw');
            const isB2Fastener = b2.board.meta?.isFastenerElement ||
                                 b2.board.name?.includes('Dowel') ||
                                 b2.board.name?.includes('Domino') ||
                                 b2.board.name?.includes('Tenon') ||
                                 b2.board.name?.includes('Plug') ||
                                 b2.board.name?.includes('Screw');
            if (isB1Fastener || isB2Fastener) continue;

            // Ignore if there is a subtraction relationship between them
            const hasSubtract = 
                b1.board.operations?.some(op => op.type === 'subtract' && op.cutterId === b2.id) ||
                b2.board.operations?.some(op => op.type === 'subtract' && op.cutterId === b1.id);
            if (hasSubtract) continue;

            // Ignore if they share the same parent group (disabled to allow collision warnings inside cabinet/carcass groups)
            // if (b1.board.parentId && b1.board.parentId === b2.board.parentId) continue;

            // Ignore if they are partners in an edge joint or joint operation (e.g. rabbet/dado mating faces)
            const isPartner = 
                b1.board.edgeJoints?.some(j => j.partnerId?.toString() === b2.id.toString()) ||
                b2.board.edgeJoints?.some(j => j.partnerId?.toString() === b1.id.toString()) ||
                b1.board.operations?.some(op => op.partnerId?.toString() === b2.id.toString()) ||
                b2.board.operations?.some(op => op.partnerId?.toString() === b1.id.toString());
            if (isPartner) continue;

            // Ignore if they are part of a parent-child relationship (e.g. drawer side and drawer face if implemented that way)
            // But standard boards don't have parent-child physically, so this is fine.

            if (b1.obb.intersectsOBB(b2.obb)) {
                let trulyOverlaps = true;
                if (b1.hasRabbetProfile || b2.hasRabbetProfile) {
                    const subs1 = buildSolidSubObbs(b1);
                    const subs2 = buildSolidSubObbs(b2);
                    trulyOverlaps = false;
                    for (const o1 of subs1) {
                        for (const o2 of subs2) {
                            if (o1.intersectsOBB(o2)) {
                                trulyOverlaps = true;
                                break;
                            }
                        }
                        if (trulyOverlaps) break;
                    }
                }

                if (trulyOverlaps) {
                    pairs.push([b1.id, b2.id]);
                    overlappingIds.add(b1.id);
                    overlappingIds.add(b2.id);
                }
            }
        }
    }

    return { pairs, overlappingIds: Array.from(overlappingIds) };
}
