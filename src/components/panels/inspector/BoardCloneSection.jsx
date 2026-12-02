import React, { useState } from 'react';
import useStore from '../../../store/useStore';
import NumericInput from '../../NumericInput';

const BoardCloneSection = ({ selectedBoard }) => {
    const [cloneOffset, setCloneOffset] = useState(0.75);
    const [cloneMode, setCloneMode] = useState('local');

    const {
        boards, units, setBoards, setSelectedItemIds, pushHistory, addRecordedStep,
    } = useStore();

    const handleClone = () => {
        if (!selectedBoard) return;
        
        const newPos = [...selectedBoard.position];

        if (cloneMode === 'local') {
            const minSize = Math.min(...selectedBoard.size);
            const thickAxis = selectedBoard.size.indexOf(minSize);
            
            const dx = thickAxis === 0 ? cloneOffset : 0;
            const dy = thickAxis === 1 ? cloneOffset : 0;
            const dz = thickAxis === 2 ? cloneOffset : 0;

            const [rx, ry, rz] = selectedBoard.orientation || [0, 0, 0];
            let wx = dx, wy = dy, wz = dz;
            if (rx !== 0 || ry !== 0 || rz !== 0) {
                const a = Math.cos(rx), sb = Math.sin(rx);
                const c = Math.cos(ry), d = Math.sin(ry);
                const ce = Math.cos(rz), f = Math.sin(rz);
                const cce = c*ce, ccf = c*f, de = d*ce, df = d*f;
                wx = (cce+df*sb)*dx + (de*sb-ccf)*dy + (a*d)*dz;
                wy = (a*f)*dx + (a*ce)*dy + (-sb)*dz;
                wz = (ccf*sb-de)*dx + (df+cce*sb)*dy + (a*c)*dz;
            }

            newPos[0] += wx;
            newPos[1] += wy;
            newPos[2] += wz;
        } else {
            const axisIndex = cloneMode === 'worldX' ? 0 : cloneMode === 'worldY' ? 1 : 2;
            newPos[axisIndex] += cloneOffset;
        }

        const maxId = Math.max(...boards.map(b => parseInt(b.id) || 0), 0);
        const newId = maxId + 1;

        const newBoard = {
            ...selectedBoard,
            id: newId,
            position: newPos,
            constraints: []
        };

        const match = selectedBoard.name.match(/^(.*?)(?:\s\d+)?$/);
        const baseName = match ? match[1].trim() : selectedBoard.name.trim();
        let maxIdx = 0;
        boards.forEach(b => {
            if (b.name === baseName) {
                maxIdx = Math.max(maxIdx, 1);
            } else {
                const m = b.name.match(new RegExp(`^${baseName.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')}\\s(\\d+)$`));
                if (m) maxIdx = Math.max(maxIdx, parseInt(m[1]));
            }
        });

        newBoard.name = `${baseName} ${maxIdx > 0 ? maxIdx + 1 : 2}`;

        if (addRecordedStep) {
            const formatVal = (val) => {
                if (units === 'metric') {
                    return `${(val * 25.4).toFixed(0)} mm`;
                }
                const standardFraction = val === 0.75 ? ' (3/4")' : val === 0.5 ? ' (1/2")' : val === 0.25 ? ' (1/4")' : val === 0.375 ? ' (3/8")' : '';
                return `${parseFloat(val.toFixed(4))}"${standardFraction}`;
            };

            const offsetStr = formatVal(cloneOffset);
            let modeBtn = 'Local (Auto)';
            if (cloneMode === 'worldX') modeBtn = 'World X';
            else if (cloneMode === 'worldY') modeBtn = 'World Y';
            else if (cloneMode === 'worldZ') modeBtn = 'World Z';

            const btnName = cloneMode === 'local' ? 'Clone (Thin Axis)' : `Clone along ${cloneMode.replace('world', '')}`;

            const stepText = `In the Inspector Panel for \`${selectedBoard.name}\`, under **Clone Component**:\n` +
                `*   Click the **${modeBtn}** button.\n` +
                `*   Set the **Offset** to \`${offsetStr}\`.\n` +
                `Click **${btnName}** to create a clone named \`${newBoard.name}\`.`;

            addRecordedStep(stepText);
        }

        pushHistory();
        setBoards([...boards, newBoard]);
        setSelectedItemIds([newId.toString()]);
    };

    return (
            <div className="inspector-card">
                <h4>Clone Component</h4>
                <div style={{ display: 'flex', gap: '4px', marginTop: '8px', marginBottom: '8px' }}>
                    <button 
                        className="nav-btn" 
                        style={{ flex: 1, padding: '4px 0', fontSize: '0.75rem', backgroundColor: cloneMode === 'local' ? 'rgba(188, 138, 95, 0.3)' : 'transparent', color: cloneMode === 'local' ? 'var(--accent-color)' : 'var(--text-main)', border: `1px solid ${cloneMode === 'local' ? 'var(--accent-color)' : 'var(--border-color)'}` }} 
                        onClick={() => setCloneMode('local')}
                    >
                        Local (Auto)
                    </button>
                    <button 
                        className="nav-btn" 
                        style={{ flex: 1, padding: '4px 0', fontSize: '0.75rem', backgroundColor: cloneMode === 'worldX' ? 'rgba(255, 59, 48, 0.3)' : 'transparent', color: '#ff3b30', border: `1px solid ${cloneMode === 'worldX' ? '#ff3b30' : 'var(--border-color)'}` }} 
                        onClick={() => setCloneMode('worldX')}
                    >
                        World X
                    </button>
                    <button 
                        className="nav-btn" 
                        style={{ flex: 1, padding: '4px 0', fontSize: '0.75rem', backgroundColor: cloneMode === 'worldY' ? 'rgba(52, 199, 89, 0.3)' : 'transparent', color: '#34c759', border: `1px solid ${cloneMode === 'worldY' ? '#34c759' : 'var(--border-color)'}` }} 
                        onClick={() => setCloneMode('worldY')}
                    >
                        World Y
                    </button>
                    <button 
                        className="nav-btn" 
                        style={{ flex: 1, padding: '4px 0', fontSize: '0.75rem', backgroundColor: cloneMode === 'worldZ' ? 'rgba(0, 122, 255, 0.3)' : 'transparent', color: '#007aff', border: `1px solid ${cloneMode === 'worldZ' ? '#007aff' : 'var(--border-color)'}` }} 
                        onClick={() => setCloneMode('worldZ')}
                    >
                        World Z
                    </button>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.82rem' }}>Offset (in):</span>
                    <NumericInput step="0.125" value={cloneOffset} onChange={val => setCloneOffset(val)} style={{ width: '60px', padding: '4px', background: 'var(--bg-color)', color: 'var(--text-main)', border: '1px solid var(--border-color)', borderRadius: '4px' }} />
                    <button className="primary-btn" style={{ flex: 1, padding: '4px 0', fontSize: '0.9rem' }} onClick={handleClone}>
                        {cloneMode === 'local' ? 'Clone (Thin Axis)' : `Clone along ${cloneMode.replace('world', '')}`}
                    </button>
                </div>
            </div>
    );
};

export default BoardCloneSection;