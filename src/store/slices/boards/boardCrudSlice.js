import { propagateMove, checkConstraintConflict, solveFlushSnap, faceToAxis } from '../../../utils/constraintSolver';

export const createBoardCrudActions = (set, get) => ({
  /**
   * Apply a material descriptor to all selected boards (or set defaultMaterial
   * if nothing is selected). Tracks recent custom paint colours.
   *
   * @param {{ type: 'wood'|'color', id?: string, hex?: string }} matDesc
   */
  applyMaterial: matDesc => {
    const {
      selectedItemIds,
      boards,
      groups,
      setBoards,
      setDefaultMaterial,
      setRecentColors,
      recentColors,
      pushHistory,
      showToast,
      addRecordedStep
    } = get();
    if (selectedItemIds.length === 0) {
      // No selection — update the global default for future new boards
      setDefaultMaterial(matDesc);
      const label = matDesc.type === 'color' ? matDesc.hex : matDesc.id;
      showToast(`Default material → ${label}`);

      if (addRecordedStep) {
        const matLabel = matDesc.type === 'color' ? `color \`${matDesc.hex}\`` : `wood type \`${matDesc.id}\``;
        addRecordedStep(`In the **Materials** panel, set the default material for new boards to ${matLabel}.`);
      }
    } else {
      pushHistory();

      // Collect all board IDs to update (direct + inside selected groups)
      const boardIds = new Set();
      const collectBoards = gid => {
        boards.filter(b => b.parentId === gid).forEach(b => boardIds.add(b.id.toString()));
        Object.keys(groups).filter(k => groups[k].parentId === gid).forEach(collectBoards);
      };
      selectedItemIds.forEach(id => {
        if (groups[id]) collectBoards(id);else boardIds.add(id);
      });
      setBoards(prev => prev.map(b => boardIds.has(b.id.toString()) ? {
        ...b,
        material: matDesc
      } : b));
      const label = matDesc.type === 'color' ? matDesc.hex : matDesc.id;
      showToast(`Material → ${label} ✓`);

      if (addRecordedStep) {
        const matLabel = matDesc.type === 'color' ? `color \`${matDesc.hex}\`` : `wood type \`${matDesc.id}\``;
        const selectedNames = boards.filter(b => boardIds.has(b.id.toString())).map(b => `\`${b.name}\``).join(', ');
        if (selectedNames) {
          addRecordedStep(`In the **Materials** panel, apply the ${matLabel} to the selected board(s): ${selectedNames}.`);
        }
      }
    }

    // Track recent custom colours (max 8, newest first)
    if (matDesc.type === 'color') {
      const updated = [matDesc.hex, ...recentColors.filter(c => c !== matDesc.hex)].slice(0, 8);
      setRecentColors(updated);
    }
  },
  toggleSelection: (id, isMulti, faceStr = null, source = null, localFace = null) => {
    const {
      constraintTargetMode,
      setConstraintTargetMode,
      pushHistory,
      boards,
      groups,
      constraints,
      setConstraints,
      setBoards,
      selectedItemIds,
      setSelectedItemIds,
      selectedBoardFace,
      setSelectedBoardFace,
      showToast,
      addRecordedStep
    } = get();
    const strId = id.toString();
    if (constraintTargetMode && constraintTargetMode.active) {
      // ── Glue: step 1 only — just pick the target board (no face needed) ─
      if (constraintTargetMode.type === 'Glue') {
        if (strId === constraintTargetMode.sourceId) return; // can't glue to self
        const boardA = boards.find(b => b.id.toString() === constraintTargetMode.sourceId);
        const boardB = boards.find(b => b.id.toString() === strId);
        if (!boardA || !boardB) return;
        const proposed = {
          type: 'Glue',
          boardAId: constraintTargetMode.sourceId,
          boardBId: strId
        };
        const conflict = checkConstraintConflict(proposed, constraints, boards);
        if (conflict) {
          showToast('⚠️ ' + conflict);
          setConstraintTargetMode(null);
          return;
        }
        pushHistory();
        const offset = [boardB.position[0] - boardA.position[0], boardB.position[1] - boardA.position[1], boardB.position[2] - boardA.position[2]];
        const id = Date.now().toString();
        setConstraints(prev => ({
          ...prev,
          [id]: {
            type: 'Glue',
            boardAId: boardA.id.toString(),
            boardBId: boardB.id.toString(),
            offset,
            enabled: true
          }
        }));
        setConstraintTargetMode(null);
        showToast(`Glued "${boardA.name}" to "${boardB.name}"`);

        if (addRecordedStep) {
          addRecordedStep(`Select \`${boardA.name}\`. In the Inspector Panel, click **+ Add Glue**, and then click on \`${boardB.name}\` to rigidly join them together.`);
        }
        return;
      }

      // ── Flush: 2-step face picker ─────────────────────────────────────
      if (!faceStr) return;
      if (constraintTargetMode.step === 1) {
        if (strId !== constraintTargetMode.sourceId) return;
        setConstraintTargetMode({
          ...constraintTargetMode,
          step: 2,
          sourceFace: faceStr,
          sourceLocalFace: localFace || faceStr
        });
      } else if (constraintTargetMode.step === 2) {
        if (strId === constraintTargetMode.sourceId) return;
        const boardA = boards.find(b => b.id.toString() === constraintTargetMode.sourceId);
        const boardB = boards.find(b => b.id.toString() === strId);
        if (!boardA || !boardB) return;
        const axis = faceToAxis(constraintTargetMode.sourceFace);
        const proposed = {
          type: 'Flush',
          boardAId: boardA.id.toString(),
          boardBId: strId,
          faceA: constraintTargetMode.sourceFace,
          faceB: faceStr
        };
        const conflict = checkConstraintConflict(proposed, constraints, boards);
        if (conflict) {
          showToast('⚠️ ' + conflict);
          setConstraintTargetMode(null);
          return;
        }
        pushHistory();
        // Snap boardA to satisfy the constraint immediately
        const snappedPos = solveFlushSnap(boardA, constraintTargetMode.sourceFace, boardB, faceStr);
        if (snappedPos) {
          const deltaVec = [snappedPos[0] - boardA.position[0], snappedPos[1] - boardA.position[1], snappedPos[2] - boardA.position[2]];
          const moveMap = propagateMove([boardA.id.toString()], deltaVec, constraints);
          setBoards(prev => prev.map(b => {
            const d = moveMap.get(b.id.toString());
            if (d) {
              return {
                ...b,
                position: [b.position[0] + d[0], b.position[1] + d[1], b.position[2] + d[2]]
              };
            }
            return b;
          }));
        }
        const cId = Date.now().toString();
        setConstraints(prev => ({
          ...prev,
          [cId]: {
            type: 'Flush',
            boardAId: boardA.id.toString(),
            boardBId: strId,
            faceA: constraintTargetMode.sourceFace,
            faceB: faceStr,
            axis,
            enabled: true
          }
        }));
        setConstraintTargetMode(null);
        showToast(`Flush constraint added on ${['X', 'Y', 'Z'][axis]} axis.`);

        if (addRecordedStep) {
          addRecordedStep(
            `Select \`${boardA.name}\`. In the Inspector Panel, click **+ Add Flush Alignment**.\n` +
            `*   Click the **${constraintTargetMode.sourceFace}** face on \`${boardA.name}\`.\n` +
            `*   Click the **${faceStr}** face on \`${boardB.name}\` to align them.`
          );
        }
      }
      return;
    }

    if (!isMulti && source !== 'outliner' && selectedItemIds.length === 1 && selectedItemIds[0] === strId && localFace) {
      if (selectedBoardFace?.boardId === strId && selectedBoardFace?.faceStr === localFace) {
        setSelectedBoardFace(null);
      } else {
        setSelectedBoardFace({ boardId: strId, faceStr: localFace });
      }
      return;
    }

    if (addRecordedStep) {
      const board = boards.find(b => b.id.toString() === strId);
      const group = groups[strId];
      const name = board ? board.name : (group ? group.name || strId : strId);
      if (source === 'outliner') {
        const isDeselecting = selectedItemIds.includes(strId);
        if (isDeselecting) {
          addRecordedStep(`In the **Outliner** panel, click on \`${name}\` to deselect it.`);
        } else if (isMulti) {
          addRecordedStep(`In the **Outliner** panel, click on \`${name}\` to add it to the selection.`);
        } else {
          addRecordedStep(`In the **Outliner** panel, click on \`${name}\` to select it.`);
        }
      } else {
        addRecordedStep(`Select \`${name}\`.`);
      }
    }

    if (isMulti) {
      setSelectedItemIds(prev => prev.includes(strId) ? prev.filter(x => x !== strId) : [...prev, strId]);
    } else {
      setSelectedItemIds([strId]);
    }
  },
  updateSelectedBoards: (key, value) => {
    const {
      pushHistory,
      setBoards,
      boards,
      selectedItemIds
    } = get();
    pushHistory();
    setBoards(boards.map(b => selectedItemIds.includes(b.id.toString()) ? {
      ...b,
      [key]: value
    } : b));
  },
  // ─── CSG Operation CRUD ──────────────────────────────────────────────────
  addOperation: (boardId, opType) => {
    const {
      pushHistory,
      setBoards
    } = get();
    pushHistory();
    const defaults = {
      hole: {
        type: 'hole',
        radius: 1,
        offsetX: 0,
        offsetY: 0,
        axis: 'y'
      },
      cove: {
        type: 'cove',
        edge: 'top',
        depth: 1,
        axis: 'y'
      },
      arc: {
        type: 'arc',
        startAngle: 0,
        endAngle: 90,
        innerRadius: 0,
        axis: 'y'
      }
    };
    const op = {
      id: Date.now(),
      ...(defaults[opType] ?? {
        type: opType
      })
    };
    setBoards(prev => prev.map(b => b.id.toString() === boardId.toString() ? {
      ...b,
      operations: [...(b.operations || []), op]
    } : b));
  },
  updateOperation: (boardId, opId, patch) => {
    const {
      pushHistory,
      setBoards
    } = get();
    pushHistory();
    setBoards(prev => prev.map(b => b.id.toString() === boardId.toString() ? {
      ...b,
      operations: (b.operations || []).map(o => o.id === opId ? {
        ...o,
        ...patch
      } : o)
    } : b));
  },
  removeOperation: (boardId, opId) => {
    const {
      pushHistory,
      setBoards
    } = get();
    pushHistory();
    setBoards(prev => prev.map(b => b.id.toString() === boardId.toString() ? {
      ...b,
      operations: (b.operations || []).filter(o => o.id !== opId)
    } : b));
  },
  // ─── Hardware Attachment CRUD ────────────────────────────────────────────
  addHardware: (boardId, catalogueItem, face) => {
    const {
      pushHistory,
      setBoards
    } = get();
    pushHistory();
    const hw = {
      id: 'hw_' + Date.now(),
      name: catalogueItem.label,
      modelUrl: catalogueItem.modelUrl,
      catalogueId: catalogueItem.id,
      face: face || catalogueItem.defaultFace || 'front',
      offset: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: 1
    };
    setBoards(prev => prev.map(b => b.id.toString() === boardId.toString() ? {
      ...b,
      hardware: [...(b.hardware || []), hw]
    } : b));
  },
  updateHardware: (boardId, hwId, patch) => {
    const {
      pushHistory,
      setBoards
    } = get();
    pushHistory();
    setBoards(prev => prev.map(b => b.id.toString() === boardId.toString() ? {
      ...b,
      hardware: (b.hardware || []).map(h => h.id === hwId ? {
        ...h,
        ...patch
      } : h)
    } : b));
  },
  removeHardware: (boardId, hwId) => {
    const {
      pushHistory,
      setBoards
    } = get();
    pushHistory();
    setBoards(prev => prev.map(b => b.id.toString() === boardId.toString() ? {
      ...b,
      hardware: (b.hardware || []).filter(h => h.id !== hwId)
    } : b));
  },
  toggleBoardVisibility: id => {
    const {
      setBoards,
      boards,
      addRecordedStep
    } = get();
    const board = boards.find(b => b.id.toString() === id.toString());
    if (board && addRecordedStep) {
      const nextVisible = board.visible === false ? 'show' : 'hide';
      addRecordedStep(`In the **Outliner** panel, click the visibility icon for \`${board.name}\` to ${nextVisible} it.`);
    }
    setBoards(bds => bds.map(b => b.id.toString() === id.toString() ? {
      ...b,
      visible: b.visible === false ? true : false
    } : b));
  },
  toggleGroupVisibility: groupId => {
    const {
      setGroups,
      groups,
      addRecordedStep
    } = get();
    const cur = groups[groupId] || {};
    if (addRecordedStep) {
      const nextVisible = cur.visible === false ? 'show' : 'hide';
      const name = cur.name || groupId;
      addRecordedStep(`In the **Outliner** panel, click the visibility icon for the \`${name}\` assembly to ${nextVisible} it.`);
    }
    setGroups(prev => {
      const cur = prev[groupId] || {};
      return {
        ...prev,
        [groupId]: {
          ...cur,
          visible: cur.visible === false ? true : false
        }
      };
    });
  },
});
