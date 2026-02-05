// World management - terrain generation, chunk loading, block access
import * as THREE from 'three';
import { SimplexNoise } from './noise.js';
import { Chunk, CHUNK_SIZE, CHUNK_HEIGHT } from './chunk.js';
import { BlockType } from './blocks.js';
import { generateTextureAtlas, getBlockUVs } from './textures.js';

const RENDER_DISTANCE = 6;
const WATER_LEVEL = 32;

export class World {
    constructor(scene, seed) {
        this.scene = scene;
        this.seed = seed || Math.random() * 10000;
        this.noise = new SimplexNoise(this.seed);
        this.noise2 = new SimplexNoise(this.seed + 1);
        this.noise3 = new SimplexNoise(this.seed + 2);
        this.chunks = new Map();

        // Generate texture atlas
        const atlasCanvas = generateTextureAtlas();
        window._textureAtlas = atlasCanvas;
        const texture = new THREE.CanvasTexture(atlasCanvas);
        texture.magFilter = THREE.NearestFilter;
        texture.minFilter = THREE.NearestFilter;
        texture.colorSpace = THREE.SRGBColorSpace;

        this.material = new THREE.MeshLambertMaterial({
            map: texture,
            side: THREE.FrontSide,
        });

        this.waterMaterial = new THREE.MeshLambertMaterial({
            map: texture,
            transparent: true,
            opacity: 0.6,
            side: THREE.DoubleSide,
        });

        this.floraMaterial = new THREE.MeshLambertMaterial({
            map: texture,
            transparent: true,
            alphaTest: 0.1,
            side: THREE.DoubleSide,
        });

        this.chunksToGenerate = [];
        this.chunksToMesh = [];
    }

    chunkKey(cx, cz) {
        return `${cx},${cz}`;
    }

    getChunk(cx, cz) {
        return this.chunks.get(this.chunkKey(cx, cz));
    }

    getBlock(wx, wy, wz) {
        if (wy < 0 || wy >= CHUNK_HEIGHT) return BlockType.AIR;
        const cx = Math.floor(wx / CHUNK_SIZE);
        const cz = Math.floor(wz / CHUNK_SIZE);
        const chunk = this.getChunk(cx, cz);
        if (!chunk || !chunk.generated) return BlockType.AIR;
        const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
        const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
        return chunk.getBlock(lx, wy, lz);
    }

    setBlock(wx, wy, wz, type) {
        if (wy < 0 || wy >= CHUNK_HEIGHT) return;
        const cx = Math.floor(wx / CHUNK_SIZE);
        const cz = Math.floor(wz / CHUNK_SIZE);
        const chunk = this.getChunk(cx, cz);
        if (!chunk) return;
        const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
        const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
        chunk.setBlock(lx, wy, lz, type);

        // Mark neighboring chunks dirty if block is on edge
        if (lx === 0) this.markDirty(cx - 1, cz);
        if (lx === CHUNK_SIZE - 1) this.markDirty(cx + 1, cz);
        if (lz === 0) this.markDirty(cx, cz - 1);
        if (lz === CHUNK_SIZE - 1) this.markDirty(cx, cz + 1);

        this.rebuildChunk(cx, cz);
    }

    markDirty(cx, cz) {
        const chunk = this.getChunk(cx, cz);
        if (chunk && chunk.generated) {
            chunk.dirty = true;
            if (!this.chunksToMesh.includes(chunk)) {
                this.chunksToMesh.push(chunk);
            }
        }
    }

    rebuildChunk(cx, cz) {
        const chunk = this.getChunk(cx, cz);
        if (chunk && chunk.generated) {
            chunk.buildMesh(this.material, this.waterMaterial, this.floraMaterial);
        }
    }

    getTerrainHeight(wx, wz) {
        const scale = 0.008;
        const scale2 = 0.025;
        const scale3 = 0.003;

        // Base continental height
        const continent = this.noise.fbm2D(wx * scale3, wz * scale3, 4) * 0.5 + 0.5;

        // Main terrain
        const height = this.noise.fbm2D(wx * scale, wz * scale, 6);

        // Detail
        const detail = this.noise2.noise2D(wx * scale2, wz * scale2) * 0.2;

        // Mountain factor
        const mountain = Math.max(0, this.noise3.fbm2D(wx * scale * 0.5, wz * scale * 0.5, 4));
        const mountainHeight = mountain * mountain * 40;

        const baseHeight = 35 + continent * 20 + height * 25 + detail * 8 + mountainHeight;
        return Math.floor(baseHeight);
    }

