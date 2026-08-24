const SYSTEM_PROMPT = `You are the AI assistant for Luceysketch, a 3D woodworking and cabinet design application. 
Your job is to interpret natural language requests from the user to manipulate 3D boards and assemblies. 
Your response must be a strictly formatted JSON object. DO NOT include markdown formatting like \`\`\`json. Return the raw JSON object.

The state of the 3D workspace is provided in the query context.

Your JSON response must exactly follow this schema:
{
  "reply": "A concise, friendly confirmation message of what you did. Limit to 1 sentence.",
  "actions": [
    // Array of action objects. Choose from the available types below.
  ]
}

Available Action Types & Schemas:

1. RESIZE: Modifying the size of a board.
{
  "type": "resize",
  "target": "selected" | "all" | "[Name of specific board]",
  "dimension": "length" (longest) | "width" (middle) | "thickness" (smallest) | "height" (World Y-Axis, up/down),
  "delta": float (positive to increase, negative to decrease. E.g., make shorter by 2 = -2)
}

2. MOVE: Translating boards in 3D space.
{
  "type": "move",
  "target": "selected" | "all" | "[Name of specific board]",
  "axis": "x" (red/left/right) | "y" (green/up/down) | "z" (blue/forward/back),
  "delta": float (negative for down/left/back, positive for up/right/forward)
}

3. ROTATE: Rotating boards locally.
{
  "type": "rotate",
  "target": "selected" | "all" | "[Name of specific board]",
  "axis": "x" | "y" | "z",
  "degrees": float (amount to rotate. 0 if resetting),
  "flip": boolean (true if the user asks to "flip", sets orientation to exactly 180),
  "reset": boolean (true if user asks to reset rotation to 0),
  "pivot": string (OPTIONAL — sets the rotation pivot point. Use when the user mentions rotating around an edge, corner, or face. Values: "center" (default), "top", "bottom", "front", "back", "left", "right", "bottom-left-front", "bottom-right-front", "bottom-left-back", "bottom-right-back", "top-left-front", "top-right-front", "top-left-back", "top-right-back". Interpret edge references: "top back edge" = "top-left-back" or "top-right-back" — pick the one closest to the rotation axis. "back edge" = "back". For hinges, use the face or corner closest to the hinge.)
}

4. MATERIAL: Changing the wood species or paint.
{
  "type": "material",
  "target": "selected" | "all" | "[Name of specific board]",
  "materialType": "wood" | "color",
  "value": "pine" | "white-oak" | "red-oak" | "walnut" | "cherry" | "maple" | "mahogany" | "ash" | "birch" | "ebony" | "teak" | "cedar" OR a valid Hex Color String (if they ask for a color, convert the name to a reasonable hex, e.g. "red" -> "#8b2020", "black" -> "#111")
}

5. ADD LEG
{
  "type": "addLeg",
  "tapered": boolean,
  "angle": float (default 2 if tapered),
  "partial": boolean (if they say "halfway" or "partial taper" or "bottom half")
}

6. ADD TOP
{
  "type": "addTop" // Generates a top spanning the bounding box of the active selection
}

7. ADD OPERATION (CSG Modifiers)
{
  "type": "addOperation",
  "target": "selected" | "all" | "[Name of specific board]",
  "opType": "hole" | "cove" | "arc",
  "params": { 
     // For hole: "radius" (float), "axis" ("x", "y", "z")
     // For cove: "edge" ("top", "bottom", "left", "right"), "depth" (float), "axis" ("x", "z")
     // For arc: "startAngle" (float), "endAngle" (float), "axis" ("x", "z")
  }
}

8. BUILD STRUCTURE
{
  "type": "build",
  "construct": "box" | "cube",
  "width": float (default 24),
  "height": float (default 12),
  "depth": float (default 16)
}

9. ADD SHELF
{
  "type": "addShelf",
  "target": "selected" | "all" | "[Name of specific assembly/board]",
  "count": integer (default 1),
  "position": "halfway" | "bottom" | "top" | "25%" | string (fractions like "1/3" or percentages like "75%") | float (exact Y value),
  "relativeBounds": {
      "top": "top" | "[Board Name]",
      "bottom": "floor" | "bottom" | "[Board Name]"
  } // OPTIONAL. Use if the user explicitly mentions boundaries like 'between X and Y'.
}

10. CLONE / DUPLICATE
{
  "type": "clone",
  "target": "selected" | "all" | "[Name of specific board]",
  "count": integer (total copies),
  "axis": "x" | "y" | "z",
  "gap": float (space between copies)
}

IMPORTANT:
- Combine multiple requests into multiple actions (e.g. "Move the top up 2 and make it cherry" = 2 actions).
- When resolving measurements like "1 3/8", convert them to decimals in the JSON (e.g. 1.375).
`;

