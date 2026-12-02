import {
  buildSplitBoards,
  buildSplitSubtractionOperations,
  getBoardGeometryMatrix,
  getBoardObb,
  getRelativeBoardMatrix,
  getSubtractionIntersectionBounds,
  getSubtractionSplitPlan,
  redistributeSplitConstraints,
} from "../../../utils/operationGeometry";
import { collectChildBoards } from "../../../utils/sceneGraph";

export const createBooleanSubtractionActions = (set, get) => ({
  // ─── Boolean Subtraction ─────────────────────────────────────────────────

  /**
   * Subtract one board's shape from another (snapshot approach).
   * The cutter's geometry (size, shape) and the relative transform between
   * target and cutter are frozen at apply-time so the operation is self-contained.
   *
   * @param {string|number} targetBoardId — board that receives the cut
   * @param {string|number} cutterBoardId — board whose shape is carved out
   */
  applySubtraction: (targetBoardId, cutterBoardId) => {
    const { boards, groups, pushHistory, setBoards, setGroups, showToast } = get();

    // Safety check: check if target or cutter is descendant/ancestor of the other
    const isDescendant = (childId, parentId) => {
      if (!childId || !parentId) return false;
      if (childId.toString() === parentId.toString()) return true;
      let pid = groups[childId]?.parentId || boards.find(b => b.id.toString() === childId.toString())?.parentId;
      while (pid) {
        if (pid.toString() === parentId.toString()) return true;
        pid = groups[pid]?.parentId;
      }
      return false;
    };

    if (isDescendant(targetBoardId, cutterBoardId) || isDescendant(cutterBoardId, targetBoardId)) {
      showToast("⚠ Cannot subtract an item from its descendant or parent assembly");
      return;
    }

    // Resolve targets and cutters to child board lists
    const targetBoards = groups[targetBoardId]
      ? collectChildBoards(targetBoardId, boards, groups)
      : [boards.find(b => b.id.toString() === targetBoardId.toString())].filter(Boolean);

    const cutterBoards = groups[cutterBoardId]
      ? collectChildBoards(cutterBoardId, boards, groups)
      : [boards.find(b => b.id.toString() === cutterBoardId.toString())].filter(Boolean);

    if (targetBoards.length === 0 || cutterBoards.length === 0) return;

    // Helper to compute OBB-OBB overlap
    const boardsOverlap = (bA, bB) => {
      try {
        const obbA = getBoardObb(bA);
        const obbB = getBoardObb(bB);
        return obbA.intersectsOBB(obbB);
      } catch (e) {
        return false;
      }
    };

    let nextBoards = [...boards];
    let currentConstraints = { ...(get().constraints || {}) };
    const targetIds = new Set(targetBoards.map(b => b.id.toString()));
    const cutterIds = new Set(cutterBoards.map(b => b.id.toString()));
    let appliedAny = false;
    const eps = 0.05; // 3/64" tolerance

    // Iterate through all cutters and apply to overlapping targets
    for (const cutterBoard of cutterBoards) {
      for (const tId of Array.from(targetIds)) {
        const tBoard = nextBoards.find(b => b.id.toString() === tId);
        if (!tBoard) continue;

        if (boardsOverlap(tBoard, cutterBoard)) {
          const relativeMatrix = getRelativeBoardMatrix(tBoard, cutterBoard);

          const op = {
            id: Date.now() + Math.random(),
            type: "subtract",
            cutterName: cutterBoard.name,
            cutterId: cutterBoard.id.toString(),
            cutterSize: [...cutterBoard.size],
            cutterShape: cutterBoard.shape || "box",
            cutterTaper: cutterBoard.taper || null,
            cutterCylinder: cutterBoard.cylinder || null,
            relativeMatrix: relativeMatrix.elements.slice(),
          };

          const { minX, maxX, minY, maxY, minZ, maxZ } =
            getSubtractionIntersectionBounds(
              tBoard,
              cutterBoard,
              relativeMatrix,
              eps,
            );

          const splitPlan = getSubtractionSplitPlan(
            tBoard,
            { minX, maxX, minY, maxY, minZ, maxZ },
            eps,
          );

          if (splitPlan) {
            const {
              splitAxis,
              size1,
              size2,
              part1LocalCenter: P1_local,
              part2LocalCenter: P2_local,
            } = splitPlan;

            const suffix = Math.random().toString(36).substr(2, 5);
            const id1 = Date.now().toString() + "_" + suffix + "_1";
            const id2 = Date.now().toString() + "_" + suffix + "_2";

            const { operation1: op1, operation2: op2 } =
              buildSplitSubtractionOperations({
                splitAxis,
                part1LocalCenter: P1_local,
                part2LocalCenter: P2_local,
                relativeMatrix,
                cutterBoard,
                targetBoard: tBoard,
                baseOperation: op,
              });

            const Wt = getBoardGeometryMatrix(tBoard);
            const { board1: newBoard1, board2: newBoard2 } = buildSplitBoards({
              targetBoard: tBoard,
              targetWorldMatrix: Wt,
              splitAxis,
              size1,
              size2,
              part1LocalCenter: P1_local,
              part2LocalCenter: P2_local,
              boardId1: id1,
              boardId2: id2,
              operation1: op1,
              operation2: op2,
            });

            currentConstraints = redistributeSplitConstraints({
              constraints: currentConstraints,
              targetBoard: tBoard,
              newBoard1,
              newBoard2,
              splitAxis,
              boards: nextBoards,
            });

            nextBoards = nextBoards.filter(b => b.id.toString() !== tBoard.id.toString());
            nextBoards.push(newBoard1, newBoard2);

            targetIds.delete(tId);
            targetIds.add(id1);
            targetIds.add(id2);
            appliedAny = true;
          } else {
            nextBoards = nextBoards.map(b => {
              if (b.id.toString() === tBoard.id.toString()) {
                return {
                  ...b,
                  operations: [...(b.operations || []), op],
                };
              }
              return b;
            });
            appliedAny = true;
          }
        }
      }
    }

    if (!appliedAny) {
      showToast("⚠ Selected items do not overlap");
      return;
    }

    // Hide cutter boards
    nextBoards = nextBoards.map(b => {
      if (cutterIds.has(b.id.toString())) {
        return { ...b, visible: false };
      }
      return b;
    });

    pushHistory();

    // Select the group if the target was a group, otherwise select split target boards
    const selectedItemIds = groups[targetBoardId] ? [targetBoardId.toString()] : Array.from(targetIds);

    set({
      boards: nextBoards,
      constraints: currentConstraints,
      selectedItemIds,
    });

    // Auto-show the cutter boards after 2 seconds
    setTimeout(() => {
      const latestBoards = get().boards;
      if (latestBoards.some(b => cutterIds.has(b.id.toString()))) {
        setBoards(prev =>
          prev.map(b => {
            if (cutterIds.has(b.id.toString())) {
              return { ...b, visible: true };
            }
            return b;
          })
        );
      }
    }, 2000);

    const targetName = groups[targetBoardId] ? (groups[targetBoardId].name || targetBoardId) : (boards.find(b => b.id.toString() === targetBoardId.toString())?.name || targetBoardId);
    const cutterName = groups[cutterBoardId] ? (groups[cutterBoardId].name || cutterBoardId) : (boards.find(b => b.id.toString() === cutterBoardId.toString())?.name || cutterBoardId);
    showToast(`🔪 Subtracted "${cutterName}" from "${targetName}"`);
  },
});
