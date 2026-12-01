/**
 * sheetPacker.js
 *
 * Smart 2D Plywood Sheet Layout Optimizer.
 * Employs a First-Fit Decreasing Height (FFDH) Shelf-Packing algorithm
 * that guarantees realistic table saw cuts (guillotine cuts), accounts
 * for saw blade kerf, and respects wood grain direction constraints.
 */

import { normalizeMaterial } from './materialCatalogue';

const KERF = 0.125; // 1/8" saw blade kerf

// Available sheet sizes in inches
export const SHEET_SIZES = {
    '4x8': { label: "4' × 8' (48\" × 96\")", w: 48, h: 96 },
    '5x5': { label: "5' × 5' (60\" × 60\")", w: 60, h: 60 },
    'metric': { label: "1220mm × 2440mm", w: 48.0315, h: 96.063 }
};

/**
 * Returns sorted dimensions of a board: [Length, Width, Thickness]
 */
export function getSortedDims(size) {
    if (!Array.isArray(size) || size.length !== 3) return [1, 1, 1];
    return [...size].sort((a, b) => b - a);
}

/**
 * Canonical check for whether a board should be treated as plywood/sheet goods.
 * Handles explicit `lumberType === 'plywood'` as well as legacy boards whose
 * `material` was stored as `'Plywood'` / `{ type: 'wood', id: 'plywood' }`.
 */
export function isPlywoodBoard(board) {
    if (!board) return false;
    if (board.lumberType === 'plywood') return true;
    if (board.lumberType === 'solid' || board.lumberType === 'solid_wood') return false;
    const mat = board.material;
    if (typeof mat === 'string' && mat.trim().toLowerCase() === 'plywood') {
        return true;
    }
    if (mat && typeof mat === 'object' && mat.type === 'wood' && typeof mat.id === 'string' && mat.id.trim().toLowerCase() === 'plywood') {
        return true;
    }
    return false;
}

/**
 * Normalizes a plywood board's material descriptor, migrating legacy `'plywood'`
 * material strings/ids to `'pine'` so Material always represents species/finish.
 */
function normalizePlywoodMaterial(mat) {
    const desc = normalizeMaterial(mat);
    if (desc.type === 'wood' && typeof desc.id === 'string' && desc.id.trim().toLowerCase() === 'plywood') {
        return { type: 'wood', id: 'pine' };
    }
    return desc;
}

/**
 * Attempts to place a part with dimensions (w, h) onto an existing sheet using
 * multi-shelf FFDH packing. Returns true if placed, false otherwise.
 */
function tryPlaceOrientation(sheet, part, w, h, rotated) {
    const activeW = sheet.width;
    const activeH = sheet.height;

    if (w > activeW + 0.001 || h > activeH + 0.001) {
        return false;
    }

    // 1. Scan existing shelves in order
    for (const shelf of sheet.shelves) {
        if (shelf.usedX + w <= activeW + 0.001 && h <= shelf.height + 0.001) {
            sheet.placements.push({
                board: part.board,
                x: shelf.usedX,
                y: shelf.y,
                w,
                h,
                rotated
            });
            shelf.usedX += w + KERF;
            return true;
        }
    }

    // 2. Open a new shelf below the last shelf
    const lastShelf = sheet.shelves[sheet.shelves.length - 1];
    const nextY = lastShelf ? lastShelf.y + lastShelf.height + KERF : 0;
    if (nextY + h <= activeH + 0.001) {
        sheet.shelves.push({
            y: nextY,
            height: h,
            usedX: w + KERF
        });
        sheet.placements.push({
            board: part.board,
            x: 0,
            y: nextY,
            w,
            h,
            rotated
        });
        return true;
    }

    return false;
}

/**
 * Performs 2D bin-packing optimization on a list of boards.
 *
 * @param {Array} boards - List of board objects
 * @param {string} sheetSizeKey - Key from SHEET_SIZES ('4x8' | '5x5' | 'metric')
 * @param {Array} plywoodInventory - Optional list of scrap/partial sheets in inventory
 * @param {boolean} prioritizeInventory - Whether to consume inventory sheets first
 * @param {boolean} includeInvisible - Whether to include boards with visible === false
 * @returns {Array} List of sheet layouts grouped by thickness and material
 */
