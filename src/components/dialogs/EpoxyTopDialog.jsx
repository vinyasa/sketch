import React, { useState, useEffect, useRef, useMemo } from 'react';
import useStore from '../../store/useStore';
import NumericInput from '../NumericInput';

const EpoxyTopDialog = () => {
    const {
        showEpoxyDialog: show,
        setShowEpoxyDialog: setShow,
        epoxyParams: params,
        setEpoxyParams: setParams,
        epoxyPieces: pieces,
        setEpoxyPieces: setPieces,
        epoxyTracePoints: tracePoints,
        setEpoxyTracePoints: setTracePoints,
        epoxyIsClosed: isClosed,
        setEpoxyIsClosed: setIsClosed,
        setBoards,
        setGroups,
        pushHistory,
        showToast
    } = useStore();


    const {
        woodLength,
        woodWidth,
        woodThickness,
        tableLength,
        tableWidth,
        epoxyColor,
        woodSpecies,
        imageUrl,
        imageObj
    } = params;

    // ─── Wizard Steps state ───
    // 'outline' (lasso tracing, only if image is present)
    // 'cut' (visual drag-to-slice cutting)
    // 'layout' (drag, rotate, flip inside the casting mold)
    const [step, setStep] = useState(imageUrl ? 'outline' : 'cut');
    
    // We save the original single slab piece so we can easily revert slices
    const [originalPiece, setOriginalPiece] = useState(null);
    const [activePointIdx, setActivePointIdx] = useState(null);
    const [selectedPieceId, setSelectedPieceId] = useState(null);
    const [mouseHoverPos, setMouseHoverPos] = useState(null);

    const [draggedMoldCorner, setDraggedMoldCorner] = useState(null);
    const [cursorStyle, setCursorStyle] = useState('default');
    
    // Slicing drag tracking
    const [dragStart, setDragStart] = useState(null);
    const [dragCurrent, setDragCurrent] = useState(null);

    const canvasRef = useRef(null);

    const epoxyPresets = [
        { name: 'Ocean Blue', hex: '#00d2ff' },
        { name: 'Jade Green', hex: '#00ff87' },
        { name: 'Lava Crimson', hex: '#ff007f' },
        { name: 'Amber Gold', hex: '#ffbe0f' },
        { name: 'Violet Glow', hex: '#bd00ff' }
    ];

    // Mold boundary coordinates in wood slab space (inches)
    const [moldMinX, setMoldMinX] = useState((woodLength - tableLength) / 2);
    const [moldMinY, setMoldMinY] = useState((woodWidth - tableWidth) / 2);
    const [moldMaxX, setMoldMaxX] = useState(((woodLength - tableLength) / 2) + tableLength);
    const [moldMaxY, setMoldMaxY] = useState(((woodWidth - tableWidth) / 2) + tableWidth);

    // Synchronize mold boundary coordinates when table parameters are changed in sidebar
    useEffect(() => {
        if (draggedMoldCorner === null) {
            const initialMinX = (woodLength - tableLength) / 2;
            const initialMinY = (woodWidth - tableWidth) / 2;
            setMoldMinX(initialMinX);
            setMoldMinY(initialMinY);
            setMoldMaxX(initialMinX + tableLength);
            setMoldMaxY(initialMinY + tableWidth);
        }
    }, [tableLength, tableWidth, woodLength, woodWidth, show, draggedMoldCorner]);

    // ─── Geometry Utilities ──────────────────────────────────────────────────
    const computeCentroid = (poly) => {
        let area = 0;
        let cx = 0;
        let cy = 0;
        const n = poly.length;
        if (n < 3) {
            let sx = 0, sy = 0;
            poly.forEach(p => { sx += p[0]; sy += p[1]; });
            return [sx / n, sy / n];
        }
        for (let i = 0; i < n; i++) {
            const p1 = poly[i];
            const p2 = poly[(i + 1) % n];
            const factor = p1[0] * p2[1] - p2[0] * p1[1];
            area += factor;
            cx += (p1[0] + p2[0]) * factor;
            cy += (p1[1] + p2[1]) * factor;
        }
        area = area / 2;
        if (Math.abs(area) < 1e-5) {
            let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
            for (let p of poly) {
                minX = Math.min(minX, p[0]);
                maxX = Math.max(maxX, p[0]);
                minY = Math.min(minY, p[1]);
                maxY = Math.max(maxY, p[1]);
            }
            return [(minX + maxX) / 2, (minY + maxY) / 2];
        }
        cx = cx / (6 * area);
        cy = cy / (6 * area);
        return [cx, cy];
    };

    const getPolygonDimensions = (poly) => {
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (let p of poly) {
            minX = Math.min(minX, p[0]);
            maxX = Math.max(maxX, p[0]);
            minY = Math.min(minY, p[1]);
            maxY = Math.max(maxY, p[1]);
        }
        return {
            w: Math.max(0.1, maxX - minX),
            h: Math.max(0.1, maxY - minY),
            minX, minY, maxX, maxY
        };
    };

    // ─── Initialize Procedural Slab ──────────────────────────────────────────
    const initProceduralSlab = () => {
        const poly = [];
        const segments = 30;
        // Wavy top edge
        for (let i = 0; i <= segments; i++) {
            const x = (i / segments) * woodLength;
            const wY = 0.4 * Math.sin((i / segments) * Math.PI * 4) + 0.15 * Math.cos((i / segments) * Math.PI * 9) + 0.4;
            poly.push([x, Math.max(0, wY)]);
        }
        // Wavy bottom edge
        for (let i = segments; i >= 0; i--) {
            const x = (i / segments) * woodLength;
            const wY = woodWidth - (0.4 * Math.sin((i / segments) * Math.PI * 4.5) + 0.15 * Math.sin((i / segments) * Math.PI * 8) + 0.4);
            poly.push([x, Math.min(woodWidth, wY)]);
        }

        const center = computeCentroid(poly);
        const initialPiece = {
            id: 'slab-orig-' + Date.now(),
            polygon: poly,
            cx: center[0],
            cy: center[1],
            x: center[0] - woodLength / 2,
            y: center[1] - woodWidth / 2,
            rotation: 0,
            flippedH: false,
            flippedV: false
        };

        setPieces([initialPiece]);
        setOriginalPiece(initialPiece);
        setTracePoints(poly);
        setIsClosed(true);
        setSelectedPieceId(null);
    };

    // Set initial pieces if empty on mount (only for procedural fallback)
    useEffect(() => {
        if (pieces.length === 0 && !imageUrl) {
            initProceduralSlab();
        }
    }, [show, woodLength, woodWidth, imageUrl]);

    // Handle dialog activation resets
    useEffect(() => {
        if (show) {
            setSelectedPieceId(null);
            if (imageUrl) {
                if (pieces.length === 0) {
                    setStep('outline');
                    setIsClosed(false);
                    setTracePoints([]);
                } else {
                    setStep('cut');
                }
            } else {
                setStep('cut');
                setIsClosed(true);
            }
        }
    }, [show, imageUrl]);

    // ─── Step 1: Tracing Actions ─────────────────────────────────────────────
    const autoTraceSlab = () => {
        if (!imageObj) return;

        const tempCanvas = document.createElement('canvas');
        const w = imageObj.width;
        const h = imageObj.height;
        tempCanvas.width = w;
        tempCanvas.height = h;
        const tempCtx = tempCanvas.getContext('2d');
        tempCtx.drawImage(imageObj, 0, 0, w, h);

        const imgData = tempCtx.getImageData(0, 0, w, h).data;

        const cx = Math.floor(w / 2);
        const cy = Math.floor(h / 2);
        const centerIdx = (cy * w + cx) * 4;
        const centerR = imgData[centerIdx];
        const centerG = imgData[centerIdx + 1];
        const centerB = imgData[centerIdx + 2];

        const poly = [];
        const numRays = 40;
        const threshold = 35;

        for (let i = 0; i < numRays; i++) {
            const angle = (i / numRays) * Math.PI * 2;
            const cos = Math.cos(angle);
            const sin = Math.sin(angle);

            let hitX = cx;
            let hitY = cy;
            const stepVal = 3;
            const maxDist = Math.hypot(w, h) / 2;

            for (let dist = 0; dist < maxDist; dist += stepVal) {
                const tx = Math.floor(cx + cos * dist);
                const ty = Math.floor(cy + sin * dist);
                if (tx < 0 || tx >= w || ty < 0 || ty >= h) break;

                const idx = (ty * w + tx) * 4;
                const r = imgData[idx];
                const g = imgData[idx + 1];
                const b = imgData[idx + 2];

                const colorDist = Math.hypot(r - centerR, g - centerG, b - centerB);
                if (colorDist > threshold) {
                    hitX = tx;
                    hitY = ty;
                    break;
                }
                hitX = tx;
                hitY = ty;
            }

            const inchX = (hitX / w) * woodLength;
            const inchY = (hitY / h) * woodWidth;
            poly.push([inchX, inchY]);
        }

        setTracePoints(poly);
        setIsClosed(true);
        showToast('Auto outline detected! Adjust points or click Done.');
    };

    const restartOutline = () => {
        setTracePoints([]);
        setIsClosed(false);
        setPieces([]);
        setOriginalPiece(null);
        showToast('Lasso outline cleared.');
    };

    const cancelOutline = () => {
        // Clear photo and close
        setParams({ imageUrl: null, imageObj: null });
        setPieces([]);
        setTracePoints([]);
        setIsClosed(false);
        setOriginalPiece(null);
        setShow(false);
    };

    const confirmTrace = () => {
        if (tracePoints.length < 3) {
            showToast('Outline needs at least 3 points!');
            return;
        }
        const finalPoints = [...tracePoints];
        const center = computeCentroid(finalPoints);
        const initialPiece = {
            id: 'slab-traced-' + Date.now(),
            polygon: finalPoints,
            cx: center[0],
            cy: center[1],
            x: center[0] - woodLength / 2,
            y: center[1] - woodWidth / 2,
            rotation: 0,
            flippedH: false,
            flippedV: false
        };
        setPieces([initialPiece]);
        setOriginalPiece(initialPiece);
        setIsClosed(true);
        setStep('cut');
        showToast('Outline confirmed! Advance to cutting.');
    };

    const skipTracing = () => {
        if (!imageUrl) return;
        const rectPoly = [
            [0, 0],
            [woodLength, 0],
            [woodLength, woodWidth],
            [0, woodWidth]
        ];
        const center = computeCentroid(rectPoly);
        const initialPiece = {
            id: 'slab-img-' + Date.now(),
            polygon: rectPoly,
            cx: center[0],
            cy: center[1],
            x: center[0] - woodLength / 2,
            y: center[1] - woodWidth / 2,
            rotation: 0,
            flippedH: false,
            flippedV: false
        };
        setPieces([initialPiece]);
        setOriginalPiece(initialPiece);
        setTracePoints(rectPoly);
        setIsClosed(true);
        setStep('cut');
    };

    // ─── Step 2: Slicing / Cutting Actions ───────────────────────────────────
    const splitPolygonWithLine = (poly, p1, p2) => {
        const n = poly.length;
        const intersections = [];

        const dxCut = p2[0] - p1[0];
        const dyCut = p2[1] - p1[1];

        for (let i = 0; i < n; i++) {
            const v1 = poly[i];
            const v2 = poly[(i + 1) % n];

            const dxEdge = v2[0] - v1[0];
            const dyEdge = v2[1] - v1[1];

            const D = dxCut * dyEdge - dyCut * dxEdge;
            if (Math.abs(D) < 1e-6) continue;

            const u = ((v1[0] - p1[0]) * dyEdge - (v1[1] - p1[1]) * dxEdge) / D;
            const v = ((v1[0] - p1[0]) * dyCut - (v1[1] - p1[1]) * dxCut) / D;

            if (v >= 0 && v <= 1) {
                const intersectPt = [v1[0] + v * dxEdge, v1[1] + v * dyEdge];
                intersections.push({
                    point: intersectPt,
                    edgeIdx: i,
                    v: v
                });
            }
        }

        if (intersections.length !== 2) return null;

        intersections.sort((a, b) => {
            if (a.edgeIdx !== b.edgeIdx) return a.edgeIdx - b.edgeIdx;
            return a.v - b.v;
        });

        const int1 = intersections[0];
        const int2 = intersections[1];

        const polyA = [];
        for (let i = 0; i <= int1.edgeIdx; i++) polyA.push(poly[i]);
        polyA.push(int1.point);
        polyA.push(int2.point);
        for (let i = int2.edgeIdx + 1; i < n; i++) polyA.push(poly[i]);

        const polyB = [];
        polyB.push(int1.point);
        for (let i = int1.edgeIdx + 1; i <= int2.edgeIdx; i++) polyB.push(poly[i]);
        polyB.push(int2.point);

        return [polyA, polyB];
    };

    const performCut = (p1, p2) => {
        let slicedAny = false;
        const newPiecesList = [];

        pieces.forEach(piece => {
            const result = splitPolygonWithLine(piece.polygon, p1, p2);
            if (result) {
                slicedAny = true;
                const [polyA, polyB] = result;

                const centerA = computeCentroid(polyA);
                const centerB = computeCentroid(polyB);

                newPiecesList.push({
                    id: piece.id + '-splitA-' + Math.random(),
                    polygon: polyA,
                    cx: centerA[0],
                    cy: centerA[1],
                    x: piece.x + (centerA[0] - piece.cx),
                    y: piece.y + (centerA[1] - piece.cy),
                    rotation: piece.rotation,
                    flippedH: piece.flippedH,
                    flippedV: piece.flippedV
                });

                newPiecesList.push({
                    id: piece.id + '-splitB-' + Math.random(),
                    polygon: polyB,
                    cx: centerB[0],
                    cy: centerB[1],
                    x: piece.x + (centerB[0] - piece.cx),
                    y: piece.y + (centerB[1] - piece.cy),
                    rotation: piece.rotation,
                    flippedH: piece.flippedH,
                    flippedV: piece.flippedV
                });
            } else {
                newPiecesList.push(piece);
            }
        });

        if (slicedAny) {
            setPieces(newPiecesList);
            showToast('Wood sliced!');
        }
    };

    const resetCuts = () => {
        if (originalPiece) {
            setPieces([originalPiece]);
            showToast('Slices reset to original slab shape.');
        } else if (!imageUrl) {
            initProceduralSlab();
        }
    };

    const cancelCuts = () => {
        if (imageUrl) {
            // Go back to outlining
            setStep('outline');
            setPieces([]);
            setIsClosed(false);
        } else {
            // Close dialog entirely
            setShow(false);
        }
    };

    const confirmCuts = () => {
        setStep('layout');
        showToast('Advance to layout mold arranging.');
    };

    // ─── Step 3: Rearranging Layout Actions ──────────────────────────────────
    const updateSelectedPiece = (patch) => {
        if (!selectedPieceId) return;
        setPieces(prev => prev.map(p => p.id === selectedPieceId ? { ...p, ...patch } : p));
    };

    const rotateSelected = (deg) => {
        const piece = pieces.find(p => p.id === selectedPieceId);
        if (!piece) return;
        const newRad = (piece.rotation + (deg * Math.PI) / 180) % (Math.PI * 2);
        updateSelectedPiece({ rotation: newRad });
    };

    const deleteSelectedPiece = () => {
        if (!selectedPieceId) return;
        setPieces(prev => prev.filter(p => p.id !== selectedPieceId));
        setSelectedPieceId(null);
        showToast('Piece removed from mold.');
    };

    const resetLayout = () => {
        setPieces(prev => prev.map(p => ({
            ...p,
            x: p.cx - woodLength / 2,
            y: p.cy - woodWidth / 2,
            rotation: 0,
            flippedH: false,
            flippedV: false
        })));
        setSelectedPieceId(null);
        showToast('Layout positions reset.');
    };

    const cancelLayout = () => {
        // Go back to slicing step
        setStep('cut');
        // Reset translation offsets so they match the sliced slab view
        setPieces(prev => prev.map(p => ({
            ...p,
            x: p.cx - woodLength / 2,
            y: p.cy - woodWidth / 2,
            rotation: 0,
            flippedH: false,
            flippedV: false
        })));
    };

    // ─── Mouse Snapping & Interaction Math ───────────────────────────────────
    const isPointInPolygon = (pt, poly) => {
        let inside = false;
        const x = pt[0], y = pt[1];
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
            const xi = poly[i][0], yi = poly[i][1];
            const xj = poly[j][0], yj = poly[j][1];
            const intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
            if (intersect) inside = !inside;
        }
        return inside;
    };

    const getTransformedPolygon = (piece) => {
        const cos = Math.cos(piece.rotation);
        const sin = Math.sin(piece.rotation);
        return piece.polygon.map(pt => {
            let dx = pt[0] - piece.cx;
            let dy = pt[1] - piece.cy;
            if (piece.flippedH) dx = -dx;
            if (piece.flippedV) dy = -dy;
            const rx = dx * cos - dy * sin;
            const ry = dx * sin + dy * cos;
            return [woodLength / 2 + piece.x + rx, woodWidth / 2 + piece.y + ry];
        });
    };

    const handleCanvasMouseDown = (e) => {
        const rect = canvasRef.current.getBoundingClientRect();
        const clientX = e.clientX - rect.left;
        const clientY = e.clientY - rect.top;

        const cWidth = canvasRef.current.width;
        const cHeight = canvasRef.current.height;

        if (step === 'outline') {
            const k = Math.min((cWidth - 60) / woodLength, (cHeight - 60) / woodWidth);
            const xOffset = (cWidth - woodLength * k) / 2;
            const yOffset = (cHeight - woodWidth * k) / 2;

            const inchX = (clientX - xOffset) / k;
            const inchY = (clientY - yOffset) / k;

            if (inchX < -1 || inchX > woodLength + 1 || inchY < -1 || inchY > woodWidth + 1) return;

            let clickedVertexIdx = null;
            for (let i = 0; i < tracePoints.length; i++) {
                const pt = tracePoints[i];
                if (Math.hypot(inchX - pt[0], inchY - pt[1]) < 0.4) {
                    clickedVertexIdx = i;
                    break;
                }
            }

            if (clickedVertexIdx !== null) {
                setActivePointIdx(clickedVertexIdx);
            } else if (!isClosed) {
                setTracePoints([...tracePoints, [inchX, inchY]]);
            }
        } else if (step === 'cut') {
            const k = Math.min((cWidth - 60) / woodLength, (cHeight - 60) / woodWidth);
            const xOffset = (cWidth - woodLength * k) / 2;
            const yOffset = (cHeight - woodWidth * k) / 2;

            const inchX = (clientX - xOffset) / k;
            const inchY = (clientY - yOffset) / k;

            setDragStart([inchX, inchY]);
            setDragCurrent([inchX, inchY]);
        } else if (step === 'layout') {
            const k = Math.min((cWidth - 60) / woodLength, (cHeight - 60) / woodWidth);
            const xOffset = (cWidth - woodLength * k) / 2;
            const yOffset = (cHeight - woodWidth * k) / 2;

            const inchX = (clientX - xOffset) / k;
            const inchY = (clientY - yOffset) / k;

            // Check if clicked near any of the 4 corner handles of the mold
            const corners = [
                [xOffset + moldMinX * k, yOffset + moldMinY * k],
                [xOffset + moldMaxX * k, yOffset + moldMinY * k],
                [xOffset + moldMaxX * k, yOffset + moldMaxY * k],
                [xOffset + moldMinX * k, yOffset + moldMaxY * k]
            ];

            let clickedCornerIdx = null;
            for (let i = 0; i < 4; i++) {
                if (Math.hypot(clientX - corners[i][0], clientY - corners[i][1]) < 12) {
                    clickedCornerIdx = i;
                    break;
                }
            }

            if (clickedCornerIdx !== null) {
                setDraggedMoldCorner(clickedCornerIdx);
                return;
            }

            let foundPieceId = null;
            for (let i = pieces.length - 1; i >= 0; i--) {
                const piece = pieces[i];
                if (isPointInPolygon([inchX, inchY], getTransformedPolygon(piece))) {
                    foundPieceId = piece.id;
                    break;
                }
            }

            setSelectedPieceId(foundPieceId);

            if (foundPieceId) {
                const activePiece = pieces.find(p => p.id === foundPieceId);
                setDragStart({
                    mouseX: inchX,
                    mouseY: inchY,
                    pieceX: activePiece.x,
                    pieceY: activePiece.y
                });
            }
        }
    };

    const handleCanvasMouseMove = (e) => {
        const rect = canvasRef.current.getBoundingClientRect();
        const clientX = e.clientX - rect.left;
        const clientY = e.clientY - rect.top;

        const cWidth = canvasRef.current.width;
        const cHeight = canvasRef.current.height;

        const k = Math.min((cWidth - 60) / woodLength, (cHeight - 60) / woodWidth);
        const xOffset = (cWidth - woodLength * k) / 2;
        const yOffset = (cHeight - woodWidth * k) / 2;
        const inchX = Math.max(0, Math.min(woodLength, (clientX - xOffset) / k));
        const inchY = Math.max(0, Math.min(woodWidth, (clientY - yOffset) / k));

        if (step === 'outline') {
            if (activePointIdx !== null) {
                setTracePoints(prev => prev.map((pt, idx) => idx === activePointIdx ? [inchX, inchY] : pt));
            } else if (!isClosed) {
                setMouseHoverPos([inchX, inchY]);
            }
        } else if (step === 'cut' && dragStart) {
            setDragCurrent([inchX, inchY]);
        } else if (step === 'layout') {
            const lK = Math.min((cWidth - 60) / woodLength, (cHeight - 60) / woodWidth);
            const lInchX = (clientX - xOffset) / lK;
            const lInchY = (clientY - yOffset) / lK;

            // Check hover proximity to mold corners for pointer feedback
            const corners = [
                [xOffset + moldMinX * lK, yOffset + moldMinY * lK],
                [xOffset + moldMaxX * lK, yOffset + moldMinY * lK],
                [xOffset + moldMaxX * lK, yOffset + moldMaxY * lK],
                [xOffset + moldMinX * lK, yOffset + moldMaxY * lK]
            ];

            let nearCorner = false;
            for (let i = 0; i < 4; i++) {
                if (Math.hypot(clientX - corners[i][0], clientY - corners[i][1]) < 12) {
                    nearCorner = true;
                    break;
                }
            }

            if (nearCorner) {
                setCursorStyle('nwse-resize');
            } else {
                setCursorStyle('default');
            }

            if (draggedMoldCorner !== null) {
                const snap = 0.25;
                let newMinX = moldMinX;
                let newMaxX = moldMaxX;
                let newMinY = moldMinY;
                let newMaxY = moldMaxY;

                // Dragged corner moves; opposite corner anchored!
                if (draggedMoldCorner === 0) {
                    // Top-Left dragged, Bottom-Right (moldMaxX, moldMaxY) fixed
                    newMinX = Math.min(moldMaxX - 6, Math.round(lInchX / snap) * snap);
                    newMinY = Math.min(moldMaxY - 6, Math.round(lInchY / snap) * snap);
                } else if (draggedMoldCorner === 1) {
                    // Top-Right dragged, Bottom-Left (moldMinX, moldMaxY) fixed
                    newMaxX = Math.max(moldMinX + 6, Math.round(lInchX / snap) * snap);
                    newMinY = Math.min(moldMaxY - 6, Math.round(lInchY / snap) * snap);
                } else if (draggedMoldCorner === 2) {
                    // Bottom-Right dragged, Top-Left (moldMinX, moldMinY) fixed
                    newMaxX = Math.max(moldMinX + 6, Math.round(lInchX / snap) * snap);
                    newMaxY = Math.max(moldMinY + 6, Math.round(lInchY / snap) * snap);
                } else if (draggedMoldCorner === 3) {
                    // Bottom-Left dragged, Top-Right (moldMaxX, moldMinY) fixed
                    newMinX = Math.min(moldMaxX - 6, Math.round(lInchX / snap) * snap);
                    newMaxY = Math.max(moldMinY + 6, Math.round(lInchY / snap) * snap);
                }

                setMoldMinX(newMinX);
                setMoldMaxX(newMaxX);
                setMoldMinY(newMinY);
                setMoldMaxY(newMaxY);

                setParams({
                    tableLength: newMaxX - newMinX,
                    tableWidth: newMaxY - newMinY
                });
                return;
            }

            if (dragStart && selectedPieceId) {
                const deltaX = lInchX - dragStart.mouseX;
                const deltaY = lInchY - dragStart.mouseY;

                setPieces(prev => prev.map(p => {
                    if (p.id === selectedPieceId) {
                        const snap = 0.25;
                        const snappedX = Math.round((dragStart.pieceX + deltaX) / snap) * snap;
                        const snappedY = Math.round((dragStart.pieceY + deltaY) / snap) * snap;
                        return { ...p, x: snappedX, y: snappedY };
                    }
                    return p;
                }));
            }
        }
    };

    const handleCanvasMouseUp = () => {
        setActivePointIdx(null);
        setDraggedMoldCorner(null);
        if (step === 'cut' && dragStart && dragCurrent) {
            performCut(dragStart, dragCurrent);
        }
        setDragStart(null);
        setDragCurrent(null);
        setMouseHoverPos(null);
    };

    const handleCanvasWheel = (e) => {
        if (step === 'layout' && selectedPieceId) {
            e.preventDefault();
            const delta = e.deltaY < 0 ? 5 : -5;
            const piece = pieces.find(p => p.id === selectedPieceId);
            if (piece) {
                const radDelta = (delta * Math.PI) / 180;
                const newRad = (piece.rotation + radDelta) % (Math.PI * 2);
                updateSelectedPiece({ rotation: newRad >= 0 ? newRad : newRad + Math.PI * 2 });
            }
        }
    };

    // ─── Rendering Workbench ─────────────────────────────────────────────────
    const drawProceduralSlab = (ctx, wPx, hPx, species) => {
        ctx.fillStyle = species === 'walnut' ? '#5c4b37' : species === 'cherry' ? '#c28165' : '#eddcb5';
        ctx.fillRect(0, 0, wPx, hPx);

        ctx.strokeStyle = species === 'walnut' ? '#3d2f1f' : species === 'cherry' ? '#9c5437' : '#cfb584';
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.35;

        for (let r = 30; r < wPx; r += 50) {
            ctx.beginPath();
            ctx.arc(wPx / 2, hPx * 1.5, r, Math.PI, 0);
            ctx.stroke();
        }

        ctx.lineWidth = 1.5;
        for (let i = 0; i < 8; i++) {
            ctx.beginPath();
            const startY = (i / 8) * hPx + 5;
            ctx.moveTo(0, startY);
            ctx.bezierCurveTo(
                wPx * 0.3, startY + 15 * Math.sin(i),
                wPx * 0.7, startY - 15 * Math.cos(i),
                wPx, startY + 2
            );
            ctx.stroke();
        }
        ctx.globalAlpha = 1.0;
    };

    const redraw = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const cWidth = canvas.width;
        const cHeight = canvas.height;

        ctx.clearRect(0, 0, cWidth, cHeight);

        if (step === 'outline') {
            const k = Math.min((cWidth - 60) / woodLength, (cHeight - 60) / woodWidth);
            const xOffset = (cWidth - woodLength * k) / 2;
            const yOffset = (cHeight - woodWidth * k) / 2;

            ctx.save();
            ctx.translate(xOffset, yOffset);

            if (imageUrl && imageObj) {
                ctx.drawImage(imageObj, 0, 0, woodLength * k, woodWidth * k);
                ctx.fillStyle = '#00f3ff';
                ctx.strokeStyle = '#00f3ff';
                ctx.lineWidth = 2;

                if (tracePoints.length > 0) {
                    ctx.beginPath();
                    ctx.moveTo(tracePoints[0][0] * k, tracePoints[0][1] * k);
                    for (let i = 1; i < tracePoints.length; i++) {
                        ctx.lineTo(tracePoints[i][0] * k, tracePoints[i][1] * k);
                    }
                    if (isClosed) {
                        ctx.closePath();
                        ctx.stroke();
                    } else {
                        ctx.stroke();
                        if (mouseHoverPos) {
                            ctx.beginPath();
                            ctx.strokeStyle = 'rgba(0, 243, 255, 0.5)';
                            ctx.setLineDash([4, 4]);
                            const lastPt = tracePoints[tracePoints.length - 1];
                            ctx.moveTo(lastPt[0] * k, lastPt[1] * k);
                            ctx.lineTo(mouseHoverPos[0] * k, mouseHoverPos[1] * k);
                            ctx.stroke();
                            ctx.setLineDash([]);
                        }
                    }

                    tracePoints.forEach((pt, idx) => {
                        ctx.beginPath();
                        ctx.fillStyle = idx === 0 ? '#ff8c32' : '#00f3ff';
                        ctx.arc(pt[0] * k, pt[1] * k, 5, 0, Math.PI * 2);
                        ctx.fill();
                    });
                }
            }
            ctx.restore();
        } else if (step === 'cut') {
            const k = Math.min((cWidth - 60) / woodLength, (cHeight - 60) / woodWidth);
            const xOffset = (cWidth - woodLength * k) / 2;
            const yOffset = (cHeight - woodWidth * k) / 2;

            ctx.save();
            ctx.translate(xOffset, yOffset);

            pieces.forEach(piece => {
                ctx.save();
                ctx.beginPath();
                ctx.moveTo(piece.polygon[0][0] * k, piece.polygon[0][1] * k);
                for (let i = 1; i < piece.polygon.length; i++) {
                    ctx.lineTo(piece.polygon[i][0] * k, piece.polygon[i][1] * k);
                }
                ctx.closePath();
                ctx.clip();

                if (imageUrl && imageObj) {
                    ctx.drawImage(imageObj, 0, 0, woodLength * k, woodWidth * k);
                } else {
                    drawProceduralSlab(ctx, woodLength * k, woodWidth * k, woodSpecies);
                }
                ctx.restore();

                ctx.strokeStyle = 'rgba(255,255,255,0.35)';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.moveTo(piece.polygon[0][0] * k, piece.polygon[0][1] * k);
                for (let i = 1; i < piece.polygon.length; i++) {
                    ctx.lineTo(piece.polygon[i][0] * k, piece.polygon[i][1] * k);
                }
                ctx.closePath();
                ctx.stroke();
            });

            if (dragStart && dragCurrent) {
                ctx.strokeStyle = '#ff3b30';
                ctx.lineWidth = 2.5;
                ctx.setLineDash([6, 4]);
                ctx.beginPath();
                ctx.moveTo(dragStart[0] * k, dragStart[1] * k);
                ctx.lineTo(dragCurrent[0] * k, dragCurrent[1] * k);
                ctx.stroke();
                ctx.setLineDash([]);
            }
            ctx.restore();
        } else if (step === 'layout') {
            const k = Math.min((cWidth - 60) / woodLength, (cHeight - 60) / woodWidth);
            const xOffset = (cWidth - woodLength * k) / 2;
            const yOffset = (cHeight - woodWidth * k) / 2;

            ctx.fillStyle = epoxyColor + '3F';
            ctx.strokeStyle = '#00f3ff';
            ctx.lineWidth = 2;
            const mXPx = xOffset + moldMinX * k;
            const mYPx = yOffset + moldMinY * k;
            const mWPx = (moldMaxX - moldMinX) * k;
            const mHPx = (moldMaxY - moldMinY) * k;

            ctx.fillRect(mXPx, mYPx, mWPx, mHPx);
            ctx.strokeRect(mXPx, mYPx, mWPx, mHPx);

            pieces.forEach(piece => {
                ctx.save();
                const pXPx = xOffset + (woodLength / 2 + piece.x) * k;
                const pYPx = yOffset + (woodWidth / 2 + piece.y) * k;

                ctx.translate(pXPx, pYPx);
                ctx.rotate(piece.rotation);
                ctx.scale(piece.flippedH ? -1 : 1, piece.flippedV ? -1 : 1);
                ctx.translate(-piece.cx * k, -piece.cy * k);

                ctx.beginPath();
                ctx.moveTo(piece.polygon[0][0] * k, piece.polygon[0][1] * k);
                for (let i = 1; i < piece.polygon.length; i++) {
                    ctx.lineTo(piece.polygon[i][0] * k, piece.polygon[i][1] * k);
                }
                ctx.closePath();
                ctx.clip();

                if (imageUrl && imageObj) {
                    ctx.drawImage(imageObj, 0, 0, woodLength * k, woodWidth * k);
                } else {
                    drawProceduralSlab(ctx, woodLength * k, woodWidth * k, woodSpecies);
                }
                ctx.restore();

                if (selectedPieceId === piece.id) {
                    ctx.save();
                    ctx.translate(pXPx, pYPx);
                    ctx.rotate(piece.rotation);
                    ctx.scale(piece.flippedH ? -1 : 1, piece.flippedV ? -1 : 1);
                    ctx.translate(-piece.cx * k, -piece.cy * k);

                    ctx.strokeStyle = '#ff8c32';
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.moveTo(piece.polygon[0][0] * k, piece.polygon[0][1] * k);
                    for (let i = 1; i < piece.polygon.length; i++) {
                        ctx.lineTo(piece.polygon[i][0] * k, piece.polygon[i][1] * k);
                    }
                    ctx.closePath();
                    ctx.stroke();
                    ctx.restore();
                }
            });

            // Draw the 4 corner drag handles of the mold rectangle
            const corners = [
                [xOffset + moldMinX * k, yOffset + moldMinY * k],
                [xOffset + moldMaxX * k, yOffset + moldMinY * k],
                [xOffset + moldMaxX * k, yOffset + moldMaxY * k],
                [xOffset + moldMinX * k, yOffset + moldMaxY * k]
            ];
            corners.forEach(cor => {
                ctx.beginPath();
                ctx.fillStyle = '#ff8c32';
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 1.5;
                ctx.arc(cor[0], cor[1], 6, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            });
        }
    };

    useEffect(() => {
        redraw();
    }, [pieces, step, tracePoints, dragCurrent, selectedPieceId, isClosed, epoxyColor, tableLength, tableWidth, woodLength, woodWidth, imageObj, woodSpecies]);

    // ─── Export to 3D Viewport ───────────────────────────────────────────────
    const handleExport = () => {
        if (pieces.length === 0) {
            showToast('No pieces to export!');
            return;
        }

        pushHistory();

        const tableGroupId = 'epoxy-table-' + Date.now();
        const exportBoardsList = [];

        const moldCenterX = (moldMinX + moldMaxX) / 2;
        const moldCenterY = (moldMinY + moldMaxY) / 2;

        pieces.forEach((piece, idx) => {
            const bounds = getPolygonDimensions(piece.polygon);
            const posXInSlab = woodLength / 2 + piece.x;
            const posZInSlab = woodWidth / 2 + piece.y;

            const posX = posXInSlab - moldCenterX;
            const posY = woodThickness / 2;
            const posZ = posZInSlab - moldCenterY;
            const rotY = piece.rotation;
            const sizeX = bounds.w;
            const sizeY = woodThickness;
            const sizeZ = bounds.h;

            const sorted = [sizeX, sizeY, sizeZ].sort((a, b) => b - a);
            const lumberType = sorted[1] > 12 ? 'plywood' : 'solid';

            // Generate local-centered 2D polygon vertices for the ExtrudeGeometry, negating Y to avoid vertical mirroring and incorporating horizontal/vertical flips
            const localPolygon = piece.polygon.map(pt => {
                let dx = pt[0] - piece.cx;
                let dy = pt[1] - piece.cy;
                if (piece.flippedH) dx = -dx;
                if (piece.flippedV) dy = -dy;
                return [dx, -dy];
            });

            exportBoardsList.push({
                id: Date.now() + idx + 10,
                name: `Slab Piece ${idx + 1}`,
                parentId: tableGroupId,
                size: [sizeX, sizeY, sizeZ],
                position: [posX, posY, posZ],
                rotation: [0, rotY, 0],
                orientation: [0, rotY, 0],
                material: { type: 'wood', id: woodSpecies },
                shape: 'polygon',
                polygon: localPolygon,
                operations: [],
                joint: 'None',
                lumberType,
                grainDirection: 'length'
            });
        });

        exportBoardsList.push({
            id: Date.now() + 99,
            name: 'Resin Pour',
            parentId: tableGroupId,
            size: [tableLength, woodThickness - 0.05, tableWidth],
            position: [0, woodThickness / 2 - 0.025, 0],
            rotation: [0, 0, 0],
            orientation: [0, 0, 0],
            material: { type: 'color', hex: epoxyColor },
            opacity: 0.65,
            shape: 'box',
            operations: [],
            joint: 'None',
            lumberType: 'plywood',
            grainDirection: 'length'
        });

        setGroups(prev => ({
            ...prev,
            [tableGroupId]: {
                parentId: 'Workspace',
                isExpanded: true,
                visible: true,
                name: 'Epoxy Table Top',
                meta: {
                    builder: 'epoxy-table',
                    params: {
                        woodLength, woodWidth, woodThickness,
                        tableLength, tableWidth, epoxyColor, woodSpecies
                    }
                }
            }
        }));

        setBoards(prev => [...prev, ...exportBoardsList]);
        setShow(false);
        showToast('Epoxy Table exported successfully!');
    };

    const activePiece = useMemo(() => pieces.find(p => p.id === selectedPieceId), [pieces, selectedPieceId]);
    const activePieceDim = useMemo(() => activePiece ? getPolygonDimensions(activePiece.polygon) : null, [activePiece]);

    if (!show) return null;

    return (
        <div className="app-overlay" style={{ background: 'rgba(0,0,0,0.6)', zIndex: 10000, display: 'flex', justifyContent: 'center', alignItems: 'center', position: 'fixed', inset: 0 }}>
            <div className="glass-panel" style={{ padding: '24px', width: '1050px', borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: '20px', maxHeight: '95vh', overflow: 'hidden' }} onClick={e => e.stopPropagation()}>
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
                    <h2 style={{ margin: 0, color: '#64b4ff', display: 'flex', alignItems: 'center', gap: '10px' }}>
                        🧪 Epoxy Slab Layout Workbench
                    </h2>
                    <span style={{ fontSize: '0.8rem', background: 'rgba(255,255,255,0.06)', padding: '4px 10px', borderRadius: '12px', border: '1px solid var(--border-color)', color: 'var(--accent-color)', fontWeight: 'bold' }}>
                        {step === 'outline' ? 'Step 1: Outline Background Isolation' : step === 'cut' ? 'Step 2: Draw Manual Cut Lines' : 'Step 3: Arrange Inside Resin Pour Mold'}
                    </span>
                </div>

                <div style={{ display: 'flex', gap: '24px', overflow: 'hidden', height: '540px' }}>
                    {/* Left side: visual canvas */}
                    <div style={{ flex: '1 1 70%', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                                {step === 'outline' && '🖱️ Click sequentially around the wood boundary to isolate it.'}
                                {step === 'cut' && '🔪 Drag the cursor across pieces to slice them.'}
                                {step === 'layout' && '📐 Drag and drop wood slabs inside the pouring container.'}
                            </div>

                            {/* Submode alerts */}
                            {step === 'outline' && (
                                <div style={{ display: 'flex', gap: '6px' }}>
                                    <button onClick={autoTraceSlab} style={{ padding: '6px 12px', fontSize: '0.78rem', background: 'rgba(0, 243, 255, 0.15)', border: '1px solid rgba(0, 243, 255, 0.4)', color: '#00f3ff', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}>✨ Auto-Outline</button>
                                    <button onClick={confirmTrace} disabled={tracePoints.length < 3} style={{ padding: '6px 12px', fontSize: '0.78rem', background: tracePoints.length >= 3 ? '#34c759' : 'rgba(255,255,255,0.05)', border: 'none', color: tracePoints.length >= 3 ? '#fff' : 'var(--text-muted)', borderRadius: '6px', fontWeight: 'bold', cursor: tracePoints.length >= 3 ? 'pointer' : 'default', opacity: tracePoints.length >= 3 ? 1 : 0.5 }}>✓ Done Outlining</button>
                                    <button onClick={skipTracing} style={{ padding: '6px 12px', fontSize: '0.78rem', background: 'rgba(255,255,255,0.1)', border: '1px solid var(--border-color)', color: 'var(--text-main)', borderRadius: '6px', cursor: 'pointer' }}>Skip Isolation</button>
                                </div>
                            )}

                            {step === 'cut' && (
                                <div style={{ display: 'flex', gap: '6px' }}>
                                    <button onClick={confirmCuts} style={{ padding: '6px 14px', fontSize: '0.78rem', background: '#34c759', border: 'none', color: '#fff', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}>✓ Done Cutting</button>
                                </div>
                            )}
                        </div>

                        {/* Interactive Canvas Container */}
                        <div style={{ position: 'relative', flex: 1, background: 'rgba(0,0,0,0.55)', border: '1px solid var(--border-color)', borderRadius: '12px', display: 'flex', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' }}>
                            {step === 'outline' && (
                                <div style={{ position: 'absolute', top: '12px', left: '12px', zIndex: 10, padding: '6px 12px', fontSize: '0.72rem', background: 'rgba(0,0,0,0.75)', border: '1px solid var(--border-color)', borderRadius: '6px', color: 'var(--text-muted)' }}>
                                    Trace manual points sequentially. Click first point (orange) to close loop.
                                </div>
                            )}
                            {step === 'cut' && (
                                <div style={{ position: 'absolute', top: '12px', left: '12px', zIndex: 10, padding: '6px 12px', fontSize: '0.72rem', background: 'rgba(0,0,0,0.75)', border: '1px solid var(--border-color)', borderRadius: '6px', color: 'var(--text-muted)' }}>
                                    Slicing Mode: Drag pointer straight through the slab.
                                </div>
                            )}
                            {step === 'layout' && (
                                <div style={{ position: 'absolute', top: '12px', left: '12px', zIndex: 10, padding: '6px 12px', fontSize: '0.72rem', background: 'rgba(0,0,0,0.75)', border: '1px solid var(--border-color)', borderRadius: '6px', color: 'var(--text-muted)' }}>
                                    Mold Layout: Drag wood elements. Rotations / snap active.
                                </div>
                            )}
                            <canvas
                                ref={canvasRef}
                                width={680}
                                height={430}
                                onMouseDown={handleCanvasMouseDown}
                                onMouseMove={handleCanvasMouseMove}
                                onMouseUp={handleCanvasMouseUp}
                                onMouseLeave={handleCanvasMouseUp}
                                style={{ display: 'block', cursor: step === 'outline' || step === 'cut' ? 'crosshair' : cursorStyle }}
                                onWheel={handleCanvasWheel}
                            />
                        </div>
                    </div>

                    {/* Right side: controls sidebar */}
                    <div style={{ flex: '1 1 30%', display: 'flex', flexDirection: 'column', gap: '16px', borderLeft: '1px solid var(--border-color)', paddingLeft: '24px', overflowY: 'auto' }}>
                        {/* Step 1 Tracing control block */}
                        {step === 'outline' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                                <h3 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                    Lasso Isolation (Step 1)
                                </h3>
                                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: '1.4', margin: 0 }}>
                                    Draw the slab boundary. Click points on the image, or run Auto-Outline for automated color detection.
                                </p>
                                <button onClick={autoTraceSlab} style={{ padding: '8px', fontSize: '0.8rem', background: 'rgba(0,243,255,0.08)', border: '1px solid rgba(0,243,255,0.3)', color: '#00f3ff', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>
                                    ✨ Auto-Outline boundary
                                </button>
                                <button onClick={restartOutline} style={{ padding: '8px', fontSize: '0.8rem', background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border-color)', color: 'var(--text-main)', borderRadius: '6px', cursor: 'pointer' }}>
                                    Restart / Clear Lasso
                                </button>
                                <button onClick={cancelOutline} style={{ padding: '8px', fontSize: '0.8rem', background: 'rgba(255,59,48,0.1)', border: '1px solid rgba(255,59,48,0.4)', color: '#ff3b30', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>
                                    Cancel & Close
                                </button>
                            </div>
                        )}

                        {/* Step 2 Cutting control block */}
                        {step === 'cut' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                                <h3 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                    Slicing & Cutting (Step 2)
                                </h3>
                                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: '1.4', margin: 0 }}>
                                    Drag straight lines across the wood slab to divide it.
                                </p>
                                <button onClick={resetCuts} style={{ padding: '8px', fontSize: '0.8rem', background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border-color)', color: 'var(--text-main)', borderRadius: '6px', cursor: 'pointer' }}>
                                    Reset Cuts (Original Shape)
                                </button>
                                <button onClick={cancelCuts} style={{ padding: '8px', fontSize: '0.8rem', background: 'rgba(255,59,48,0.08)', border: '1px solid rgba(255,59,48,0.3)', color: '#ff3b30', borderRadius: '6px', cursor: 'pointer' }}>
                                    {imageUrl ? 'Cancel & Back to Outline' : 'Cancel & Close'}
                                </button>
                            </div>
                        )}

                        {/* Step 3 Layout control block */}
                        {step === 'layout' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                                <h3 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                    Epoxy Parameters (Step 3)
                                </h3>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                                    <div>
                                        <label style={{ fontSize: '0.64rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>Mold Length (in)</label>
                                        <NumericInput min="12" max="180" step="1" value={tableLength} onChange={val => setParams({ tableLength: val })} style={{ width: '100%', fontSize: '0.8rem' }} />
                                    </div>
                                    <div>
                                        <label style={{ fontSize: '0.64rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>Mold Width (in)</label>
                                        <NumericInput min="12" max="90" step="1" value={tableWidth} onChange={val => setParams({ tableWidth: val })} style={{ width: '100%', fontSize: '0.8rem' }} />
                                    </div>
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Pour Color Swatches:</span>
                                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' }}>
                                        {epoxyPresets.map(preset => {
                                            const isSelected = epoxyColor === preset.hex;
                                            return (
                                                <button
                                                    key={preset.hex}
                                                    onClick={() => setParams({ epoxyColor: preset.hex })}
                                                    style={{
                                                        padding: '5px 10px',
                                                        fontSize: '0.68rem',
                                                        borderRadius: '20px',
                                                        border: isSelected ? '2px solid #fff' : '1px solid rgba(255,255,255,0.15)',
                                                        background: preset.hex,
                                                        color: '#fff',
                                                        textShadow: '0 1px 2px rgba(0,0,0,0.8)',
                                                        fontWeight: 'bold',
                                                        cursor: 'pointer',
                                                        boxShadow: isSelected
                                                            ? `0 0 14px ${preset.hex}, 0 0 4px ${preset.hex}`
                                                            : `0 0 4px ${preset.hex}80`,
                                                        transition: 'all 0.2s ease',
                                                        transform: isSelected ? 'scale(1.05)' : 'scale(1)',
                                                    }}
                                                >
                                                    {preset.name}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div style={{ borderTop: '1px solid var(--border-color)', margin: '4px 0' }} />

                                <h3 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                    Selected Piece Actions
                                </h3>

                                {activePiece ? (
                                    <div style={{ padding: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-color)', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: 'bold' }}>
                                            <span style={{ color: 'var(--accent-color)' }}>Wood piece</span>
                                            <span style={{ color: 'var(--text-muted)' }}>{activePieceDim.w.toFixed(1)}” × {activePieceDim.h.toFixed(1)}”</span>
                                        </div>

                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                                            <button onClick={() => rotateSelected(90)} style={{ padding: '6px', fontSize: '0.72rem', background: 'var(--bg-color)', border: '1px solid var(--border-color)', color: 'var(--text-main)', borderRadius: '4px', cursor: 'pointer' }}>Rot +90°</button>
                                            <button onClick={() => rotateSelected(180)} style={{ padding: '6px', fontSize: '0.72rem', background: 'var(--bg-color)', border: '1px solid var(--border-color)', color: 'var(--text-main)', borderRadius: '4px', cursor: 'pointer' }}>Rot 180°</button>
                                        </div>

                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', margin: '4px 0' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Precise Angle:</span>
                                                <span style={{ fontSize: '0.7rem', color: 'var(--accent-color)', fontWeight: 'bold' }}>{Math.round((activePiece.rotation * 180) / Math.PI) % 360}°</span>
                                            </div>
                                            <input 
                                                type="range"
                                                min="0"
                                                max="360"
                                                value={Math.round((activePiece.rotation * 180) / Math.PI) % 360}
                                                onChange={e => {
                                                    const deg = parseFloat(e.target.value) || 0;
                                                    updateSelectedPiece({ rotation: (deg * Math.PI) / 180 });
                                                }}
                                                style={{ width: '100%', cursor: 'pointer', accentColor: 'var(--accent-color)', margin: '4px 0' }}
                                            />
                                        </div>

                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                                            <button onClick={() => updateSelectedPiece({ flippedH: !activePiece.flippedH })} style={{ padding: '6px', fontSize: '0.72rem', background: activePiece.flippedH ? 'rgba(188,138,95,0.18)' : 'var(--bg-color)', border: activePiece.flippedH ? '1px solid var(--accent-color)' : '1px solid var(--border-color)', color: 'var(--text-main)', borderRadius: '4px', cursor: 'pointer' }}>
                                                Flip Horiz
                                            </button>
                                            <button onClick={() => updateSelectedPiece({ flippedV: !activePiece.flippedV })} style={{ padding: '6px', fontSize: '0.72rem', background: activePiece.flippedV ? 'rgba(188,138,95,0.18)' : 'var(--bg-color)', border: activePiece.flippedV ? '1px solid var(--accent-color)' : '1px solid var(--border-color)', color: 'var(--text-main)', borderRadius: '4px', cursor: 'pointer' }}>
                                                Flip Vert
                                            </button>
                                        </div>

                                        <button onClick={deleteSelectedPiece} style={{ padding: '8px', fontSize: '0.75rem', background: 'rgba(255,59,48,0.1)', border: '1px solid rgba(255,59,48,0.4)', color: '#ff3b30', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
                                            ✕ Remove Piece
                                        </button>
                                    </div>
                                ) : (
                                    <div className="hint" style={{ textAlign: 'center', fontSize: '0.75rem' }}>
                                        Click a wood piece in the pour view to edit its rotation or flips.
                                    </div>
                                )}

                                <button onClick={resetLayout} style={{ padding: '8px', fontSize: '0.8rem', background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border-color)', color: 'var(--text-main)', borderRadius: '6px', cursor: 'pointer', marginTop: '6px' }}>
                                    Reset Layout positions
                                </button>
                                <button onClick={cancelLayout} style={{ padding: '8px', fontSize: '0.8rem', background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border-color)', color: 'var(--text-main)', borderRadius: '6px', cursor: 'pointer' }}>
                                    ← Back to Slicing
                                </button>
                            </div>
                        )}

                        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {step === 'layout' && (
                                <button
                                    className="primary-btn"
                                    onClick={handleExport}
                                    style={{ width: '100%', padding: '10px', fontSize: '0.85rem', fontWeight: 'bold', background: 'rgba(100, 180, 255, 0.15)', borderColor: 'rgba(100, 180, 255, 0.4)', color: '#64b4ff' }}
                                >
                                    💾 Export to 3D Canvas
                                </button>
                            )}
                            <button
                                className="nav-btn"
                                onClick={() => setShow(false)}
                                style={{ width: '100%', padding: '8px', fontSize: '0.8rem', border: '1px solid var(--border-color)' }}
                            >
                                Close Workbench
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default EpoxyTopDialog;
