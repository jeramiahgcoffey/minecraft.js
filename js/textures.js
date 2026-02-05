// Procedural texture atlas generation - no external files needed
import { BlockType } from './blocks.js';

const TEX_SIZE = 16; // Each texture is 16x16 pixels
const ATLAS_COLS = 16;
const ATLAS_ROWS = 16;
const ATLAS_SIZE = TEX_SIZE * ATLAS_COLS; // 256x256

// Texture indices: each block can have [top, side, bottom] textures
// Index maps to position in the atlas (row * ATLAS_COLS + col)
const textureMap = {};
let nextIdx = 0;

function texIdx() { return nextIdx++; }

// Assign texture slots
// Format: { top, side, bottom } or just a single index for all faces
export const BlockTextures = {
    [BlockType.GRASS]:         { top: texIdx(), side: texIdx(), bottom: texIdx() },
    [BlockType.DIRT]:          { all: texIdx() },
    [BlockType.STONE]:         { all: texIdx() },
    [BlockType.SAND]:          { all: texIdx() },
    [BlockType.WATER]:         { all: texIdx() },
    [BlockType.OAK_LOG]:       { top: texIdx(), side: texIdx(), bottom: -1 }, // bottom = top
    [BlockType.OAK_LEAVES]:    { all: texIdx() },
    [BlockType.COAL_ORE]:      { all: texIdx() },
    [BlockType.IRON_ORE]:      { all: texIdx() },
    [BlockType.DIAMOND_ORE]:   { all: texIdx() },
    [BlockType.BEDROCK]:       { all: texIdx() },
    [BlockType.OAK_PLANKS]:    { all: texIdx() },
    [BlockType.COBBLESTONE]:   { all: texIdx() },
    [BlockType.GLASS]:         { all: texIdx() },
    [BlockType.BRICK]:         { all: texIdx() },
    [BlockType.CRAFTING_TABLE]:{ top: texIdx(), side: texIdx(), bottom: -1 },
    [BlockType.SNOW]:          { all: texIdx() },
    [BlockType.GRAVEL]:        { all: texIdx() },
    [BlockType.SANDSTONE]:     { top: texIdx(), side: texIdx(), bottom: -1 },
    [BlockType.TALL_GRASS]:    { all: texIdx() },
    [BlockType.FLOWER_RED]:    { all: texIdx() },
    [BlockType.FLOWER_YELLOW]: { all: texIdx() },
    [BlockType.CACTUS]:        { top: texIdx(), side: texIdx(), bottom: -1 },
    [BlockType.GOLD_ORE]:      { all: texIdx() },
    [BlockType.TNT]:           { top: texIdx(), side: texIdx(), bottom: texIdx() },
    [BlockType.BOOKSHELF]:     { top: texIdx(), side: texIdx(), bottom: -1 },
    [BlockType.MOSSY_COBBLE]:  { all: texIdx() },
    [BlockType.OBSIDIAN]:      { all: texIdx() },
    [BlockType.TORCH]:         { all: texIdx() },
    [BlockType.FURNACE]:       { top: texIdx(), side: texIdx(), bottom: -1 },
};

export function getBlockUVs(blockType, face) {
    const tex = BlockTextures[blockType];
    if (!tex) return getUVsForIndex(0);

    let idx;
    if (tex.all !== undefined) {
        idx = tex.all;
    } else if (face === 'top') {
        idx = tex.top;
    } else if (face === 'bottom') {
        idx = tex.bottom === -1 ? tex.top : tex.bottom;
    } else {
        idx = tex.side;
    }

    return getUVsForIndex(idx);
}

function getUVsForIndex(idx) {
    const col = idx % ATLAS_COLS;
    const row = Math.floor(idx / ATLAS_COLS);
    const u = col / ATLAS_COLS;
    const v = 1 - (row + 1) / ATLAS_ROWS;
    const s = 1 / ATLAS_COLS;
    // Slight inset to avoid bleeding
    const p = 0.001;
    return { u: u + p, v: v + p, s: s - 2 * p };
}

