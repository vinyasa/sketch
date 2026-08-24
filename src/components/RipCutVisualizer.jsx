import React, { useMemo } from 'react';
import * as THREE from 'three';
import useStore from '../store/useStore';
import { collectChildBoards } from '../utils/sceneGraph';

export default function RipCutVisualizer() {
  const {
    boards,
    groups,
    selectedItemIds,
    ripCutActive,
    ripCutParams
  } = useStore();

  const targetBoardIds = useMemo(() => {
    const ids = [];
    selectedItemIds.forEach(id => {
      if (groups[id]) {
        ids.push(...collectChildBoards(id, boards, groups).filter(b => b.shape !== 'plane').map(b => b.id.toString()));
      } else if (boards.some(b => b.id.toString() === id && b.shape !== 'plane')) {
        ids.push(id.toString());
      }
    });
    return ids;
  }, [selectedItemIds, boards, groups]);

  if (!ripCutActive || targetBoardIds.length === 0) {
    return null;
  }

  // Reference board is the first target board
  const board = boards.find((b) => b.id.toString() === targetBoardIds[0]);
  if (!board || board.shape === 'plane') return null;

  const { ripX, ripY, angle, kerf, kerfSide } = ripCutParams;

  const W = board.size[0];
  const H = board.size[1];
  const D = board.size[2];

  const px = ripX - W / 2;
  const py = ripY - H / 2;

  const angleRad = (angle * Math.PI) / 180;

  // Blade dimensions:
  const bladeThickness = Math.max(0.01, kerf);
  const bladeHeight = H * 2.5;
  const bladeLength = D * 1.05;

  // Pivot adjustment
  const pivotVec = board.pivot ? new THREE.Vector3(...board.pivot) : new THREE.Vector3(0, 0, 0);

  // Position of the blade:
  // The specified point (reference line) is at local (px, py, 0).
  // Depending on kerfSide, we shift the blade relative to this line:
  // - left: blade is shifted to the left (negative side of normal), so its center is shifted by -kerf/2.
  // - right: blade is shifted to the right (positive side of normal), so its center is shifted by +kerf/2.
  // - centered: blade center is exactly on the line (shift = 0).
  let localShift = 0;
  if (kerfSide === 'left') {
    localShift = -bladeThickness / 2;
  } else if (kerfSide === 'right') {
    localShift = bladeThickness / 2;
  }

  // Correct local normal points along +Y for angle:
  const localNormal = new THREE.Vector3(Math.cos(angleRad), Math.sin(angleRad), 0).normalize();
  
  // Shifted local position:
  const localBladePos = new THREE.Vector3(px, py, 0).addScaledVector(localNormal, localShift);

  return (
    <group position={board.position} rotation={board.orientation || [0, 0, 0]}>
      <group position={[-pivotVec.x, -pivotVec.y, -pivotVec.z]}>
        {/* Draw the reference mark (solid blue line) */}
        <mesh position={[px, py, 0]} rotation={[0, 0, angleRad]} raycast={() => null}>
          <boxGeometry args={[0.015, H * 2.5, D * 1.05]} />
          <meshBasicMaterial color="#00ffff" depthWrite={false} />
        </mesh>

        {/* Draw the blade/kerf (semi-transparent red box) */}
        <mesh position={[localBladePos.x, localBladePos.y, localBladePos.z]} rotation={[0, 0, angleRad]} raycast={() => null}>
          <boxGeometry args={[bladeThickness, bladeHeight, bladeLength]} />
          <meshBasicMaterial color="#ff3b30" transparent opacity={0.45} depthWrite={false} />
        </mesh>

        {/* Blade outline */}
        <lineSegments position={[localBladePos.x, localBladePos.y, localBladePos.z]} rotation={[0, 0, angleRad]} raycast={() => null}>
          <edgesGeometry args={[new THREE.BoxGeometry(bladeThickness, bladeHeight, bladeLength)]} />
          <lineBasicMaterial color="#ff3b30" transparent opacity={0.8} />
        </lineSegments>
      </group>
    </group>
  );
}

