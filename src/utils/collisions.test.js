import { describe, expect, it } from 'vitest';
import { getOverlappingBoards } from './collisions';

function makeBoxWithRabbetedBottom(overrides = {}) {
  const rabbetWidth = overrides.rabbetWidth ?? 0.75;
  const rabbetDepth = overrides.rabbetDepth ?? 0.375;
  const enabled = overrides.enabled ?? true;
  const sideBottomY = overrides.sideBottomY ?? 0.375; // sits on top of 0.375" deep rabbet floor
  const sideThickness = overrides.sideThickness ?? 0.75;

  // Bottom: 20 x 0.75 x 12, Y in [0, 0.75], top face at Y = 0.75
  // 4 rabbets on top face (y+) along all 4 sides: width = 0.75, depth = 0.375
  const bottom = {
    id: 1,
    name: 'Bottom',
    size: [20, 0.75, 12],
    position: [10, 0.375, 6],
    operations: ['y+x-', 'y+x+', 'y+z-', 'y+z+'].map((edge, idx) => ({
      id: `rab_${idx}`,
      type: 'edge-profile',
      profile: 'rabbet',
      edge,
      width: rabbetWidth,
      depth: rabbetDepth,
      enabled,
    })),
  };

  const sideH = 10;
  const sideCenterY = sideBottomY + sideH / 2;

  const left = {
    id: 2,
    name: 'Left',
    size: [sideThickness, sideH, 12],
    position: [sideThickness / 2, sideCenterY, 6],
    operations: [],
  };
  const right = {
    id: 3,
    name: 'Right',
    size: [sideThickness, sideH, 12],
    position: [20 - sideThickness / 2, sideCenterY, 6],
    operations: [],
  };
  const back = {
    id: 4,
    name: 'Back',
    size: [20 - 2 * sideThickness, sideH, sideThickness],
    position: [10, sideCenterY, sideThickness / 2],
    operations: [],
  };
  const front = {
    id: 5,
    name: 'Front',
    size: [20 - 2 * sideThickness, sideH, sideThickness],
    position: [10, sideCenterY, 12 - sideThickness / 2],
    operations: [],
  };

  return [bottom, left, right, back, front];
}

describe('collisions rabbet edge-profile handling', () => {
  it('reports zero overlaps when all four box sides sit cleanly inside a 4-sided rabbeted bottom', () => {
    const boards = makeBoxWithRabbetedBottom();
    const { pairs, overlappingIds } = getOverlappingBoards(boards);

    expect(pairs).toEqual([]);
    expect(overlappingIds).toEqual([]);
  });

  it('still reports an overlap if a side extends deeper than the rabbet depth', () => {
    // Bottom top is 0.75, rabbet floor is 0.375; side drops down to Y = 0.25 (0.125" collision)
    const boards = makeBoxWithRabbetedBottom({ sideBottomY: 0.25 });
    const { pairs } = getOverlappingBoards(boards);

    expect(pairs.length).toBe(4);
  });

  it('still reports an overlap if a side is wider than the rabbet width', () => {
    // Rabbet width is 0.5", but sides are 0.75" thick (0.25" collision into inner lip)
    const boards = makeBoxWithRabbetedBottom({ rabbetWidth: 0.5, sideThickness: 0.75 });
    const { pairs } = getOverlappingBoards(boards);

    expect(pairs.length).toBe(4);
  });

  it('reports overlaps when the rabbet edge-profile operations are disabled', () => {
    const boards = makeBoxWithRabbetedBottom({ enabled: false });
    const { pairs } = getOverlappingBoards(boards);

    expect(pairs.length).toBe(4);
  });
});
