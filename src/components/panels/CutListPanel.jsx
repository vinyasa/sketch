import React, { useState, useMemo, useEffect } from 'react';
import useStore from '../../store/useStore';
import { packPlywoodSheets, isPlywoodBoard } from '../../utils/sheetPacker';
import { isBoardEffectivelyVisible, optimizeLumberPurchases, PURCHASE_WIDTH_OPTIONS } from '../../utils/lumberOptimizer';
import { btnActive, btnIdle, isHardwareBoard, matLabel } from './cutlist/cutListHelpers.jsx';
import { printSingleSheet, printAllCutSheets, printPurchaseList, printCuttingGuide } from './cutlist/cutListPrintSpooler';
import CutListDetailView from './cutlist/CutListDetailView';
import CutListGroupedView from './cutlist/CutListGroupedView';
import CutListPlywoodView from './cutlist/CutListPlywoodView';
import CutListPurchaseView from './cutlist/CutListPurchaseView';

const CutListPanel = () => {
    const { boards, groups = {}, units, plywoodInventory, setPlywoodInventory, setBoards } = useStore();
    const [mode, setMode] = useState('detail'); // 'detail' | 'grouped' | 'plywood' | 'purchase'
    const [sheetSize, setSheetSize] = useState('4x8'); // '4x8' | '5x5' | 'metric'
    const [showPlywood, setShowPlywood] = useState(true);
    const [showSolid, setShowSolid] = useState(true);

    const [includeInvisible, setIncludeInvisible] = useState(() => {
        try {
            const saved = localStorage.getItem('lucey_cutlist_include_invisible');
            return saved !== null ? JSON.parse(saved) : true;
        } catch {
            return true;
        }
    });

    const setAndPersistIncludeInvisible = (val) => {
        setIncludeInvisible(val);
        try {
            localStorage.setItem('lucey_cutlist_include_invisible', JSON.stringify(val));
        } catch { }
    };

    const [allow10Ft, setAllow10Ft] = useState(() => {
        try {
            const saved = localStorage.getItem('lucey_cutlist_allow_10ft');
            return saved !== null ? JSON.parse(saved) : false;
        } catch {
            return false;
        }
    });

    const setAndPersistAllow10Ft = (val) => {
        setAllow10Ft(val);
        try {
            localStorage.setItem('lucey_cutlist_allow_10ft', JSON.stringify(val));
        } catch { }
    };

    const [allowRipping, setAllowRipping] = useState(() => {
        try {
            const saved = localStorage.getItem('lucey_cutlist_allow_ripping');
            return saved !== null ? JSON.parse(saved) : true;
        } catch {
            return true;
        }
    });

    const setAndPersistAllowRipping = (val) => {
        setAllowRipping(val);
        try {
            localStorage.setItem('lucey_cutlist_allow_ripping', JSON.stringify(val));
        } catch { }
    };

    const [availableWidths, setAvailableWidths] = useState(() => {
        try {
            const saved = localStorage.getItem('lucey_cutlist_available_widths');
            if (saved !== null) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) {
                    const validSet = new Set(PURCHASE_WIDTH_OPTIONS);
                    const filtered = parsed.map(Number).filter(w => validSet.has(w));
                    if (filtered.length > 0) {
                        return [...new Set(filtered)].sort((a, b) => a - b);
                    }
                }
            }
        } catch { }
        return [...PURCHASE_WIDTH_OPTIONS];
    });

    const toggleAvailableWidth = (width) => {
        setAvailableWidths(prev => {
            const isSelected = prev.includes(width);
            if (isSelected && prev.length <= 1) {
                return prev;
            }
            const next = isSelected
                ? prev.filter(w => w !== width)
                : [...prev, width].sort((a, b) => a - b);
            try {
                localStorage.setItem('lucey_cutlist_available_widths', JSON.stringify(next));
            } catch { }
            return next;
        });
    };

    const [prioritizeInventory, setPrioritizeInventory] = useState(() => {
        try {
            const saved = localStorage.getItem('lucey_prioritize_inventory');
            return saved !== null ? JSON.parse(saved) : true;
        } catch {
            return true;
        }
    });

    const setAndPersistPrioritizeInventory = (val) => {
        setPrioritizeInventory(val);
        try {
            localStorage.setItem('lucey_prioritize_inventory', JSON.stringify(val));
        } catch { }
    };

    const [showInvManager, setShowInvManager] = useState(false);
    const [invWidth, setInvWidth] = useState('');
    const [invHeight, setInvHeight] = useState('');
    const [invThickness, setInvThickness] = useState('0.75');
    const [invMaterial, setInvMaterial] = useState('any');
    const [invLabel, setInvLabel] = useState('');

    useEffect(() => {
        setInvThickness(units === 'metric' ? '0.7087' : '0.75');
    }, [units]);

    const toggleGrainDirection = (boardId) => {
        setBoards(prev => prev.map(b => {
            if (b.id === boardId) {
                const nextGrain = b.grainDirection === 'width' ? 'length' : 'width';
                return {
                    ...b,
                    grainDirection: nextGrain
                };
            }
            return b;
        }));
    };

    const handleAddInventoryItem = () => {
        const wVal = parseFloat(invWidth);
        const hVal = parseFloat(invHeight);
        const tVal = parseFloat(invThickness);

        if (isNaN(wVal) || wVal <= 0 || isNaN(hVal) || hVal <= 0) {
            alert('Please enter valid positive dimensions for width and height.');
            return;
        }

        const widthInInches = units === 'metric' ? wVal / 25.4 : wVal;
        const heightInInches = units === 'metric' ? hVal / 25.4 : hVal;
        const thicknessInInches = tVal;

        const newItem = {
            id: Date.now() + Math.random().toString(36).substr(2, 5),
            width: widthInInches,
            height: heightInInches,
            thickness: thicknessInInches,
            material: invMaterial,
            label: invLabel.trim() || undefined
        };

        setPlywoodInventory([...(plywoodInventory || []), newItem]);
        setInvWidth('');
        setInvHeight('');
        setInvLabel('');
    };

    const handleRemoveInventoryItem = (id) => {
        setPlywoodInventory((plywoodInventory || []).filter(item => item.id !== id));
    };

    // ─── Virtually Merge Split Legs & Filter Visibility ───────────────────────
    const visibleBoards = useMemo(() => {
        const mergedList = [];
        const lowerLegs = new Map(); // key: parentId + leg index -> lower board
        const upperLegs = new Map(); // key: parentId + leg index -> upper board

        boards
            .filter(b => {
                if (!b || b.shape === 'plane' || isHardwareBoard(b.name)) return false;
                if (!includeInvisible && !isBoardEffectivelyVisible(b, groups)) return false;
                return true;
            })
            .forEach(b => {
                const matchUpper = b.name.match(/^Leg (\d+) Upper$/);
                const matchLower = b.name.match(/^Leg (\d+) Lower$/);
                if (matchUpper) {
                    const index = matchUpper[1];
                    const key = `${b.parentId || 'Workspace'}|||${index}`;
                    upperLegs.set(key, b);
                } else if (matchLower) {
                    const index = matchLower[1];
                    const key = `${b.parentId || 'Workspace'}|||${index}`;
                    lowerLegs.set(key, b);
                } else {
                    mergedList.push({ ...b });
                }
            });

        upperLegs.forEach((upperBoard, key) => {
            const lowerBoard = lowerLegs.get(key);
            if (lowerBoard) {
                const index = key.split('|||')[1];
                const fullHeight = upperBoard.size[1] + lowerBoard.size[1];
                mergedList.push({
                    id: `merged_leg_${key}`,
                    name: `Leg ${index}`,
                    material: upperBoard.material,
                    size: [upperBoard.size[0], fullHeight, upperBoard.size[2]],
                    parentId: upperBoard.parentId,
                    lumberType: isPlywoodBoard(upperBoard) ? 'plywood' : (upperBoard.lumberType || 'solid'),
                    grainDirection: upperBoard.grainDirection || 'length'
                });
            } else {
                mergedList.push({ ...upperBoard });
            }
        });

        lowerLegs.forEach((lowerBoard, key) => {
            if (!upperLegs.has(key)) {
                mergedList.push({ ...lowerBoard });
            }
        });

        return mergedList;
    }, [boards, includeInvisible, groups]);

    // ── Sorted Detail Boards ──────────────────────────────────────────────────
    const sortedDetailBoards = useMemo(() => {
        return [...visibleBoards].sort((a, b) => {
            // 1. Sort by Type (Plywood vs Solid)
            const typeA = isPlywoodBoard(a) ? 'Plywood' : 'Solid';
            const typeB = isPlywoodBoard(b) ? 'Plywood' : 'Solid';
            const cmpType = typeA.localeCompare(typeB);
            if (cmpType !== 0) return cmpType;

            // 2. Sort by Thickness (smallest dimension)
            const thickA = Math.min(...a.size);
            const thickB = Math.min(...b.size);
            if (Math.abs(thickA - thickB) > 0.0001) {
                return thickA - thickB;
            }

            // 3. Sort by Material label
            const labelA = matLabel(a.material, a);
            const labelB = matLabel(b.material, b);
            return labelA.localeCompare(labelB);
        });
    }, [visibleBoards]);

    // ── Grouped data ─────────────────────────────────────────────────────────
    const grouped = useMemo(() => {
        const map = new Map();
        visibleBoards.forEach(b => {
            const label = matLabel(b.material, b);
            const dims = [...b.size].sort((a, c) => c - a);
            const type = isPlywoodBoard(b) ? 'Plywood' : 'Solid';
            const key = `${label}|||${type}|||${dims.join('|')}`;
            if (!map.has(key)) {
                map.set(key, { label, type, dims, count: 0, names: [] });
            }
            const entry = map.get(key);
            entry.count++;
            entry.names.push(b.name);
        });
        return [...map.values()].sort((a, b) =>
            a.type.localeCompare(b.type) || a.label.localeCompare(b.label) || b.dims[0] - a.dims[0]
        );
    }, [visibleBoards]);

    const filteredGrouped = useMemo(() => {
        return grouped.filter(g => {
            if (g.type === 'Plywood') return showPlywood;
            if (g.type === 'Solid') return showSolid;
            return true;
        });
    }, [grouped, showPlywood, showSolid]);

    // ── Plywood Sheet Packing Layouts ────────────────────────────────────────
    const packedGroups = useMemo(() => {
        return packPlywoodSheets(visibleBoards, sheetSize, plywoodInventory || [], prioritizeInventory, true);
    }, [visibleBoards, sheetSize, plywoodInventory, prioritizeInventory]);

    // ── Lumber Purchase Optimization ─────────────────────────────────────────
    const lumberPlan = useMemo(() => {
        return optimizeLumberPurchases(visibleBoards, {
            allow10Ft,
            allowRipping,
            availableWidths,
            units,
            sheetSize,
            plywoodInventory,
            prioritizeInventory,
            includeInvisible: true, // already filtered in visibleBoards
            groups
        });
    }, [visibleBoards, allow10Ft, allowRipping, availableWidths, units, sheetSize, plywoodInventory, prioritizeInventory, groups]);

    // ── Page Count Calculation ──
    const totalPrintPages = useMemo(() => {
        const totalPlywoodSheets = packedGroups.reduce((sum, grp) => sum + grp.sheets.length, 0);
        const hasPurchaseList = (lumberPlan?.shoppingList?.length || 0) > 0;
        return 1 + totalPlywoodSheets + (hasPurchaseList ? 1 : 0);
    }, [packedGroups, lumberPlan]);

    // ─── Print Handlers ───────────────────────────────────────────────────────
    const handlePrintSheet = (grp, sheet, autoPrint = false) => {
        printSingleSheet(grp, sheet, units, autoPrint);
    };

    const handlePrintAll = () => {
        printAllCutSheets({ filteredGrouped, packedGroups, lumberPlan, units });
    };

    const handlePrintPurchaseList = () => {
        printPurchaseList({ lumberPlan, units });
    };

    const handlePrintCuttingGuide = () => {
        printCuttingGuide({ lumberPlan, units });
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>

            {/* ── Toggle Modes & Print All Header Bar ── */}
            <div style={{ display: 'flex', gap: '8px', padding: '10px 16px 0', alignItems: 'center', flexShrink: 0, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <button style={mode === 'detail' ? btnActive : btnIdle} onClick={() => setMode('detail')}>
                        Detail
                    </button>
                    <button style={mode === 'grouped' ? btnActive : btnIdle} onClick={() => setMode('grouped')}>
                        Grouped
                    </button>
                    <button style={mode === 'plywood' ? btnActive : btnIdle} onClick={() => setMode('plywood')}>
                        Plywood Layout
                    </button>
                    <button style={mode === 'purchase' ? btnActive : btnIdle} onClick={() => setMode('purchase')}>
                        🛒 Purchase List
                    </button>
                </div>

                {/* Include Invisible Boards Toggle */}
                <label style={{
                    display: 'flex', alignItems: 'center', gap: '6px',
                    fontSize: '0.78rem', color: 'var(--text-main)', cursor: 'pointer',
                    fontWeight: 500, marginLeft: '6px', userSelect: 'none'
                }}>
                    <input
                        type="checkbox"
                        checked={includeInvisible}
                        onChange={(e) => setAndPersistIncludeInvisible(e.target.checked)}
                        style={{ accentColor: 'var(--accent-color)', cursor: 'pointer' }}
                    />
                    Include Invisible Boards
                </label>

                {/* Cutting Guide & Print All Buttons */}
                <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {(lumberPlan?.purchasedSolidBoards?.length || 0) > 0 && (
                        <button
                            onClick={handlePrintCuttingGuide}
                            style={{
                                display: 'flex', alignItems: 'center', gap: '4px',
                                padding: '4px 10px', borderRadius: '5px', fontSize: '0.72rem', fontWeight: 'bold',
                                background: 'rgba(255,255,255,0.08)', color: 'var(--text-main)',
                                border: '1px solid var(--border-color)', cursor: 'pointer'
                            }}
                            title="Print shop cutting guide with cumulative dimensions and pre-rip crosscut marks"
                        >
                            🪚 Cutting Guide
                        </button>
                    )}

                    <button
                        onClick={handlePrintAll}
                        style={{
                            display: 'flex', alignItems: 'center', gap: '4px',
                            padding: '4px 10px', borderRadius: '5px', fontSize: '0.72rem', fontWeight: 'bold',
                            background: 'var(--accent-color)', color: 'white', border: 'none', cursor: 'pointer',
                            boxShadow: '0 2px 4px rgba(0,0,0,0.15)', transition: 'background 0.15s'
                        }}
                        onMouseEnter={e => e.currentTarget.style.background = '#a8754b'}
                        onMouseLeave={e => e.currentTarget.style.background = 'var(--accent-color)'}
                    >
                        🖨️ Print All ({totalPrintPages} Page{totalPrintPages !== 1 ? 's' : ''})
                    </button>
                </div>
            </div>

            {/* ── Content ── */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '10px 16px 16px' }}>
                {mode === 'detail' && (
                    <CutListDetailView
                        sortedDetailBoards={sortedDetailBoards}
                        units={units}
                    />
                )}

                {mode === 'grouped' && (
                    <CutListGroupedView
                        filteredGrouped={filteredGrouped}
                        showPlywood={showPlywood}
                        setShowPlywood={setShowPlywood}
                        showSolid={showSolid}
                        setShowSolid={setShowSolid}
                        units={units}
                    />
                )}

                {mode === 'plywood' && (
                    <CutListPlywoodView
                        sheetSize={sheetSize}
                        setSheetSize={setSheetSize}
                        prioritizeInventory={prioritizeInventory}
                        setAndPersistPrioritizeInventory={setAndPersistPrioritizeInventory}
                        showInvManager={showInvManager}
                        setShowInvManager={setShowInvManager}
                        plywoodInventory={plywoodInventory}
                        invMaterial={invMaterial}
                        setInvMaterial={setInvMaterial}
                        invThickness={invThickness}
                        setInvThickness={setInvThickness}
                        invWidth={invWidth}
                        setInvWidth={setInvWidth}
                        invHeight={invHeight}
                        setInvHeight={setInvHeight}
                        invLabel={invLabel}
                        setInvLabel={setInvLabel}
                        handleAddInventoryItem={handleAddInventoryItem}
                        handleRemoveInventoryItem={handleRemoveInventoryItem}
                        packedGroups={packedGroups}
                        units={units}
                        handlePrintSheet={handlePrintSheet}
                        toggleGrainDirection={toggleGrainDirection}
                    />
                )}

                {mode === 'purchase' && (
                    <CutListPurchaseView
                        allow10Ft={allow10Ft}
                        setAndPersistAllow10Ft={setAndPersistAllow10Ft}
                        allowRipping={allowRipping}
                        setAndPersistAllowRipping={setAndPersistAllowRipping}
                        availableWidths={availableWidths}
                        toggleAvailableWidth={toggleAvailableWidth}
                        handlePrintPurchaseList={handlePrintPurchaseList}
                        handlePrintCuttingGuide={handlePrintCuttingGuide}
                        lumberPlan={lumberPlan}
                        units={units}
                    />
                )}
            </div>
        </div>
    );
};

export default CutListPanel;
