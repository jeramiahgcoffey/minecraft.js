// Crafting system with recipes
import { BlockType } from './blocks.js';

// Recipes: input grid (3x3 with 0 for empty) -> output { type, count }
// Patterns use block type IDs. null = any empty slot.
// Shapeless recipes marked with shapeless: true
export const recipes = [
    // Planks from log (shapeless, 1 log -> 4 planks)
    {
        shapeless: true,
        ingredients: [BlockType.OAK_LOG],
        output: { type: BlockType.OAK_PLANKS, count: 4 }
    },
    // Crafting table from planks
    {
        pattern: [
            [BlockType.OAK_PLANKS, BlockType.OAK_PLANKS, 0],
            [BlockType.OAK_PLANKS, BlockType.OAK_PLANKS, 0],
            [0, 0, 0]
        ],
        output: { type: BlockType.CRAFTING_TABLE, count: 1 }
    },
    // Furnace from cobblestone
    {
        pattern: [
            [BlockType.COBBLESTONE, BlockType.COBBLESTONE, BlockType.COBBLESTONE],
            [BlockType.COBBLESTONE, 0, BlockType.COBBLESTONE],
            [BlockType.COBBLESTONE, BlockType.COBBLESTONE, BlockType.COBBLESTONE]
        ],
        output: { type: BlockType.FURNACE, count: 1 }
    },
    // Sandstone from sand
    {
        pattern: [
            [BlockType.SAND, BlockType.SAND, 0],
            [BlockType.SAND, BlockType.SAND, 0],
            [0, 0, 0]
        ],
        output: { type: BlockType.SANDSTONE, count: 4 }
    },
    // Brick block from brick items (we'll use cobblestone as proxy)
    {
        pattern: [
            [BlockType.COBBLESTONE, BlockType.COBBLESTONE, 0],
            [BlockType.COBBLESTONE, BlockType.COBBLESTONE, 0],
            [0, 0, 0]
        ],
        output: { type: BlockType.BRICK, count: 1 }
    },
    // Bookshelf
    {
        pattern: [
            [BlockType.OAK_PLANKS, BlockType.OAK_PLANKS, BlockType.OAK_PLANKS],
            [BlockType.OAK_PLANKS, BlockType.OAK_PLANKS, BlockType.OAK_PLANKS],
            [BlockType.OAK_PLANKS, BlockType.OAK_PLANKS, BlockType.OAK_PLANKS]
        ],
        output: { type: BlockType.BOOKSHELF, count: 1 }
    },
    // Glass from sand (smelting shortcut)
    {
        shapeless: true,
        ingredients: [BlockType.SAND],
        output: { type: BlockType.GLASS, count: 1 }
    },
    // Snow block
    {
        pattern: [
            [BlockType.SNOW, BlockType.SNOW, 0],
            [BlockType.SNOW, BlockType.SNOW, 0],
            [0, 0, 0]
        ],
        output: { type: BlockType.SNOW, count: 4 }
    },
    // Mossy cobblestone
    {
        shapeless: true,
        ingredients: [BlockType.COBBLESTONE, BlockType.OAK_LEAVES],
        output: { type: BlockType.MOSSY_COBBLE, count: 1 }
    },
];

export function checkCrafting(grid) {
    // grid is a 3x3 array of { type, count } or null
    for (const recipe of recipes) {
        if (recipe.shapeless) {
            if (checkShapeless(grid, recipe)) return recipe.output;
        } else {
            if (checkShaped(grid, recipe)) return recipe.output;
        }
    }
    return null;
}

function checkShapeless(grid, recipe) {
    const needed = [...recipe.ingredients];
    const gridItems = [];

    for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
            const slot = grid[r * 3 + c];
            if (slot && slot.type !== BlockType.AIR) {
                gridItems.push(slot.type);
            }
        }
    }

    if (gridItems.length !== needed.length) return false;

    const remaining = [...needed];
    for (const item of gridItems) {
        const idx = remaining.indexOf(item);
        if (idx === -1) return false;
        remaining.splice(idx, 1);
    }

    return remaining.length === 0;
}

function checkShaped(grid, recipe) {
    const pattern = recipe.pattern;

    // Try each possible offset position
    for (let offR = 0; offR <= 3 - pattern.length; offR++) {
        for (let offC = 0; offC <= 3 - pattern[0].length; offC++) {
            if (matchPattern(grid, pattern, offR, offC)) return true;
        }
    }
    return false;
}

function matchPattern(grid, pattern, offR, offC) {
    for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
            const slot = grid[r * 3 + c];
            const slotType = (slot && slot.count > 0) ? slot.type : 0;

            const pr = r - offR;
            const pc = c - offC;

            let expected = 0;
            if (pr >= 0 && pr < pattern.length && pc >= 0 && pc < pattern[0].length) {
                expected = pattern[pr][pc];
            }

            if (expected !== slotType) return false;
        }
    }
    return true;
}
