/**
 * Lumber Purchase & Cut List Optimization Utility
 *
 * Primary Goal: Minimize waste and save money.
 * Secondary Goal: Minimize cuts (prefer direct standard stock unless ripping yields meaningful savings).
 */

import { normalizeMaterial, WOOD_CATALOGUE } from './materialCatalogue';
import { packPlywoodSheets, SHEET_SIZES } from './sheetPacker';

// Standard softwoods nominal to actual dimensions (in inches)
export const NOMINAL_THICKNESSES = [
    { nominal: '1x', actual: 0.75, nomVal: 1 },
    { nominal: '5/4', actual: 1.0, nomVal: 1.25 },
    { nominal: '2x', actual: 1.5, nomVal: 2 },
    { nominal: '4x', actual: 3.5, nomVal: 4 }
];

export const NOMINAL_WIDTHS = [
    { nominal: '2', actual: 1.5, nomVal: 2 },
    { nominal: '3', actual: 2.5, nomVal: 3 },
    { nominal: '4', actual: 3.5, nomVal: 4 },
    { nominal: '6', actual: 5.5, nomVal: 6 },
    { nominal: '8', actual: 7.25, nomVal: 8 },
    { nominal: '10', actual: 9.25, nomVal: 10 },
    { nominal: '12', actual: 11.25, nomVal: 12 }
];

export const KERF = 0.125; // 1/8" saw kerf

/**
 * Find the smallest nominal thickness >= actual thickness
 */
export function getStockThickness(actualThick) {
    for (const t of NOMINAL_THICKNESSES) {
        if (actualThick <= t.actual + 0.001) {
            return t;
        }
    }
    // Custom thickness: round up to nearest 0.25"
    const rounded = Math.ceil(actualThick * 4) / 4;
    return { nominal: `${rounded}"`, actual: rounded, nomVal: rounded };
}

/**
 * Find the smallest nominal width >= actual width
 */
export function getStockWidth(actualW, thicknessNom = '1x') {
    if (thicknessNom === '4x') {
        return { nominal: '4', actual: 3.5, nomVal: 4 };
    }
    for (const w of NOMINAL_WIDTHS) {
        if (actualW <= w.actual + 0.001) {
            return w;
        }
    }
    const rounded = Math.ceil(actualW * 4) / 4;
    return { nominal: `${rounded}"`, actual: rounded, nomVal: rounded };
}

/**
 * Returns available stock widths for a given nominal thickness
 */
export function getAvailableStockWidths(thicknessNom) {
    if (thicknessNom === '4x') {
        return [{ nominal: '4', actual: 3.5, nomVal: 4 }];
    }
    return NOMINAL_WIDTHS;
}

/**
 * Calculates board feet for given dimensions in inches
 */
export function calculateBoardFeet(nomThickVal, nomWidthVal, lengthInches) {
    return (nomThickVal * nomWidthVal * (lengthInches / 12)) / 12;
}

/**
 * Check if a board is effectively visible considering both its own visibility and ancestor groups.
 */
export function isBoardEffectivelyVisible(board, groups = {}) {
    if (!board) return false;
    if (board.visible === false) return false;
    let parentId = board.parentId;
    while (parentId && parentId !== 'Workspace') {
        const ancestor = groups[parentId];
        if (!ancestor) break;
        if (ancestor.visible === false) return false;
        parentId = ancestor.parentId;
    }
    return true;
}

/**
 * 1D Bin Packing with Best-Fit Decreasing and 8ft / 10ft selection
 *
 * @param {Array} parts - Array of { id, name, length, width, thickness, ... }
 * @param {Array} allowedLengths - e.g. [96] or [96, 120]
 * @param {number} kerf - 1/8"
 * @returns {Array} List of packed boards
 */
