import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  buildDadoTool,
  buildBlindHoleTool,
  buildSubtractCutterGeometry,
  buildEdgeProfileTool,
} from './geometryBuilders';

describe('geometryBuilders coplanar overshoot', () => {
  it('overshoots the entry face of buildDadoTool while keeping the cut floor exact', () => {
    const targetSize = [24, 2, 12];
    const geo = buildDadoTool(targetSize, { face: 'top', depth: 0.5, width: 0.75 });
    geo.computeBoundingBox();

    // Top face of target is at y = +1.0; floor of 0.5" dado must be at y = +0.5
    expect(geo.boundingBox.min.y).toBeCloseTo(0.5, 6);
    // Entry face overshoots +1.0 slightly
    expect(geo.boundingBox.max.y).toBeGreaterThan(1.0);
    expect(geo.boundingBox.max.y).toBeCloseTo(1.01, 6);
  });

  it('overshoots the entry face of buildBlindHoleTool while keeping the hole bottom exact', () => {
    const targetSize = [10, 2, 10];
    const geo = buildBlindHoleTool(targetSize, { face: 'top', depth: 0.75, radius: 0.25 });
    geo.computeBoundingBox();

    // Top face of target is at y = +1.0; bottom of 0.75" blind hole must be at y = +0.25
    expect(geo.boundingBox.min.y).toBeCloseTo(0.25, 6);
    expect(geo.boundingBox.max.y).toBeGreaterThan(1.0);
  });

  it('overshoots only coplanar outward-facing cutter faces in buildSubtractCutterGeometry', () => {
    const targetSize = [10, 2, 4];
    // Cutter is 4x1x4 placed so its +y face is flush with target's +y face (y = +1),
    // its +z/-z faces are flush with target's +z/-z faces (z = ±2),
    // and its -y, +x, -x faces are interior to the target.
    const m = new THREE.Matrix4().makeTranslation(0, 0.5, 0);
    const geo = buildSubtractCutterGeometry(targetSize, {
      cutterSize: [4, 1, 4],
      cutterShape: 'box',
      relativeMatrix: m.toArray(),
    });
    geo.computeBoundingBox();

    // Interior faces remain exact
    expect(geo.boundingBox.min.x).toBeCloseTo(-2, 6);
    expect(geo.boundingBox.max.x).toBeCloseTo(2, 6);
    expect(geo.boundingBox.min.y).toBeCloseTo(0, 6);

    // Coplanar faces (+y, +z, -z) overshoot outward by 0.005
    expect(geo.boundingBox.max.y).toBeCloseTo(1.005, 6);
    expect(geo.boundingBox.min.z).toBeCloseTo(-2.005, 6);
    expect(geo.boundingBox.max.z).toBeCloseTo(2.005, 6);
  });

  it('does not overshoot opposite-facing touching faces', () => {
    const targetSize = [10, 2, 4];
    // Cutter sits on top of target (cutter bottom y=-1+2=+1 touches target top y=+1, opposite normals)
    const m = new THREE.Matrix4().makeTranslation(0, 2, 0);
    const geo = buildSubtractCutterGeometry(targetSize, {
      cutterSize: [4, 2, 4],
      cutterShape: 'box',
      relativeMatrix: m.toArray(),
    });
    geo.computeBoundingBox();

    expect(geo.boundingBox.min.y).toBeCloseTo(1, 6);
  });

  it('builds a rabbet edge-profile cutter with exact interior depth/width and outer overshoot', () => {
    const size = [20, 0.75, 10];
    const geo = buildEdgeProfileTool(size, {
      profile: 'rabbet',
      edge: 'y+z+',
      width: 0.75,
      depth: 0.375,
    });
    geo.computeBoundingBox();

    // Target face is y+ (y = +0.375); depth 0.375 cuts down to y = 0.0, overshoots outer y+ to 0.385
    expect(geo.boundingBox.min.y).toBeCloseTo(0, 6);
    expect(geo.boundingBox.max.y).toBeCloseTo(0.385, 6);
    // Adjacent edge is z+ (z = +5.0); width 0.75 cuts inward to z = 4.25, overshoots outer z+ to 5.01
    expect(geo.boundingBox.min.z).toBeCloseTo(4.25, 6);
    expect(geo.boundingBox.max.z).toBeCloseTo(5.01, 6);
    // Run axis (x) overshoots board length by +2"
    expect(geo.boundingBox.max.x - geo.boundingBox.min.x).toBeCloseTo(22, 6);
  });
});

