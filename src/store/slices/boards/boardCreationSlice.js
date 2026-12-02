export const createBoardCreationActions = (set, get) => ({
  manualAddBoard: () => {
    const {
      selectedItemIds,
      boards,
      groups,
      setNewBoardDialog
    } = get();
    const selectedBoard = selectedItemIds.length === 1 && boards.find(b => b.id.toString() === selectedItemIds[0]);
    const selectedGroup = selectedItemIds.length === 1 && Object.keys(groups).find(k => k === selectedItemIds[0]);
    const targetParent = selectedGroup || (selectedBoard ? selectedBoard.parentId : 'Workspace');
    setNewBoardDialog({
      name: 'New Component',
      parentId: targetParent,
      sizeX: 12,
      sizeY: 0.75,
      sizeZ: 12,
      position: [0, 0, 0]
    });
  },
  manualAddCylinder: () => {
    const {
      selectedItemIds,
      boards,
      groups,
      setNewBoardDialog
    } = get();
    const selectedBoard = selectedItemIds.length === 1 && boards.find(b => b.id.toString() === selectedItemIds[0]);
    const selectedGroup = selectedItemIds.length === 1 && Object.keys(groups).find(k => k === selectedItemIds[0]);
    const targetParent = selectedGroup || (selectedBoard ? selectedBoard.parentId : 'Workspace');
    const radius = 0.875; // 1.75" diameter — typical round furniture leg
    const height = 12;
    const diameter = radius * 2;
    setNewBoardDialog({
      name: 'Cylinder',
      parentId: targetParent,
      shape: 'cylinder',
      cylinder: {
        radius,
        axis: 'y'
      },
      sizeX: diameter,
      sizeY: height,
      sizeZ: diameter,
      position: [0, height / 2, 0]
    });
  },
  manualAddTaper: () => {
    const {
      selectedItemIds,
      boards,
      groups,
      setNewBoardDialog
    } = get();
    const selectedBoard = selectedItemIds.length === 1 && boards.find(b => b.id.toString() === selectedItemIds[0]);
    const selectedGroup = selectedItemIds.length === 1 && Object.keys(groups).find(k => k === selectedItemIds[0]);
    const targetParent = selectedGroup || (selectedBoard ? selectedBoard.parentId : 'Workspace');
    const w = 1.75,
      h = 12,
      d = 1.75;
    setNewBoardDialog({
      name: 'Tapered Leg',
      parentId: targetParent,
      shape: 'taper',
      taper: {
        angleLeft: 2,
        angleRight: 2,
        angleFront: 2,
        angleBack: 2
      },
      sizeX: w,
      sizeY: h,
      sizeZ: d,
      position: [0, h / 2, 0]
    });
  },
  manualAddArc: () => {
    const {
      selectedItemIds,
      boards,
      groups,
      setNewBoardDialog
    } = get();
    const selectedBoard = selectedItemIds.length === 1 && boards.find(b => b.id.toString() === selectedItemIds[0]);
    const selectedGroup = selectedItemIds.length === 1 && Object.keys(groups).find(k => k === selectedItemIds[0]);
    const targetParent = selectedGroup || (selectedBoard ? selectedBoard.parentId : 'Workspace');
    const radius = 12; // 12" radius corner piece
    const thickness = 0.75; // 3/4" material
    setNewBoardDialog({
      name: 'Arc / Curve',
      parentId: targetParent,
      shape: 'arc',
      arc: {
        startAngle: 0,
        endAngle: 90,
        innerRadius: 0,
        axis: 'y'
      },
      sizeX: radius,
      sizeY: thickness,
      sizeZ: radius,
      position: [0, thickness / 2, 0]
    });
  },
  manualAddCove: () => {
    const {
      selectedItemIds,
      boards,
      groups,
      setNewBoardDialog
    } = get();
    const selectedBoard = selectedItemIds.length === 1 && boards.find(b => b.id.toString() === selectedItemIds[0]);
    const selectedGroup = selectedItemIds.length === 1 && Object.keys(groups).find(k => k === selectedItemIds[0]);
    const targetParent = selectedGroup || (selectedBoard ? selectedBoard.parentId : 'Workspace');
    const width = 12;
    const height = 4;
    const thickness = 0.75;
    setNewBoardDialog({
      name: 'Cove / Arch',
      parentId: targetParent,
      shape: 'cove',
      cove: {
        edge: 'top',
        depth: 2,
        axis: 'z'
      },
      sizeX: width,
      sizeY: height,
      sizeZ: thickness,
      position: [0, height / 2, 0]
    });
  },
  manualAddHole: () => {
    const {
      selectedItemIds,
      boards,
      groups,
      setNewBoardDialog
    } = get();
    const selectedBoard = selectedItemIds.length === 1 && boards.find(b => b.id.toString() === selectedItemIds[0]);
    const selectedGroup = selectedItemIds.length === 1 && Object.keys(groups).find(k => k === selectedItemIds[0]);
    const targetParent = selectedGroup || (selectedBoard ? selectedBoard.parentId : 'Workspace');
    const sizeX = 12,
      sizeY = 12,
      sizeZ = 0.75;
    setNewBoardDialog({
      name: 'Panel with Hole',
      parentId: targetParent,
      shape: 'hole',
      hole: {
        radius: 2,
        offsetX: 0,
        offsetY: 0,
        axis: 'z'
      },
      sizeX,
      sizeY,
      sizeZ,
      position: [0, sizeY / 2, 0]
    });
  },
  handleComponentDelete: () => {
    const {
      setConfirmDialog,
      selectedItemIds,
      boards,
      pushHistory,
      setBoards,
      setSelectedItemIds
    } = get();
    const selectedBoard = selectedItemIds.length === 1 && boards.find(b => b.id.toString() === selectedItemIds[0]);
    const boardToDelete = selectedBoard;
    setConfirmDialog({
      message: `Are you sure you want to delete component "${boardToDelete.name}"? This action will permanently remove it from the project.`,
      onConfirm: () => {
        pushHistory();
        setBoards(prev => prev.filter(bd => bd.id !== boardToDelete.id));
        setSelectedItemIds(prev => prev.filter(id => id !== boardToDelete.id.toString()));
        setConfirmDialog(null);
      }
    });
  },
  handleMultiDelete: () => {
    const {
      setConfirmDialog,
      selectedItemIds,
      groups,
      boards,
      pushHistory,
      setBoards,
      setGroups,
      setSelectedItemIds,
      setConstraints
    } = get();
    const count = selectedItemIds.length;
    setConfirmDialog({
      message: `Delete ${count} selected item${count !== 1 ? 's' : ''}? This will remove all selected boards and assemblies (including their children) permanently.`,
      onConfirm: () => {
        pushHistory();
        const allGroupIdsToDel = new Set();
        const allBoardIdsToDel = new Set();
        const traverseGroup = gId => {
          allGroupIdsToDel.add(gId);
          Object.keys(groups).forEach(k => {
            if (groups[k].parentId === gId) traverseGroup(k);
          });
          boards.forEach(bd => {
            if (bd.parentId === gId) allBoardIdsToDel.add(bd.id.toString());
          });
        };
        selectedItemIds.forEach(id => {
          if (groups[id]) {
            traverseGroup(id);
          } else {
            allBoardIdsToDel.add(id);
          }
        });
        setBoards(prev => prev.filter(bd => !allBoardIdsToDel.has(bd.id.toString())));
        setGroups(prev => {
          const next = {
            ...prev
          };
          allGroupIdsToDel.forEach(id => delete next[id]);
          return next;
        });
        // Remove constraints that reference any deleted board
        setConstraints(prev => {
          const next = {};
          Object.entries(prev).forEach(([cId, c]) => {
            if (!allBoardIdsToDel.has(c.boardAId) && !allBoardIdsToDel.has(c.boardBId)) {
              next[cId] = c;
            }
          });
          return next;
        });
        setSelectedItemIds([]);
        setConfirmDialog(null);
      }
    });
  },
  handleNewBoardConfirm: () => {
    const {
      pushHistory,
      newBoardDialog,
      setBoards,
      defaultMaterial,
      setSelectedItemIds,
      setNewBoardDialog,
      units,
      addRecordedStep
    } = get();
    pushHistory();
    const newId = Date.now();

    // Carry through base shapes (box, taper, cylinder)
    const boardShape = newBoardDialog.shape;
    const boardTaper = newBoardDialog.taper;
    const boardCylinder = newBoardDialog.cylinder;

    // Translate cutting shapes into operations
    const boardArc = newBoardDialog.arc;
    const boardCove = newBoardDialog.cove;
    const boardHole = newBoardDialog.hole;
    const operations = [];
    if (boardArc) operations.push({
      id: Date.now() + 1,
      type: 'arc',
      ...boardArc
    });
    if (boardCove) operations.push({
      id: Date.now() + 2,
      type: 'cove',
      ...boardCove
    });
    if (boardHole) operations.push({
      id: Date.now() + 3,
      type: 'hole',
      ...boardHole
    });
    let finalShape = boardShape || 'box';
    if (['arc', 'cove', 'hole'].includes(finalShape)) {
      finalShape = 'box';
    }
    const sizes = [newBoardDialog.sizeX, newBoardDialog.sizeY, newBoardDialog.sizeZ];
    const sortedSizes = [...sizes].sort((a, b) => b - a);
    const width = sortedSizes[1] ?? 0;
    const defaultLumberType = newBoardDialog.lumberType || (width > 12 ? 'plywood' : 'solid');

    if (addRecordedStep) {
      const formatVal = (val) => {
        if (units === 'metric') {
          return `${(val * 25.4).toFixed(0)} mm`;
        }
        const standardFraction = val === 0.75 ? ' (3/4")' : val === 0.5 ? ' (1/2")' : val === 0.25 ? ' (1/4")' : val === 0.375 ? ' (3/8")' : '';
        return `${parseFloat(val.toFixed(4))}"${standardFraction}`;
      };

      const name = newBoardDialog.name || 'New Component';
      const posX = formatVal(newBoardDialog.position[0]);
      const posY = formatVal(newBoardDialog.position[1]);
      const posZ = formatVal(newBoardDialog.position[2]);
      const sizeX = formatVal(newBoardDialog.sizeX);
      const sizeY = formatVal(newBoardDialog.sizeY);
      const sizeZ = formatVal(newBoardDialog.sizeZ);

      const stepText = `Click the **Components** button in the header bar.\n` +
        `Click **Custom Board** and set its properties:\n` +
        `*   **Name:** \`${name}\`\n` +
        `*   **Length/X/Red dimension:** ${sizeX}\n` +
        `*   **Width/Z/Blue dimension:** ${sizeZ}\n` +
        `*   **Thickness/Y/Green dimension:** ${sizeY}\n` +
        `*   **Position:** [X: ${posX}, Y: ${posY}, Z: ${posZ}]\n` +
        `Click **Add Component**.`;

      addRecordedStep(stepText);
    }

    setBoards(prev => [...prev, {
      id: newId,
      name: newBoardDialog.name || 'New Component',
      parentId: newBoardDialog.parentId,
      size: sizes,
      position: newBoardDialog.position,
      material: newBoardDialog.material || defaultMaterial || 'pine',
      joint: 'None',
      shape: finalShape,
      operations,
      lumberType: defaultLumberType,
      grainDirection: 'length',
      ...(boardTaper ? {
        taper: boardTaper
      } : {}),
      ...(boardCylinder ? {
        cylinder: boardCylinder
      } : {})
    }]);
    setSelectedItemIds([newId.toString()]);
    setNewBoardDialog(null);
  },
});
