// Block type definitions and properties

export const BlockType = {
    AIR: 0,
    GRASS: 1,
    DIRT: 2,
    STONE: 3,
    SAND: 4,
    WATER: 5,
    OAK_LOG: 6,
    OAK_LEAVES: 7,
    COAL_ORE: 8,
    IRON_ORE: 9,
    DIAMOND_ORE: 10,
    BEDROCK: 11,
    OAK_PLANKS: 12,
    COBBLESTONE: 13,
    GLASS: 14,
    BRICK: 15,
    CRAFTING_TABLE: 16,
    SNOW: 17,
    GRAVEL: 18,
    SANDSTONE: 19,
    TALL_GRASS: 20,
    FLOWER_RED: 21,
    FLOWER_YELLOW: 22,
    CACTUS: 23,
    GOLD_ORE: 24,
    TNT: 25,
    BOOKSHELF: 26,
    MOSSY_COBBLE: 27,
    OBSIDIAN: 28,
    TORCH: 29,
    FURNACE: 30,
};

// Block properties: name, transparent, solid, hardness, drop, stackSize
// texture faces: [top, side, bottom] or single value for all faces
export const BlockDefs = {
    [BlockType.AIR]:           { name: 'Air',            transparent: true,  solid: false, hardness: 0 },
    [BlockType.GRASS]:         { name: 'Grass Block',    transparent: false, solid: true,  hardness: 0.6, drop: BlockType.DIRT },
    [BlockType.DIRT]:          { name: 'Dirt',           transparent: false, solid: true,  hardness: 0.5 },
    [BlockType.STONE]:         { name: 'Stone',          transparent: false, solid: true,  hardness: 1.5, drop: BlockType.COBBLESTONE },
    [BlockType.SAND]:          { name: 'Sand',           transparent: false, solid: true,  hardness: 0.5 },
    [BlockType.WATER]:         { name: 'Water',          transparent: true,  solid: false, hardness: 100, liquid: true },
    [BlockType.OAK_LOG]:       { name: 'Oak Log',        transparent: false, solid: true,  hardness: 2 },
    [BlockType.OAK_LEAVES]:    { name: 'Oak Leaves',     transparent: true,  solid: true,  hardness: 0.2 },
    [BlockType.COAL_ORE]:      { name: 'Coal Ore',       transparent: false, solid: true,  hardness: 3 },
    [BlockType.IRON_ORE]:      { name: 'Iron Ore',       transparent: false, solid: true,  hardness: 3 },
    [BlockType.DIAMOND_ORE]:   { name: 'Diamond Ore',    transparent: false, solid: true,  hardness: 3 },
    [BlockType.BEDROCK]:       { name: 'Bedrock',        transparent: false, solid: true,  hardness: -1 },
    [BlockType.OAK_PLANKS]:    { name: 'Oak Planks',     transparent: false, solid: true,  hardness: 2 },
    [BlockType.COBBLESTONE]:   { name: 'Cobblestone',    transparent: false, solid: true,  hardness: 2 },
    [BlockType.GLASS]:         { name: 'Glass',          transparent: true,  solid: true,  hardness: 0.3, drop: BlockType.AIR },
    [BlockType.BRICK]:         { name: 'Bricks',         transparent: false, solid: true,  hardness: 2 },
    [BlockType.CRAFTING_TABLE]:{ name: 'Crafting Table',  transparent: false, solid: true,  hardness: 2.5 },
    [BlockType.SNOW]:          { name: 'Snow',           transparent: false, solid: true,  hardness: 0.2 },
    [BlockType.GRAVEL]:        { name: 'Gravel',         transparent: false, solid: true,  hardness: 0.6 },
    [BlockType.SANDSTONE]:     { name: 'Sandstone',      transparent: false, solid: true,  hardness: 0.8 },
    [BlockType.TALL_GRASS]:    { name: 'Tall Grass',     transparent: true,  solid: false, hardness: 0,   flora: true },
    [BlockType.FLOWER_RED]:    { name: 'Poppy',          transparent: true,  solid: false, hardness: 0,   flora: true },
    [BlockType.FLOWER_YELLOW]: { name: 'Dandelion',      transparent: true,  solid: false, hardness: 0,   flora: true },
    [BlockType.CACTUS]:        { name: 'Cactus',         transparent: false, solid: true,  hardness: 0.4 },
    [BlockType.GOLD_ORE]:      { name: 'Gold Ore',       transparent: false, solid: true,  hardness: 3 },
    [BlockType.TNT]:           { name: 'TNT',            transparent: false, solid: true,  hardness: 0 },
    [BlockType.BOOKSHELF]:     { name: 'Bookshelf',      transparent: false, solid: true,  hardness: 1.5 },
    [BlockType.MOSSY_COBBLE]:  { name: 'Mossy Cobblestone', transparent: false, solid: true, hardness: 2 },
    [BlockType.OBSIDIAN]:      { name: 'Obsidian',       transparent: false, solid: true,  hardness: 50 },
    [BlockType.TORCH]:         { name: 'Torch',          transparent: true,  solid: false, hardness: 0,   light: 14 },
    [BlockType.FURNACE]:       { name: 'Furnace',        transparent: false, solid: true,  hardness: 3.5 },
};

export function getBlockDef(type) {
    return BlockDefs[type] || BlockDefs[BlockType.AIR];
}

export function isTransparent(type) {
    const def = BlockDefs[type];
    return !def || def.transparent;
}

export function isSolid(type) {
    const def = BlockDefs[type];
    return def && def.solid;
}

export function getDrop(type) {
    const def = BlockDefs[type];
    if (!def) return BlockType.AIR;
    return def.drop !== undefined ? def.drop : type;
}
