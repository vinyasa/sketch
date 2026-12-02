// ── Shared input style ──────────────────────────────────────────────────────
export const inputStyle = {
    width: '100%', padding: '5px 8px',
    background: 'var(--bg-color)', color: 'var(--text-main)',
    border: '1px solid var(--border-color)', borderRadius: '6px',
    outline: 'none', fontSize: '0.9rem',
};

// ── Build a compact summary string for each tool type ────────────────────────
export function getToolSummary(op) {
    switch (op.type) {
        case 'dado':
            return `${op.face || 'top'} surface · along ${(op.direction || 'x').toUpperCase()}`;
        case 'hole':
            return `ø=${((op.radius ?? 0) * 2).toFixed(2)}" · ${(op.axis || 'y').toUpperCase()} axis`;
        case 'cove':
            return `${op.edge || 'top'} edge · ${(op.axis || 'y').toUpperCase()} axis`;
        case 'arc':
            return `${op.startAngle ?? 0}°–${op.endAngle ?? 90}° · ${(op.axis || 'y').toUpperCase()} axis`;
        case 'miter': {
            const bevel = op.bevel ?? 0;
            const bevelText = bevel !== 0 ? ` · Bevel ${Math.abs(bevel)}° ${bevel > 0 ? 'Left' : 'Right'}` : '';
            return `${faceLabel(op.face || 'x+')} · ${op.angle ?? 45}°${bevelText}`;
        }
        case 'subtract':
            return `Subtracting "${op.cutterName || 'unknown'}" · ${op.cutterShape || 'box'}`;
        case 'pocket-holes':
            return `${op.face || 'bottom'} face · pointing ${op.edge || 'left'} · count=${op.count ?? 2} · spacing=${op.spacing || 'auto'}`;
        case 'dowel-holes': {
            const diameter = op.diameter ?? (op.radius ? op.radius * 2 : 0.375);
            return `${op.face || 'top'} face · count=${op.count ?? 2} · ø=${diameter.toFixed(4)}" · depth=${(op.depth ?? 0.75).toFixed(2)}"`;
        }
        case 'edge-profile':
            if (op.profile === 'rabbet') {
                return `Rabbet on ${getEdgeProfileLabel(op.edge || 'y+z+')} · ${op.width ?? 0.75}" × ${op.depth ?? 0.375}"`;
            }
            return `${op.profile === 'roundover' ? 'Roundover' : 'Chamfer'} on ${getEdgeProfileLabel(op.edge || 'y+z+')} · size=${op.profile === 'roundover' ? op.radius ?? 0.25 : op.width ?? 0.25}"`;
        default:
            return op.type;
    }
}

export function getPerpDirections(f) {
    if (f === 'top' || f === 'bottom') return ['left', 'right', 'front', 'back'];
    if (f === 'left' || f === 'right') return ['top', 'bottom', 'front', 'back'];
    return ['left', 'right', 'top', 'bottom'];
}

export function getEdgeProfileLabel(e) {
    const labels = {
        'y+z+': 'Top-Front (X)',
        'y+z-': 'Top-Back (X)',
        'y-z+': 'Bottom-Front (X)',
        'y-z-': 'Bottom-Back (X)',
        'z+x+': 'Front-Right (Y)',
        'z+x-': 'Front-Left (Y)',
        'z-x+': 'Back-Right (Y)',
        'z-x-': 'Back-Left (Y)',
        'x+y+': 'Top-Right (Z)',
        'x+y-': 'Bottom-Right (Z)',
        'x-y+': 'Top-Left (Z)',
        'x-y-': 'Bottom-Left (Z)',
    };
    return labels[e] || e;
}

export function faceLabel(f) {
    return { 'z+': 'Front', 'z-': 'Back', 'x+': 'Right', 'x-': 'Left' }[f] || f;
}

export function convertHoleOffsets(offsetX, offsetY, oldAxis, newAxis) {
    let x = 0, y = 0, z = 0;
    if (oldAxis === 'x') {
        z = offsetX;
        y = offsetY;
    } else if (oldAxis === 'y') {
        x = offsetX;
        z = offsetY;
    } else { // z
        x = offsetX;
        y = offsetY;
    }

    let newOffsetX = 0, newOffsetY = 0;
    if (newAxis === 'x') {
        newOffsetX = z;
        newOffsetY = y;
    } else if (newAxis === 'y') {
        newOffsetX = x;
        newOffsetY = z;
    } else { // z
        newOffsetX = x;
        newOffsetY = y;
    }

    return { offsetX: newOffsetX, offsetY: newOffsetY };
}
