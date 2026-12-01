import { getMaterialDisplayColor } from '../../../utils/materialCatalogue';
import { formatUnit } from '../../../utils/units';
import { KERF } from '../../../utils/lumberOptimizer';
import { buildSolidBoardCuttingGuide } from '../../../utils/cuttingGuide';
import { matLabel, renderPartLabel, getSolidBoardOffcuts } from './cutListHelpers.jsx';

const escapeHtml = (str = '') =>
    String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

const renderSolidBoardsCutHtml = (solidBoards = [], units) => {
    return solidBoards.map((b, idx) => {
        const cutsText = b.lanes.flatMap(l => l.cuts).map(c => `${c.name} (${formatUnit(c.length, units)} × ${formatUnit(c.width, units)})`).join(', ');
        const offcuts = getSolidBoardOffcuts(b, KERF);
        const offcutsHtml = offcuts.length > 0
            ? `${cutsText ? ', ' : ''}<span style="color:#888;">${offcuts.map(o => `${o.label} (${formatUnit(o.length, units)} × ${formatUnit(o.width, units)})`).join(', ')}</span>`
            : '';
        return `
            <div style="border:1px solid #ddd; padding:8px 12px; margin-bottom:8px; border-radius:4px; page-break-inside:avoid;">
                <div style="font-weight:bold; margin-bottom:4px; display:flex; justify-content:space-between;">
                    <span>Board #${idx + 1}: ${b.nominal} × ${b.lengthFt} ft (${matLabel(b.material)})${b.isRipped ? ' [✂ Ripped]' : ''}</span>
                    <span style="color:#666;">${b.efficiency.toFixed(1)}% used &middot; ${b.totalBoardFeet.toFixed(2)} bd ft</span>
                </div>
                <div style="font-size:0.8rem; color:#444;"><strong>Cuts:</strong> ${cutsText}${offcutsHtml}</div>
            </div>
        `;
    }).join('\n');
};

/**
 * Opens a print popup for a single plywood sheet.
 */
