import React, { useMemo, useEffect } from 'react';
import * as THREE from 'three';
import { useGLTF, Edges } from '@react-three/drei';
import useStore from '../../store/useStore';
import { computeHardwareTransform } from '../../utils/hardwareCatalogue';
import { getFaceTriangles } from '../../utils/faceMeasurement';

// ── Hardware attachment renderer ─────────────────────────────────────────────
const HardwareAttachment = ({ hw, boardSize, boardId }) => {
  const { selectedHardwareId, setSelectedHardwareId, setSelectedItemIds, updateHardware } = useStore();
  const { scene } = useGLTF(hw.modelUrl);
  const clonedScene = useMemo(() => scene.clone(true), [scene]);
  const { position, rotation } = computeHardwareTransform(boardSize, hw.face, hw.offset);
  const isSelected = selectedHardwareId === hw.id;

  // Auto-scale on first load: if scale is still 1 and model is very small/large relative to board,
  // compute a sensible default. Models from Sketchfab are typically in meters, boards are in inches.
  useEffect(() => {
    if (hw.scale && hw.scale !== 1) return; // user already set a custom scale
    const box = new THREE.Box3().setFromObject(clonedScene);
    const modelSize = new THREE.Vector3();
    box.getSize(modelSize);
    const maxModelDim = Math.max(modelSize.x, modelSize.y, modelSize.z);
    if (maxModelDim <= 0) return;

    // Target: hardware should be roughly 1/3 the board's smallest face dimension
    const targetSize = Math.min(...boardSize) * 0.8;
    const autoScale = targetSize / maxModelDim;

    // Only auto-adjust if the ratio is very off (model is >5x too big or too small)
    if (autoScale < 0.2 || autoScale > 5) {
      const rounded = parseFloat(autoScale.toFixed(2));
      updateHardware(boardId, hw.id, { scale: rounded });
    }
  }, [clonedScene]); // only on first load

  // Combine face rotation with user-specified rotation
  const finalRotation = [
    rotation[0] + (hw.rotation?.[0] || 0),
    rotation[1] + (hw.rotation?.[1] || 0),
    rotation[2] + (hw.rotation?.[2] || 0),
  ];

  // Apply emissive highlight when selected
  useEffect(() => {
    clonedScene.traverse((child) => {
      if (child.isMesh && child.material) {
        const mat = child.material.clone();
        mat.emissive = new THREE.Color(isSelected ? '#bc8a5f' : '#000000');
        mat.emissiveIntensity = isSelected ? 0.6 : 0;
        child.material = mat;
      }
    });
  }, [clonedScene, isSelected]);

  return (
    <group
      position={position}
      rotation={finalRotation}
      scale={hw.scale || 1}
      userData={{ isHardware: true }}
      name={hw.name || hw.type || 'hardware'}
      onClick={(e) => {
        e.stopPropagation();
        setSelectedItemIds([boardId.toString()]);
        setSelectedHardwareId(hw.id);
      }}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}
    >
      <primitive object={clonedScene} />
    </group>
  );
};

const FaceHighlightMesh = ({ parentGeometry, normal, localPt, color, opacity }) => {
  const geom = useMemo(() => {
    if (!parentGeometry || !normal || !localPt) return null;
    const matchIndices = getFaceTriangles(parentGeometry, new THREE.Vector3(...normal), new THREE.Vector3(...localPt));
    if (matchIndices.length === 0) return null;

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', parentGeometry.getAttribute('position'));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(matchIndices), 1));
    return g;
  }, [parentGeometry, normal, localPt]);

  useEffect(() => {
    return () => {
      if (geom) geom.dispose();
    };
  }, [geom]);

  if (!geom) return null;

  return (
    <mesh geometry={geom} raycast={() => null}>
      <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} depthTest={false} side={THREE.DoubleSide} />
    </mesh>
  );
};


const PlaneMesh = ({ b, selectedItemIds }) => {
  const toggleSelection = useStore(s => s.toggleSelection);
  if (b.visible === false) return null;
  const isSelected = selectedItemIds.includes(b.id.toString());
  const euler = new THREE.Euler(...(b.orientation || [0, 0, 0]), 'YXZ');
  const quaternion = new THREE.Quaternion().setFromEuler(euler);

  return (
    <mesh
      position={b.position}
      quaternion={quaternion}
      onClick={(e) => {
        e.stopPropagation();
        toggleSelection(b.id.toString(), e.shiftKey || e.ctrlKey || e.metaKey);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'auto';
      }}
    >
      <planeGeometry args={[48, 48]} />
      <meshBasicMaterial
        color="#00ffff"
        transparent
        opacity={isSelected ? 0.25 : 0.1}
        side={THREE.DoubleSide}
        depthWrite={false}
      />
      <Edges color={isSelected ? '#00ffff' : 'rgba(0, 243, 255, 0.4)'} scale={1} />
      <gridHelper
        args={[48, 24, '#00ffff', isSelected ? 'rgba(0, 243, 255, 0.25)' : 'rgba(0, 243, 255, 0.1)']}
        rotation={[Math.PI / 2, 0, 0]}
      />
      <axesHelper args={[12]} />
    </mesh>
  );
};

export { HardwareAttachment, FaceHighlightMesh, PlaneMesh };