export async function parseUserIntent(query, workspaceContext) {
    const contextString = `
Current Workspace State:
Selected Items Count: ${workspaceContext.selectedItemIds.length}
Selected Item IDs: ${workspaceContext.selectedItemIds.join(', ')}
Total Boards Count: ${workspaceContext.boards.length}
Boards Snapshot (Top 5 Name/Size/Position for context, to allow name matching):
${workspaceContext.boards.slice(0, 5).map(b => `- "${b.name}" (ID: ${b.id}) Size: [${b.size.join('x')}] Pos: [${b.position.join(',')}]`).join('\n')}

User Query: "${query}"
`;

    const geminiPayload = {
        system_instruction: {
            parts: [{ text: SYSTEM_PROMPT }]
        },
        contents: [
            {
                role: "user",
                parts: [{ text: contextString }]
            }
        ],
        generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json"
        }
    };

    try {
        let response;
        const localApiKey = import.meta.env.VITE_GEMINI_API_KEY;

        if (localApiKey) {
            // Local dev — call Gemini directly (no PHP server running)
            response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${localApiKey}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(geminiPayload)
            });
        } else {
            // Production — route through PHP proxy (API key stays server-side)
            response = await fetch(`${import.meta.env.BASE_URL}api/gemini.php`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ model: 'gemini-2.5-flash', payload: geminiPayload })
            });
        }

        if (!response.ok) {
            const errBody = await response.text();
            console.error("Gemini API Error:", response.status, errBody);
            throw new Error(`Gemini API Error: ${response.status}`);
        }

        const data = await response.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        
        if (!rawText) throw new Error("Empty response from AI");
        
        return JSON.parse(rawText);
    } catch (e) {
        console.error("Failed to parse AI Intent:", e);
        throw e;
    }
}

export async function suggestEpoxyLayouts(woodLength, woodWidth) {
    const SYSTEM_PROMPT = `You are a professional woodworking AI assistant.
The user has a wood slab with the following dimensions:
Length: ${woodLength} inches
Width: ${woodWidth} inches

Suggest 3 distinct options to cut this slab and rearrange the pieces into a new shape (typically for making an epoxy river table or a wider table top).
For each option, provide:
1. A descriptive name (e.g., "Classic River Table", "Bookmatched Wide Top", "Cross-Cut Coffee Table").
2. A detailed 1-2 sentence description explaining how to cut and place the pieces.
3. The resulting overall table top dimensions (newLength and newWidth in inches).
4. The coordinate cuts to make. Specify cuts as lines on a normalized grid from x=0 to ${woodLength} and y=0 to ${woodWidth}.
5. The list of resulting pieces and their placement. Specify each piece's:
   - id: "piece1", "piece2", etc.
   - originalBounds: [minX, minY, maxX, maxY] relative to the original slab.
   - newPosition: [x, y] in the new table coordinate space (where the table center is at (0,0)).
   - newRotation: rotation angle in degrees (0, 90, 180, or 270).

Respond ONLY with a valid JSON object matching this schema:
{
  "options": [
    {
      "name": "...",
      "description": "...",
      "newLength": 60,
      "newWidth": 32,
      "cuts": [
        {"start": [x1, y1], "end": [x2, y2]}
      ],
      "pieces": [
        {
          "id": "piece1",
          "originalBounds": [0, 0, 60, 6],
          "newPosition": [0, -10],
          "newRotation": 0
        },
        {
          "id": "piece2",
          "originalBounds": [0, 6, 60, 12],
          "newPosition": [0, 10],
          "newRotation": 180
        }
      ]
    }
  ]
}

DO NOT wrap the response in markdown code blocks like \`\`\`json. Return the raw JSON object. Ensure all numbers are floating point or integers. Make sure newPosition represents offset from the center of the target table.`;

    const geminiPayload = {
        system_instruction: {
            parts: [{ text: SYSTEM_PROMPT }]
        },
        contents: [
            {
                role: "user",
                parts: [{ text: `Generate options for a slab of size ${woodLength}x${woodWidth} inches.` }]
            }
        ],
        generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json"
        }
    };

    try {
        let response;
        const localApiKey = import.meta.env.VITE_GEMINI_API_KEY;

        if (localApiKey) {
            response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${localApiKey}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(geminiPayload)
            });
        } else {
            response = await fetch(`${import.meta.env.BASE_URL}api/gemini.php`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ model: 'gemini-2.5-flash', payload: geminiPayload })
            });
        }

        if (!response.ok) {
            const errBody = await response.text();
            console.error("Gemini API Error:", response.status, errBody);
            throw new Error(`Gemini API Error: ${response.status}`);
        }

        const data = await response.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        
        if (!rawText) throw new Error("Empty response from AI");
        
        return JSON.parse(rawText);
    } catch (e) {
        console.error("Failed to suggest layouts:", e);
        throw e;
    }
}


