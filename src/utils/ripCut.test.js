import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createOperationSlice } from '../store/slices/operationSlice';

describe('ripCutBoard', () => {
  const createMockStore = (initialBoards) => {
    let mockState = {
      boards: initialBoards,
      constraints: {},
      selectedItemIds: initialBoards.map(b => b.id.toString()),
      ripCutActive: true,
      pushHistory: () => {},
      showToast: () => {},
      set: (update) => {
        mockState = { ...mockState, ...update };
      }
    };
    const get = () => mockState;
    const set = (update) => mockState.set(update);
    const slice = createOperationSlice(set, get);
    return { slice, getStoreState: () => mockState };
  };

  it('performs rip cut and removes kerf from Left side', () => {
    const { slice, getStoreState } = createMockStore([
      {
        id: 'board-1',
        name: 'Plank',
        size: [10, 2, 20], // Width=10, Thickness=2, Depth/Length=20
        position: [0, 0, 0],
        orientation: [0, 0, 0],
        operations: []
      }
    ]);

    // Cut at X=4 inches (distance from left edge), bevel=0, kerf=0.125, alignment='left'
    slice.ripCutBoard(['board-1'], 4, 1, 0, 0.125, 'left');

    const state = getStoreState();
    expect(state.ripCutActive).toBe(false);
    expect(state.boards.length).toBe(2);

    const leftPart = state.boards.find(b => b.name.includes('Left'));
    const rightPart = state.boards.find(b => b.name.includes('Right'));

    expect(leftPart).toBeDefined();
    expect(rightPart).toBeDefined();

    // Verify operations applied
    expect(leftPart.operations[0].type).toBe('subtract');
    expect(rightPart.operations[0].type).toBe('subtract');

    // With left alignment, left part is cut at X=4 - 0.125 = 3.875
    // and right part starts at X=4
  });

  it('performs rip cut and removes kerf from Right side', () => {
    const { slice, getStoreState } = createMockStore([
      {
        id: 'board-2',
        name: 'Plank 2',
        size: [10, 2, 20],
        position: [0, 0, 0],
        orientation: [0, 0, 0],
        operations: []
      }
    ]);

    // Cut at X=4, alignment='right'
    slice.ripCutBoard(['board-2'], 4, 1, 0, 0.125, 'right');

    const state = getStoreState();
    expect(state.boards.length).toBe(2);

    const leftPart = state.boards.find(b => b.name.includes('Left'));
    const rightPart = state.boards.find(b => b.name.includes('Right'));

    expect(leftPart).toBeDefined();
    expect(rightPart).toBeDefined();
  });

  it('cancels the cut if plane does not intersect the board', () => {
    const { slice, getStoreState } = createMockStore([
      {
        id: 'board-3',
        name: 'Plank 3',
        size: [10, 2, 20],
        position: [0, 0, 0],
        orientation: [0, 0, 0],
        operations: []
      }
    ]);

    // Try to cut at X=15 (completely outside the board size of 10)
    slice.ripCutBoard(['board-3'], 15, 1, 0, 0.125, 'left');

    const state = getStoreState();
    // Board should not be split
    expect(state.boards.length).toBe(1);
    expect(state.boards[0].id).toBe('board-3');
  });

  it('rips multiple boards in selection', () => {
    const { slice, getStoreState } = createMockStore([
      {
        id: 'board-a',
        name: 'Plank A',
        size: [10, 2, 20],
        position: [-6, 0, 0],
        orientation: [0, 0, 0],
        operations: []
      },
      {
        id: 'board-b',
        name: 'Plank B',
        size: [10, 2, 20],
        position: [6, 0, 0],
        orientation: [0, 0, 0],
        operations: []
      }
    ]);

    // Ripping both boards with reference 'board-a'
    // For 'board-a' (W=10, H=2, centered at [-6, 0, 0]),
    // local X=4 corresponds to world X = -6 - 5 + 4 = -7.
    // The cut plane is at world X = -7.
    // This plane intersects 'board-a' (which spans from -11 to -1)
    // but does NOT intersect 'board-b' (which spans from 1 to 11).
    slice.ripCutBoard(['board-a', 'board-b'], 4, 1, 0, 0.125, 'left');

    const state = getStoreState();
    // 'board-a' should be split (removing original, adding 2 parts), while 'board-b' remains intact.
    // Total boards = 2 split + 1 intact = 3.
    expect(state.boards.length).toBe(3);
    expect(state.boards.some(b => b.id === 'board-b')).toBe(true);
    expect(state.boards.some(b => b.name.includes('Plank A (Rip Left)'))).toBe(true);
    expect(state.boards.some(b => b.name.includes('Plank A (Rip Right)'))).toBe(true);
  });

  it('performs cut along X (slicing across Z) when cutAxis is z', () => {
    const { slice, getStoreState } = createMockStore([
      {
        id: 'board-z',
        name: 'Long Plank',
        size: [24, 1, 8], // Length along X=24, Thickness=1, Width along Z=8
        position: [0, 0, 0],
        orientation: [0, 0, 0],
        operations: []
      }
    ]);

    // Cut across Z at Z=3 inches (distance from Z- edge), bevel=0, kerf=0.125, alignment='left', cutAxis='z'
    slice.ripCutBoard(['board-z'], 3, 0.5, 0, 0.125, 'left', 'z');

    const state = getStoreState();
    expect(state.ripCutActive).toBe(false);
    expect(state.boards.length).toBe(2);

    const leftPart = state.boards.find(b => b.name.includes('Left'));
    const rightPart = state.boards.find(b => b.name.includes('Right'));

    expect(leftPart).toBeDefined();
    expect(rightPart).toBeDefined();
    expect(leftPart.operations[0].type).toBe('subtract');
    expect(rightPart.operations[0].type).toBe('subtract');

    // Out-of-bounds along Z should not split
    const { slice: slice2, getStoreState: getState2 } = createMockStore([
      {
        id: 'board-z2',
        name: 'Long Plank 2',
        size: [24, 1, 8],
        position: [0, 0, 0],
        orientation: [0, 0, 0],
        operations: []
      }
    ]);
    slice2.ripCutBoard(['board-z2'], 12, 0.5, 0, 0.125, 'left', 'z');
    expect(getState2().boards.length).toBe(1);
  });
});