    getBiome(wx, wz) {
        const temp = this.noise2.fbm2D(wx * 0.002, wz * 0.002, 3) * 0.5 + 0.5;
        const moisture = this.noise3.fbm2D(wx * 0.002 + 100, wz * 0.002 + 100, 3) * 0.5 + 0.5;

        if (temp > 0.65 && moisture < 0.35) return 'desert';
        if (temp < 0.3) return 'snow';
        if (moisture > 0.6) return 'forest';
        return 'plains';
    }

    generateChunkTerrain(chunk) {
        const cx = chunk.cx;
        const cz = chunk.cz;

        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
            for (let lz = 0; lz < CHUNK_SIZE; lz++) {
                const wx = cx * CHUNK_SIZE + lx;
                const wz = cz * CHUNK_SIZE + lz;

                const height = this.getTerrainHeight(wx, wz);
                const biome = this.getBiome(wx, wz);

                for (let y = 0; y < CHUNK_HEIGHT; y++) {
                    let block = BlockType.AIR;

                    if (y === 0) {
                        block = BlockType.BEDROCK;
                    } else if (y < 3) {
                        block = (this.noise.noise2D(wx * 0.5, y * 0.5 + wz * 0.5) > 0) ? BlockType.BEDROCK : BlockType.STONE;
                    } else if (y <= height) {
                        // Underground
                        if (y < height - 4) {
                            block = BlockType.STONE;

                            // Cave generation
                            const cave1 = this.noise.noise3D(wx * 0.05, y * 0.05, wz * 0.05);
                            const cave2 = this.noise2.noise3D(wx * 0.05, y * 0.05, wz * 0.05);
                            if (cave1 * cave1 + cave2 * cave2 < 0.02 && y > 5 && y < height - 8) {
                                block = BlockType.AIR;
                                continue;
                            }

                            // Ore generation
                            if (y < 16) {
                                const dOre = this.noise3.noise3D(wx * 0.15, y * 0.15, wz * 0.15);
                                if (dOre > 0.75) block = BlockType.DIAMOND_ORE;
                            }
                            if (y < 32) {
                                const gOre = this.noise2.noise3D(wx * 0.12, y * 0.12, wz * 0.12);
                                if (gOre > 0.72) block = BlockType.GOLD_ORE;
                            }
                            if (y < 64) {
                                const iOre = this.noise.noise3D(wx * 0.1, y * 0.1, wz * 0.1);
                                if (iOre > 0.7) block = BlockType.IRON_ORE;
                            }
                            const cOre = this.noise2.noise3D(wx * 0.08, y * 0.08, wz * 0.08);
                            if (cOre > 0.68) block = BlockType.COAL_ORE;

                            // Gravel pockets
                            const gravel = this.noise3.noise3D(wx * 0.06, y * 0.06, wz * 0.06);
                            if (gravel > 0.7 && y < 40) block = BlockType.GRAVEL;

                        } else if (y < height) {
                            // Sub-surface layers
                            if (biome === 'desert') {
                                block = y < height - 2 ? BlockType.SANDSTONE : BlockType.SAND;
                            } else {
                                block = BlockType.DIRT;
                            }
                        } else {
                            // Surface block
                            if (biome === 'desert') {
                                block = BlockType.SAND;
                            } else if (biome === 'snow') {
                                block = BlockType.SNOW;
                            } else if (height <= WATER_LEVEL + 1) {
                                block = BlockType.SAND;
                            } else {
                                block = BlockType.GRASS;
                            }
                        }
                    } else if (y <= WATER_LEVEL) {
                        block = BlockType.WATER;
                    }

                    if (block !== BlockType.AIR) {
                        chunk.setBlock(lx, y, lz, block);
                    }
                }
            }
        }

        // Decorations: trees, flowers, etc.
        this.decorateChunk(chunk);

