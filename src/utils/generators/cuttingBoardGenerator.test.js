import { describe, expect, it } from 'vitest';
import { generateCuttingBoard } from './cuttingBoardGenerator';

function makeWorkspaceGroup() {
  return {
    Workspace: {
      parentId: null,
      visible: true,
      isExpanded: true,
      name: 'Workspace',
    },
  };
}

describe('generateCuttingBoard', () => {
  it('generates the expected number of strips and correct positions', () => {
    const result = generateCuttingBoard(
      {
        width: 12,
        depth: 20,
        thickness: 1.0,
        boardWidth: 1.0,
        material: 'maple',
      },
      [],
      makeWorkspaceGroup()
    );

    expect(result.newBoards).toHaveLength(12);
    expect(result.groupId).toMatch(/^Cutting Board /);
    expect(result.slatCount).toBe(12);

    // Verify first strip
    const strip1 = result.newBoards[0];
    expect(strip1.name).toBe('Strip 1');
    expect(strip1.size).toEqual([1.0, 1.0, 20]);
    // xCenter = 0.5, yCenter = 0.5, zCenter = 10
    expect(strip1.position).toEqual([0.5, 0.5, 10]);
    expect(strip1.material).toBe('maple');
    expect(strip1.lumberType).toBe('solid_wood');

    // Verify last strip
    const strip12 = result.newBoards[11];
    expect(strip12.name).toBe('Strip 12');
    expect(strip12.size).toEqual([1.0, 1.0, 20]);
    // xCenter = 11.5, yCenter = 0.5, zCenter = 10
    expect(strip12.position).toEqual([11.5, 0.5, 10]);
  });

  it('correctly handles editing by preserving existing board IDs and offsets', () => {
    const initialResult = generateCuttingBoard(
      {
        width: 12,
        depth: 20,
        thickness: 1.0,
        boardWidth: 1.0,
        material: 'maple',
        offsetX: 5,
        offsetY: 2,
        offsetZ: -10,
      },
      [],
      makeWorkspaceGroup()
    );

    const firstStripId = initialResult.newBoards[0].id;
    const initialGroupId = initialResult.groupId;

    // Simulate editing that group
    const editResult = generateCuttingBoard(
      {
        width: 12,
        depth: 20,
        thickness: 1.25, // Change thickness
        boardWidth: 1.0,
        material: 'cherry', // Change material
        editGroupId: initialGroupId,
      },
      initialResult.newBoards,
      {
        ...makeWorkspaceGroup(),
        [initialGroupId]: {
          parentId: 'Workspace',
          name: 'Cutting Board',
          meta: { builder: 'cutting-board', params: initialResult.savedParams }
        }
      }
    );

    expect(editResult.groupId).toBe(initialGroupId);
    expect(editResult.newBoards).toHaveLength(12);

    const editedStrip1 = editResult.newBoards[0];
    expect(editedStrip1.id).toBe(firstStripId);
    expect(editedStrip1.size).toEqual([1.0, 1.25, 20]);
    expect(editedStrip1.material).toBe('cherry');
    // Position should be preserved relative to the bounding box of the old boards
    expect(editedStrip1.position).toEqual([5.5, 2.625, 0]); // new yCenter is 1.25 / 2 + 2 = 2.625
  });
});

