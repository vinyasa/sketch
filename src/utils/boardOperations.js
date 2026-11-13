import * as THREE from 'three';

export function appendOperationToBoards(boards, selectedItemIds, operation) {
  return boards.map((board) =>
    selectedItemIds.includes(board.id.toString())
      ? {
          ...board,
          operations: [...(board.operations || []), operation],
        }
      : board,
  );
}

const MIN_BOARD_SIZE = 0.0625;
const MAX_BOARD_SIZE = 1000;

/**
 * Computes the updated `size` and `position` for a board when moving one of its
 * local faces (`x+`, `x-`, `y+`, `y-`, `z+`, `z-`) by `signedDelta` inches
 * (positive = extend outward, negative = reduce inward), keeping the opposite
 * face anchored in world space.
 */
export function computeMoveFaceUpdate(board, faceStr, signedDelta) {
  if (!board || !faceStr || !Number.isFinite(signedDelta) || signedDelta === 0) {
    return null;
  }

  const axisIdx = faceStr[0] === 'x' ? 0 : faceStr[0] === 'y' ? 1 : faceStr[0] === 'z' ? 2 : -1;
  if (axisIdx === -1) return null;

  const sign = faceStr[1] === '+' ? 1 : -1;
  const oldSize = board.size[axisIdx];
  const rawNewSize = oldSize + signedDelta;
  let newAxisSize = rawNewSize;
  let wasClamped = false;

  if (newAxisSize < MIN_BOARD_SIZE) {
    newAxisSize = MIN_BOARD_SIZE;
    wasClamped = true;
  } else if (newAxisSize > MAX_BOARD_SIZE) {
    newAxisSize = MAX_BOARD_SIZE;
    wasClamped = true;
  }

  const actualDelta = newAxisSize - oldSize;
  if (actualDelta === 0) {
    return { size: [...board.size], position: [...board.position], actualDelta: 0, wasClamped };
  }

  const newSize = [...board.size];
  newSize[axisIdx] = newAxisSize;

  // Shift center in local space by half the actual delta along the face normal
  // so the opposite face stays fixed in world space.
  const localShift = new THREE.Vector3(0, 0, 0);
  localShift.setComponent(axisIdx, sign * (actualDelta / 2));

  if (board.orientation && (board.orientation[0] !== 0 || board.orientation[1] !== 0 || board.orientation[2] !== 0)) {
    localShift.applyEuler(new THREE.Euler(...board.orientation, 'YXZ'));
  }

  const newPosition = [
    board.position[0] + localShift.x,
    board.position[1] + localShift.y,
    board.position[2] + localShift.z,
  ];

  return { size: newSize, position: newPosition, actualDelta, wasClamped };
}

