import * as THREE from "three";

export const createRipCutActions = (set, get) => ({
  ripCutBoard: (targetBoardIds, ripX, ripY, ripAngle, ripKerf, kerfSide = 'left', cutAxis = 'x') => {
    const { boards, pushHistory, setBoards, showToast, constraints } = get();
    // Pick the reference board (first target board) to establish the local-to-world cut plane
    const refBoard = boards.find((b) => b.id.toString() === targetBoardIds[0]?.toString());
    if (!refBoard) return;

    const W_ref = refBoard.size[0];
    const H_ref = refBoard.size[1];
    const D_ref = refBoard.size[2];
    const isZCut = cutAxis === 'z';

    const py = ripY - H_ref / 2;
    const angleRad = (ripAngle * Math.PI) / 180;
    const localNormal = isZCut
      ? new THREE.Vector3(0, Math.sin(angleRad), Math.cos(angleRad)).normalize()
      : new THREE.Vector3(Math.cos(angleRad), Math.sin(angleRad), 0).normalize();
    const localCentroid = isZCut
      ? new THREE.Vector3(0, py, ripX - D_ref / 2)
      : new THREE.Vector3(ripX - W_ref / 2, py, 0);

    const getBoardWorldMatrix = (b) => {
      const euler = new THREE.Euler(...(b.orientation || [0, 0, 0]), "YXZ");
      const matrix = new THREE.Matrix4().compose(
        new THREE.Vector3(...b.position),
        new THREE.Quaternion().setFromEuler(euler),
        new THREE.Vector3(1, 1, 1),
      );
      if (b.pivot) {
        matrix.multiply(
          new THREE.Matrix4().makeTranslation(
            -b.pivot[0],
            -b.pivot[1],
            -b.pivot[2],
          ),
        );
      }
      return matrix;
    };

    const Wb_ref = getBoardWorldMatrix(refBoard);
    const worldCentroid = localCentroid.clone().applyMatrix4(Wb_ref);
    const worldNormal = localNormal.clone().transformDirection(Wb_ref).normalize();

    // Check intersection using corners
    const getWorldCorners = (b) => {
      const hw = b.size[0] / 2;
      const hh = b.size[1] / 2;
      const hd = b.size[2] / 2;
      const localCorners = [
        new THREE.Vector3(-hw, -hh, -hd),
        new THREE.Vector3(hw, -hh, -hd),
        new THREE.Vector3(-hw, hh, -hd),
        new THREE.Vector3(hw, hh, -hd),
        new THREE.Vector3(-hw, -hh, hd),
        new THREE.Vector3(hw, -hh, hd),
        new THREE.Vector3(-hw, hh, hd),
        new THREE.Vector3(hw, hh, hd),
      ];
      if (b.pivot) {
        const pivotVec = new THREE.Vector3(...b.pivot);
        localCorners.forEach((c) => c.sub(pivotVec));
      }
      const euler = new THREE.Euler(...(b.orientation || [0, 0, 0]), "YXZ");
      const pos = new THREE.Vector3(...b.position);
      return localCorners.map((c) => {
        c.applyEuler(euler);
        c.add(pos);
        return c;
      });
    };

    // Calculate cut plane boundaries for Part 1 (Left) and Part 2 (Right)
    let centroid1 = worldCentroid.clone();
    let centroid2 = worldCentroid.clone();

    if (kerfSide === 'left') {
      centroid1.addScaledVector(worldNormal, -ripKerf);
      centroid2.addScaledVector(worldNormal, 0);
    } else if (kerfSide === 'right') {
      centroid1.addScaledVector(worldNormal, 0);
      centroid2.addScaledVector(worldNormal, ripKerf);
    } else {
      // centered
      centroid1.addScaledVector(worldNormal, -ripKerf / 2);
      centroid2.addScaledVector(worldNormal, ripKerf / 2);
    }

    const L = 500;
    const w = worldNormal.clone().normalize();
    let u = Math.abs(w.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    u.cross(w).normalize();
    const v = new THREE.Vector3().crossVectors(w, u).normalize();
    const cutterRotMatrix = new THREE.Matrix4().makeBasis(u, v, w);

    let nextBoards = [...boards];
    let newConstraints = { ...constraints };
    let didCutAny = false;
    let boardsToRemove = [];
    let boardsToAdd = [];

    // Filter actual selected boards (physical boards)
    const boardsToRip = boards.filter(b => targetBoardIds.includes(b.id.toString()) && b.shape !== 'plane');

    boardsToRip.forEach((b) => {
      const corners = getWorldCorners(b);
      let numPos = 0;
      let numNeg = 0;
      corners.forEach((c) => {
        const dist = new THREE.Vector3().subVectors(c, worldCentroid).dot(worldNormal);
        if (dist > 0.001) numPos++;
        else if (dist < -0.001) numNeg++;
      });

      // If the board does not intersect the cut plane, do not split it
      if (numPos === 0 || numNeg === 0) {
        return;
      }

      didCutAny = true;
      boardsToRemove.push(b.id.toString());

      const id1 = b.id.toString() + "_rip1_" + Date.now();
      const id2 = b.id.toString() + "_rip2_" + Date.now();
      const Wb = getBoardWorldMatrix(b);

      // Cutter 1 for Part 1 (Left, negative side of plane): removes positive half-space
      const cutterPos1 = centroid1.clone().addScaledVector(worldNormal, L / 2);
      const Wc1 = new THREE.Matrix4().compose(
        cutterPos1,
        new THREE.Quaternion().setFromRotationMatrix(cutterRotMatrix),
        new THREE.Vector3(1, 1, 1),
      );
      const relativeMatrix1 = Wb.clone().invert().multiply(Wc1);
      const op1 = {
        id: Date.now() + 10 + Math.random(),
        type: "subtract",
        cutterName: "Rip Cut (Left)",
        cutterId: "rip-cutter-left-" + Date.now(),
        cutterSize: [L, L, L],
        cutterShape: "box",
        relativeMatrix: relativeMatrix1.elements.slice(),
      };
      const newBoard1 = {
        ...b,
        id: id1,
        name: `${b.name} (Rip Left)`,
        operations: [...(b.operations || []), op1],
      };

      // Cutter 2 for Part 2 (Right, positive side of plane): removes negative half-space
      const cutterPos2 = centroid2.clone().addScaledVector(worldNormal, -L / 2);
      const Wc2 = new THREE.Matrix4().compose(
        cutterPos2,
        new THREE.Quaternion().setFromRotationMatrix(cutterRotMatrix),
        new THREE.Vector3(1, 1, 1),
      );
      const relativeMatrix2 = Wb.clone().invert().multiply(Wc2);
      const op2 = {
        id: Date.now() + 20 + Math.random(),
        type: "subtract",
        cutterName: "Rip Cut (Right)",
        cutterId: "rip-cutter-right-" + Date.now(),
        cutterSize: [L, L, L],
        cutterShape: "box",
        relativeMatrix: relativeMatrix2.elements.slice(),
      };
      const newBoard2 = {
        ...b,
        id: id2,
        name: `${b.name} (Rip Right)`,
        operations: [...(b.operations || []), op2],
      };

      boardsToAdd.push(newBoard1, newBoard2);

      // Remove related constraints
      Object.entries(newConstraints).forEach(([cId, c]) => {
        const involvesOriginal =
          c.boardAId?.toString() === b.id.toString() ||
          c.boardBId?.toString() === b.id.toString();
        if (involvesOriginal) {
          delete newConstraints[cId];
        }
      });
    });

    if (!didCutAny) {
      showToast("⚠️ The rip cut plane does not intersect any selected board.");
      return;
    }

    pushHistory();

    nextBoards = nextBoards.filter((b) => !boardsToRemove.includes(b.id.toString()));
    nextBoards.push(...boardsToAdd);

    set({
      boards: nextBoards,
      constraints: newConstraints,
      selectedItemIds: boardsToAdd.map(b => b.id.toString()),
      ripCutActive: false,
    });

    showToast("✅ Boards ripped successfully.");
  },
});
