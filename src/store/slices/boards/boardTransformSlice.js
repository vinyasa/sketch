import * as THREE from 'three';
import { computeWorldAABB, collectChildBoards } from '../../../utils/sceneGraph';
import { propagateMove } from '../../../utils/constraintSolver';
import { computeMoveFaceUpdate } from '../../../utils/boardOperations';

export const createBoardTransformActions = (set, get) => ({
  setCustomPivot: (boardId, localOffset) => {
    const {
      boards,
      setBoards,
      pushHistory
    } = get();
    const b = boards.find(b => b.id.toString() === boardId.toString());
    if (!b) return;
    pushHistory();
    const oldPiv = b.pivot || [0, 0, 0];
    const dx = localOffset[0] - oldPiv[0];
    const dy = localOffset[1] - oldPiv[1];
    const dz = localOffset[2] - oldPiv[2];

    // Apply orientation to find world-space delta
    let wx = dx,
      wy = dy,
      wz = dz;
    const [rx, ry, rz] = b.orientation || [0, 0, 0];
    if (rx !== 0 || ry !== 0 || rz !== 0) {
      const ca = Math.cos(rx),
        sb = Math.sin(rx);
      const cc = Math.cos(ry),
        sd = Math.sin(ry);
      const ce = Math.cos(rz),
        sf = Math.sin(rz);
      wx = (cc * ce + sd * sf * sb) * dx + (sd * sb * ce - cc * sf) * dy + ca * sd * dz;
      wy = ca * sf * dx + ca * ce * dy + -sb * dz;
      wz = (cc * sf * sb - sd * ce) * dx + (sd * sf + cc * ce * sb) * dy + ca * cc * dz;
    }
    setBoards(prev => prev.map(board => {
      if (board.id.toString() === boardId.toString()) {
        return {
          ...board,
          pivot: [...localOffset],
          position: [board.position[0] + wx, board.position[1] + wy, board.position[2] + wz]
        };
      }
      return board;
    }));
  },
  // ─── Update a vector field (size or position) on selected boards ─────────
  updateVector: (key, index, value) => {
    const {
      selectedItemIds,
      pushHistory,
      boards,
      constraints,
      setBoards,
      units,
      showToast,
      addRecordedStep
    } = get();
    if (selectedItemIds.length === 0) return;
    pushHistory();
    const floatVal = parseFloat(value) || 0;

    const formatVal = (val) => {
      if (units === 'metric') {
        return `${(val * 25.4).toFixed(0)} mm`;
      }
      const standardFraction = val === 0.75 ? ' (3/4")' : val === 0.5 ? ' (1/2")' : val === 0.25 ? ' (1/4")' : val === 0.375 ? ' (3/8")' : '';
      return `${parseFloat(val.toFixed(4))}"${standardFraction}`;
    };

    if (key === 'position') {
      // Find the primary board to compute delta
      const primaryBoard = boards.find(bd => selectedItemIds.includes(bd.id.toString()));
      if (!primaryBoard) return;

      let clampedVal = floatVal;
      let wasClamped = false;
      if (floatVal < -5000) {
        clampedVal = -5000;
        wasClamped = true;
      } else if (floatVal > 5000) {
        clampedVal = 5000;
        wasClamped = true;
      }

      if (addRecordedStep) {
        const axisLabel = index === 0 ? 'X/Red' : index === 1 ? 'Y/Green' : 'Z/Blue';
        const boardName = primaryBoard.name || 'Component';
        addRecordedStep(`In the Inspector Panel for \`${boardName}\`, set **Position/${axisLabel} dimension** to ${formatVal(clampedVal)}.`);
      }

      if (wasClamped) {
        const axisLetter = ['X', 'Y', 'Z'][index];
        const unitLabel = units === 'metric' ? 'mm' : 'in';
        const displayVal = units === 'metric' ? (clampedVal * 25.4).toFixed(0) : clampedVal.toFixed(2);
        showToast(`⚠️ Position ${axisLetter} clamped to safe limit of ${displayVal} ${unitLabel}`);
      }

      const delta = clampedVal - primaryBoard.position[index];
      if (delta === 0) return;
      const deltaVec = [0, 0, 0];
      deltaVec[index] = delta;

      // Propagate only through Glue constraints (Flush alignments do not drag other boards)
      const glueConstraints = Object.fromEntries(
        Object.entries(constraints || {}).filter(([, c]) => c.type === 'Glue')
      );
      const moveMap = propagateMove(selectedItemIds, deltaVec, glueConstraints);
      setBoards(boards.map(b => {
        const d = moveMap.get(b.id.toString());
        if (d) {
          let nx = b.position[0] + d[0];
          let ny = b.position[1] + d[1];
          let nz = b.position[2] + d[2];

          let propClamped = false;
          if (nx < -5000) { nx = -5000; propClamped = true; }
          else if (nx > 5000) { nx = 5000; propClamped = true; }

          if (ny < -5000) { ny = -5000; propClamped = true; }
          else if (ny > 5000) { ny = 5000; propClamped = true; }

          if (nz < -5000) { nz = -5000; propClamped = true; }
          else if (nz > 5000) { nz = 5000; propClamped = true; }

          if (propClamped && b.id.toString() === primaryBoard.id.toString() && !wasClamped) {
            showToast(`⚠️ Position clamped to safe bounds`);
          }

          return {
            ...b,
            position: [nx, ny, nz]
          };
        }
        return b;
      }));
    } else {
      let clampedVal = floatVal;
      let wasClamped = false;
      if (key === 'size') {
        if (floatVal < 0.0625) {
          clampedVal = 0.0625;
          wasClamped = true;
        } else if (floatVal > 1000) {
          clampedVal = 1000;
          wasClamped = true;
        }

        if (wasClamped) {
          // Determine friendly label if standard Length/Width/Thickness
          const dimLabel = ['Length', 'Width', 'Thickness'][index] || `Size axis ${index}`;
          const unitLabel = units === 'metric' ? 'mm' : 'in';
          const displayVal = units === 'metric' ? (clampedVal * 25.4).toFixed(1) : clampedVal.toFixed(3);
          showToast(`⚠️ ${dimLabel} clamped to safe limit of ${displayVal} ${unitLabel}`);
        }

        if (addRecordedStep) {
          const primaryBoard = boards.find(bd => selectedItemIds.includes(bd.id.toString()));
          const boardName = primaryBoard ? primaryBoard.name : 'Component';
          const sizeLabel = index === 0 ? 'Length/X/Red dimension' : index === 1 ? 'Thickness/Y/Green dimension' : 'Width/Z/Blue dimension';
          addRecordedStep(`In the Inspector Panel for \`${boardName}\`, set **${sizeLabel}** to ${formatVal(clampedVal)}.`);
        }
      }

      // Size / other scalar field — only apply to directly selected boards
      setBoards(boards.map(b => {
        if (selectedItemIds.includes(b.id.toString())) {
          let newVec = [...b[key]];
          newVec[index] = clampedVal;
          return {
            ...b,
            [key]: newVec
          };
        }
        return b;
      }));
    }
  },
  // ─── Extend or reduce a board by moving a single selected face ─────────
  moveBoardFace: (boardId, faceStr, signedDelta) => {
    const {
      pushHistory,
      boards,
      setBoards,
      units,
      showToast,
      addRecordedStep
    } = get();
    const targetBoard = boards.find(b => b.id.toString() === boardId.toString());
    if (!targetBoard) return;

    const update = computeMoveFaceUpdate(targetBoard, faceStr, signedDelta);
    if (!update || update.actualDelta === 0) {
      if (update?.wasClamped) {
        const minLabel = units === 'metric' ? `${(0.0625 * 25.4).toFixed(1)} mm` : '0.0625"';
        showToast(`⚠️ Board size clamped to safe limit (${minLabel} min)`);
      }
      return;
    }

    pushHistory();

    if (update.wasClamped) {
      const unitLabel = units === 'metric' ? 'mm' : 'in';
      const axisIdx = faceStr[0] === 'x' ? 0 : faceStr[0] === 'y' ? 1 : 2;
      const displayVal = units === 'metric' ? (update.size[axisIdx] * 25.4).toFixed(1) : update.size[axisIdx].toFixed(3);
      showToast(`⚠️ Size clamped to safe limit of ${displayVal} ${unitLabel}`);
    }

    if (addRecordedStep) {
      const faceNames = { 'x+': 'Right (X+)', 'x-': 'Left (X-)', 'y+': 'Top (Y+)', 'y-': 'Bottom (Y-)', 'z+': 'Front (Z+)', 'z-': 'Back (Z-)' };
      const actionWord = update.actualDelta > 0 ? 'Extend' : 'Reduce';
      const mag = Math.abs(update.actualDelta);
      const magStr = units === 'metric' ? `${(mag * 25.4).toFixed(1)} mm` : `${parseFloat(mag.toFixed(4))}"`;
      addRecordedStep(`In the Inspector Panel for \`${targetBoard.name || 'Component'}\`, ${actionWord.toLowerCase()} **${faceNames[faceStr] || faceStr}** face by ${magStr}.`);
    }

    setBoards(boards.map(b =>
      b.id.toString() === boardId.toString()
        ? { ...b, size: update.size, position: update.position }
        : b
    ));
  },
  // ─── Apply incremental rotation to a board (quaternion math) ──────────────
  // Applies rotation exactly along the board's LOCAL axis, avoiding gimbal lock.
  incrementRotation: (axis, degrees) => {
    const {
      selectedItemIds,
      pushHistory,
      boards,
      setBoards
    } = get();
    if (selectedItemIds.length === 0) return;
    pushHistory();
    const radians = degrees * Math.PI / 180;
    const axisVec = new THREE.Vector3();
    if (axis === 0) axisVec.set(1, 0, 0);
    if (axis === 1) axisVec.set(0, 1, 0);
    if (axis === 2) axisVec.set(0, 0, 1);
    const qInc = new THREE.Quaternion().setFromAxisAngle(axisVec, radians);
    setBoards(boards.map(b => {
      if (selectedItemIds.includes(b.id.toString())) {
        const currentEuler = new THREE.Euler(...(b.orientation || [0, 0, 0]), 'YXZ');
        const qCurrent = new THREE.Quaternion().setFromEuler(currentEuler);

        // Multiply applies the rotation LOCALLY
        qCurrent.multiply(qInc);
        const newEuler = new THREE.Euler().setFromQuaternion(qCurrent, 'YXZ');

        // Keep values wrapped inside reasonable bounds slightly (to avoid drifting)
        let x = newEuler.x;
        let y = newEuler.y;
        let z = newEuler.z;
        return {
          ...b,
          orientation: [x, y, z]
        };
      }
      return b;
    }));
  },
  // ─── Reset orientation on selected boards to [0,0,0] ─────────────────────
  resetRotation: () => {
    const {
      selectedItemIds,
      pushHistory,
      boards,
      setBoards
    } = get();
    if (selectedItemIds.length === 0) return;
    pushHistory();
    setBoards(boards.map(b => selectedItemIds.includes(b.id.toString()) ? {
      ...b,
      orientation: [0, 0, 0]
    } : b));
  },
  // ─── applyRotation removed — local orientation model ──────────────────────
  // Operations (miter, dado, hole, etc.) are defined in LOCAL board space.
  // Rotating a board only changes its `orientation` Euler — no baking, no
  // axis/face remapping.  The old applyRotation bake-rotation logic has been
  // intentionally deleted as part of the local-orientation migration.

  // ─── Move all boards in a group by a delta ───────────────────────────────
  moveGroup: (groupId, axis, delta) => {
    const {
      pushHistory,
      boards,
      groups,
      constraints,
      setBoards
    } = get();
    if (delta === 0) return;
    pushHistory();
    const childBoards = collectChildBoards(groupId, boards, groups);
    const childIds = childBoards.map(b => b.id.toString());
    const deltaVec = [0, 0, 0];
    deltaVec[axis] = delta;
    const glueConstraints = Object.fromEntries(
      Object.entries(constraints || {}).filter(([, c]) => c.type === 'Glue')
    );
    const moveMap = propagateMove(childIds, deltaVec, glueConstraints);
    setBoards(boards.map(b => {
      const d = moveMap.get(b.id.toString());
      if (d) {
        return {
          ...b,
          position: [b.position[0] + d[0], b.position[1] + d[1], b.position[2] + d[2]]
        };
      }
      return b;
    }));
  },
  handleDragStart: (e, id, type) => {
    const {
      selectedItemIds
    } = get();
    // If the dragged item is part of the current selection, move all selected items.
    // Otherwise, just move the single dragged item.
    const idsToMove = selectedItemIds.includes(id.toString()) ? selectedItemIds : [id.toString()];
    e.dataTransfer.setData('drag_ids', JSON.stringify(idsToMove));
    e.dataTransfer.setData('drag_id', id); // keep for backwards compat
    e.dataTransfer.setData('drag_type', type);
    e.stopPropagation();
  },
  handleDrop: (e, newParentId) => {
    const {
      pushHistory,
      setBoards,
      setGroups,
      groups,
      boards,
      addRecordedStep
    } = get();
    e.preventDefault();
    e.stopPropagation();

    // Try multi-select payload first, fall back to single
    let ids;
    try {
      ids = JSON.parse(e.dataTransfer.getData('drag_ids') || '[]');
    } catch {
      ids = [];
    }
    if (!ids.length) ids = [e.dataTransfer.getData('drag_id')].filter(Boolean);

    // Remove the target itself to prevent circular reparenting
    ids = ids.filter(id => id !== newParentId);
    if (!ids.length) return;
    pushHistory();
    const boardIds = new Set(ids.filter(id => boards.some(b => b.id.toString() === id)));
    const groupIds = ids.filter(id => groups[id] !== undefined);

    if (addRecordedStep) {
      const draggedNames = ids.map(id => {
        const b = boards.find(x => x.id.toString() === id);
        return b ? b.name : (groups[id] ? groups[id].name || id : id);
      });
      const namesList = draggedNames.map(name => `\`${name}\``).join(', ');
      const parentName = newParentId === 'Workspace' ? 'Workspace' : (groups[newParentId] ? groups[newParentId].name || newParentId : newParentId);
      const destLabel = newParentId === 'Workspace' ? 'Workspace root' : `\`${parentName}\` assembly`;
      addRecordedStep(`In the **Outliner** panel, drag the component(s): ${namesList} and drop under the ${destLabel} to group them.`);
    }

    setBoards(prev => prev.map(b => boardIds.has(b.id.toString()) ? {
      ...b,
      parentId: newParentId
    } : b));
    setGroups(prev => {
      let next = {
        ...prev
      };
      groupIds.forEach(id => {
        if (next[id]) next[id] = {
          ...next[id],
          parentId: newParentId
        };
      });
      return next;
    });
  },
  // ─── Drop to floor: set the board so its bottom face sits at Y=0 ─────────
  dropBoardToFloor: () => {
    const {
      selectedItemIds,
      boards,
      pushHistory,
      setBoards,
      addRecordedStep
    } = get();
    const selectedBoard = selectedItemIds.length === 1 && boards.find(b => b.id.toString() === selectedItemIds[0]);
    if (!selectedBoard) return;
    pushHistory();

    // Use orientation-aware AABB to find the true bottom Y
    const aabb = computeWorldAABB([selectedBoard]);
    const bottomY = aabb.minY;
    const delta = -bottomY; // shift so bottom sits at Y=0

    if (addRecordedStep) {
      addRecordedStep(`Look at the Inspector Panel for \`${selectedBoard.name}\` and click on the button that says, "Set on Floor", and it will move the board to the working surface 'floor'.`);
    }

    setBoards(boards.map(b => {
      if (selectedItemIds.includes(b.id.toString())) {
        return {
          ...b,
          position: [b.position[0], b.position[1] + delta, b.position[2]]
        };
      }
      return b;
    }));
  },
  dropGroupToFloor: () => {
    const {
      selectedItemIds,
      groups,
      pushHistory,
      boards,
      setBoards
    } = get();
    const selectedGroup = selectedItemIds.length === 1 && Object.keys(groups).find(k => k === selectedItemIds[0]);
    if (!selectedGroup) return;
    pushHistory();

    // Find the lowest Y extent of all child boards (orientation-aware)
    const childBoards = collectChildBoards(selectedGroup, boards, groups);
    if (childBoards.length === 0) return;
    const aabb = computeWorldAABB(childBoards);
    const lowestY = aabb.minY;
    if (lowestY === Infinity) return;
    // Shift all child boards so the lowest is sitting on Y=0
    const delta = -lowestY;
    const childIds = new Set(childBoards.map(b => b.id.toString()));
    setBoards(boards.map(b => {
      if (childIds.has(b.id.toString())) {
        return {
          ...b,
          position: [b.position[0], b.position[1] + delta, b.position[2]]
        };
      }
      return b;
    }));
  },
  // Drop the entire current multi-selection to the floor (works for any mix of boards and groups)
  dropSelectionToFloor: () => {
    const {
      selectedItemIds,
      boards,
      groups,
      pushHistory,
      setBoards,
      addRecordedStep
    } = get();
    if (selectedItemIds.length === 0) return;

    // Collect all boards in the selection (direct boards + children of selected groups)
    const boardSet = new Set();
    selectedItemIds.forEach(id => {
      const board = boards.find(b => b.id.toString() === id);
      if (board) {
        boardSet.add(board);
      } else if (groups[id]) {
        collectChildBoards(id, boards, groups).forEach(b => boardSet.add(b));
      }
    });
    const selBoards = Array.from(boardSet);
    if (selBoards.length === 0) return;

    // Find the lowest Y extent across all selected boards (orientation-aware)
    const aabb = computeWorldAABB(selBoards);
    const lowestY = aabb.minY;
    if (lowestY === Infinity) return;
    const delta = -lowestY; // shift so lowest point lands on Y=0
    if (delta === 0) return;
    pushHistory();

    if (addRecordedStep) {
      addRecordedStep(`In the Multi-Select Inspector Panel, click **Set on Floor** to move the selected boards to the floor.`);
    }

    const selIds = new Set(selBoards.map(b => b.id.toString()));
    setBoards(boards.map(b => selIds.has(b.id.toString()) ? {
      ...b,
      position: [b.position[0], b.position[1] + delta, b.position[2]]
    } : b));
  },
});
