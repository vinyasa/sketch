import { describe, expect, it } from 'vitest';
import { appendOperationToBoards, computeMoveFaceUpdate } from './boardOperations';

function makeBoard(overrides = {}) {
  return {
    id: overrides.id ?? 1,
    name: overrides.name ?? 'Board',
    operations: overrides.operations ?? [],
    size: overrides.size ?? [10, 2, 4],
    position: overrides.position ?? [0, 1, 0],
    orientation: overrides.orientation ?? [0, 0, 0],
    ...overrides,
  };
}

describe('boardOperations', () => {
  it('appends an operation to selected boards only', () => {
    const boards = [
      makeBoard({ id: 1, operations: [] }),
      makeBoard({ id: 2, operations: [{ id: 'existing', type: 'hole' }] }),
    ];
    const operation = { id: 'new-op', type: 'cove' };

    const next = appendOperationToBoards(boards, ['2'], operation);

    expect(next[0].operations).toEqual([]);
    expect(next[1].operations).toEqual([
      { id: 'existing', type: 'hole' },
      { id: 'new-op', type: 'cove' },
    ]);
  });

  it('treats missing operation arrays as empty', () => {
    const boards = [makeBoard({ id: 3, operations: undefined })];
    const operation = { id: 'arc-1', type: 'arc' };

    const next = appendOperationToBoards(boards, ['3'], operation);

    expect(next[0].operations).toEqual([{ id: 'arc-1', type: 'arc' }]);
  });

  describe('computeMoveFaceUpdate', () => {
    it('extends a positive face while keeping the opposite face anchored', () => {
      const board = makeBoard({ size: [10, 2, 4], position: [0, 1, 0] });
      const res = computeMoveFaceUpdate(board, 'x+', 2);

      expect(res.size).toEqual([12, 2, 4]);
      expect(res.position).toEqual([1, 1, 0]);
      // Opposite face (x-) remains at 1 - 12/2 = -5
      expect(res.position[0] - res.size[0] / 2).toBe(-5);
      expect(res.wasClamped).toBe(false);
    });

    it('reduces a negative face while keeping the opposite face anchored', () => {
      const board = makeBoard({ size: [10, 2, 4], position: [0, 1, 0] });
      const res = computeMoveFaceUpdate(board, 'x-', -2);

      expect(res.size).toEqual([8, 2, 4]);
      expect(res.position).toEqual([1, 1, 0]);
      // Opposite face (x+) remains at 1 + 8/2 = +5
      expect(res.position[0] + res.size[0] / 2).toBe(5);
      expect(res.wasClamped).toBe(false);
    });

    it('clamps reduction to minimum board size and adjusts position by actual delta', () => {
      const board = makeBoard({ size: [2, 2, 4], position: [0, 1, 0] });
      const res = computeMoveFaceUpdate(board, 'x+', -5);

      expect(res.size).toEqual([0.0625, 2, 4]);
      expect(res.wasClamped).toBe(true);
      // Opposite face (x-) remains at -1
      expect(res.position[0] - res.size[0] / 2).toBeCloseTo(-1, 6);
    });

    it('shifts position along rotated world axis when board has orientation', () => {
      const board = makeBoard({
        size: [10, 2, 4],
        position: [0, 1, 0],
        orientation: [0, Math.PI / 2, 0],
      });
      const res = computeMoveFaceUpdate(board, 'x+', 4);

      expect(res.size).toEqual([14, 2, 4]);
      // Local +X rotated +90deg around Y points along world -Z
      expect(res.position[0]).toBeCloseTo(0, 6);
      expect(res.position[1]).toBeCloseTo(1, 6);
      expect(res.position[2]).toBeCloseTo(-2, 6);
    });
  });
});
