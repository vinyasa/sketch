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

  const { ripX, ripY, angle, kerf, kerfSide, cutAxis = 'x' } = ripCutParams;

  const W = board.size[0];
  const H = board.size[1];
  const D = board.size[2];

  const isZCut = cutAxis === 'z';
  const py = ripY - H / 2;
  const angleRad = (angle * Math.PI) / 180;

  // Blade dimensions:
  const bladeThickness = Math.max(0.01, kerf);
  const bladeHeight = H * 2.5;
  const bladeLength = (isZCut ? W : D) * 1.05;

  // Pivot adjustment
  const pivotVec = board.pivot ? new THREE.Vector3(...board.pivot) : new THREE.Vector3(0, 0, 0);

  let localShift = 0;
  if (kerfSide === 'left') {
    localShift = -bladeThickness / 2;
  } else if (kerfSide === 'right') {
    localShift = bladeThickness / 2;
  }

  const refPos = isZCut
    ? new THREE.Vector3(0, py, ripX - D / 2)
    : new THREE.Vector3(ripX - W / 2, py, 0);

  const localNormal = isZCut
    ? new THREE.Vector3(0, Math.sin(angleRad), Math.cos(angleRad)).normalize()
    : new THREE.Vector3(Math.cos(angleRad), Math.sin(angleRad), 0).normalize();

  const localBladePos = refPos.clone().addScaledVector(localNormal, localShift);
  const bladeRotation = isZCut ? [-angleRad, 0, 0] : [0, 0, angleRad];
  const refBoxArgs = isZCut ? [bladeLength, bladeHeight, 0.015] : [0.015, bladeHeight, bladeLength];
  const bladeBoxArgs = isZCut ? [bladeLength, bladeHeight, bladeThickness] : [bladeThickness, bladeHeight, bladeLength];

  return (
    <group position={board.position} rotation={board.orientation || [0, 0, 0]}>
      <group position={[-pivotVec.x, -pivotVec.y, -pivotVec.z]}>
        {/* Draw the reference mark (solid blue line) */}
        <mesh position={[refPos.x, refPos.y, refPos.z]} rotation={bladeRotation} raycast={() => null}>
          <boxGeometry args={refBoxArgs} />
          <meshBasicMaterial color="#00ffff" depthWrite={false} />
        </mesh>

        {/* Draw the blade/kerf (semi-transparent red box) */}
        <mesh position={[localBladePos.x, localBladePos.y, localBladePos.z]} rotation={bladeRotation} raycast={() => null}>
          <boxGeometry args={bladeBoxArgs} />
          <meshBasicMaterial color="#ff3b30" transparent opacity={0.45} depthWrite={false} />
        </mesh>

        {/* Blade outline */}
        <lineSegments position={[localBladePos.x, localBladePos.y, localBladePos.z]} rotation={bladeRotation} raycast={() => null}>
          <edgesGeometry args={[new THREE.BoxGeometry(...bladeBoxArgs)]} />
          <lineBasicMaterial color="#ff3b30" transparent opacity={0.8} />
        </lineSegments>
      </group>
    </group>
  );
}

