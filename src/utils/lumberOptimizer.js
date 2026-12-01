/**
 * Lumber Purchase & Cut List Optimization Utility
 *
 * Primary Goal: Minimize waste and save money.
 * Secondary Goal: Minimize cuts (prefer direct standard stock unless ripping yields meaningful savings).
 */

import { normalizeMaterial, WOOD_CATALOGUE } from './materialCatalogue';
import { packPlywoodSheets, isPlywoodBoard, SHEET_SIZES } from './sheetPacker';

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

export const PURCHASE_WIDTH_OPTIONS = [6, 8, 10, 12];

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
export function getStockWidth(actualW, thicknessNom = '1x', availableWidths = null) {
    if (thicknessNom === '4x') {
        return { nominal: '4', actual: 3.5, nomVal: 4 };
    }
    const candidates = (Array.isArray(availableWidths) && availableWidths.length > 0)
        ? availableWidths
        : NOMINAL_WIDTHS;
    for (const w of candidates) {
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
export function getAvailableStockWidths(thicknessNom, allowedNomWidths = null) {
    if (thicknessNom === '4x') {
        return [{ nominal: '4', actual: 3.5, nomVal: 4 }];
    }
    if (Array.isArray(allowedNomWidths) && allowedNomWidths.length > 0) {
        const allowedSet = new Set(allowedNomWidths.map(Number));
        const filtered = NOMINAL_WIDTHS.filter(w => allowedSet.has(w.nomVal));
        if (filtered.length > 0) {
            return filtered;
        }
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

function computeBoardUsage(lanes, stockW, lengthInches, totalBoardFeet) {
    let usedArea = 0;
    for (const lane of lanes) {
        for (const cut of lane.cuts) {
            usedArea += cut.length * Math.min(cut.width, stockW.actual);
        }
    }
    const totalArea = stockW.actual * lengthInches;
    const ratio = totalArea > 0 ? Math.min(1, usedArea / totalArea) : 1;
    return {
        usedBoardFeet: totalBoardFeet * ratio,
        efficiency: ratio * 100
    };
}

/**
 * Optimizes solid lumber boards of a specific (Material + Thickness) group.
 * Compares unripped standard sizing vs smart multi-width ripping.
 *
 * @param {Array} parts - list of solid parts
 * @param {Object} options - { allow10Ft, allowRipping, kerf, availableWidths }
 */
export function optimizeSolidGroup(parts, options = {}) {
    const { allow10Ft = false, allowRipping = true, kerf = KERF, availableWidths = null } = options;
    const allowedLengths = allow10Ft ? [96, 120] : [96];

    if (!parts || parts.length === 0) return [];

    const first = parts[0];
    const thickStock = getStockThickness(first.thickness);
    const stockWidths = getAvailableStockWidths(thickStock.nominal, availableWidths);

    // ── 1. Initial Boards ──
    if (!allowRipping || thickStock.nominal === '4x') {
        const partsByWidthNom = new Map();
        for (const part of parts) {
            const stockW = getStockWidth(part.width, thickStock.nominal, stockWidths);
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
                const bdFt = calculateBoardFeet(thickStock.nomVal, stockW.nomVal, lb.lengthInches);
                const laneWidth = Math.max(...lb.cuts.map(c => c.width));
                const lanes = [{
                    width: laneWidth,
                    cuts: lb.cuts,
                    usedLength: lb.usedLength,
                    wasteLength: Math.max(0, lb.lengthInches - lb.usedLength)
                }];
                const { usedBoardFeet, efficiency } = computeBoardUsage(lanes, stockW, lb.lengthInches, bdFt);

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
                    lanes,
                    totalBoardFeet: bdFt,
                    usedBoardFeet,
                    efficiency,
                    ripCutsCount: 0
                });
            });
        });
        return unrippedBoards;
    }

    // When ripping is allowed, group by quantized actual part width so narrower parts
    // retain their true lane width and can be ripped side-by-side onto available stock.
    const partsByActualWidth = new Map();
    for (const part of parts) {
        const quantizedW = Math.round(part.width * 1000) / 1000;
        if (!partsByActualWidth.has(quantizedW)) {
            partsByActualWidth.set(quantizedW, []);
        }
        partsByActualWidth.get(quantizedW).push(part);
    }

    const currentBoards = [];
    partsByActualWidth.forEach((widthParts, partWidth) => {
        const stockW = getStockWidth(partWidth, thickStock.nominal, stockWidths);
        const linearBoards = packLinearLanes(widthParts, allowedLengths, kerf);
        linearBoards.forEach(lb => {
            const bdFt = calculateBoardFeet(thickStock.nomVal, stockW.nomVal, lb.lengthInches);
            const lanes = [{
                width: partWidth,
                cuts: lb.cuts,
                usedLength: lb.usedLength,
                wasteLength: Math.max(0, lb.lengthInches - lb.usedLength)
            }];
            const { usedBoardFeet, efficiency } = computeBoardUsage(lanes, stockW, lb.lengthInches, bdFt);

            currentBoards.push({
                material: first.material,
                nominal: `${thickStock.nominal}${stockW.nominal}`,
                nominalThickness: thickStock.nominal,
                nominalWidth: stockW.nominal,
                actualThickness: thickStock.actual,
                actualWidth: stockW.actual,
                lengthFt: lb.lengthFt,
                lengthInches: lb.lengthInches,
                isRipped: false,
                lanes,
                totalBoardFeet: bdFt,
                usedBoardFeet,
                efficiency,
                ripCutsCount: 0
            });
        });
    });

    if (stockWidths.length === 0) {
        return currentBoards;
    }

    // ── 2. Smart Ripping & End-to-End Merge Optimizer ──
    const sortedAllowedLengths = [...allowedLengths].sort((a, b) => a - b);
    let improved = true;

    while (improved) {
        improved = false;
        let bestMerge = null;

        for (let i = 0; i < currentBoards.length; i++) {
            for (let j = i + 1; j < currentBoards.length; j++) {
                const b1 = currentBoards[i];
                const b2 = currentBoards[j];

                // Candidate A: Side-by-side rip merge (with greedy multi-board fill)
                const baseLanes = [...b1.lanes, ...b2.lanes];
                const baseWidthNeeded = baseLanes.reduce((sum, l) => sum + l.width, 0) + (baseLanes.length - 1) * kerf;
                const targetStockW = stockWidths.find(w => w.actual >= baseWidthNeeded - 0.001);
                const targetLength = Math.max(b1.lengthInches, b2.lengthInches);
                const lengthAllowed =
                    allowedLengths.includes(targetLength) ||
                    (b1.lengthInches === b2.lengthInches && targetLength > Math.max(...allowedLengths));

                if (targetStockW && lengthAllowed) {
                    const memberIndices = [i, j];
                    const combinedLanes = [...baseLanes];
                    let usedW = baseWidthNeeded;

                    const remainingCandidates = [];
                    for (let k = 0; k < currentBoards.length; k++) {
                        if (k === i || k === j) continue;
                        const bk = currentBoards[k];
                        if (bk.lengthInches <= targetLength) {
                            const addW = bk.lanes.reduce((sum, l) => sum + l.width, 0) + bk.lanes.length * kerf;
                            remainingCandidates.push({ k, bk, addW });
                        }
                    }
                    remainingCandidates.sort((a, b) => b.addW - a.addW);

                    for (const cand of remainingCandidates) {
                        if (usedW + cand.addW <= targetStockW.actual + 0.001) {
                            memberIndices.push(cand.k);
                            combinedLanes.push(...cand.bk.lanes);
                            usedW += cand.addW;
                        }
                    }

                    const separateBdFt = memberIndices.reduce((sum, idx) => sum + currentBoards[idx].totalBoardFeet, 0);
                    const rippedBdFt = calculateBoardFeet(thickStock.nomVal, targetStockW.nomVal, targetLength);
                    const extraRips = combinedLanes.length - 1;

                    const widthWasteInches = Math.max(0, targetStockW.actual - usedW);
                    const widthWasteFraction = targetStockW.actual > 0 ? widthWasteInches / targetStockW.actual : 0;
                    const widthWasteBdFt = widthWasteFraction * rippedBdFt;

                    const boardEliminationBonus = 0.5 * (memberIndices.length - 1);
                    const ripPenalty = 0.2 * extraRips;
                    const netSavings = (separateBdFt + boardEliminationBonus) - (rippedBdFt + widthWasteBdFt + ripPenalty);

                    if (rippedBdFt <= separateBdFt + 0.001 && netSavings > 0) {
                        if (!bestMerge || netSavings > bestMerge.netSavings) {
                            const { usedBoardFeet, efficiency } = computeBoardUsage(combinedLanes, targetStockW, targetLength, rippedBdFt);
                            bestMerge = {
                                netSavings,
                                memberIndices,
                                board: {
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
                                    usedBoardFeet,
                                    efficiency,
                                    ripCutsCount: extraRips
                                }
                            };
                        }
                    }
                }

                // Candidate B: End-to-end linear merge for two single-lane boards
                if (b1.lanes.length === 1 && b2.lanes.length === 1) {
                    const l1 = b1.lanes[0];
                    const l2 = b2.lanes[0];
                    const combinedUsedLen = l1.usedLength + kerf + l2.usedLength;
                    const endTargetLength = sortedAllowedLengths.find(len => len >= combinedUsedLen - 0.001);

                    if (endTargetLength !== undefined) {
                        const combinedWidth = Math.max(l1.width, l2.width);
                        const endStockW = getStockWidth(combinedWidth, thickStock.nominal, stockWidths);
                        const mergedBdFt = calculateBoardFeet(thickStock.nomVal, endStockW.nomVal, endTargetLength);
                        const separateBdFt = b1.totalBoardFeet + b2.totalBoardFeet;
                        const netSavings = (separateBdFt + 0.5) - mergedBdFt;

                        if (mergedBdFt <= separateBdFt + 0.001 && netSavings > 0) {
                            if (!bestMerge || netSavings > bestMerge.netSavings) {
                                const shift = l1.usedLength + kerf;
                                const mergedCuts = [
                                    ...l1.cuts,
                                    ...l2.cuts.map(c => ({ ...c, offset: c.offset + shift }))
                                ];
                                const mergedLanes = [{
                                    width: combinedWidth,
                                    cuts: mergedCuts,
                                    usedLength: combinedUsedLen,
                                    wasteLength: Math.max(0, endTargetLength - combinedUsedLen)
                                }];
                                const { usedBoardFeet, efficiency } = computeBoardUsage(mergedLanes, endStockW, endTargetLength, mergedBdFt);
                                bestMerge = {
                                    netSavings,
                                    memberIndices: [i, j],
                                    board: {
                                        material: first.material,
                                        nominal: `${thickStock.nominal}${endStockW.nominal}`,
                                        nominalThickness: thickStock.nominal,
                                        nominalWidth: endStockW.nominal,
                                        actualThickness: thickStock.actual,
                                        actualWidth: endStockW.actual,
                                        lengthFt: endTargetLength / 12,
                                        lengthInches: endTargetLength,
                                        isRipped: false,
                                        lanes: mergedLanes,
                                        totalBoardFeet: mergedBdFt,
                                        usedBoardFeet,
                                        efficiency,
                                        ripCutsCount: 0
                                    }
                                };
                            }
                        }
                    }
                }
            }
        }

        if (bestMerge) {
            const sortedIndices = [...bestMerge.memberIndices].sort((a, b) => b - a);
            const insertAt = sortedIndices[sortedIndices.length - 1];
            for (const idx of sortedIndices) {
                currentBoards.splice(idx, 1);
            }
            currentBoards.splice(insertAt, 0, bestMerge.board);
            improved = true;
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
 *   - availableWidths: Array<number> | null (optional allowed nominal widths e.g. [6, 8, 10, 12])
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
        groups = {},
        availableWidths = null
    } = options;

    // 1. Filter out hardware and invisible boards if includeInvisible is false
    const validBoards = rawBoards.filter(b => {
        if (!b || b.shape === 'plane') return false;
        if (b.name && /slide|hardware|hinge|pull|knob|handle|bracket/i.test(b.name)) return false;
        if (!includeInvisible && !isBoardEffectivelyVisible(b, groups)) return false;
        return true;
    });

    // 2. Separate Plywood vs Solid (plywood never enters solid optimization or availableWidths)
    const solidBoards = validBoards.filter(b => !isPlywoodBoard(b));

    // 3. Process Plywood through Sheet Packer
    const packedPlywoodGroups = packPlywoodSheets(validBoards, sheetSize, plywoodInventory, prioritizeInventory, includeInvisible);

    const plywoodSummary = [];
    const shoppingList = [];

    packedPlywoodGroups.forEach(grp => {
        const fullSheets = grp.sheets.filter(s => !s.isInventory);
        const scrapSheets = grp.sheets.filter(s => s.isInventory);
        const mat = normalizeMaterial(grp.material);
        const matId = mat.type === 'wood' && typeof mat.id === 'string' && mat.id.trim().toLowerCase() === 'plywood' ? 'pine' : mat.id;
        const matLabel = mat.type === 'color' ? `Paint ${mat.hex}` : (WOOD_CATALOGUE[matId]?.label ?? matId);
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
        const optimized = optimizeSolidGroup(parts, { allow10Ft, allowRipping, kerf, availableWidths });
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