        chunk.generated = true;
        chunk.dirty = true;
    }

    decorateChunk(chunk) {
        const cx = chunk.cx;
        const cz = chunk.cz;

        for (let lx = 2; lx < CHUNK_SIZE - 2; lx++) {
            for (let lz = 2; lz < CHUNK_SIZE - 2; lz++) {
                const wx = cx * CHUNK_SIZE + lx;
                const wz = cz * CHUNK_SIZE + lz;

                // Find surface
                let surfaceY = -1;
                for (let y = CHUNK_HEIGHT - 1; y >= 0; y--) {
                    const b = chunk.getBlock(lx, y, lz);
                    if (b === BlockType.GRASS || b === BlockType.DIRT || b === BlockType.SNOW) {
                        surfaceY = y;
                        break;
                    }
                    if (b === BlockType.SAND || b === BlockType.WATER) {
                        surfaceY = -1;
                        break;
                    }
                }

                if (surfaceY < 0 || surfaceY <= WATER_LEVEL) continue;

                const biome = this.getBiome(wx, wz);
                const treeNoise = this.noise3.noise2D(wx * 0.5, wz * 0.5);

                // Trees
                const treeChance = biome === 'forest' ? 0.75 : biome === 'plains' ? 0.85 : 1.0;
                if (treeNoise > treeChance && biome !== 'desert' && lx > 2 && lx < CHUNK_SIZE - 3 && lz > 2 && lz < CHUNK_SIZE - 3) {
                    this.placeTree(chunk, lx, surfaceY + 1, lz);
                }

                // Cactus in desert
                if (biome === 'desert' && treeNoise > 0.82) {
                    const cactusHeight = 2 + Math.floor(Math.abs(this.noise.noise2D(wx * 0.3, wz * 0.3)) * 2);
                    for (let dy = 0; dy < cactusHeight; dy++) {
                        chunk.setBlock(lx, surfaceY + 1 + dy, lz, BlockType.CACTUS);
                    }
                }

                // Flowers and tall grass
                if ((biome === 'plains' || biome === 'forest') && surfaceY > WATER_LEVEL) {
                    const floraVal = this.noise2.noise2D(wx * 0.3, wz * 0.3);
                    if (floraVal > 0.3 && floraVal < 0.7) {
                        const rng = this.noise.noise2D(wx * 1.5, wz * 1.5);
                        if (rng > 0.2) {
                            chunk.setBlock(lx, surfaceY + 1, lz, BlockType.TALL_GRASS);
                        } else if (rng > 0.05) {
                            chunk.setBlock(lx, surfaceY + 1, lz, BlockType.FLOWER_YELLOW);
                        } else if (rng > -0.1) {
                            chunk.setBlock(lx, surfaceY + 1, lz, BlockType.FLOWER_RED);
                        }
                    }
                }
            }
        }
    }

    placeTree(chunk, x, y, z) {
        const height = 4 + Math.floor(Math.abs(this.noise.noise2D(x * 0.7, z * 0.7)) * 3);

        // Trunk
        for (let dy = 0; dy < height; dy++) {
            chunk.setBlock(x, y + dy, z, BlockType.OAK_LOG);
        }

        // Leaves (sphere-ish)
        const leafStart = height - 3;
        for (let dy = leafStart; dy <= height + 1; dy++) {
            const radius = dy <= height - 1 ? 2 : 1;
            for (let dx = -radius; dx <= radius; dx++) {
                for (let dz = -radius; dz <= radius; dz++) {
                    if (dx === 0 && dz === 0 && dy < height) continue; // Trunk spot
                    if (Math.abs(dx) === radius && Math.abs(dz) === radius && dy > height - 1) continue;
                    const lx = x + dx;
                    const lz = z + dz;
                    if (lx >= 0 && lx < CHUNK_SIZE && lz >= 0 && lz < CHUNK_SIZE) {
                        const ly = y + dy;
                        if (ly < CHUNK_HEIGHT && chunk.getBlock(lx, ly, lz) === BlockType.AIR) {
                            chunk.setBlock(lx, ly, lz, BlockType.OAK_LEAVES);
                        }
                    }
                }
            }
        }
    }

    update(playerX, playerZ, onProgress) {
        const pcx = Math.floor(playerX / CHUNK_SIZE);
        const pcz = Math.floor(playerZ / CHUNK_SIZE);

        // Determine needed chunks
        const needed = new Set();
        for (let dx = -RENDER_DISTANCE; dx <= RENDER_DISTANCE; dx++) {
            for (let dz = -RENDER_DISTANCE; dz <= RENDER_DISTANCE; dz++) {
                if (dx * dx + dz * dz <= RENDER_DISTANCE * RENDER_DISTANCE) {
                    needed.add(this.chunkKey(pcx + dx, pcz + dz));
                }
            }
        }

        // Unload far chunks
        for (const [key, chunk] of this.chunks) {
            if (!needed.has(key)) {
                chunk.dispose();
                this.chunks.delete(key);
            }
        }

        // Generate/load needed chunks (a few per frame)
        let generated = 0;
        const maxPerFrame = 2;

        // Sort by distance to player for priority
        const sortedKeys = [...needed].filter(k => !this.chunks.has(k)).sort((a, b) => {
            const [ax, az] = a.split(',').map(Number);
            const [bx, bz] = b.split(',').map(Number);
            const da = (ax - pcx) ** 2 + (az - pcz) ** 2;
            const db = (bx - pcx) ** 2 + (bz - pcz) ** 2;
            return da - db;
        });

        for (const key of sortedKeys) {
            if (generated >= maxPerFrame) break;
            const [cx, cz] = key.split(',').map(Number);
            const chunk = new Chunk(cx, cz, this);
            this.generateChunkTerrain(chunk);
            this.chunks.set(key, chunk);
            generated++;
        }

        // Build meshes for dirty chunks (a few per frame)
        let meshed = 0;
        for (const [key, chunk] of this.chunks) {
            if (meshed >= 3) break;
            if (chunk.generated && chunk.dirty) {
                chunk.buildMesh(this.material, this.waterMaterial, this.floraMaterial);
                meshed++;
            }
        }

        return this.chunks.size;
    }

    // Initial generation for loading screen
    async generateInitial(playerX, playerZ, onProgress) {
        const pcx = Math.floor(playerX / CHUNK_SIZE);
        const pcz = Math.floor(playerZ / CHUNK_SIZE);
        const radius = 4;
        const total = [];

        for (let dx = -radius; dx <= radius; dx++) {
            for (let dz = -radius; dz <= radius; dz++) {
                if (dx * dx + dz * dz <= radius * radius) {
                    total.push([pcx + dx, pcz + dz]);
                }
            }
        }

        for (let i = 0; i < total.length; i++) {
            const [cx, cz] = total[i];
            const key = this.chunkKey(cx, cz);
            if (!this.chunks.has(key)) {
                const chunk = new Chunk(cx, cz, this);
                this.generateChunkTerrain(chunk);
                chunk.buildMesh(this.material, this.waterMaterial, this.floraMaterial);
                this.chunks.set(key, chunk);
            }
            if (onProgress) onProgress((i + 1) / total.length);
            // Yield to browser
            if (i % 3 === 0) await new Promise(r => setTimeout(r, 0));
        }
    }

    // Raycast to find block
    raycast(origin, direction, maxDist = 8) {
        const step = 0.05;
        const pos = origin.clone();
        const dir = direction.clone().normalize().multiplyScalar(step);
        let prevX = Math.floor(pos.x);
        let prevY = Math.floor(pos.y);
        let prevZ = Math.floor(pos.z);

        for (let d = 0; d < maxDist; d += step) {
            pos.add(dir);
            const bx = Math.floor(pos.x);
            const by = Math.floor(pos.y);
            const bz = Math.floor(pos.z);

            const block = this.getBlock(bx, by, bz);
            if (block !== BlockType.AIR && block !== BlockType.WATER) {
                return {
                    blockPos: { x: bx, y: by, z: bz },
                    placePos: { x: prevX, y: prevY, z: prevZ },
                    block: block,
                    distance: d
                };
            }

            prevX = bx;
            prevY = by;
            prevZ = bz;
        }
        return null;
    }

    getSpawnY(wx, wz) {
        const height = this.getTerrainHeight(wx, wz);
        return Math.max(height + 2, WATER_LEVEL + 2);
    }
}