export function packPlywoodSheets(boards, sheetSizeKey = '4x8', plywoodInventory = [], prioritizeInventory = true, includeInvisible = false) {
    const sizeCfg = SHEET_SIZES[sheetSizeKey] || SHEET_SIZES['4x8'];
    const sheetW = sizeCfg.w;
    const sheetH = sizeCfg.h;

    // 1. Filter to plywood boards (respecting visibility unless already filtered)
    const plyBoards = (boards || []).filter(b => isPlywoodBoard(b) && (includeInvisible || b.visible !== false));
    if (plyBoards.length === 0) return [];

    // 2. Group boards by Thickness and normalized Material
    const groups = {};
    plyBoards.forEach(b => {
        const sorted = getSortedDims(b.size);
        const thickness = Math.round(sorted[2] * 10000) / 10000; // smallest dimension
        const matDesc = normalizePlywoodMaterial(b.material);
        const isPaint = matDesc.type === 'color';
        const matId = isPaint ? matDesc.hex : matDesc.id;

        const groupKey = `${thickness}|||${matId}`;
        if (!groups[groupKey]) {
            groups[groupKey] = {
                thickness,
                material: matDesc,
                matId,
                isPaint,
                boards: []
            };
        }
        groups[groupKey].boards.push(b);
    });

    const results = [];
    const usedInventoryIds = new Set();

    // 3. Process each thickness/material group independently
    Object.keys(groups).forEach(key => {
        const grp = groups[key];
        const isPaint = grp.isPaint;

        // Prepare packing parts
        const parts = grp.boards.map(b => {
            const sorted = getSortedDims(b.size);
            const L = sorted[0]; // physical Length (longest)
            const W = sorted[1]; // physical Width (second longest)

            let w = W;
            let h = L;
            let rotated = false;
            let forceOrientation = false;

            if (!isPaint) {
                // For wood materials, enforce grain direction:
                // Plywood sheets have vertical grain (along Y/Height).
                // - grainDirection === 'length' -> Board Length aligns with sheet height (Y): w = W, h = L.
                // - grainDirection === 'width' -> Board Width aligns with sheet height (Y): w = L, h = W.
                forceOrientation = true;
                if (b.grainDirection === 'width') {
                    w = L;
                    h = W;
                    rotated = true;
                } else {
                    w = W;
                    h = L;
                    rotated = false;
                }
            }

            return {
                board: b,
                w,
                h,
                origW: W,
                origH: L,
                rotated,
                forceOrientation
            };
        });

        // Sort parts by height descending (First-Fit Decreasing Height)
        parts.sort((a, b) => b.h - a.h || b.w - a.w);

        const inventorySheets = [];
        const fullSheets = [];

        // Helper: create a new empty full sheet layout
        const createNewSheet = () => ({
            id: fullSheets.length + 1,
            isInventory: false,
            material: grp.material,
            thickness: grp.thickness,
            width: sheetW,
            height: sheetH,
            placements: [],
            shelves: []
        });

        // Helper: create sheet from plywood inventory item
        const createSheetFromInventory = (invItem) => ({
            id: `inv_${invItem.id}`,
            invItemId: invItem.id,
            isInventory: true,
            label: invItem.label || `${invItem.width}" × ${invItem.height}" Scrap`,
            material: invItem.material && invItem.material !== 'any' ? normalizePlywoodMaterial(invItem.material) : grp.material,
            thickness: grp.thickness,
            width: parseFloat(invItem.width),
            height: parseFloat(invItem.height),
            placements: [],
            shelves: []
        });

        // Build ordered inventory sheets (smallest area first):
        // Primary: exact material / 'any' / painted parts; Secondary: any other same-thickness scrap
        if (prioritizeInventory && Array.isArray(plywoodInventory)) {
            const matchingThickness = plywoodInventory.filter(item => {
                if (!item || usedInventoryIds.has(item.id)) return false;
                const w = parseFloat(item.width);
                const h = parseFloat(item.height);
                const t = parseFloat(item.thickness);
                if (!Number.isFinite(w) || !Number.isFinite(h) || !Number.isFinite(t) || w <= 0 || h <= 0) return false;
                return Math.abs(t - grp.thickness) < 0.01;
            });

            const primaryMatches = [];
            const secondaryMatches = [];
            const grpMatLower = typeof grp.matId === 'string' ? grp.matId.trim().toLowerCase() : '';

            matchingThickness.forEach(item => {
                const rawItemMat = typeof item.material === 'string' ? item.material.trim().toLowerCase() : '';
                if (rawItemMat === 'any' || grp.isPaint) {
                    primaryMatches.push(item);
                    return;
                }
                const normItem = normalizePlywoodMaterial(item.material);
                const itemMatId = normItem.type === 'color' ? normItem.hex : normItem.id;
                const itemMatLower = typeof itemMatId === 'string' ? itemMatId.trim().toLowerCase() : '';
                if (itemMatLower === grpMatLower) {
                    primaryMatches.push(item);
                } else {
                    secondaryMatches.push(item);
                }
            });

            const byAreaAsc = (a, b) => (parseFloat(a.width) * parseFloat(a.height)) - (parseFloat(b.width) * parseFloat(b.height));
            primaryMatches.sort(byAreaAsc);
            secondaryMatches.sort(byAreaAsc);

            [...primaryMatches, ...secondaryMatches].forEach(item => {
                inventorySheets.push(createSheetFromInventory(item));
            });
        }

        // Pack each part across inventory first (preferred then rotated), then full sheets
        parts.forEach(part => {
            let packed = false;

            // Pass 1: Preferred orientation on inventory sheets (smallest first)
            for (const sheet of inventorySheets) {
                if (tryPlaceOrientation(sheet, part, part.w, part.h, part.rotated)) {
                    packed = true;
                    break;
                }
            }

            // Pass 2: Rotated orientation on inventory sheets (smallest first)
            if (!packed) {
                for (const sheet of inventorySheets) {
                    if (tryPlaceOrientation(sheet, part, part.h, part.w, !part.rotated)) {
                        packed = true;
                        break;
                    }
                }
            }

            // Pass 3: Existing full sheets
            if (!packed) {
                for (const sheet of fullSheets) {
                    if (tryPlaceOrientation(sheet, part, part.w, part.h, part.rotated)) {
                        packed = true;
                        break;
                    }
                    if (!part.forceOrientation && tryPlaceOrientation(sheet, part, part.h, part.w, !part.rotated)) {
                        packed = true;
                        break;
                    }
                }
            }

            // Pass 4: Create a new full sheet
            if (!packed) {
                const newSheet = createNewSheet();
                let placed = tryPlaceOrientation(newSheet, part, part.w, part.h, part.rotated);
                if (!placed && !part.forceOrientation) {
                    placed = tryPlaceOrientation(newSheet, part, part.h, part.w, !part.rotated);
                }
                if (!placed) {
                    // Part exceeds full sheet bounds; still record placement so it is never silently dropped
                    newSheet.shelves.push({ y: 0, height: part.h, usedX: part.w + KERF });
                    newSheet.placements.push({
                        board: part.board,
                        x: 0,
                        y: 0,
                        w: part.w,
                        h: part.h,
                        rotated: part.rotated
                    });
                }
                fullSheets.push(newSheet);
            }
        });

        // Retain only inventory sheets that were actually used, and mark them consumed
        const usedInventorySheets = inventorySheets.filter(sheet => {
            if (sheet.placements.length > 0) {
                usedInventoryIds.add(sheet.invItemId);
                return true;
            }
            return false;
        });

        const sheets = [...usedInventorySheets, ...fullSheets];

        // 4. Calculate efficiency metrics for each sheet
        const sheetLayouts = sheets.map(sheet => {
            let usedArea = 0;
            sheet.placements.forEach(p => {
                usedArea += p.w * p.h;
            });
            const totalArea = sheet.width * sheet.height;
            const efficiency = totalArea > 0 ? (usedArea / totalArea) * 100 : 0;

            return {
                id: sheet.id,
                isInventory: sheet.isInventory || false,
                label: sheet.label || `Sheet ${sheet.id}`,
                material: sheet.material,
                thickness: sheet.thickness,
                width: sheet.width,
                height: sheet.height,
                placements: sheet.placements,
                usedArea,
                totalArea,
                efficiency
            };
        });

        results.push({
            thickness: grp.thickness,
            material: grp.material,
            isPaint,
            sheets: sheetLayouts
        });
    });

    return results;
}