// Color helper
function rgb(r, g, b) { return `rgb(${r},${g},${b})`; }

function drawPixel(ctx, x, y, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 1, 1);
}

// Noise-like random for texture generation
function hash(x, y, seed) {
    let h = seed + x * 374761393 + y * 668265263;
    h = (h ^ (h >> 13)) * 1274126177;
    h = h ^ (h >> 16);
    return (h & 0x7fffffff) / 0x7fffffff;
}

function drawTextureAt(ctx, idx, drawFn) {
    const col = idx % ATLAS_COLS;
    const row = Math.floor(idx / ATLAS_COLS);
    const ox = col * TEX_SIZE;
    const oy = row * TEX_SIZE;

    ctx.save();
    ctx.translate(ox, oy);
    drawFn(ctx, TEX_SIZE);
    ctx.restore();
}

function fillBase(ctx, size, color) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, size, size);
}

function addNoise(ctx, size, baseR, baseG, baseB, variance, seed) {
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const n = hash(x, y, seed);
            const v = Math.floor((n - 0.5) * variance);
            drawPixel(ctx, x, y, rgb(
                Math.max(0, Math.min(255, baseR + v)),
                Math.max(0, Math.min(255, baseG + v)),
                Math.max(0, Math.min(255, baseB + v))
            ));
        }
    }
}

function drawOreSpots(ctx, size, baseR, baseG, baseB, spotR, spotG, spotB, seed) {
    addNoise(ctx, size, baseR, baseG, baseB, 20, seed);
    // Add ore spots
    const spots = 4 + Math.floor(hash(0, 0, seed + 99) * 4);
    for (let i = 0; i < spots; i++) {
        const sx = Math.floor(hash(i, 0, seed + 200) * (size - 2)) + 1;
        const sy = Math.floor(hash(0, i, seed + 300) * (size - 2)) + 1;
        drawPixel(ctx, sx, sy, rgb(spotR, spotG, spotB));
        if (hash(i, i, seed + 400) > 0.5)
            drawPixel(ctx, sx + 1, sy, rgb(spotR, spotG, spotB));
        if (hash(i, i, seed + 500) > 0.5)
            drawPixel(ctx, sx, sy + 1, rgb(spotR, spotG, spotB));
    }
}