export function packLinearLanes(parts, allowedLengths = [96], kerf = KERF) {
    if (!parts || parts.length === 0) return [];

    // Sort parts descending by length
    const sortedParts = [...parts].sort((a, b) => b.length - a.length);
    const boards = [];

    const defaultLength = allowedLengths[0] || 96;
    const maxLength = Math.max(...allowedLengths);

    for (const part of sortedParts) {
        let placed = false;
        let bestBoard = null;
        let minRemaining = Infinity;

        // Try placing in existing board
        for (const b of boards) {
            const addedLength = b.cuts.length > 0 ? kerf + part.length : part.length;
            if (b.usedLength + addedLength <= b.lengthInches + 0.001) {
                const remaining = b.lengthInches - (b.usedLength + addedLength);
                if (remaining < minRemaining) {
                    minRemaining = remaining;
                    bestBoard = b;
                }
            }
        }

        if (bestBoard) {
            const offset = bestBoard.cuts.length > 0 ? bestBoard.usedLength + kerf : 0;
            bestBoard.cuts.push({
                id: part.id,
                name: part.name,
                length: part.length,
                width: part.width,
                thickness: part.thickness,
                offset
            });
            bestBoard.usedLength += bestBoard.cuts.length > 1 ? kerf + part.length : part.length;
            placed = true;
        } else {
            // Need a new board: choose between 8ft (96) and 10ft (120)
            let chosenLength = defaultLength;
            if (part.length > defaultLength) {
                // Must use larger length if it fits
                if (part.length <= maxLength) {
                    chosenLength = maxLength;
                } else {
                    chosenLength = Math.ceil(part.length / 12) * 12; // custom long board
                }
            }

            boards.push({
                lengthInches: chosenLength,
                lengthFt: chosenLength / 12,
                usedLength: part.length,
                cuts: [{
                    id: part.id,
                    name: part.name,
                    length: part.length,
                    width: part.width,
                    thickness: part.thickness,
                    offset: 0
                }]
            });
        }
    }

    // Optimization Post-Pass if 10ft is allowed:
    // If we have an 8ft board and can upgrade an existing 8ft to 10ft to eliminate another board, or
    // if a 10ft board can be safely downgraded to 8ft without overflowing.
    if (allowedLengths.includes(120)) {
        // Downgrade any 10ft board that only uses <= 96"
        for (const b of boards) {
            if (b.lengthInches === 120 && b.usedLength <= 96) {
                b.lengthInches = 96;
                b.lengthFt = 8;
            }
        }

        // Try merging boards by upgrading to 10ft if it eliminates a board
        if (boards.length > 1) {
            for (let i = 0; i < boards.length; i++) {
                const b1 = boards[i];
                if (b1.lengthInches === 96) {
                    // Check if increasing b1 to 120 allows fitting all cuts from another board b2
                    for (let j = boards.length - 1; j > i; j--) {
                        const b2 = boards[j];
                        const neededExtra = b2.cuts.reduce((sum, c) => sum + c.length + kerf, 0);
                        if (b1.usedLength + neededExtra <= 120) {
                            // Merge b2 into b1 and upgrade b1 to 120
                            b1.lengthInches = 120;
                            b1.lengthFt = 10;
                            b2.cuts.forEach(c => {
                                const offset = b1.usedLength + kerf;
                                b1.cuts.push({ ...c, offset });
                                b1.usedLength += kerf + c.length;
                            });
                            boards.splice(j, 1);
                            break;
                        }
                    }
                }
            }
        }
    }

    return boards;
}

/**
 * Optimizes solid lumber boards of a specific (Material + Thickness) group.
 * Compares unripped standard sizing vs smart multi-width ripping.
 *
 * @param {Array} parts - list of solid parts
 * @param {Object} options - { allow10Ft, allowRipping, kerf }
 */
