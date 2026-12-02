import * as THREE from 'three';

const FACE_HOVER_COLOR = '#00ffff';
const FACE_SELECTED_COLOR = '#0077ff';

const getFacePlaneTransform = (faceStr, size, offset = 0.01) => {
  let pos = [0, 0, 0], rot = [0, 0, 0];
  const w = size[0] / 2 + offset;
  const h = size[1] / 2 + offset;
  const d = size[2] / 2 + offset;
  if (faceStr === 'x+') { pos = [w, 0, 0]; rot = [0, Math.PI / 2, 0]; }
  if (faceStr === 'x-') { pos = [-w, 0, 0]; rot = [0, -Math.PI / 2, 0]; }
  if (faceStr === 'y+') { pos = [0, h, 0]; rot = [-Math.PI / 2, 0, 0]; }
  if (faceStr === 'y-') { pos = [0, -h, 0]; rot = [Math.PI / 2, 0, 0]; }
  if (faceStr === 'z+') { pos = [0, 0, d]; rot = [0, 0, 0]; }
  if (faceStr === 'z-') { pos = [0, 0, -d]; rot = [0, Math.PI, 0]; }

  const planeW = faceStr.startsWith('x') ? size[2] : size[0];
  const planeH = faceStr.startsWith('y') ? size[2] : size[1];
  return { pos, rot, planeW, planeH };
};

const getSemanticFace = (e, b) => {
  const hasBoxFaces = !b.shape || b.shape === 'taper';
  if (hasBoxFaces && e.faceIndex !== undefined) {
    return ['x+', 'x-', 'y+', 'y-', 'z+', 'z-'][Math.floor(e.faceIndex / 2)];
  }
  // For curved geometries (cylinder/disc), convert click to local space
  // and find closest AABB plane.
  if (e.point && e.object) {
    const localPt = e.object.worldToLocal(e.point.clone());
    const hw = b.size[0] / 2;
    const hh = b.size[1] / 2;
    const hd = b.size[2] / 2;
    const dists = {
      'x+': Math.abs(hw - localPt.x),
      'x-': Math.abs(-hw - localPt.x),
      'y+': Math.abs(hh - localPt.y),
      'y-': Math.abs(-hh - localPt.y),
      'z+': Math.abs(hd - localPt.z),
      'z-': Math.abs(-hd - localPt.z),
    };
    let bestFace = null;
    let minDist = Infinity;
    for (const [face, d] of Object.entries(dists)) {
      if (d < minDist) {
        minDist = d;
        bestFace = face;
      }
    }
    return bestFace;
  }
  return null;
};

// ── Convert a local face string to its world-facing direction ────────────
// Used when storing constraint faces so the solver (which works in world
// space) snaps on the correct axis.  For unoriented boards this is identity.
const localFaceToWorld = (localFace, orientation) => {
  if (!localFace) return localFace;
  const [rx, ry, rz] = orientation || [0, 0, 0];
  if (rx === 0 && ry === 0 && rz === 0) return localFace;

  const axisIdx = localFace[0] === 'x' ? 0 : localFace[0] === 'y' ? 1 : 2;
  const sign = localFace[1] === '+' ? 1 : -1;
  const localN = [0, 0, 0];
  localN[axisIdx] = sign;

  // Three.js YXZ Euler order: a=cos(x),b=sin(x),c=cos(y),d=sin(y),e=cos(z),f=sin(z)
  const a = Math.cos(rx), b = Math.sin(rx);
  const c = Math.cos(ry), d = Math.sin(ry);
  const e = Math.cos(rz), f = Math.sin(rz);
  const ce = c*e, cf = c*f, de = d*e, df = d*f;
  // Row-major rotation matrix (from Three.js makeRotationFromEuler YXZ)
  const R = [
    [ce+df*b,  de*b-cf,  a*d ],
    [a*f,      a*e,     -b   ],
    [cf*b-de,  df+ce*b,  a*c ],
  ];
  const worldN = [
    R[0][0] * localN[0] + R[0][1] * localN[1] + R[0][2] * localN[2],
    R[1][0] * localN[0] + R[1][1] * localN[1] + R[1][2] * localN[2],
    R[2][0] * localN[0] + R[2][1] * localN[1] + R[2][2] * localN[2],
  ];

  let bestAxis = 0, bestAbs = 0;
  for (let i = 0; i < 3; i++) {
    const a2 = Math.abs(worldN[i]);
    if (a2 > bestAbs) { bestAbs = a2; bestAxis = i; }
  }
  return ['x', 'y', 'z'][bestAxis] + (worldN[bestAxis] > 0 ? '+' : '-');
};


const getGeometryFeatures = (geometry, localPt, thresholdCorner = 0.35, thresholdEdge = 0.15) => {
  const posAttr = geometry.getAttribute('position');
  if (!posAttr) return null;

  const indexAttr = geometry.index;
  const vertexCount = posAttr.count;

  let closestVertex = null;
  let minVertexDist = Infinity;

  const tempV = new THREE.Vector3();
  for (let i = 0; i < vertexCount; i++) {
    tempV.fromBufferAttribute(posAttr, i);
    const dist = tempV.distanceTo(localPt);
    if (dist < minVertexDist) {
      minVertexDist = dist;
      closestVertex = tempV.clone();
    }
  }

  let closestEdgeStart = null;
  let closestEdgeEnd = null;
  let minEdgeDist = Infinity;

  const getDistanceToSegment = (P, A, B) => {
    const ab = new THREE.Vector3().subVectors(B, A);
    const ap = new THREE.Vector3().subVectors(P, A);
    const abLenSq = ab.lengthSq();
    if (abLenSq < 0.0001) return P.distanceTo(A);
    let t = ap.dot(ab) / abLenSq;
    t = Math.max(0, Math.min(1, t));
    const closest = A.clone().addScaledVector(ab, t);
    return P.distanceTo(closest);
  };

  const processEdge = (A, B) => {
    if (A.distanceTo(B) < 0.001) return;
    const dist = getDistanceToSegment(localPt, A, B);
    if (dist < minEdgeDist) {
      minEdgeDist = dist;
      closestEdgeStart = A.clone();
      closestEdgeEnd = B.clone();
    }
  };

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();

  if (indexAttr) {
    const indexCount = indexAttr.count;
    for (let i = 0; i < indexCount; i += 3) {
      const idxA = indexAttr.getX(i);
      const idxB = indexAttr.getX(i + 1);
      const idxC = indexAttr.getX(i + 2);

      vA.fromBufferAttribute(posAttr, idxA);
      vB.fromBufferAttribute(posAttr, idxB);
      vC.fromBufferAttribute(posAttr, idxC);

      processEdge(vA, vB);
      processEdge(vB, vC);
      processEdge(vC, vA);
    }
  } else {
    for (let i = 0; i < vertexCount; i += 3) {
      vA.fromBufferAttribute(posAttr, i);
      vB.fromBufferAttribute(posAttr, i + 1);
      vC.fromBufferAttribute(posAttr, i + 2);

      processEdge(vA, vB);
      processEdge(vB, vC);
      processEdge(vC, vA);
    }
  }

  if (minVertexDist < thresholdCorner) {
    return { type: 'corner', point: closestVertex, dist: minVertexDist };
  }

  if (minEdgeDist < thresholdEdge) {
    return { type: 'edge', start: closestEdgeStart, end: closestEdgeEnd, dist: minEdgeDist };
  }

  return null;
};

export {
  FACE_HOVER_COLOR,
  FACE_SELECTED_COLOR,
  getFacePlaneTransform,
  getSemanticFace,
  localFaceToWorld,
  getGeometryFeatures,
};