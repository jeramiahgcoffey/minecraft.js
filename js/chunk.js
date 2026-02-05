// Chunk management - data storage and mesh generation
import * as THREE from 'three';
import { BlockType, isTransparent, BlockDefs } from './blocks.js';
import { getBlockUVs } from './textures.js';

export const CHUNK_SIZE = 16;
export const CHUNK_HEIGHT = 128;

export class Chunk {
    constructor(cx, cz, world) {
        this.cx = cx;
        this.cz = cz;
        this.world = world;
        this.blocks = new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE);
        this.mesh = null;
        this.waterMesh = null;
        this.floraMesh = null;
        this.dirty = true;
        this.generated = false;
    }

    index(x, y, z) {
        return y * CHUNK_SIZE * CHUNK_SIZE + z * CHUNK_SIZE + x;
    }

    getBlock(x, y, z) {
        if (x < 0 || x >= CHUNK_SIZE || y < 0 || y >= CHUNK_HEIGHT || z < 0 || z >= CHUNK_SIZE) {
            return BlockType.AIR;
        }
        return this.blocks[this.index(x, y, z)];
    }

    setBlock(x, y, z, type) {
        if (x < 0 || x >= CHUNK_SIZE || y < 0 || y >= CHUNK_HEIGHT || z < 0 || z >= CHUNK_SIZE) return;
        this.blocks[this.index(x, y, z)] = type;
        this.dirty = true;
    }

    // Get block considering neighboring chunks
    getBlockWorld(lx, ly, lz) {
        if (ly < 0 || ly >= CHUNK_HEIGHT) return BlockType.AIR;

        if (lx >= 0 && lx < CHUNK_SIZE && lz >= 0 && lz < CHUNK_SIZE) {
            return this.blocks[this.index(lx, ly, lz)];
        }

        // Sample from world (neighboring chunk)
        const wx = this.cx * CHUNK_SIZE + lx;
        const wz = this.cz * CHUNK_SIZE + lz;
        return this.world.getBlock(wx, ly, wz);
    }

    buildMesh(material, waterMaterial, floraMaterial) {
        if (this.mesh) {
            this.world.scene.remove(this.mesh);
            this.mesh.geometry.dispose();
            this.mesh = null;
        }
        if (this.waterMesh) {
            this.world.scene.remove(this.waterMesh);
            this.waterMesh.geometry.dispose();
            this.waterMesh = null;
        }
        if (this.floraMesh) {
            this.world.scene.remove(this.floraMesh);
            this.floraMesh.geometry.dispose();
            this.floraMesh = null;
        }

        const positions = [];
        const normals = [];
        const uvs = [];
        const indices = [];

        const waterPositions = [];
        const waterNormals = [];
        const waterUVs = [];
        const waterIndices = [];

        const floraPositions = [];
        const floraNormals = [];
        const floraUVs = [];
        const floraIndices = [];

        for (let y = 0; y < CHUNK_HEIGHT; y++) {
            for (let z = 0; z < CHUNK_SIZE; z++) {
                for (let x = 0; x < CHUNK_SIZE; x++) {
                    const block = this.blocks[this.index(x, y, z)];
                    if (block === BlockType.AIR) continue;

                    const def = BlockDefs[block];

                    // Flora blocks get cross-shaped geometry
                    if (def && def.flora) {
                        this.addFlora(x, y, z, block, floraPositions, floraNormals, floraUVs, floraIndices);
                        continue;
                    }

                    const isWater = block === BlockType.WATER;
                    const p = isWater ? waterPositions : positions;
                    const n = isWater ? waterNormals : normals;
                    const u = isWater ? waterUVs : uvs;
                    const idx = isWater ? waterIndices : indices;

                    // Check each face
                    const faces = [
                        { dir: [0, 1, 0],  face: 'top',    verts: [[0,1,1],[1,1,1],[1,1,0],[0,1,0]], normal: [0,1,0] },
                        { dir: [0, -1, 0], face: 'bottom', verts: [[0,0,0],[1,0,0],[1,0,1],[0,0,1]], normal: [0,-1,0] },
                        { dir: [0, 0, 1],  face: 'side',   verts: [[0,0,1],[1,0,1],[1,1,1],[0,1,1]], normal: [0,0,1] },
                        { dir: [0, 0, -1], face: 'side',   verts: [[1,0,0],[0,0,0],[0,1,0],[1,1,0]], normal: [0,0,-1] },
                        { dir: [1, 0, 0],  face: 'side',   verts: [[1,0,1],[1,0,0],[1,1,0],[1,1,1]], normal: [1,0,0] },
                        { dir: [-1, 0, 0], face: 'side',   verts: [[0,0,0],[0,0,1],[0,1,1],[0,1,0]], normal: [-1,0,0] },
                    ];

                    for (const f of faces) {
                        const nx = x + f.dir[0];
                        const ny = y + f.dir[1];
                        const nz = z + f.dir[2];
                        const neighbor = this.getBlockWorld(nx, ny, nz);

                        // Show face if neighbor is transparent (and not same liquid)
                        const neighborTransparent = isTransparent(neighbor);
                        if (!neighborTransparent) continue;
                        if (isWater && neighbor === BlockType.WATER) continue;

                        const uv = getBlockUVs(block, f.face);
                        const vi = p.length / 3;

                        for (const v of f.verts) {
                            p.push(x + v[0], y + v[1], z + v[2]);
                            n.push(f.normal[0], f.normal[1], f.normal[2]);
                        }

                        u.push(uv.u, uv.v + uv.s);
                        u.push(uv.u + uv.s, uv.v + uv.s);
                        u.push(uv.u + uv.s, uv.v);
                        u.push(uv.u, uv.v);

                        idx.push(vi, vi + 1, vi + 2);
                        idx.push(vi, vi + 2, vi + 3);
                    }
                }
            }
        }

        const wx = this.cx * CHUNK_SIZE;
        const wz = this.cz * CHUNK_SIZE;

        if (positions.length > 0) {
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
            geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
            geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
            geo.setIndex(indices);
            geo.computeBoundingSphere();

            this.mesh = new THREE.Mesh(geo, material);
            this.mesh.position.set(wx, 0, wz);
            this.mesh.castShadow = true;
            this.mesh.receiveShadow = true;
            this.world.scene.add(this.mesh);
        }

        if (waterPositions.length > 0) {
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.Float32BufferAttribute(waterPositions, 3));
            geo.setAttribute('normal', new THREE.Float32BufferAttribute(waterNormals, 3));
            geo.setAttribute('uv', new THREE.Float32BufferAttribute(waterUVs, 2));
            geo.setIndex(waterIndices);
            geo.computeBoundingSphere();

            this.waterMesh = new THREE.Mesh(geo, waterMaterial);
            this.waterMesh.position.set(wx, 0, wz);
            this.world.scene.add(this.waterMesh);
        }

        if (floraPositions.length > 0) {
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.Float32BufferAttribute(floraPositions, 3));
            geo.setAttribute('normal', new THREE.Float32BufferAttribute(floraNormals, 3));
            geo.setAttribute('uv', new THREE.Float32BufferAttribute(floraUVs, 2));
            geo.setIndex(floraIndices);
            geo.computeBoundingSphere();

            this.floraMesh = new THREE.Mesh(geo, floraMaterial);
            this.floraMesh.position.set(wx, 0, wz);
            this.world.scene.add(this.floraMesh);
        }

        this.dirty = false;
    }

    addFlora(x, y, z, block, positions, normals, uvs, indices) {
        const uv = getBlockUVs(block, 'side');

        // Two crossing planes (X pattern)
        const crosses = [
            { verts: [[0,0,0],[1,0,1],[1,1,1],[0,1,0]], normal: [-0.707,0,0.707] },
            { verts: [[1,0,0],[0,0,1],[0,1,1],[1,1,0]], normal: [0.707,0,0.707] },
            // Back faces
            { verts: [[1,0,1],[0,0,0],[0,1,0],[1,1,1]], normal: [0.707,0,-0.707] },
            { verts: [[0,0,1],[1,0,0],[1,1,0],[0,1,1]], normal: [-0.707,0,-0.707] },
        ];

        for (const cross of crosses) {
            const vi = positions.length / 3;
            for (const v of cross.verts) {
                positions.push(x + v[0], y + v[1], z + v[2]);
                normals.push(cross.normal[0], cross.normal[1], cross.normal[2]);
            }
            uvs.push(uv.u, uv.v + uv.s);
            uvs.push(uv.u + uv.s, uv.v + uv.s);
            uvs.push(uv.u + uv.s, uv.v);
            uvs.push(uv.u, uv.v);

            indices.push(vi, vi + 1, vi + 2);
            indices.push(vi, vi + 2, vi + 3);
        }
    }

    dispose() {
        if (this.mesh) {
            this.world.scene.remove(this.mesh);
            this.mesh.geometry.dispose();
        }
        if (this.waterMesh) {
            this.world.scene.remove(this.waterMesh);
            this.waterMesh.geometry.dispose();
        }
        if (this.floraMesh) {
            this.world.scene.remove(this.floraMesh);
            this.floraMesh.geometry.dispose();
        }
    }
}