export function optimizeSolidGroup(parts, options = {}) {
    const { allow10Ft = false, allowRipping = true, kerf = KERF } = options;
    const allowedLengths = allow10Ft ? [96, 120] : [96];

    if (!parts || parts.length === 0) return [];

    const first = parts[0];
    const thickStock = getStockThickness(first.thickness);
    const availableWidths = getAvailableStockWidths(thickStock.nominal);

    // ── 1. Calculate Unripped Baseline ──
    // Each part is assigned to the smallest standard nominal width that fits it
    const partsByWidthNom = new Map();
    for (const part of parts) {
        const stockW = getStockWidth(part.width, thickStock.nominal);
        const key = stockW.nominal;
        if (!partsByWidthNom.has(key)) {
            partsByWidthNom.set(key, { stockW, parts: [] });
        }
        partsByWidthNom.get(key).parts.push(part);
    }

    const unrippedBoards = [];
    partsByWidthNom.forEach(({ stockW, parts: widthParts }) => {
        const linearBoards = packLinearLanes(widthParts, allowedLengths, kerf);
        linearBoards.forEach(lb => {
            const nomThickVal = thickStock.nomVal;
            const nomWidthVal = stockW.nomVal;
            const bdFt = calculateBoardFeet(nomThickVal, nomWidthVal, lb.lengthInches);
            const usedBdFt = calculateBoardFeet(nomThickVal, nomWidthVal, lb.usedLength);

            unrippedBoards.push({
                material: first.material,
                nominal: `${thickStock.nominal}${stockW.nominal}`,
                nominalThickness: thickStock.nominal,
                nominalWidth: stockW.nominal,
                actualThickness: thickStock.actual,
                actualWidth: stockW.actual,
                lengthFt: lb.lengthFt,
                lengthInches: lb.lengthInches,
                isRipped: false,
                lanes: [{
                    width: stockW.actual,
                    cuts: lb.cuts,
                    usedLength: lb.usedLength,
                    wasteLength: Math.max(0, lb.lengthInches - lb.usedLength)
                }],
                totalBoardFeet: bdFt,
                usedBoardFeet: usedBdFt,
                efficiency: lb.lengthInches > 0 ? (lb.usedLength / lb.lengthInches) * 100 : 100,
                ripCutsCount: 0
            });
        });
    });

    if (!allowRipping || availableWidths.length <= 1) {
        return unrippedBoards;
    }

    // ── 2. Smart Ripping Optimizer ──
    // Primary goal: Minimize waste and board feet / cost.
    // Secondary goal: Minimize cuts (penalize ripping so we only rip if savings > threshold).
    // Try combining pairs/triples of unripped boards into wider stock boards.
    let currentBoards = [...unrippedBoards];
    let improved = true;

    // A small cost penalty in board-feet per rip cut so we don't rip for negligible savings (e.g. 0.25 bd ft)
    const RIP_CUT_PENALTY_BD_FT = 0.25;

    while (improved) {
        improved = false;

        // Try merging two separate boards i and j into a single wider board
        for (let i = 0; i < currentBoards.length; i++) {
            for (let j = i + 1; j < currentBoards.length; j++) {
                const b1 = currentBoards[i];
                const b2 = currentBoards[j];

                // Calculate required combined width for all lanes in both boards
                const combinedLanes = [
                    ...b1.lanes,
                    ...b2.lanes
                ];
                const totalWidthNeeded = combinedLanes.reduce((sum, l) => sum + l.width, 0) + (combinedLanes.length - 1) * kerf;

                // Find smallest standard board that fits totalWidthNeeded
                const targetStockW = availableWidths.find(w => w.actual >= totalWidthNeeded - 0.001);
                if (!targetStockW) continue;

                // Target stock length
                const targetLength = Math.max(b1.lengthInches, b2.lengthInches);
                // Check if target length is allowed
                if (!allowedLengths.includes(targetLength) && targetLength <= 120 && allowedLengths.includes(120)) {
                    // allowed
                } else if (!allowedLengths.includes(targetLength)) {
                    continue;
                }

                const separateBdFt = b1.totalBoardFeet + b2.totalBoardFeet;
                const rippedBdFt = calculateBoardFeet(thickStock.nomVal, targetStockW.nomVal, targetLength);
                const extraRips = (b1.ripCutsCount || 0) + (b2.ripCutsCount || 0) + 1;

                // Calculate width waste
                const widthWasteInches = Math.max(0, targetStockW.actual - totalWidthNeeded);
                const widthWasteFraction = targetStockW.actual > 0 ? widthWasteInches / targetStockW.actual : 0;
                const widthWasteBdFt = widthWasteFraction * rippedBdFt;

                // Score comparison:
                // Primary: minimize board feet & waste (penalize width offcut waste).
                // Secondary: minimize cuts (penalize each rip cut).
                const boardEliminationBonus = 0.5;
                const ripPenalty = 0.2 * extraRips;
                const netSavings = (separateBdFt + boardEliminationBonus) - (rippedBdFt + widthWasteBdFt + ripPenalty);

                if (rippedBdFt <= separateBdFt + 0.001 && netSavings > 0) {
                    // Beneficial rip merge! Create the merged board
                    const combinedLanes = [
                        ...b1.lanes,
                        ...b2.lanes
                    ];

                    const usedBdFt = b1.usedBoardFeet + b2.usedBoardFeet;
                    const mergedBoard = {
                        material: first.material,
                        nominal: `${thickStock.nominal}${targetStockW.nominal}`,
                        nominalThickness: thickStock.nominal,
                        nominalWidth: targetStockW.nominal,
                        actualThickness: thickStock.actual,
                        actualWidth: targetStockW.actual,
                        lengthFt: targetLength / 12,
                        lengthInches: targetLength,
                        isRipped: true,
                        lanes: combinedLanes,
                        totalBoardFeet: rippedBdFt,
                        usedBoardFeet: usedBdFt,
                        efficiency: Math.min(100, (usedBdFt / rippedBdFt) * 100),
                        ripCutsCount: extraRips
                    };

                    currentBoards.splice(j, 1);
                    currentBoards.splice(i, 1, mergedBoard);
                    improved = true;
                    break;
                }
            }
            if (improved) break;
        }
    }

    return currentBoards;
}

