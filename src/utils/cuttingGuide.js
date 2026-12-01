import { KERF } from './lumberOptimizer';

/**
 * Builds structured cutting-guide data for a single purchased solid lumber board:
 * - Numbered cuts with cumulative `offset` and `cutEnd` from 0"
 * - Deduplicated cumulative `cutMarks` along the board length
 * - `crosscutBeforeRipPoints` where active widths change cleanly across all lanes
 *   so a woodworker can crosscut before ripping
 */
export function buildSolidBoardCuttingGuide(board, kerf = KERF) {
  if (!board || !Array.isArray(board.lanes) || !board.lengthInches) {
    return {
      boardLength: board?.lengthInches || 0,
      actualWidth: board?.actualWidth || 0,
      needsRip: false,
      lanes: [],
      cutMarks: [],
      crosscutBeforeRipPoints: [],
    };
  }

  const boardLength = board.lengthInches;
  const actualWidth = board.actualWidth || 0;

  let cutCounter = 0;
  const enrichedLanes = board.lanes.map((lane, laneIndex) => {
    const cuts = (lane.cuts || []).map((cut) => {
      cutCounter += 1;
      const offset = cut.offset ?? 0;
      const length = cut.length ?? 0;
      return {
        ...cut,
        laneIndex,
        cutNumber: cutCounter,
        offset,
        length,
        cutEnd: offset + length,
      };
    });
    return {
      ...lane,
      laneIndex,
      cuts,
    };
  });

  const needsRip = Boolean(
    board.isRipped ||
      enrichedLanes.length > 1 ||
      enrichedLanes.some((l) =>
        l.cuts.some((c) => c.width < actualWidth - 0.01)
      )
  );

  // Collect all interior cut-end positions (sorted, deduplicated within 0.01")
  const rawEnds = [];
  for (const lane of enrichedLanes) {
    for (const cut of lane.cuts) {
      if (cut.cutEnd > 0.01 && cut.cutEnd < boardLength - 0.01) {
        rawEnds.push(cut.cutEnd);
      }
    }
  }
  rawEnds.sort((a, b) => a - b);

  const cutMarks = [];
  for (const pos of rawEnds) {
    if (cutMarks.length === 0 || Math.abs(pos - cutMarks[cutMarks.length - 1]) > 0.01) {
      cutMarks.push(pos);
    }
  }

  const crosscutBeforeRipPoints = [];
  if (needsRip) {
    const activeWidthAt = (pos) => {
      const activeCuts = [];
      for (const lane of enrichedLanes) {
        const match = lane.cuts.find(
          (c) => c.offset <= pos && c.cutEnd >= pos
        );
        if (match) activeCuts.push(match);
      }
      const totalWidth =
        activeCuts.reduce((sum, c) => sum + c.width, 0) +
        Math.max(0, activeCuts.length - 1) * kerf;
      return { totalWidth, count: activeCuts.length };
    };

    for (const x of cutMarks) {
      // Ensure no cut in any lane spans strictly across x
      let spansAcross = false;
      for (const lane of enrichedLanes) {
        for (const cut of lane.cuts) {
          if (cut.offset < x - 0.01 && cut.cutEnd > x + 0.01) {
            spansAcross = true;
            break;
          }
        }
        if (spansAcross) break;
      }
      if (spansAcross) continue;

      const before = activeWidthAt(x - 0.005);
      const after = activeWidthAt(x + kerf + 0.005);

      if (Math.abs(before.totalWidth - after.totalWidth) > 0.01) {
        crosscutBeforeRipPoints.push({
          position: x,
          widthBefore: before.totalWidth,
          widthAfter: after.totalWidth,
          lanesBefore: before.count,
          lanesAfter: after.count,
          isEndOfWork: after.count === 0,
          offcutLength: Math.max(0, boardLength - x),
        });
      }
    }
  }

  return {
    boardLength,
    actualWidth,
    needsRip,
    lanes: enrichedLanes,
    cutMarks,
    crosscutBeforeRipPoints,
  };
}
