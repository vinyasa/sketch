import React, { useMemo, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useTexture, Edges, Line } from '@react-three/drei';
import useStore from '../store/useStore';
import { calculateGroupAABB } from '../utils/sceneGraph';
import { WOOD_TEXTURE_URLS } from '../utils/materialCatalogue';
import { PlaneMesh } from './boardRenderer/BoardSubMeshes';
import BoardMesh from './boardRenderer/BoardMesh';

const RecursiveNode = ({ nodeId, groups, boards, selectedItemIds, toggleSelection, textures, showEdges, constraintTargetMode, hoveredFaceData, setHoveredFaceData, modifierActive }) => {
  const isGroup = groups[nodeId] !== undefined;

  if (!isGroup) {
    const b = boards.find(x => x.id.toString() === nodeId);
    if (!b) return null;
    if (b.shape === 'plane') {
      return (
        <PlaneMesh
          b={b}
          selectedItemIds={selectedItemIds}
        />
      );
    }
    return (
      <BoardMesh
        b={b}
        selectedItemIds={selectedItemIds}
        toggleSelection={toggleSelection}
        textures={textures}
        showEdges={showEdges}
        constraintTargetMode={constraintTargetMode}
        hoveredFaceData={hoveredFaceData}
        setHoveredFaceData={setHoveredFaceData}
        modifierActive={modifierActive}
      />
    );
  }

  const g = groups[nodeId];
  if (g.visible === false) return null;

  const childGroups = Object.keys(groups).filter(k => groups[k].parentId === nodeId);
  const childBoards = boards.filter(b => b.parentId === nodeId);

  // Group proxy bounding box for constraint targeting
  let groupProxyBounds = null;
  if (constraintTargetMode?.active) {
    groupProxyBounds = calculateGroupAABB(nodeId, boards, groups);
  }

  return (
    <group name={g.name || nodeId}>
      {groupProxyBounds && (
        <mesh
          position={[groupProxyBounds.centerX, groupProxyBounds.centerY, groupProxyBounds.centerZ]}
          raycast={!modifierActive ? () => null : undefined}
          onClick={(e) => {
            if (!modifierActive) return;
            e.stopPropagation();
            const faceStr = e.faceIndex !== undefined ? ['x+', 'x-', 'y+', 'y-', 'z+', 'z-'][Math.floor(e.faceIndex / 2)] : null;
            toggleSelection(nodeId, e.shiftKey || e.ctrlKey || e.metaKey, faceStr);
          }}
          onPointerMove={(e) => {
            if (!modifierActive) return;
            e.stopPropagation();
            if (e.faceIndex !== undefined) {
              const fStr = ['x+', 'x-', 'y+', 'y-', 'z+', 'z-'][Math.floor(e.faceIndex / 2)];
              if (!hoveredFaceData || hoveredFaceData.id !== nodeId || hoveredFaceData.faceStr !== fStr) {
                setHoveredFaceData({ id: nodeId, faceStr: fStr });
              }
            }
          }}
          onPointerOut={(e) => {
            if (hoveredFaceData && hoveredFaceData.id === nodeId) {
              setHoveredFaceData(null);
            }
          }}
        >
          <boxGeometry args={[groupProxyBounds.width + 0.05, groupProxyBounds.height + 0.05, groupProxyBounds.depth + 0.05]} />
          <meshBasicMaterial color="#bc8a5f" transparent opacity={modifierActive ? 0.3 : 0} depthTest={false} wireframe={true} />
          
          {(modifierActive && hoveredFaceData && hoveredFaceData.id === nodeId) && (() => {
             const faceStr = hoveredFaceData.faceStr;
             let pos = [0, 0, 0], rot = [0, 0, 0];
             const w = groupProxyBounds.width / 2 + 0.05;
             const h = groupProxyBounds.height / 2 + 0.05;
             const d = groupProxyBounds.depth / 2 + 0.05;
             if (faceStr === 'x+') { pos = [w, 0, 0]; rot = [0, Math.PI / 2, 0]; }
             if (faceStr === 'x-') { pos = [-w, 0, 0]; rot = [0, -Math.PI / 2, 0]; }
             if (faceStr === 'y+') { pos = [0, h, 0]; rot = [-Math.PI / 2, 0, 0]; }
             if (faceStr === 'y-') { pos = [0, -h, 0]; rot = [Math.PI / 2, 0, 0]; }
             if (faceStr === 'z+') { pos = [0, 0, d]; rot = [0, 0, 0]; }
             if (faceStr === 'z-') { pos = [0, 0, -d]; rot = [0, Math.PI, 0]; }
             
             let planeW = faceStr.startsWith('x') ? groupProxyBounds.depth : groupProxyBounds.width;
             let planeH = faceStr.startsWith('y') ? groupProxyBounds.depth : groupProxyBounds.height;
             if (faceStr.startsWith('x')) planeH = groupProxyBounds.height;
             if (faceStr.startsWith('z')) planeH = groupProxyBounds.height;
             return (
               <mesh position={pos} rotation={rot} raycast={() => null}>
                 <planeGeometry args={[planeW, planeH]} />
                 <meshBasicMaterial color="#bc8a5f" transparent opacity={0.6} depthTest={false} side={THREE.DoubleSide} />
               </mesh>
             );
          })()}
        </mesh>
      )}

      {childGroups.map(k => (
        <RecursiveNode key={k} nodeId={k} groups={groups} boards={boards} selectedItemIds={selectedItemIds} toggleSelection={toggleSelection} textures={textures} showEdges={showEdges} constraintTargetMode={constraintTargetMode} hoveredFaceData={hoveredFaceData} setHoveredFaceData={setHoveredFaceData} modifierActive={modifierActive} />
      ))}
      {childBoards.map(b => (
        <RecursiveNode key={`b_${b.id}`} nodeId={b.id.toString()} groups={groups} boards={boards} selectedItemIds={selectedItemIds} toggleSelection={toggleSelection} textures={textures} showEdges={showEdges} constraintTargetMode={constraintTargetMode} hoveredFaceData={hoveredFaceData} setHoveredFaceData={setHoveredFaceData} modifierActive={modifierActive} />
      ))}
    </group>
  );
};