/**
 * Main Lumber Purchase Optimizer Entry Point
 *
 * @param {Array} rawBoards - Array of board objects from workspace
 * @param {Object} options - Configuration options:
 *   - allow10Ft: boolean (default: false)
 *   - allowRipping: boolean (default: true)
 *   - kerf: number (default: 0.125)
 *   - units: 'imperial' | 'metric'
 *   - sheetSize: '4x8' | '5x5' | 'metric'
 *   - plywoodInventory: Array of inventory scraps
 *   - prioritizeInventory: boolean
 *   - includeInvisible: boolean (default: true)
 *   - groups: Object (group hierarchy for visibility calculation)
 */
export function optimizeLumberPurchases(rawBoards = [], options = {}) {
    const {
        allow10Ft = false,
        allowRipping = true,
        kerf = KERF,
        sheetSize = '4x8',
        plywoodInventory = [],
        prioritizeInventory = true,
        includeInvisible = true,
        groups = {}
    } = options;

    // 1. Filter out hardware and invisible boards if includeInvisible is false
    const validBoards = rawBoards.filter(b => {
        if (!b || b.shape === 'plane') return false;
        if (b.name && /slide|hardware|hinge|pull|knob|handle|bracket/i.test(b.name)) return false;
        if (!includeInvisible && !isBoardEffectivelyVisible(b, groups)) return false;
        return true;
    });

    // 2. Separate Plywood vs Solid
    const solidBoards = validBoards.filter(b => b.lumberType !== 'plywood');

    // 3. Process Plywood through Sheet Packer
    const packedPlywoodGroups = packPlywoodSheets(validBoards, sheetSize, plywoodInventory, prioritizeInventory);

    const plywoodSummary = [];
    const shoppingList = [];

    packedPlywoodGroups.forEach(grp => {
        const fullSheets = grp.sheets.filter(s => !s.isInventory);
        const scrapSheets = grp.sheets.filter(s => s.isInventory);
        const mat = normalizeMaterial(grp.material);
        const matLabel = mat.type === 'color' ? `Paint ${mat.hex}` : (WOOD_CATALOGUE[mat.id]?.label ?? mat.id);
        const thickLabel = `${grp.thickness}"`;
        const sizeLabel = SHEET_SIZES[sheetSize]?.label || '4\' × 8\'';

        plywoodSummary.push({
            material: grp.material,
            materialLabel: matLabel,
            thickness: grp.thickness,
            thicknessLabel: thickLabel,
            fullSheetCount: fullSheets.length,
            scrapSheetCount: scrapSheets.length,
            totalSheets: grp.sheets.length,
            sizeLabel,
            sheets: grp.sheets,
            efficiency: grp.sheets.length > 0
                ? grp.sheets.reduce((acc, s) => acc + s.efficiency, 0) / grp.sheets.length
                : 0
        });

        if (fullSheets.length > 0) {
            shoppingList.push({
                type: 'plywood',
                sku: `${thickLabel} ${matLabel} Plywood (${sizeLabel})`,
                description: `${sizeLabel} Sheet of ${thickLabel} ${matLabel} Plywood`,
                qty: fullSheets.length,
                material: matLabel,
                details: `${grp.thickness}" thickness`
            });
        }
    });

    // 4. Group Solid Lumber by Material + Normalized Thickness
    const solidGroups = new Map();
    solidBoards.forEach(b => {
        const dims = [...b.size].sort((a, c) => c - a);
        const length = dims[0];
        const width = dims[1];
        const thickness = dims[2];

        const mat = normalizeMaterial(b.material);
        const matId = typeof mat === 'string' ? mat : (mat.id || mat.hex || 'pine');
        const thickStock = getStockThickness(thickness);
        const groupKey = `${matId}|||${thickStock.actual}`;

        if (!solidGroups.has(groupKey)) {
            solidGroups.set(groupKey, {
                material: b.material,
                thicknessStock: thickStock,
                parts: []
            });
        }

        solidGroups.get(groupKey).parts.push({
            id: b.id,
            name: b.name,
            length,
            width,
            thickness,
            material: b.material
        });
    });

    // 5. Optimize Solid Lumber
    const purchasedSolidBoards = [];
    solidGroups.forEach(({ parts }) => {
        const optimized = optimizeSolidGroup(parts, { allow10Ft, allowRipping, kerf });
        purchasedSolidBoards.push(...optimized);
    });

    // 6. Aggregate Solid Lumber to Shopping List
    const solidSkuMap = new Map();
    purchasedSolidBoards.forEach(b => {
        const mat = normalizeMaterial(b.material);
        const matLabel = mat.type === 'color' ? `Paint ${mat.hex}` : (WOOD_CATALOGUE[mat.id]?.label ?? mat.id);
        const skuKey = `${b.nominal}|||${b.lengthFt}|||${matLabel}`;

        if (!solidSkuMap.has(skuKey)) {
            solidSkuMap.set(skuKey, {
                type: 'solid',
                sku: `${b.nominal} @ ${b.lengthFt} ft (${matLabel})`,
                nominal: b.nominal,
                lengthFt: b.lengthFt,
                material: matLabel,
                qty: 0,
                totalBoardFeet: 0,
                isRipped: false
            });
        }

        const entry = solidSkuMap.get(skuKey);
        entry.qty += 1;
        entry.totalBoardFeet += b.totalBoardFeet;
        if (b.isRipped) entry.isRipped = true;
    });

    solidSkuMap.forEach(item => {
        shoppingList.push({
            ...item,
            description: `${item.nominal} × ${item.lengthFt} ft ${item.material}`
        });
    });

    // Sort shopping list: Plywood first, then Solid sorted by nominal size
    shoppingList.sort((a, b) => {
        if (a.type !== b.type) return a.type === 'plywood' ? -1 : 1;
        return a.sku.localeCompare(b.sku);
    });

    // 7. Calculate Project Totals
    const totalSolidBoards = purchasedSolidBoards.length;
    const totalLinearFeet = purchasedSolidBoards.reduce((sum, b) => sum + b.lengthFt, 0);
    const totalSolidBoardFeet = purchasedSolidBoards.reduce((sum, b) => sum + b.totalBoardFeet, 0);
    const totalUsedSolidBoardFeet = purchasedSolidBoards.reduce((sum, b) => sum + b.usedBoardFeet, 0);
    const totalRipCuts = purchasedSolidBoards.reduce((sum, b) => sum + (b.ripCutsCount || 0), 0);

    const overallEfficiency = totalSolidBoardFeet > 0
        ? (totalUsedSolidBoardFeet / totalSolidBoardFeet) * 100
        : 100;

    return {
        plywoodSummary,
        purchasedSolidBoards,
        shoppingList,
        metrics: {
            totalSolidBoards,
            totalLinearFeet,
            totalSolidBoardFeet,
            totalUsedSolidBoardFeet,
            totalRipCuts,
            overallEfficiency: Math.min(100, overallEfficiency),
            overallWastePercent: Math.max(0, 100 - overallEfficiency)
        }
    };
}
