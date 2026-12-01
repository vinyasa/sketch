import { describe, expect, it } from "vitest";
import { getSortedDims, isPlywoodBoard, packPlywoodSheets } from "./sheetPacker";

function makeBoard(overrides = {}) {
  return {
    id: overrides.id ?? 1,
    name: overrides.name ?? "Board",
    size: overrides.size ?? [30, 0.75, 20],
    lumberType: overrides.lumberType ?? "plywood",
    material: overrides.material ?? "pine",
    grainDirection: overrides.grainDirection ?? "length",
    visible: overrides.visible,
    ...overrides,
  };
}

describe("sheetPacker", () => {
  describe("getSortedDims", () => {
    it("sorts dimensions from largest to smallest", () => {
      expect(getSortedDims([0.75, 48, 24])).toEqual([48, 24, 0.75]);
    });

    it("falls back for invalid size input", () => {
      expect(getSortedDims(null)).toEqual([1, 1, 1]);
    });
  });

  describe("packPlywoodSheets", () => {
    it("ignores non-plywood and hidden boards", () => {
      const results = packPlywoodSheets([
        makeBoard({ id: 1, lumberType: "solid" }),
        makeBoard({ id: 2, visible: false }),
      ]);

      expect(results).toEqual([]);
    });

    it("groups plywood by thickness and material", () => {
      const results = packPlywoodSheets([
        makeBoard({ id: 1, material: "pine", size: [30, 0.75, 20] }),
        makeBoard({ id: 2, material: "pine", size: [18, 0.75, 12] }),
        makeBoard({ id: 3, material: "walnut", size: [18, 0.5, 12] }),
      ]);

      expect(results).toHaveLength(2);
      expect(
        results.map((group) => group.thickness).sort((a, b) => a - b),
      ).toEqual([0.5, 0.75]);
    });

    it("preserves wood grain orientation for wood materials", () => {
      const lengthGroup = packPlywoodSheets([
        makeBoard({
          id: 1,
          material: "pine",
          grainDirection: "length",
          size: [30, 0.75, 20],
        }),
      ]);
      const widthGroup = packPlywoodSheets([
        makeBoard({
          id: 2,
          material: "pine",
          grainDirection: "width",
          size: [30, 0.75, 20],
        }),
      ]);

      const lengthPlacement = lengthGroup[0].sheets[0].placements[0];
      const widthPlacement = widthGroup[0].sheets[0].placements[0];

      expect(lengthPlacement.w).toBe(20);
      expect(lengthPlacement.h).toBe(30);
      expect(lengthPlacement.rotated).toBe(false);

      expect(widthPlacement.w).toBe(30);
      expect(widthPlacement.h).toBe(20);
      expect(widthPlacement.rotated).toBe(true);
    });

    it("allows painted parts to rotate to fit a sheet better", () => {
      const results = packPlywoodSheets(
        [
          makeBoard({
            id: 1,
            material: { type: "color", hex: "#ffffff" },
            size: [70, 0.75, 40],
          }),
        ],
        "5x5",
      );

      const placement = results[0].sheets[0].placements[0];

      expect(placement.w).toBe(40);
      expect(placement.h).toBe(70);
      expect(placement.rotated).toBe(false);
    });

    it("creates multiple sheets when kerf prevents parts from sharing a single sheet", () => {
      const results = packPlywoodSheets([
        makeBoard({ id: 1, size: [96, 0.75, 24] }),
        makeBoard({ id: 2, size: [96, 0.75, 24] }),
        makeBoard({ id: 3, size: [96, 0.75, 24] }),
      ]);

      expect(results).toHaveLength(1);
      expect(results[0].sheets).toHaveLength(3);
      expect(
        results[0].sheets.every((sheet) => Array.isArray(sheet.placements)),
      ).toBe(true);
      expect(results[0].sheets.map((sheet) => sheet.placements.length)).toEqual(
        [1, 1, 1],
      );
    });

    it("computes sheet efficiency metrics", () => {
      const results = packPlywoodSheets([
        makeBoard({ id: 1, size: [48, 0.75, 24] }),
      ]);

      const sheet = results[0].sheets[0];
      expect(sheet.usedArea).toBe(48 * 24);
      expect(sheet.totalArea).toBe(48 * 96);
      expect(sheet.efficiency).toBeCloseTo(25);
    });

    it("uses inventory scraps smallest-area-first, omits unused scraps, and buys no full sheet when inventory suffices", () => {
      const boards = [
        makeBoard({ id: 1, material: "pine", size: [20, 0.75, 10] }),
      ];
      const inventory = [
        { id: "big", width: 48, height: 48, thickness: 0.75, material: "pine", label: "Big Scrap" },
        { id: "too-small", width: 8, height: 10, thickness: 0.75, material: "pine", label: "Tiny Scrap" },
        { id: "best-fit", width: 12, height: 24, thickness: 0.75, material: "pine", label: "Best Scrap" },
      ];

      const results = packPlywoodSheets(boards, "4x8", inventory, true);
      expect(results).toHaveLength(1);
      expect(results[0].sheets).toHaveLength(1);
      expect(results[0].sheets[0].isInventory).toBe(true);
      expect(results[0].sheets[0].id).toBe("inv_best-fit");
    });

    it("rotates orientation on inventory scraps when needed to fulfill parts without buying a full sheet", () => {
      const boards = [
        makeBoard({ id: 1, material: "pine", grainDirection: "length", size: [30, 0.75, 18] }),
      ];
      // Scrap entered as 48" wide x 24" tall: preferred (w=18, h=30) exceeds height 24",
      // rotated (w=30, h=18) fits cleanly on the 48" x 24" scrap!
      const inventory = [
        { id: "sideways", width: 48, height: 24, thickness: 0.75, material: "pine", label: "Sideways Scrap" },
      ];

      const results = packPlywoodSheets(boards, "4x8", inventory, true);
      expect(results[0].sheets).toHaveLength(1);
      expect(results[0].sheets[0].isInventory).toBe(true);
      expect(results[0].sheets[0].placements[0].w).toBe(30);
      expect(results[0].sheets[0].placements[0].h).toBe(18);
    });

    it("matches inventory across materials (preferring exact/any first) and never double-uses a scrap", () => {
      const boards = [
        makeBoard({ id: 1, material: "birch", size: [20, 0.75, 12] }),
        makeBoard({ id: 2, material: "walnut", size: [20, 0.75, 12] }),
      ];
      const inventory = [
        { id: "oak-scrap", width: 24, height: 24, thickness: 0.75, material: "white-oak", label: "Oak Scrap" },
        { id: "any-scrap", width: 24, height: 24, thickness: 0.75, material: "any", label: "Any Scrap" },
      ];

      const results = packPlywoodSheets(boards, "4x8", inventory, true);
      expect(results).toHaveLength(2);
      const birchGroup = results.find((g) => g.material.id === "birch");
      const walnutGroup = results.find((g) => g.material.id === "walnut");
      expect(birchGroup.sheets[0].id).toBe("inv_any-scrap");
      expect(walnutGroup.sheets[0].id).toBe("inv_oak-scrap");
      expect(results.every((g) => g.sheets.every((s) => s.isInventory))).toBe(true);
    });

    it("treats legacy material: 'Plywood' boards as plywood and supports includeInvisible", () => {
      const legacy = makeBoard({
        id: 10,
        lumberType: undefined,
        material: "Plywood",
        size: [24, 0.75, 12],
        visible: false,
      });

      expect(isPlywoodBoard(legacy)).toBe(true);
      expect(packPlywoodSheets([legacy], "4x8", [], true, false)).toEqual([]);

      const included = packPlywoodSheets([legacy], "4x8", [], true, true);
      expect(included).toHaveLength(1);
      expect(included[0].material).toEqual({ type: "wood", id: "pine" });
    });
  });
});