function WoodJoint({ boards, groups, selectedItemIds, toggleSelection, showEdges, showMeasurements, measurements, showBoundingBox, units, theme, constraintTargetMode, hoveredFaceData, setHoveredFaceData, modifierActive, constraints, measureMode }) {
  const definePlaneActive = useStore(s => s.definePlaneActive);
  const definePlaneFeatures = useStore(s => s.definePlaneFeatures || []);

  const planePoints = React.useMemo(() => {
    const pts = [];
    definePlaneFeatures.forEach(f => {
      if (f.type === 'point') pts.push(new THREE.Vector3(...f.pos));
      if (f.type === 'edge') {
        pts.push(new THREE.Vector3(...f.start));
        pts.push(new THREE.Vector3(...f.end));
      }
    });
    return pts;
  }, [definePlaneFeatures]);

  const isPlaneEstablished = planePoints.length >= 3;

  const planeVisual = React.useMemo(() => {
    if (!isPlaneEstablished) return null;
    const p0 = planePoints[0];
    const p1 = planePoints[1];
    const p2 = planePoints[2];

    const centroid = new THREE.Vector3().add(p0).add(p1).add(p2).multiplyScalar(1 / 3);
    const v1 = new THREE.Vector3().subVectors(p1, p0);
    const v2 = new THREE.Vector3().subVectors(p2, p0);
    const normal = new THREE.Vector3().crossVectors(v1, v2).normalize();

    if (normal.lengthSq() < 0.0001) return null;

    const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    return { centroid, quaternion, normal };
  }, [planePoints, isPlaneEstablished]);

  // WOOD_TEXTURE_URLS is a stable module-level object — safe to pass to useTexture()
  const textures = useTexture(WOOD_TEXTURE_URLS);

  Object.values(textures).forEach(t => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
  });

  const rootGroups = Object.keys(groups).filter(k => groups[k].parentId === null);
  const rootBoards = boards.filter(b => b.parentId === 'Workspace');

  // Orphaned boards: parentId references a group that doesn't exist in the groups map.
  // Render them as root-level boards so they're never invisible.
  const allGroupIds = new Set(Object.keys(groups));
  allGroupIds.add('Workspace');
  const orphanedBoards = boards.filter(b => !allGroupIds.has(b.parentId));

  const setThreeModelGroup = useStore(s => s.setThreeModelGroup);
  const groupRef = React.useRef();

  React.useEffect(() => {
    if (setThreeModelGroup && groupRef.current) {
      setThreeModelGroup(groupRef.current);
    }
    return () => {
      if (setThreeModelGroup) setThreeModelGroup(null);
    };
  }, [setThreeModelGroup]);

  return (
    <group ref={groupRef}>
      {rootGroups.map(k => (
        <RecursiveNode key={k} nodeId={k} groups={groups} boards={boards} selectedItemIds={selectedItemIds} toggleSelection={toggleSelection} textures={textures} showEdges={showEdges} constraintTargetMode={constraintTargetMode} hoveredFaceData={hoveredFaceData} setHoveredFaceData={setHoveredFaceData} modifierActive={modifierActive} />
      ))}
      {rootBoards.map(b => (
        b.shape === 'plane' ? (
          <PlaneMesh key={`root_${b.id}`} b={b} selectedItemIds={selectedItemIds} />
        ) : (
          <BoardMesh key={`root_${b.id}`} b={b} selectedItemIds={selectedItemIds} toggleSelection={toggleSelection} textures={textures} showEdges={showEdges} constraintTargetMode={constraintTargetMode} hoveredFaceData={hoveredFaceData} setHoveredFaceData={setHoveredFaceData} modifierActive={modifierActive} />
        )
      ))}
      {orphanedBoards.map(b => (
        b.shape === 'plane' ? (
          <PlaneMesh key={`orphan_${b.id}`} b={b} selectedItemIds={selectedItemIds} />
        ) : (
          <BoardMesh key={`orphan_${b.id}`} b={b} selectedItemIds={selectedItemIds} toggleSelection={toggleSelection} textures={textures} showEdges={showEdges} constraintTargetMode={constraintTargetMode} hoveredFaceData={hoveredFaceData} setHoveredFaceData={setHoveredFaceData} modifierActive={modifierActive} />
        )
      ))}

      {/* ── Define Plane Visualization ── */}
      {definePlaneActive && (
        <group>
          {/* If plane is not established, render the selected features */}
          {!isPlaneEstablished && definePlaneFeatures.map((f, idx) => {
            if (f.type === 'point') {
              return (
                <mesh position={f.pos} key={`plane-feat-pt-${idx}`} raycast={() => null}>
                  <sphereGeometry args={[0.2, 16, 16]} />
                  <meshBasicMaterial color="#ffcc00" depthTest={false} transparent opacity={0.9} />
                </mesh>
              );
            }
            if (f.type === 'edge') {
              return (
                <Line
                  points={[f.start, f.end]}
                  color="#ffcc00"
                  lineWidth={4}
                  depthTest={false}
                  transparent
                  opacity={0.9}
                  key={`plane-feat-edge-${idx}`}
                />
              );
            }
            return null;
          })}

          {/* If plane is established, render the semi-transparent cyan plane */}
          {isPlaneEstablished && planeVisual && (
            <mesh position={planeVisual.centroid} quaternion={planeVisual.quaternion} raycast={() => null}>
              <planeGeometry args={[48, 48]} />
              <meshBasicMaterial color="#00ffff" transparent opacity={0.125} side={THREE.DoubleSide} depthWrite={false} />
              <Edges color="#00ffff" scale={1} />
              <gridHelper args={[48, 24, '#00ffff', 'rgba(0, 243, 255, 0.2)']} rotation={[Math.PI / 2, 0, 0]} />
              <axesHelper args={[12]} />
            </mesh>
          )}
        </group>
      )}
    </group>
  );
}

export default WoodJoint;