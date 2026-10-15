import { getMaterialDisplayColor } from '../../../utils/materialCatalogue';
import { formatUnit } from '../../../utils/units';
import { matLabel, renderPartLabel } from './cutListHelpers.jsx';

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

        const solidBoardsCutHtml = lumberPlan.purchasedSolidBoards.map((b, idx) => {
            const cutsText = b.lanes.flatMap(l => l.cuts).map(c => `${c.name} (${formatUnit(c.length, units)} × ${formatUnit(c.width, units)})`).join(', ');
            return `
                <div style="border:1px solid #ddd; padding:8px 12px; margin-bottom:8px; border-radius:4px; page-break-inside:avoid;">
                    <div style="font-weight:bold; margin-bottom:4px; display:flex; justify-content:space-between;">
                        <span>Board #${idx + 1}: ${b.nominal} × ${b.lengthFt} ft (${matLabel(b.material)})${b.isRipped ? ' [✂ Ripped]' : ''}</span>
                        <span style="color:#666;">${b.efficiency.toFixed(1)}% used &middot; ${b.totalBoardFeet.toFixed(2)} bd ft</span>
                    </div>
                    <div style="font-size:0.8rem; color:#444;"><strong>Cuts:</strong> ${cutsText}</div>
                </div>
            `;
        }).join('\n');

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

    const solidBoardsCutHtml = (lumberPlan?.purchasedSolidBoards || []).map((b, idx) => {
        const cutsText = b.lanes.flatMap(l => l.cuts).map(c => `${c.name} (${formatUnit(c.length, units)} × ${formatUnit(c.width, units)})`).join(', ');
        return `
            <div style="border:1px solid #ddd; padding:8px 12px; margin-bottom:8px; border-radius:4px; page-break-inside:avoid;">
                <div style="font-weight:bold; margin-bottom:4px; display:flex; justify-content:space-between;">
                    <span>Board #${idx + 1}: ${b.nominal} × ${b.lengthFt} ft (${matLabel(b.material)})${b.isRipped ? ' [✂ Ripped]' : ''}</span>
                    <span style="color:#666;">${b.efficiency.toFixed(1)}% used &middot; ${b.totalBoardFeet.toFixed(2)} bd ft</span>
                </div>
                <div style="font-size:0.8rem; color:#444;"><strong>Cuts:</strong> ${cutsText}</div>
            </div>
        `;
    }).join('\n');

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
