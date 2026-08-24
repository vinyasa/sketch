import { computeWorldAABB, collectChildBoards } from '../sceneGraph';
import { parseNum } from '../units';

/**
 * Generates individual wood strips/slats of identical dimensions placed side-by-side
 * to form a laminated cutting board assembly.
 */
export function generateCuttingBoard(cfg, boards, groups) {
  const W = parseNum(cfg.width, 12);
  const D = parseNum(cfg.depth, 20);
  const thickness = parseNum(cfg.thickness, 1.0);
  const boardWidth = parseNum(cfg.boardWidth, 1.0);
  const material = cfg.material || 'maple';

  const isEditing = !!cfg.editGroupId;
  const groupId = isEditing ? cfg.editGroupId : 'Cutting Board ' + Math.floor(Math.random() * 1000);

  const { editGroupId, ...savedParams } = cfg;
  let offset = [
    parseNum(cfg.offsetX, 0),
    parseNum(cfg.offsetY, 0),
    parseNum(cfg.offsetZ, 0)
  ];

  const oldIdMap = {};
  if (isEditing) {
    const childBoards = collectChildBoards(groupId, boards, groups);
    if (childBoards.length > 0) {
      const aabb = computeWorldAABB(childBoards);
      offset = [aabb.minX, aabb.minY, aabb.minZ];
    }
    childBoards.forEach(b => {
      oldIdMap[b.name] = b.id;
    });
  }

  const slatCount = Math.max(1, Math.round(W / boardWidth));
  const newBoards = [];
  const baseId = Date.now();

  for (let i = 0; i < slatCount; i++) {
    const name = `Strip ${i + 1}`;
    const assignedId = oldIdMap[name] || (baseId + i);
    const xCenter = boardWidth * i + boardWidth / 2;
    const yCenter = thickness / 2;
    const zCenter = D / 2;

    newBoards.push({
      id: assignedId,
      name,
      parentId: groupId,
      size: [boardWidth, thickness, D],
      position: [
        xCenter + offset[0],
        yCenter + offset[1],
        zCenter + offset[2]
      ],
      material,
      lumberType: 'solid_wood',
      grainDirection: 'length',
      joint: 'None',
      shape: 'box',
      operations: [],
      edgeJoints: []
    });
  }

  return {
    groupId,
    savedParams,
    newBoards,
    isEditing,
    thickness,
    boardWidth,
    slatCount
  };
}