export function generateTextureAtlas() {
    const canvas = document.createElement('canvas');
    canvas.width = ATLAS_SIZE;
    canvas.height = ATLAS_SIZE;
    const ctx = canvas.getContext('2d');

    // Fill with magenta (debug color for missing textures)
    ctx.fillStyle = '#ff00ff';
    ctx.fillRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);

    const bt = BlockTextures;

    // GRASS TOP - green with slight variation
    drawTextureAt(ctx, bt[BlockType.GRASS].top, (c, s) => {
        addNoise(c, s, 90, 160, 50, 30, 1);
        // Some darker spots
        for (let i = 0; i < 8; i++) {
            const x = Math.floor(hash(i, 0, 10) * s);
            const y = Math.floor(hash(0, i, 10) * s);
            drawPixel(c, x, y, rgb(70, 130, 40));
        }
    });

    // GRASS SIDE - dirt with green strip on top
    drawTextureAt(ctx, bt[BlockType.GRASS].side, (c, s) => {
        addNoise(c, s, 134, 96, 67, 20, 2);
        // Green top strip
        for (let x = 0; x < s; x++) {
            const n = hash(x, 0, 3);
            drawPixel(c, x, 0, rgb(90 + n * 20, 155 + n * 15, 50));
            if (hash(x, 1, 4) > 0.5) {
                drawPixel(c, x, 1, rgb(90 + n * 20, 155 + n * 15, 50));
            }
        }
    });

    // GRASS BOTTOM (same as dirt)
    drawTextureAt(ctx, bt[BlockType.GRASS].bottom, (c, s) => {
        addNoise(c, s, 134, 96, 67, 20, 5);
    });

    // DIRT
    drawTextureAt(ctx, bt[BlockType.DIRT].all, (c, s) => {
        addNoise(c, s, 134, 96, 67, 20, 5);
    });

    // STONE
    drawTextureAt(ctx, bt[BlockType.STONE].all, (c, s) => {
        addNoise(c, s, 128, 128, 128, 25, 6);
        // Add cracks
        for (let i = 0; i < 6; i++) {
            const x = Math.floor(hash(i, 0, 60) * s);
            const y = Math.floor(hash(0, i, 60) * s);
            drawPixel(c, x, y, rgb(100, 100, 100));
        }
    });

    // SAND
    drawTextureAt(ctx, bt[BlockType.SAND].all, (c, s) => {
        addNoise(c, s, 219, 211, 160, 15, 7);
    });

    // WATER
    drawTextureAt(ctx, bt[BlockType.WATER].all, (c, s) => {
        for (let y = 0; y < s; y++) {
            for (let x = 0; x < s; x++) {
                const n = hash(x, y, 8);
                const wave = Math.sin(x * 0.8 + y * 0.5) * 10;
                drawPixel(c, x, y, rgb(30, 60 + wave, 180 + n * 30));
            }
        }
    });

    // OAK LOG TOP - rings
    drawTextureAt(ctx, bt[BlockType.OAK_LOG].top, (c, s) => {
        const cx = s / 2, cy = s / 2;
        for (let y = 0; y < s; y++) {
            for (let x = 0; x < s; x++) {
                const dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
                const ring = Math.sin(dist * 1.5) * 0.5 + 0.5;
                const base = ring > 0.5 ? 160 : 130;
                const n = hash(x, y, 9) * 15;
                drawPixel(c, x, y, rgb(base + n, base * 0.7 + n, base * 0.4 + n));
            }
        }
    });

    // OAK LOG SIDE - bark
    drawTextureAt(ctx, bt[BlockType.OAK_LOG].side, (c, s) => {
        for (let y = 0; y < s; y++) {
            for (let x = 0; x < s; x++) {
                const stripe = Math.sin(y * 0.5 + hash(x, 0, 10) * 3) * 0.5 + 0.5;
                const base = 80 + stripe * 30;
                const n = hash(x, y, 11) * 15;
                drawPixel(c, x, y, rgb(base + n, base * 0.7 + n, base * 0.4 + n));
            }
        }
    });

    // OAK LEAVES
    drawTextureAt(ctx, bt[BlockType.OAK_LEAVES].all, (c, s) => {
        for (let y = 0; y < s; y++) {
            for (let x = 0; x < s; x++) {
                const n = hash(x, y, 12);
                if (n > 0.3) {
                    const g = 100 + n * 80;
                    drawPixel(c, x, y, rgb(30 + n * 20, g, 20 + n * 15));
                } else {
                    drawPixel(c, x, y, 'rgba(0,0,0,0)');
                }
            }
        }
    });

    // COAL ORE
    drawTextureAt(ctx, bt[BlockType.COAL_ORE].all, (c, s) => {
        drawOreSpots(c, s, 128, 128, 128, 30, 30, 30, 13);
    });

    // IRON ORE
    drawTextureAt(ctx, bt[BlockType.IRON_ORE].all, (c, s) => {
        drawOreSpots(c, s, 128, 128, 128, 200, 180, 150, 14);
    });

    // DIAMOND ORE
    drawTextureAt(ctx, bt[BlockType.DIAMOND_ORE].all, (c, s) => {
        drawOreSpots(c, s, 128, 128, 128, 80, 220, 230, 15);
    });

    // BEDROCK
    drawTextureAt(ctx, bt[BlockType.BEDROCK].all, (c, s) => {
        addNoise(c, s, 50, 50, 50, 30, 16);
    });

    // OAK PLANKS
    drawTextureAt(ctx, bt[BlockType.OAK_PLANKS].all, (c, s) => {
        for (let y = 0; y < s; y++) {
            for (let x = 0; x < s; x++) {
                const plank = Math.floor(y / 4);
                const base = 180 + (plank % 2) * 10;
                const n = hash(x, y, 17) * 15;
                const line = (y % 4 === 0) ? -20 : 0;
                drawPixel(c, x, y, rgb(base + n + line, base * 0.75 + n + line, base * 0.45 + n + line));
            }
        }
    });

    // COBBLESTONE
    drawTextureAt(ctx, bt[BlockType.COBBLESTONE].all, (c, s) => {
        addNoise(c, s, 120, 120, 120, 30, 18);
        for (let i = 0; i < 12; i++) {
            const x = Math.floor(hash(i, 0, 180) * s);
            const y = Math.floor(hash(0, i, 180) * s);
            drawPixel(c, x, y, rgb(90, 90, 90));
        }
    });

    // GLASS
    drawTextureAt(ctx, bt[BlockType.GLASS].all, (c, s) => {
        fillBase(c, s, 'rgba(200, 220, 255, 0.3)');
        // Border
        for (let i = 0; i < s; i++) {
            drawPixel(c, i, 0, rgb(180, 200, 220));
            drawPixel(c, i, s-1, rgb(180, 200, 220));
            drawPixel(c, 0, i, rgb(180, 200, 220));
            drawPixel(c, s-1, i, rgb(180, 200, 220));
        }
        // Shine
        drawPixel(c, 2, 2, rgb(230, 240, 255));
        drawPixel(c, 3, 2, rgb(230, 240, 255));
        drawPixel(c, 2, 3, rgb(230, 240, 255));
    });

    // BRICK
    drawTextureAt(ctx, bt[BlockType.BRICK].all, (c, s) => {
        fillBase(c, s, rgb(160, 100, 80));
        for (let y = 0; y < s; y++) {
            for (let x = 0; x < s; x++) {
                const row = Math.floor(y / 4);
                const offset = (row % 2) * 6;
                const brickX = (x + offset) % 12;
                const n = hash(x, y, 19) * 20;
                if (y % 4 === 0 || brickX === 0) {
                    drawPixel(c, x, y, rgb(180 + n, 180 + n, 170 + n));
                } else {
                    drawPixel(c, x, y, rgb(160 + n, 85 + n, 65 + n));
                }
            }
        }
    });

    // CRAFTING TABLE TOP
    drawTextureAt(ctx, bt[BlockType.CRAFTING_TABLE].top, (c, s) => {
        fillBase(c, s, rgb(160, 120, 70));
        // Grid pattern
        for (let i = 0; i < s; i++) {
            drawPixel(c, s/2, i, rgb(100, 70, 40));
            drawPixel(c, i, s/2, rgb(100, 70, 40));
        }
        addNoise(c, s, 160, 120, 70, 15, 20);
    });

    // CRAFTING TABLE SIDE
    drawTextureAt(ctx, bt[BlockType.CRAFTING_TABLE].side, (c, s) => {
        for (let y = 0; y < s; y++) {
            for (let x = 0; x < s; x++) {
                const plank = Math.floor(y / 4);
                const base = 160 + (plank % 2) * 10;
                const n = hash(x, y, 21) * 15;
                const line = (y % 4 === 0) ? -15 : 0;
                drawPixel(c, x, y, rgb(base + n + line, base * 0.72 + n + line, base * 0.42 + n + line));
            }
        }
        // Saw pattern on side
        for (let y = 2; y < 14; y++) {
            drawPixel(c, 3, y, rgb(80, 60, 40));
            drawPixel(c, 12, y, rgb(80, 60, 40));
        }
    });

    // SNOW
    drawTextureAt(ctx, bt[BlockType.SNOW].all, (c, s) => {
        addNoise(c, s, 240, 245, 250, 10, 22);
    });

    // GRAVEL
    drawTextureAt(ctx, bt[BlockType.GRAVEL].all, (c, s) => {
        addNoise(c, s, 140, 135, 130, 25, 23);
    });

    // SANDSTONE TOP
    drawTextureAt(ctx, bt[BlockType.SANDSTONE].top, (c, s) => {
        addNoise(c, s, 210, 200, 160, 15, 24);
    });

    // SANDSTONE SIDE
    drawTextureAt(ctx, bt[BlockType.SANDSTONE].side, (c, s) => {
        for (let y = 0; y < s; y++) {
            for (let x = 0; x < s; x++) {
                const base = y < 3 ? 190 : 210;
                const n = hash(x, y, 25) * 15;
                drawPixel(c, x, y, rgb(base + n, (base - 10) + n, (base - 50) + n));
            }
        }
    });

    // TALL GRASS
    drawTextureAt(ctx, bt[BlockType.TALL_GRASS].all, (c, s) => {
        c.clearRect(0, 0, s, s);
        for (let blade = 0; blade < 6; blade++) {
            const bx = 2 + blade * 2 + Math.floor(hash(blade, 0, 26) * 2);
            for (let y = 4; y < s; y++) {
                const sway = Math.sin(y * 0.3 + blade) * 1.5;
                const px = Math.floor(bx + sway);
                if (px >= 0 && px < s) {
                    const g = 100 + hash(px, y, 26) * 60;
                    drawPixel(c, px, y, rgb(40, g, 25));
                }
            }
        }
    });

    // FLOWER RED (Poppy)
    drawTextureAt(ctx, bt[BlockType.FLOWER_RED].all, (c, s) => {
        c.clearRect(0, 0, s, s);
        // Stem
        for (let y = 6; y < s; y++) drawPixel(c, 7, y, rgb(40, 120, 30));
        for (let y = 6; y < s; y++) drawPixel(c, 8, y, rgb(40, 120, 30));
        // Flower
        for (let dy = -2; dy <= 1; dy++) {
            for (let dx = -2; dx <= 2; dx++) {
                if (dx * dx + dy * dy <= 4) {
                    drawPixel(c, 7 + dx, 5 + dy, rgb(220, 30, 30));
                }
            }
        }
        drawPixel(c, 7, 4, rgb(255, 200, 0));
    });

    // FLOWER YELLOW (Dandelion)
    drawTextureAt(ctx, bt[BlockType.FLOWER_YELLOW].all, (c, s) => {
        c.clearRect(0, 0, s, s);
        // Stem
        for (let y = 7; y < s; y++) drawPixel(c, 7, y, rgb(40, 120, 30));
        for (let y = 7; y < s; y++) drawPixel(c, 8, y, rgb(40, 120, 30));
        // Flower
        for (let dy = -2; dy <= 1; dy++) {
            for (let dx = -2; dx <= 1; dx++) {
                if (Math.abs(dx) + Math.abs(dy) <= 2) {
                    drawPixel(c, 7 + dx, 5 + dy, rgb(255, 220, 30));
                }
            }
        }
    });

    // CACTUS TOP
    drawTextureAt(ctx, bt[BlockType.CACTUS].top, (c, s) => {
        addNoise(c, s, 60, 140, 50, 20, 29);
        // Center darker
        for (let y = 4; y < 12; y++)
            for (let x = 4; x < 12; x++) {
                const n = hash(x, y, 30) * 20;
                drawPixel(c, x, y, rgb(50 + n, 120 + n, 40 + n));
            }
    });

    // CACTUS SIDE
    drawTextureAt(ctx, bt[BlockType.CACTUS].side, (c, s) => {
        for (let y = 0; y < s; y++) {
            for (let x = 0; x < s; x++) {
                const n = hash(x, y, 31) * 20;
                const edge = (x === 0 || x === s - 1) ? -20 : 0;
                drawPixel(c, x, y, rgb(50 + n + edge, 130 + n + edge, 40 + n + edge));
            }
        }
        // Spines
        for (let y = 2; y < s; y += 4) {
            drawPixel(c, 2, y, rgb(200, 220, 180));
            drawPixel(c, 12, y + 2, rgb(200, 220, 180));
        }
    });

    // GOLD ORE
    drawTextureAt(ctx, bt[BlockType.GOLD_ORE].all, (c, s) => {
        drawOreSpots(c, s, 128, 128, 128, 240, 200, 50, 32);
    });

    // TNT TOP
    drawTextureAt(ctx, bt[BlockType.TNT].top, (c, s) => {
        fillBase(c, s, rgb(180, 160, 130));
        // Fuse hole
        drawPixel(c, 7, 7, rgb(60, 60, 60));
        drawPixel(c, 8, 7, rgb(60, 60, 60));
        drawPixel(c, 7, 8, rgb(60, 60, 60));
        drawPixel(c, 8, 8, rgb(60, 60, 60));
        addNoise(c, s, 180, 160, 130, 10, 33);
    });

    // TNT SIDE
    drawTextureAt(ctx, bt[BlockType.TNT].side, (c, s) => {
        for (let y = 0; y < s; y++) {
            for (let x = 0; x < s; x++) {
                const isRed = (y >= 2 && y <= 13);
                if (isRed) {
                    const n = hash(x, y, 34) * 20;
                    drawPixel(c, x, y, rgb(200 + n, 40, 30));
                } else {
                    const n = hash(x, y, 35) * 15;
                    drawPixel(c, x, y, rgb(180 + n, 160 + n, 130 + n));
                }
            }
        }
        // TNT text area (darker band)
        for (let x = 3; x < 13; x++) {
            for (let y = 5; y < 11; y++) {
                drawPixel(c, x, y, rgb(160, 30, 20));
            }
        }
    });

    // TNT BOTTOM
    drawTextureAt(ctx, bt[BlockType.TNT].bottom, (c, s) => {
        addNoise(c, s, 180, 160, 130, 10, 36);
    });

    // BOOKSHELF TOP (planks)
    drawTextureAt(ctx, bt[BlockType.BOOKSHELF].top, (c, s) => {
        for (let y = 0; y < s; y++) {
            for (let x = 0; x < s; x++) {
                const plank = Math.floor(y / 4);
                const base = 180 + (plank % 2) * 10;
                const n = hash(x, y, 37) * 15;
                drawPixel(c, x, y, rgb(base + n, base * 0.75 + n, base * 0.45 + n));
            }
        }
    });

    // BOOKSHELF SIDE
    drawTextureAt(ctx, bt[BlockType.BOOKSHELF].side, (c, s) => {
        // Planks top and bottom
        for (let x = 0; x < s; x++) {
            for (let y = 0; y < 3; y++) drawPixel(c, x, y, rgb(180 + hash(x,y,38)*15, 140, 80));
            for (let y = 13; y < s; y++) drawPixel(c, x, y, rgb(180 + hash(x,y,39)*15, 140, 80));
        }
        // Books
        for (let y = 3; y < 13; y++) {
            for (let x = 0; x < s; x++) {
                const shelf = y < 8;
                const bookIdx = Math.floor(x / 3);
                const colors = [[150,30,30],[30,60,150],[60,120,40],[150,120,30],[100,40,120]];
                const col = colors[bookIdx % colors.length];
                const n = hash(x, y, 40) * 15;
                if (x % 3 === 2) {
                    drawPixel(c, x, y, rgb(50, 40, 30));
                } else {
                    drawPixel(c, x, y, rgb(col[0]+n, col[1]+n, col[2]+n));
                }
            }
        }
    });

    // MOSSY COBBLESTONE
    drawTextureAt(ctx, bt[BlockType.MOSSY_COBBLE].all, (c, s) => {
        addNoise(c, s, 120, 120, 120, 25, 41);
        // Moss
        for (let y = 0; y < s; y++) {
            for (let x = 0; x < s; x++) {
                if (hash(x, y, 42) > 0.65) {
                    drawPixel(c, x, y, rgb(60 + hash(x,y,43)*30, 120 + hash(x,y,44)*30, 50));
                }
            }
        }
    });

    // OBSIDIAN
    drawTextureAt(ctx, bt[BlockType.OBSIDIAN].all, (c, s) => {
        for (let y = 0; y < s; y++) {
            for (let x = 0; x < s; x++) {
                const n = hash(x, y, 45) * 30;
                const purple = hash(x, y, 46) > 0.85 ? 30 : 0;
                drawPixel(c, x, y, rgb(20 + n, 15 + n + purple * 0.3, 30 + n + purple));
            }
        }
    });

    // TORCH
    drawTextureAt(ctx, bt[BlockType.TORCH].all, (c, s) => {
        c.clearRect(0, 0, s, s);
        // Stick
        for (let y = 4; y < 14; y++) {
            drawPixel(c, 7, y, rgb(140, 100, 50));
            drawPixel(c, 8, y, rgb(130, 90, 45));
        }
        // Flame
        drawPixel(c, 7, 2, rgb(255, 200, 50));
        drawPixel(c, 8, 2, rgb(255, 200, 50));
        drawPixel(c, 7, 3, rgb(255, 160, 30));
        drawPixel(c, 8, 3, rgb(255, 160, 30));
        drawPixel(c, 7, 1, rgb(255, 255, 100));
    });

    // FURNACE TOP (stone-like)
    drawTextureAt(ctx, bt[BlockType.FURNACE].top, (c, s) => {
        addNoise(c, s, 120, 120, 120, 20, 47);
    });

    // FURNACE SIDE
    drawTextureAt(ctx, bt[BlockType.FURNACE].side, (c, s) => {
        addNoise(c, s, 120, 120, 120, 20, 48);
        // Furnace opening
        for (let y = 6; y < 14; y++) {
            for (let x = 4; x < 12; x++) {
                if (y === 6 || y === 13 || x === 4 || x === 11) {
                    drawPixel(c, x, y, rgb(80, 80, 80));
                } else {
                    drawPixel(c, x, y, rgb(30, 20, 20));
                }
            }
        }
        // Fire glow
        drawPixel(c, 6, 11, rgb(200, 100, 20));
        drawPixel(c, 7, 11, rgb(240, 140, 30));
        drawPixel(c, 8, 11, rgb(240, 140, 30));
        drawPixel(c, 9, 11, rgb(200, 100, 20));
        drawPixel(c, 7, 10, rgb(255, 180, 50));
        drawPixel(c, 8, 10, rgb(255, 180, 50));
    });

    return canvas;
}

// Generate small icon canvas for a block (for inventory UI)
export function getBlockIcon(blockType) {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');

    const tex = BlockTextures[blockType];
    if (!tex) return canvas;

    // Get the texture index for the "side" face (most recognizable)
    const idx = tex.side !== undefined ? tex.side : tex.all;
    if (idx === undefined) return canvas;

    const col = idx % ATLAS_COLS;
    const row = Math.floor(idx / ATLAS_COLS);

    // We'll draw an isometric-ish block icon
    // For simplicity, just draw the side texture scaled up
    const srcCanvas = window._textureAtlas;
    if (srcCanvas) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(srcCanvas,
            col * TEX_SIZE, row * TEX_SIZE, TEX_SIZE, TEX_SIZE,
            0, 0, 32, 32);
    }

    return canvas;
}