export const printSingleSheet = (grp, sheet, units, autoPrint = false) => {
    const materialLabel = matLabel(grp.material);
    const thickLabel = formatUnit(grp.thickness, units);
    const sheetW = sheet.width;
    const sheetH = sheet.height;

    const printWindow = window.open('', '_blank', 'width=850,height=950');
    if (!printWindow) {
        alert("Pop-up blocker prevented opening the print window. Please allow popups for this site.");
        return;
    }

    const baseSheetW = 48;
    const svgW = Math.max(200, Math.min(450, (sheetW / baseSheetW) * 450));
    const svgH = (sheetH / sheetW) * svgW;
    const scale = svgW / sheetW;
    const printBelow = sheetH <= 36;
    const speciesColor = getMaterialDisplayColor(sheet.material);

    const placementsHtml = sheet.placements.map((p, idx) => {
        const partW = p.w * scale;
        const partH = p.h * scale;
        const px = p.x * scale;
        const py = p.y * scale;

        // Dashed grain lines
        const numLines = Math.max(2, Math.round((p.rotated ? p.h : p.w) / 3));
        let grainLinesSvg = '';
        for (let i = 1; i < numLines; i++) {
            if (p.rotated) {
                const lineY = (i / numLines) * partH;
                grainLinesSvg += `<line x1="2" y1="${lineY}" x2="${partW - 2}" y2="${lineY}" stroke="rgba(0,0,0,0.12)" stroke-dasharray="3,6" stroke-width="1" />`;
            } else {
                const lineX = (i / numLines) * partW;
                grainLinesSvg += `<line x1="${lineX}" y1="2" x2="${lineX}" y2="${partH - 2}" stroke="rgba(0,0,0,0.12)" stroke-dasharray="3,6" stroke-width="1" />`;
            }
        }

        const labelText = renderPartLabel(p, idx, scale, units, true);

        return `
            <g transform="translate(${px}, ${py})">
                <rect width="${partW}" height="${partH}" fill="${speciesColor}" stroke="#bc8a5f" stroke-width="1.5" style="fill-opacity: 0.75;" />
                ${grainLinesSvg}
                ${labelText}
            </g>
        `;
    }).join('\n');

    const partsListHtml = sheet.placements.map((p, idx) => {
        const pieceCode = String.fromCharCode(65 + (idx % 26)) + (idx >= 26 ? Math.floor(idx / 26) + 1 : '');
        return `
            <tr>
                <td style="padding:8px; border-bottom:1px solid #ddd; font-weight:bold;">
                    <span style="background:#eeeeee; border:1px solid #ccc; padding:2px 5px; border-radius:3px; font-size:0.7rem; font-family:monospace; font-weight:bold; margin-right:6px; color:#444;">${pieceCode}</span>
                    ${p.board.name}
                </td>
                <td style="padding:8px; border-bottom:1px solid #ddd; font-family:monospace; text-align:right;">${formatUnit(p.w, units)}</td>
                <td style="padding:8px; border-bottom:1px solid #ddd; font-family:monospace; text-align:right;">${formatUnit(p.h, units)}</td>
                <td style="padding:8px; border-bottom:1px solid #ddd; text-align:center; color:#555;">${p.rotated ? 'Rotated 90° (Width grain)' : 'Aligned (Length grain)'}</td>
            </tr>
        `;
    }).join('\n');

    const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>Print Cut Sheet - Sheet ${sheet.id}</title>
            <style>
                body {
                    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                    color: #333;
                    margin: 40px;
                    background: #fff;
                }
                .header {
                    border-bottom: 2px solid #333;
                    padding-bottom: 12px;
                    margin-bottom: 20px;
                    display: flex;
                    justify-content: space-between;
                    align-items: baseline;
                }
                .header h1 { margin: 0; font-size: 1.5rem; }
                .header .meta { font-size: 0.9rem; color: #666; font-weight: bold; }
                .layout-container {
                    display: flex;
                    flex-direction: ${printBelow ? 'column' : 'row'};
                    gap: 30px;
                    margin-bottom: 30px;
                    align-items: ${printBelow ? 'stretch' : 'flex-start'};
                }
                .svg-box { border: 2px solid #333; background: #fafafa; padding: 10px; border-radius: 4px; }
                .info-box { flex: 1; }
                .info-box h3 { margin-top: 0; border-bottom: 1px solid #ddd; padding-bottom: 6px; }
                table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
                th { background: #f4f4f4; padding: 8px; text-align: left; font-weight: 600; border-bottom: 2px solid #ddd; }
                @media print {
                    body { margin: 20px; }
                    .no-print { display: none !important; }
                }
            </style>
        </head>
        <body>
            <div class="no-print" style="margin-bottom: 20px; background:#f0e4d4; padding:12px; border-radius:6px; display:flex; justify-content:space-between; align-items:center;">
                <span style="font-weight:bold; font-size:0.9rem; color:#8b5a2b;">🖨️ Ready to Print Sheet ${sheet.id}</span>
                <button onclick="window.print()" style="background:#bc8a5f; color:white; border:none; padding:6px 16px; border-radius:4px; font-weight:bold; cursor:pointer;">Print Sheet</button>
            </div>
            
            <div class="header">
                <h1>${sheet.isInventory ? `Scrap Layout (${sheet.label})` : `Sheet ${sheet.id} &mdash; Cut Layout`}</h1>
                <div class="meta">${thickLabel} ${materialLabel} Plywood &middot; Efficiency: ${sheet.efficiency.toFixed(1)}%</div>
            </div>
            
            <div class="layout-container">
                <div class="svg-box">
                    <svg width="${svgW}" height="${svgH}" style="overflow:hidden;">
                        <g opacity="0.08">
                            <line x1="${svgW * 0.2}" y1="0" x2="${svgW * 0.2}" y2="${svgH}" stroke="#000" stroke-width="1" />
                            <line x1="${svgW * 0.4}" y1="0" x2="${svgW * 0.4}" y2="${svgH}" stroke="#000" stroke-width="1" />
                            <line x1="${svgW * 0.6}" y1="0" x2="${svgW * 0.6}" y2="${svgH}" stroke="#000" stroke-width="1" />
                            <line x1="${svgW * 0.8}" y1="0" x2="${svgW * 0.8}" y2="${svgH}" stroke="#000" stroke-width="1" />
                        </g>
                        ${placementsHtml}
                    </svg>
                </div>
                
                <div class="info-box">
                    <h3>Sheet Components (${sheet.placements.length})</h3>
                    <table>
                        <thead>
                            <tr>
                                <th>Component</th>
                                <th style="text-align:right;">Width</th>
                                <th style="text-align:right;">Height</th>
                                <th style="text-align:center;">Grain</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${partsListHtml}
                        </tbody>
                    </table>
                </div>
            </div>
            
            ${autoPrint ? `
            <script>
                window.onload = function() {
                    setTimeout(function() {
                        window.print();
                    }, 500);
                }
            </script>
            ` : ''}
        </body>
        </html>
    `;

    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
};

/**
 * Opens a print popup for all project cut sheets, overview, and lumber purchase list.
 */
export const printAllCutSheets = ({ filteredGrouped, packedGroups, lumberPlan, units }) => {
    const printWindow = window.open('', '_blank', 'width=850,height=950');
    if (!printWindow) {
        alert("Pop-up blocker prevented opening the print window. Please allow popups for this site.");
        return;
    }

    // 1. Cut List Grouped Table HTML (Page 1)
    const groupedRowsHtml = filteredGrouped.map(g => {
        const isPly = g.type === 'Plywood';
        const thicknessLabel = formatUnit(g.dims[2], units);
        const sizeLabel = `${formatUnit(g.dims[0], units)} × ${formatUnit(g.dims[1], units)}`;
        return `
            <tr>
                <td style="padding:6px 8px; border-bottom:1px solid #ddd; font-weight:bold;">${g.label}</td>
                <td style="padding:6px 8px; border-bottom:1px solid #ddd; color: ${isPly ? '#8b5a2b' : '#333'}; font-weight: 600;">${g.type}</td>
                <td style="padding:6px 8px; border-bottom:1px solid #ddd; font-family:monospace; text-align:right;">${thicknessLabel}</td>
                <td style="padding:6px 8px; border-bottom:1px solid #ddd; font-family:monospace; text-align:right;">${sizeLabel}</td>
                <td style="padding:6px 8px; border-bottom:1px solid #ddd; font-weight:bold; text-align:center;">${g.count}</td>
                <td style="padding:6px 8px; border-bottom:1px solid #ddd; color:#555; font-size:0.8rem;">${g.names.join(', ')}</td>
            </tr>
        `;
    }).join('\n');

    const groupedSectionHtml = `
        <div class="page-container" style="page-break-after: always; margin-bottom: 40px;">
            <div class="header">
                <h1>Project Lumber Cut List &mdash; Overview</h1>
                <div class="meta">Mode: Grouped Summary &middot; Total Types: ${filteredGrouped.length}</div>
            </div>
            <table>
                <thead>
                    <tr>
                        <th style="padding:8px; text-align:left; background:#f4f4f4; border-bottom:2px solid #ddd;">Lumber Material</th>
                        <th style="padding:8px; text-align:left; background:#f4f4f4; border-bottom:2px solid #ddd;">Classification</th>
                        <th style="padding:8px; text-align:right; background:#f4f4f4; border-bottom:2px solid #ddd;">Thickness</th>
                        <th style="padding:8px; text-align:right; background:#f4f4f4; border-bottom:2px solid #ddd;">Dimensions (L × W)</th>
                        <th style="padding:8px; text-align:center; background:#f4f4f4; border-bottom:2px solid #ddd;">Qty</th>
                        <th style="padding:8px; text-align:left; background:#f4f4f4; border-bottom:2px solid #ddd;">Parts</th>
                    </tr>
                </thead>
                <tbody>
                    ${groupedRowsHtml}
                </tbody>
            </table>
        </div>
    `;

    // 2. Lumberyard Purchase List HTML
    let purchaseSectionHtml = '';
    if (lumberPlan && lumberPlan.shoppingList.length > 0) {
        const purchaseRowsHtml = lumberPlan.shoppingList.map(item => {
            return `
                <tr>
                    <td style="padding:6px 8px; border-bottom:1px solid #ddd; font-weight:bold; text-align:center; color:#bc8a5f;">${item.qty}×</td>
                    <td style="padding:6px 8px; border-bottom:1px solid #ddd; font-weight:bold;">${item.description || item.sku}</td>
                    <td style="padding:6px 8px; border-bottom:1px solid #ddd;">${item.material}</td>
                    <td style="padding:6px 8px; border-bottom:1px solid #ddd;">${item.type === 'plywood' ? 'Plywood Sheet' : 'Solid Stock'}</td>
                    <td style="padding:6px 8px; border-bottom:1px solid #ddd; text-align:right;">${item.isRipped ? '✂ Rip into narrower widths' : item.details || ''}</td>
                </tr>
            `;
        }).join('\n');

        const solidBoardsCutHtml = renderSolidBoardsCutHtml(lumberPlan.purchasedSolidBoards, units);

        purchaseSectionHtml = `
            <div class="page-container" style="page-break-after: always; margin-bottom: 40px; page-break-inside: avoid;">
                <div class="header">
                    <h1>Lumberyard Purchase Shopping List & Cut Plan</h1>
                    <div class="meta">Total Solid Boards: ${lumberPlan.metrics.totalSolidBoards} &middot; Linear: ${lumberPlan.metrics.totalLinearFeet} ft &middot; Overall Efficiency: ${lumberPlan.metrics.overallEfficiency.toFixed(1)}%</div>
                </div>
                <h3 style="margin-top:0; border-bottom:1px solid #ddd; padding-bottom:6px;">Materials Shopping List</h3>
                <table style="margin-bottom: 24px;">
                    <thead>
                        <tr>
                            <th style="padding:8px; text-align:center; background:#f4f4f4; border-bottom:2px solid #ddd; width:40px;">Qty</th>
                            <th style="padding:8px; text-align:left; background:#f4f4f4; border-bottom:2px solid #ddd;">Item / SKU</th>
                            <th style="padding:8px; text-align:left; background:#f4f4f4; border-bottom:2px solid #ddd;">Material</th>
                            <th style="padding:8px; text-align:left; background:#f4f4f4; border-bottom:2px solid #ddd;">Type</th>
                            <th style="padding:8px; text-align:right; background:#f4f4f4; border-bottom:2px solid #ddd;">Notes</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${purchaseRowsHtml}
                    </tbody>
                </table>

                <h3 style="border-bottom:1px solid #ddd; padding-bottom:6px;">Solid Lumber Cutting & Ripping Plan</h3>
                <div>
                    ${solidBoardsCutHtml}
                </div>
            </div>
        `;
    }

    // 3. Plywood Layout Sheets HTML
    let plywoodSectionsHtml = '';
    packedGroups.forEach(grp => {
        const materialLabel = matLabel(grp.material);
        const thickLabel = formatUnit(grp.thickness, units);

        grp.sheets.forEach(sheet => {
            const baseSheetW = 48;
            const sheetW = sheet.width;
            const sheetH = sheet.height;
            const svgW = Math.max(180, Math.min(360, (sheetW / baseSheetW) * 360));
            const svgH = (sheetH / sheetW) * svgW;
            const scale = svgW / sheetW;
            const printBelow = sheetH <= 36;
            const speciesColor = getMaterialDisplayColor(sheet.material);

            const placementsHtml = sheet.placements.map((p, idx) => {
                const partW = p.w * scale;
                const partH = p.h * scale;
                const px = p.x * scale;
                const py = p.y * scale;

                const numLines = Math.max(2, Math.round((p.rotated ? p.h : p.w) / 3));
                let grainLinesSvg = '';
                for (let i = 1; i < numLines; i++) {
                    if (p.rotated) {
                        const lineY = (i / numLines) * partH;
                        grainLinesSvg += `<line x1="2" y1="${lineY}" x2="${partW - 2}" y2="${lineY}" stroke="rgba(0,0,0,0.12)" stroke-dasharray="3,6" stroke-width="1" />`;
                    } else {
                        const lineX = (i / numLines) * partW;
                        grainLinesSvg += `<line x1="${lineX}" y1="2" x2="${lineX}" y2="${partH - 2}" stroke="rgba(0,0,0,0.12)" stroke-dasharray="3,6" stroke-width="1" />`;
                    }
                }

                const labelText = renderPartLabel(p, idx, scale, units, true);

                return `
                    <g transform="translate(${px}, ${py})">
                        <rect width="${partW}" height="${partH}" fill="${speciesColor}" stroke="#bc8a5f" stroke-width="1.5" style="fill-opacity: 0.75;" />
                        ${grainLinesSvg}
                        ${labelText}
                    </g>
                `;
            }).join('\n');

            const partsListHtml = sheet.placements.map((p, idx) => {
                const pieceCode = String.fromCharCode(65 + (idx % 26)) + (idx >= 26 ? Math.floor(idx / 26) + 1 : '');
                return `
                    <tr>
                        <td style="padding:6px; border-bottom:1px solid #ddd; font-weight:bold;">
                            <span style="background:#eeeeee; border:1px solid #ccc; padding:1px 4px; border-radius:3px; font-size:0.65rem; font-family:monospace; font-weight:bold; margin-right:6px; color:#444;">${pieceCode}</span>
                            ${p.board.name}
                        </td>
                        <td style="padding:6px; border-bottom:1px solid #ddd; font-family:monospace; text-align:right;">${formatUnit(p.w, units)}</td>
                        <td style="padding:6px; border-bottom:1px solid #ddd; font-family:monospace; text-align:right;">${formatUnit(p.h, units)}</td>
                        <td style="padding:6px; border-bottom:1px solid #ddd; text-align:center; color:#555;">${p.rotated ? 'Rotated 90°' : 'Aligned'}</td>
                    </tr>
                `;
            }).join('\n');

            plywoodSectionsHtml += `
                <div class="page-container" style="page-break-after: always; margin-bottom: 40px; page-break-inside: avoid;">
                    <div class="header">
                        <h1>${sheet.isInventory ? `Scrap Layout (${sheet.label})` : `Sheet ${sheet.id} &mdash; Cut Layout`}</h1>
                        <div class="meta">${thickLabel} ${materialLabel} Plywood &middot; Efficiency: ${sheet.efficiency.toFixed(1)}%</div>
                    </div>
                    
                    <div class="layout-container" style="flex-direction: ${printBelow ? 'column' : 'row'}; align-items: ${printBelow ? 'stretch' : 'flex-start'};">
                        <div class="svg-box" style="width: fit-content;">
                            <svg width="${svgW}" height="${svgH}" style="overflow:hidden;">
                                <g opacity="0.08">
                                    <line x1="${svgW * 0.2}" y1="0" x2="${svgW * 0.2}" y2="${svgH}" stroke="#000" stroke-width="1" />
                                    <line x1="${svgW * 0.4}" y1="0" x2="${svgW * 0.4}" y2="${svgH}" stroke="#000" stroke-width="1" />
                                    <line x1="${svgW * 0.6}" y1="0" x2="${svgW * 0.6}" y2="${svgH}" stroke="#000" stroke-width="1" />
                                    <line x1="${svgW * 0.8}" y1="0" x2="${svgW * 0.8}" y2="${svgH}" stroke="#000" stroke-width="1" />
                                </g>
                                ${placementsHtml}
                            </svg>
                        </div>
                        
                        <div class="info-box" style="max-width: ${printBelow ? '100%' : 'none'};">
                            <h3>Sheet Inventory</h3>
                            <table>
                                <thead>
                                    <tr>
                                        <th>Component</th>
                                        <th style="text-align:right;">Width</th>
                                        <th style="text-align:right;">Height</th>
                                        <th style="text-align:center;">Grain</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${partsListHtml}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            `;
        });
    });

    const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>Project Cut Sheets - Print All</title>
            <style>
                body {
                    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                    color: #333;
                    margin: 40px;
                    background: #fff;
                }
                .header {
                    border-bottom: 2px solid #333;
                    padding-bottom: 12px;
                    margin-bottom: 20px;
                    display: flex;
                    justify-content: space-between;
                    align-items: baseline;
                }
                .header h1 { margin: 0; font-size: 1.4rem; }
                .header .meta { font-size: 0.85rem; color: #666; font-weight: bold; }
                .layout-container {
                    display: flex;
                    gap: 30px;
                    flex-wrap: wrap;
                    margin-bottom: 30px;
                    align-items: flex-start;
                }
                .svg-box { border: 2px solid #333; background: #fafafa; padding: 10px; border-radius: 4px; }
                .info-box { flex: 1; min-width: 250px; }
                .info-box h3 { margin-top: 0; border-bottom: 1px solid #ddd; padding-bottom: 6px; font-size: 0.95rem; }
                table { width: 100%; border-collapse: collapse; font-size: 0.8rem; }
                th { background: #f4f4f4; padding: 6px 8px; text-align: left; font-weight: 600; border-bottom: 2px solid #ddd; }
                @media print {
                    body { margin: 20px; }
                    .no-print { display: none !important; }
                    .page-container { page-break-inside: avoid; page-break-after: always; }
                }
            </style>
        </head>
        <body>
            <div class="no-print" style="margin-bottom: 20px; background:#f0e4d4; padding:12px; border-radius:6px; display:flex; justify-content:space-between; align-items:center;">
                <span style="font-weight:bold; font-size:0.9rem; color:#8b5a2b;">🖨️ Ready to Print All (Includes Overview, Purchase List & Plywood Sheets)</span>
                <button onclick="window.print()" style="background:#bc8a5f; color:white; border:none; padding:6px 16px; border-radius:4px; font-weight:bold; cursor:pointer;">Print All Pages</button>
            </div>
            
            ${groupedSectionHtml}
            ${purchaseSectionHtml}
            ${plywoodSectionsHtml}
            
            <script>
                window.onload = function() {
                    setTimeout(function() {
                        window.print();
                    }, 500);
                }
            </script>
        </body>
        </html>
    `;

    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
};

/**
 * Opens a print popup for only the Lumber Purchase List and Cutting Schedule.
 */
export const printPurchaseList = ({ lumberPlan, units }) => {
    const printWindow = window.open('', '_blank', 'width=850,height=950');
    if (!printWindow) {
        alert("Pop-up blocker prevented opening the print window. Please allow popups for this site.");
        return;
    }

    const purchaseRowsHtml = (lumberPlan?.shoppingList || []).map(item => {
        return `
            <tr>
                <td style="padding:6px 8px; border-bottom:1px solid #ddd; font-weight:bold; text-align:center; color:#bc8a5f;">${item.qty}×</td>
                <td style="padding:6px 8px; border-bottom:1px solid #ddd; font-weight:bold;">${item.description || item.sku}</td>
                <td style="padding:6px 8px; border-bottom:1px solid #ddd;">${item.material}</td>
                <td style="padding:6px 8px; border-bottom:1px solid #ddd;">${item.type === 'plywood' ? 'Plywood Sheet' : 'Solid Stock'}</td>
                <td style="padding:6px 8px; border-bottom:1px solid #ddd; text-align:right;">${item.isRipped ? '✂ Rip into narrower widths' : item.details || ''}</td>
            </tr>
        `;
    }).join('\n');

    const solidBoardsCutHtml = renderSolidBoardsCutHtml(lumberPlan?.purchasedSolidBoards || [], units);

    const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>Lumberyard Purchase Shopping List</title>
            <style>
                body {
                    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                    color: #333;
                    margin: 40px;
                    background: #fff;
                }
                .header {
                    border-bottom: 2px solid #333;
                    padding-bottom: 12px;
                    margin-bottom: 20px;
                    display: flex;
                    justify-content: space-between;
                    align-items: baseline;
                }
                .header h1 { margin: 0; font-size: 1.4rem; }
                .header .meta { font-size: 0.85rem; color: #666; font-weight: bold; }
                table { width: 100%; border-collapse: collapse; font-size: 0.8rem; margin-bottom: 24px; }
                th { background: #f4f4f4; padding: 6px 8px; text-align: left; font-weight: 600; border-bottom: 2px solid #ddd; }
                @media print {
                    body { margin: 20px; }
                    .no-print { display: none !important; }
                }
            </style>
        </head>
        <body>
            <div class="no-print" style="margin-bottom: 20px; background:#f0e4d4; padding:12px; border-radius:6px; display:flex; justify-content:space-between; align-items:center;">
                <span style="font-weight:bold; font-size:0.9rem; color:#8b5a2b;">🛒 Ready to Print Lumber Purchase List</span>
                <button onclick="window.print()" style="background:#bc8a5f; color:white; border:none; padding:6px 16px; border-radius:4px; font-weight:bold; cursor:pointer;">Print List</button>
            </div>
            
            <div class="header">
                <h1>Lumberyard Purchase Shopping List</h1>
                <div class="meta">Solid: ${lumberPlan.metrics.totalSolidBoards} boards (${lumberPlan.metrics.totalLinearFeet} ft) &middot; Waste: ${lumberPlan.metrics.overallWastePercent.toFixed(1)}%</div>
            </div>
            
            <h3>Materials Shopping List</h3>
            <table>
                <thead>
                    <tr>
                        <th style="padding:8px; text-align:center; background:#f4f4f4; border-bottom:2px solid #ddd; width:40px;">Qty</th>
                        <th style="padding:8px; text-align:left; background:#f4f4f4; border-bottom:2px solid #ddd;">Item / SKU</th>
                        <th style="padding:8px; text-align:left; background:#f4f4f4; border-bottom:2px solid #ddd;">Material</th>
                        <th style="padding:8px; text-align:left; background:#f4f4f4; border-bottom:2px solid #ddd;">Type</th>
                        <th style="padding:8px; text-align:right; background:#f4f4f4; border-bottom:2px solid #ddd;">Notes</th>
                    </tr>
                </thead>
                <tbody>
                    ${purchaseRowsHtml}
                </tbody>
            </table>

            <h3>Cutting & Ripping Plan</h3>
            <div>
                ${solidBoardsCutHtml}
            </div>
        </body>
        </html>
    `;

    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
};

/**
 * Opens a landscape, shop-friendly printable Cutting Guide for solid boards
 * showing cumulative tape-measure marks from 0", individual piece lengths,
 * and pre-rip crosscut points wherever active widths change cleanly.
 */
export const printCuttingGuide = ({ lumberPlan, units }) => {
    const printWindow = window.open('', '_blank', 'width=1100,height=850');
    if (!printWindow) {
        alert("Pop-up blocker prevented opening the print window. Please allow popups for this site.");
        return;
    }

    const solidBoards = lumberPlan?.purchasedSolidBoards || [];

    const boardCardsHtml = solidBoards.length === 0
        ? `<div style="padding:24px; border:1px solid #ccc; border-radius:8px; font-size:16px; color:#555;">No solid lumber boards to cut.</div>`
        : solidBoards.map((board, bIdx) => {
            const guide = buildSolidBoardCuttingGuide(board, KERF);
            const offcuts = getSolidBoardOffcuts(board, KERF);
            const hasMultiLane = guide.lanes.length > 1;
            const totalLen = guide.boardLength || 1;

            // SVG layout coordinates
            const svgW = 1100;
            const padL = 86;
            const padR = 44;
            const boardW = svgW - padL - padR; // 970
            const rulerBandH = 54;
            const laneH = 66;
            const laneGap = 10;
            const lanesTotalH = Math.max(1, guide.lanes.length) * laneH + Math.max(0, guide.lanes.length - 1) * laneGap;
            const boardTop = rulerBandH;
            const boardBottom = boardTop + lanesTotalH;
            const crosscutBandH = guide.crosscutBeforeRipPoints.length > 0 ? 58 : 14;
            const svgH = boardBottom + crosscutBandH;

            const toX = (inches) => padL + (inches / totalLen) * boardW;

            // Stagger top ruler cumulative marks onto 2 vertical tiers if close horizontally
            let lastTier0X = -Infinity;
            let lastTier1X = -Infinity;
            const rulerMarksSvg = guide.cutMarks.map((mark) => {
                const x = toX(mark);
                let tier = 0;
                if (x - lastTier0X < 78) {
                    tier = 1;
                }
                if (tier === 0) {
                    lastTier0X = x;
                } else if (x - lastTier1X < 78) {
                    tier = 0;
                    lastTier0X = x;
                } else {
                    lastTier1X = x;
                }
                const labelY = tier === 0 ? 18 : 38;
                const tickTop = tier === 0 ? 22 : 42;
                const labelStr = escapeHtml(formatUnit(mark, units));
                return `
                    <line x1="${x.toFixed(1)}" y1="${tickTop}" x2="${x.toFixed(1)}" y2="${boardBottom}" stroke="#111" stroke-width="1.5" stroke-dasharray="4 3" />
                    <line x1="${x.toFixed(1)}" y1="${rulerBandH - 8}" x2="${x.toFixed(1)}" y2="${rulerBandH}" stroke="#111" stroke-width="2" />
                    <rect x="${(x - 36).toFixed(1)}" y="${labelY - 14}" width="72" height="17" rx="3" fill="#fff" />
                    <text x="${x.toFixed(1)}" y="${labelY}" text-anchor="middle" fill="#111" font-size="17" font-weight="bold" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">${labelStr}</text>
                `;
            }).join('\n');

            // Lanes & cuts
            const lanesSvg = guide.lanes.map((lane, laneIdx) => {
                const laneY = boardTop + laneIdx * (laneH + laneGap);
                const leftLabel = hasMultiLane
                    ? `L${laneIdx + 1}: ${formatUnit(lane.width, units)}`
                    : `${formatUnit(lane.width, units)} W`;

                const cutsSvg = lane.cuts.map((cut) => {
                    const cutX = toX(cut.offset);
                    const cutW = Math.max(2, (cut.length / totalLen) * boardW);
                    const centerX = cutX + cutW / 2;
                    const pieceLenStr = escapeHtml(formatUnit(cut.length, units));
                    const pieceWidthStr = escapeHtml(formatUnit(cut.width, units));
                    const safeName = escapeHtml(cut.name.length > 22 ? `${cut.name.slice(0, 20)}…` : cut.name);

                    let labelContent = '';
                    if (cutW >= 85) {
                        labelContent = `
                            <text x="${centerX.toFixed(1)}" y="${laneY + 28}" text-anchor="middle" fill="#111" font-size="19" font-weight="bold" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">${pieceLenStr}</text>
                            <text x="${centerX.toFixed(1)}" y="${laneY + 49}" text-anchor="middle" fill="#333" font-size="12.5" font-weight="bold">#${cut.cutNumber} ${safeName} (${pieceWidthStr} W)</text>
                        `;
                    } else if (cutW >= 46) {
                        labelContent = `
                            <text x="${centerX.toFixed(1)}" y="${laneY + 28}" text-anchor="middle" fill="#111" font-size="16" font-weight="bold" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">${pieceLenStr}</text>
                            <text x="${centerX.toFixed(1)}" y="${laneY + 49}" text-anchor="middle" fill="#333" font-size="12" font-weight="bold">#${cut.cutNumber}</text>
                        `;
                    } else {
                        labelContent = `
                            <text x="${centerX.toFixed(1)}" y="${laneY + laneH / 2 + 5}" text-anchor="middle" fill="#111" font-size="14" font-weight="bold">#${cut.cutNumber}</text>
                        `;
                    }

                    return `
                        <rect x="${cutX.toFixed(1)}" y="${laneY}" width="${cutW.toFixed(1)}" height="${laneH}" fill="#f7f3ec" stroke="#111" stroke-width="1.8" rx="2" />
                        ${labelContent}
                    `;
                }).join('\n');

                let scrapSvg = '';
                if ((lane.wasteLength || 0) > 0.01) {
                    const wasteStartInches = Math.max(0, totalLen - lane.wasteLength);
                    const wasteX = toX(wasteStartInches);
                    const wasteW = (lane.wasteLength / totalLen) * boardW;
                    if (wasteW >= 65) {
                        const wasteCenterX = wasteX + wasteW / 2;
                        scrapSvg = `
                            <rect x="${(wasteCenterX - Math.min(wasteW - 6, 110) / 2).toFixed(1)}" y="${laneY + laneH / 2 - 11}" width="${Math.min(wasteW - 6, 110).toFixed(1)}" height="22" rx="3" fill="rgba(255,255,255,0.88)" />
                            <text x="${wasteCenterX.toFixed(1)}" y="${laneY + laneH / 2 + 4}" text-anchor="middle" fill="#555" font-size="13" font-weight="bold">Offcut (${escapeHtml(formatUnit(lane.wasteLength, units))})</text>
                        `;
                    }
                }

                return `
                    <text x="${padL - 10}" y="${laneY + laneH / 2 + 5}" text-anchor="end" fill="#111" font-size="13" font-weight="bold">${escapeHtml(leftLabel)}</text>
                    <rect x="${padL}" y="${laneY}" width="${boardW}" height="${laneH}" fill="url(#guide-scrap-${bIdx})" stroke="#111" stroke-width="2" rx="2" />
                    ${cutsSvg}
                    ${scrapSvg}
                `;
            }).join('\n');

            // Pre-rip crosscut markers
            let lastCrossTier0X = -Infinity;
            const crosscutSvg = guide.crosscutBeforeRipPoints.map((pt) => {
                const x = toX(pt.position);
                let tier = 0;
                if (x - lastCrossTier0X < 155) {
                    tier = 1;
                } else {
                    lastCrossTier0X = x;
                }
                const pillY = boardBottom + 10 + tier * 24;
                const clampedPillX = Math.max(padL + 75, Math.min(padL + boardW - 75, x));
                const pillText = `✂ CROSSCUT @ ${formatUnit(pt.position, units)}`;
                return `
                    <line x1="${x.toFixed(1)}" y1="${rulerBandH - 6}" x2="${x.toFixed(1)}" y2="${pillY}" stroke="#b91c1c" stroke-width="3" stroke-dasharray="7 4" />
                    <rect x="${(clampedPillX - 74).toFixed(1)}" y="${pillY}" width="148" height="20" rx="4" fill="#fef2f2" stroke="#b91c1c" stroke-width="1.5" />
                    <text x="${clampedPillX.toFixed(1)}" y="${pillY + 14}" text-anchor="middle" fill="#b91c1c" font-size="12" font-weight="bold">${escapeHtml(pillText)}</text>
                `;
            }).join('\n');

            const crosscutBoxHtml = guide.crosscutBeforeRipPoints.length > 0
                ? `
                    <div style="margin:10px 0; padding:10px 14px; background:#fef2f2; border:2px solid #b91c1c; border-radius:6px; font-size:15px; line-height:1.5; color:#7f1d1d;">
                        <strong style="display:block; margin-bottom:4px; font-size:15.5px;">✂ Pre-Rip Crosscut Points (crosscut before ripping where widths change):</strong>
                        ${guide.crosscutBeforeRipPoints.map((pt) => {
                            const posStr = escapeHtml(formatUnit(pt.position, units));
                            if (pt.isEndOfWork) {
                                return `<div>• Crosscut at <strong>${posStr}</strong> from 0&quot; before ripping — keeps <strong>${escapeHtml(formatUnit(pt.offcutLength, units))} × ${escapeHtml(formatUnit(board.actualWidth, units))}</strong> full-width offcut.</div>`;
                            }
                            return `<div>• Crosscut at <strong>${posStr}</strong> from 0&quot; before ripping — active width changes from <strong>${escapeHtml(formatUnit(pt.widthBefore, units))}</strong> to <strong>${escapeHtml(formatUnit(pt.widthAfter, units))}</strong>.</div>`;
                        }).join('')}
                    </div>
                `
                : '';

            const scheduleRowsHtml = guide.lanes.flatMap((lane) =>
                lane.cuts.map((cut) => `
                    <tr>
                        <td style="font-weight:bold; text-align:center;">#${cut.cutNumber}</td>
                        ${hasMultiLane ? `<td style="text-align:center;">Lane ${lane.laneIndex + 1}</td>` : ''}
                        <td style="font-weight:600;">${escapeHtml(cut.name)}</td>
                        <td style="font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:16px; font-weight:bold; text-align:right;">${escapeHtml(formatUnit(cut.length, units))}</td>
                        <td style="font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:16px; font-weight:bold; text-align:right;">${escapeHtml(formatUnit(cut.width, units))}</td>
                        <td style="font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:16px; text-align:right;">${escapeHtml(formatUnit(cut.offset, units))} &rarr; <strong>${escapeHtml(formatUnit(cut.cutEnd, units))}</strong></td>
                    </tr>
                `)
            ).join('\n');

            const offcutsHtml = offcuts.length > 0
                ? `<div style="margin-top:8px; font-size:14px; color:#666;"><strong>Offcuts:</strong> ${offcuts.map((o) => `${escapeHtml(o.label)} (${escapeHtml(formatUnit(o.length, units))} × ${escapeHtml(formatUnit(o.width, units))})`).join(' &middot; ')}</div>`
                : '';

            return `
                <div class="board-card">
                    <div class="board-header">
                        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                            <span style="font-size:1.3rem; font-weight:800; color:#111;">Board #${bIdx + 1} &mdash; ${escapeHtml(board.nominal)} × ${board.lengthFt} ft ${escapeHtml(matLabel(board.material))}</span>
                            ${guide.needsRip ? `<span style="background:#fff7ed; color:#9a3412; border:1.5px solid #c2410c; padding:2px 8px; border-radius:4px; font-size:13px; font-weight:bold;">✂ Rip Required</span>` : ''}
                        </div>
                        <div style="font-size:15px; font-weight:bold; color:#333; font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;">
                            Stock: ${escapeHtml(formatUnit(board.actualWidth, units))} W × ${escapeHtml(formatUnit(board.lengthInches, units))} L × ${escapeHtml(formatUnit(board.actualThickness, units))} T
                        </div>
                    </div>

                    <svg width="100%" viewBox="0 0 ${svgW} ${svgH}" style="display:block; margin:6px 0 8px 0;">
                        <defs>
                            <pattern id="guide-scrap-${bIdx}" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                                <line x1="0" y1="0" x2="0" y2="10" stroke="#d4d4d4" stroke-width="2" />
                            </pattern>
                        </defs>

                        <!-- Top Cumulative Ruler -->
                        <line x1="${padL}" y1="${rulerBandH - 2}" x2="${padL + boardW}" y2="${rulerBandH - 2}" stroke="#111" stroke-width="2" />
                        <line x1="${padL}" y1="${rulerBandH - 12}" x2="${padL}" y2="${rulerBandH}" stroke="#111" stroke-width="2.5" />
                        <text x="${padL}" y="18" text-anchor="middle" fill="#111" font-size="16" font-weight="bold" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">0&quot;</text>
                        <line x1="${padL + boardW}" y1="${rulerBandH - 12}" x2="${padL + boardW}" y2="${rulerBandH}" stroke="#111" stroke-width="2.5" />
                        <text x="${padL + boardW}" y="18" text-anchor="end" fill="#111" font-size="16" font-weight="bold" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">${escapeHtml(formatUnit(board.lengthInches, units))}</text>

                        ${rulerMarksSvg}
                        ${lanesSvg}
                        ${crosscutSvg}
                    </svg>

                    ${crosscutBoxHtml}

                    <table class="schedule-table">
                        <thead>
                            <tr>
                                <th style="width:48px; text-align:center;">#</th>
                                ${hasMultiLane ? '<th style="width:76px; text-align:center;">Lane</th>' : ''}
                                <th style="text-align:left;">Component</th>
                                <th style="text-align:right;">Piece Length</th>
                                <th style="text-align:right;">Piece Width</th>
                                <th style="text-align:right;">From Start (0&quot;)</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${scheduleRowsHtml}
                        </tbody>
                    </table>

                    ${offcutsHtml}
                </div>
            `;
        }).join('\n');

    const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>Shop Cutting Guide</title>
            <style>
                @page { size: landscape; margin: 0.4in; }
                body {
                    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                    color: #111;
                    margin: 28px;
                    background: #fff;
                }
                .header {
                    border-bottom: 3px solid #111;
                    padding-bottom: 10px;
                    margin-bottom: 18px;
                    display: flex;
                    justify-content: space-between;
                    align-items: baseline;
                }
                .header h1 { margin: 0; font-size: 1.6rem; }
                .header .meta { font-size: 1rem; color: #333; font-weight: 700; }
                .board-card {
                    border: 2px solid #222;
                    border-radius: 8px;
                    padding: 14px 16px;
                    margin-bottom: 22px;
                    break-inside: avoid;
                    page-break-inside: avoid;
                    background: #fff;
                }
                .board-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: baseline;
                    flex-wrap: wrap;
                    gap: 8px;
                    border-bottom: 1.5px solid #ddd;
                    padding-bottom: 8px;
                    margin-bottom: 8px;
                }
                .schedule-table {
                    width: 100%;
                    border-collapse: collapse;
                    font-size: 15px;
                    margin-top: 8px;
                }
                .schedule-table th {
                    background: #f0f0f0;
                    padding: 7px 10px;
                    border-bottom: 2px solid #999;
                    font-size: 13px;
                    text-transform: uppercase;
                    letter-spacing: 0.4px;
                }
                .schedule-table td {
                    padding: 7px 10px;
                    border-bottom: 1px solid #ddd;
                }
                @media print {
                    body { margin: 0; }
                    .no-print { display: none !important; }
                }
            </style>
        </head>
        <body>
            <div class="no-print" style="margin-bottom: 18px; background:#f0e4d4; padding:12px 16px; border-radius:6px; display:flex; justify-content:space-between; align-items:center;">
                <span style="font-weight:bold; font-size:1rem; color:#8b5a2b;">🪚 Shop Cutting Guide Ready to Print (Landscape Recommended)</span>
                <button onclick="window.print()" style="background:#bc8a5f; color:white; border:none; padding:8px 18px; border-radius:4px; font-weight:bold; font-size:0.95rem; cursor:pointer;">🖨️ Print Cutting Guide</button>
            </div>

            <div class="header">
                <h1>Shop Cutting Guide &mdash; Solid Lumber</h1>
                <div class="meta">${solidBoards.length} Board${solidBoards.length !== 1 ? 's' : ''} &middot; ${lumberPlan?.metrics?.totalLinearFeet || 0} Linear ft &middot; Kerf: ${escapeHtml(formatUnit(KERF, units))}</div>
            </div>

            ${boardCardsHtml}
        </body>
        </html>
    `;

    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
};
