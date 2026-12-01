import { describe, expect, it } from 'vitest';
import { buildSolidBoardCuttingGuide } from './cuttingGuide';

describe('buildSolidBoardCuttingGuide', () => {
  it('computes cumulative cutEnd, numbering, and deduplicated cutMarks', () => {
    const board = {
      lengthInches: 96,
      actualWidth: 5.5,
      isRipped: false,
      lanes: [
        {
          width: 5.5,
          cuts: [
            { name: 'Rail A', length: 30, width: 5.5, offset: 0 },
            { name: 'Rail B', length: 24, width: 5.5, offset: 30.125 },
          ],
        },
      ],
    };

    const guide = buildSolidBoardCuttingGuide(board);

    expect(guide.lanes[0].cuts[0].cutNumber).toBe(1);
    expect(guide.lanes[0].cuts[0].cutEnd).toBe(30);
    expect(guide.lanes[0].cuts[1].cutNumber).toBe(2);
    expect(guide.lanes[0].cuts[1].cutEnd).toBe(54.125);
    expect(guide.cutMarks).toEqual([30, 54.125]);
  });

  it('detects pre-rip crosscut points when width changes within a single lane', () => {
    const board = {
      lengthInches: 96,
      actualWidth: 5.5,
      isRipped: false,
      lanes: [
        {
          width: 4.5,
          cuts: [
            { name: 'Wide Part', length: 40, width: 4.5, offset: 0 },
            { name: 'Narrow Part', length: 40, width: 1.5, offset: 40.125 },
          ],
        },
      ],
    };

    const guide = buildSolidBoardCuttingGuide(board);

    expect(guide.needsRip).toBe(true);
    expect(guide.crosscutBeforeRipPoints.length).toBe(2);
    expect(guide.crosscutBeforeRipPoints[0]).toMatchObject({
      position: 40,
      widthBefore: 4.5,
      widthAfter: 1.5,
      isEndOfWork: false,
    });
    expect(guide.crosscutBeforeRipPoints[1]).toMatchObject({
      position: 80.125,
      widthBefore: 1.5,
      widthAfter: 0,
      isEndOfWork: true,
      offcutLength: 15.875,
    });
  });

  it('detects pre-rip crosscut when multi-lane cut ends align cleanly', () => {
    const board = {
      lengthInches: 96,
      actualWidth: 7.25,
      isRipped: true,
      lanes: [
        {
          width: 3.5,
          cuts: [
            { name: 'Stile 1', length: 30, width: 3.5, offset: 0 },
            { name: 'Stile 2', length: 40, width: 3.5, offset: 30.125 },
          ],
        },
        {
          width: 3.5,
          cuts: [
            { name: 'Stile 3', length: 30, width: 3.5, offset: 0 },
          ],
        },
      ],
    };

    const guide = buildSolidBoardCuttingGuide(board);

    expect(guide.needsRip).toBe(true);
    expect(guide.crosscutBeforeRipPoints.length).toBe(2);
    expect(guide.crosscutBeforeRipPoints[0]).toMatchObject({
      position: 30,
      lanesBefore: 2,
      lanesAfter: 1,
      isEndOfWork: false,
    });
    expect(guide.crosscutBeforeRipPoints[1]).toMatchObject({
      position: 70.125,
      lanesBefore: 1,
      lanesAfter: 0,
      isEndOfWork: true,
    });
  });

  it('does not flag staggered intermediate cuts where another lane spans across', () => {
    const board = {
      lengthInches: 96,
      actualWidth: 7.25,
      isRipped: true,
      lanes: [
        {
          width: 3.5,
          cuts: [
            { name: 'Part 1', length: 40, width: 3.5, offset: 0 },
            { name: 'Part 2', length: 30, width: 3.5, offset: 40.125 },
          ],
        },
        {
          width: 3.5,
          cuts: [
            { name: 'Part 3', length: 50, width: 3.5, offset: 0 },
          ],
        },
      ],
    };

    const guide = buildSolidBoardCuttingGuide(board);

    // 40" is spanned by Part 3; 50" is spanned by Part 2; only 70.125" is a clean crosscut
    expect(guide.crosscutBeforeRipPoints.map((p) => p.position)).toEqual([70.125]);
    expect(guide.crosscutBeforeRipPoints[0].isEndOfWork).toBe(true);
  });

  it('marks full-width unripped boards as needsRip: false with no crosscutBeforeRipPoints', () => {
    const board = {
      lengthInches: 96,
      actualWidth: 5.5,
      isRipped: false,
      lanes: [
        {
          width: 5.5,
          cuts: [
            { name: 'Full Shelf', length: 36, width: 5.5, offset: 0 },
          ],
        },
      ],
    };

    const guide = buildSolidBoardCuttingGuide(board);

    expect(guide.needsRip).toBe(false);
    expect(guide.crosscutBeforeRipPoints).toEqual([]);
  });
});
