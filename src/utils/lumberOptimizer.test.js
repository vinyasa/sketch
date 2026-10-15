import { describe, it, expect } from 'vitest';
import {
    getStockThickness,
    getStockWidth,
    calculateBoardFeet,
    isBoardEffectivelyVisible,
    packLinearLanes,
    optimizeSolidGroup,
    optimizeLumberPurchases
} from './lumberOptimizer';

describe('lumberOptimizer', () => {
    it('accurately resolves stock thickness and width', () => {
        expect(getStockThickness(0.75).nominal).toBe('1x');
        expect(getStockThickness(0.5).nominal).toBe('1x');
        expect(getStockThickness(1.5).nominal).toBe('2x');
        expect(getStockThickness(3.5).nominal).toBe('4x');

        expect(getStockWidth(1.5).nominal).toBe('2');
        expect(getStockWidth(3.5).nominal).toBe('4');
        expect(getStockWidth(5.5).nominal).toBe('6');
        expect(getStockWidth(7.25).nominal).toBe('8');
        expect(getStockWidth(9.25).nominal).toBe('10');
        expect(getStockWidth(11.25).nominal).toBe('12');
    });

    it('calculates board feet correctly', () => {
        // 2x4 @ 8ft = (2 * 4 * 8) / 12 = 5.333 bd ft
        const bdft2x4 = calculateBoardFeet(2, 4, 96);
        expect(bdft2x4).toBeCloseTo(5.333, 2);

        // 1x6 @ 10ft = (1 * 6 * 10) / 12 = 5.0 bd ft
        const bdft1x6 = calculateBoardFeet(1, 6, 120);
        expect(bdft1x6).toBeCloseTo(5.0, 2);
    });

    it('accurately determines effective visibility including group hierarchy', () => {
        const board1 = { id: 'b1', parentId: 'Workspace', visible: true };
        const board2 = { id: 'b2', parentId: 'Workspace', visible: false };
        const board3 = { id: 'b3', parentId: 'g1', visible: true };
        const groups = {
            g1: { parentId: 'Workspace', visible: false }
        };

        expect(isBoardEffectivelyVisible(board1, groups)).toBe(true);
        expect(isBoardEffectivelyVisible(board2, groups)).toBe(false);
        expect(isBoardEffectivelyVisible(board3, groups)).toBe(false);
    });

    it('packs 1D linear cuts and utilizes 10ft boards when allowed and beneficial', () => {
        // Two 50" boards:
        // In 8ft (96"): only 1 board fits per 8ft -> requires TWO 8ft boards (total 16 ft)
        // With 10ft (120") allowed: 50" + 0.125" kerf + 50" = 100.125" -> fits within ONE 10ft board!
        const parts = [
            { id: 1, name: 'Part 1', length: 50, width: 3.5, thickness: 0.75 },
            { id: 2, name: 'Part 2', length: 50, width: 3.5, thickness: 0.75 }
        ];

        const packed8FtOnly = packLinearLanes(parts, [96]);
        expect(packed8FtOnly.length).toBe(2);
        expect(packed8FtOnly[0].lengthFt).toBe(8);
        expect(packed8FtOnly[1].lengthFt).toBe(8);

        const packedWith10Ft = packLinearLanes(parts, [96, 120]);
        expect(packedWith10Ft.length).toBe(1);
        expect(packedWith10Ft[0].lengthFt).toBe(10);
    });

    it('rips wider boards into multiple widths to save waste and board feet', () => {
        // Two long narrow face frame pieces: each 1.5" wide, 70" long.
        // Without ripping: requires TWO 1x2 @ 8ft boards = 4 bd ft
        // With ripping: Two 1.5" pieces + 0.125" kerf = 3.125" -> fits inside ONE 1x4 (3.5" wide) @ 8ft = 2.67 bd ft
        const parts = [
            { id: 1, name: 'Stile L', length: 70, width: 1.5, thickness: 0.75, material: 'pine' },
            { id: 2, name: 'Stile R', length: 70, width: 1.5, thickness: 0.75, material: 'pine' }
        ];

        const unripped = optimizeSolidGroup(parts, { allowRipping: false, allow10Ft: false });
        expect(unripped.length).toBe(2);
        expect(unripped.every(b => b.nominal === '1x2')).toBe(true);

        const ripped = optimizeSolidGroup(parts, { allowRipping: true, allow10Ft: false });
        expect(ripped.length).toBe(1);
        expect(ripped[0].nominal).toBe('1x4');
        expect(ripped[0].isRipped).toBe(true);
        expect(ripped[0].lanes.length).toBe(2);
    });

    it('rips ten 3.5" boards into exactly five 1x8 boards without over-merging into a single board', () => {
        // e.g. 10 bed slats or rails: each 3.5" wide, 75" long
        // Unripped: 10 separate 1x4 boards
        // Ripped: 5 pairs of 3.5" boards (each pair + 1/8" kerf = 7.125" <= 7.25") -> exactly FIVE 1x8 boards
        const parts = Array.from({ length: 10 }, (_, i) => ({
            id: `part_${i}`,
            name: `Bed Slat ${i + 1}`,
            length: 75,
            width: 3.5,
            thickness: 0.75,
            material: 'pine'
        }));

        const ripped = optimizeSolidGroup(parts, { allowRipping: true, allow10Ft: false });
        expect(ripped.length).toBe(5);
        expect(ripped.every(b => b.nominal === '1x8')).toBe(true);
        expect(ripped.every(b => b.lanes.length === 2)).toBe(true);
    });

    it('generates a complete project purchase list with invisible board filter option', () => {
        const boards = [
            // Solid 1x4 board
            { id: 101, name: 'Table Apron', size: [48, 3.5, 0.75], lumberType: 'solid', material: 'pine', visible: true },
            // Invisible solid board
            { id: 102, name: 'Hidden Stretcher', size: [48, 3.5, 0.75], lumberType: 'solid', material: 'pine', visible: false },
            // Plywood sheet piece
            { id: 103, name: 'Cabinet Back', size: [30, 24, 0.75], lumberType: 'plywood', material: 'birch', visible: true }
        ];

        // 1. With includeInvisible: true (default)
        const resultInclude = optimizeLumberPurchases(boards, {
            includeInvisible: true,
            allowRipping: false,
            allow10Ft: false
        });

        // 2 solid boards + 1 plywood sheet in shopping list
        // Note: 48 + 48 + 0.125 kerf = 96.125" > 96", so two 8ft boards are correctly required
        const solidShoppingInclude = resultInclude.shoppingList.filter(s => s.type === 'solid');
        expect(solidShoppingInclude[0].qty).toBe(2);
        expect(resultInclude.metrics.totalSolidBoards).toBe(2);

        // 2. With includeInvisible: false
        const resultExclude = optimizeLumberPurchases(boards, {
            includeInvisible: false,
            allowRipping: false,
            allow10Ft: false
        });

        // Only 1 visible solid board (48") -> fits in one 8ft 1x4
        expect(resultExclude.metrics.totalSolidBoards).toBe(1);
        const solidShoppingExclude = resultExclude.shoppingList.filter(s => s.type === 'solid');
        expect(solidShoppingExclude[0].qty).toBe(1);
    });
});
