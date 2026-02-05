// Player controller - FPS controls, physics, collision detection
import * as THREE from 'three';
import { BlockType, isSolid, getDrop, getBlockDef, BlockDefs } from './blocks.js';

const GRAVITY = -25;
const JUMP_FORCE = 9;
const MOVE_SPEED = 4.5;
const SPRINT_SPEED = 7;
const FLY_SPEED = 12;
const PLAYER_HEIGHT = 1.7;
const PLAYER_WIDTH = 0.3;
const MOUSE_SENSITIVITY = 0.002;
const BREAK_TIME = 0.3; // seconds for default break
const REACH_DISTANCE = 7;

export class Player {
    constructor(camera, world) {
        this.camera = camera;
        this.world = world;

        this.position = new THREE.Vector3(0, 80, 0);
        this.velocity = new THREE.Vector3(0, 0, 0);
        this.rotation = { x: 0, y: 0 }; // pitch, yaw

        this.onGround = false;
        this.flyMode = false;
        this.sprinting = false;
        this.health = 20;
        this.maxHealth = 20;

        // Inventory: 36 slots (9 hotbar + 27 main)
        this.inventory = new Array(36).fill(null);
        this.selectedSlot = 0;
        this.inventoryOpen = false;

        // Block interaction
        this.breakingBlock = null;
        this.breakProgress = 0;
        this.targetBlock = null;

        // Input state
        this.keys = {};
        this.mouseDx = 0;
        this.mouseDy = 0;
        this.leftClick = false;
        this.rightClick = false;
        this.leftClickHeld = false;
        this.rightClickHeld = false;

        this.pointerLocked = false;
        this.lastDamageTime = 0;

        // Block highlight
        this.highlightMesh = this.createHighlight();
        world.scene.add(this.highlightMesh);

        // Break progress overlay
        this.breakOverlay = this.createBreakOverlay();
        world.scene.add(this.breakOverlay);

        this.initInventory();
        this.setupInput();
    }

    initInventory() {
        // Give player some starting items
        this.inventory[0] = { type: BlockType.GRASS, count: 64 };
        this.inventory[1] = { type: BlockType.DIRT, count: 64 };
        this.inventory[2] = { type: BlockType.STONE, count: 64 };
        this.inventory[3] = { type: BlockType.OAK_PLANKS, count: 64 };
        this.inventory[4] = { type: BlockType.COBBLESTONE, count: 64 };
        this.inventory[5] = { type: BlockType.OAK_LOG, count: 64 };
        this.inventory[6] = { type: BlockType.GLASS, count: 64 };
        this.inventory[7] = { type: BlockType.BRICK, count: 64 };
        this.inventory[8] = { type: BlockType.SAND, count: 64 };
        this.inventory[9] = { type: BlockType.CRAFTING_TABLE, count: 16 };
        this.inventory[10] = { type: BlockType.FURNACE, count: 16 };
        this.inventory[11] = { type: BlockType.TNT, count: 16 };
        this.inventory[12] = { type: BlockType.BOOKSHELF, count: 16 };
        this.inventory[13] = { type: BlockType.OAK_LEAVES, count: 64 };
        this.inventory[14] = { type: BlockType.SNOW, count: 64 };
        this.inventory[15] = { type: BlockType.SANDSTONE, count: 64 };
        this.inventory[16] = { type: BlockType.OBSIDIAN, count: 64 };
        this.inventory[17] = { type: BlockType.DIAMOND_ORE, count: 64 };
        this.inventory[18] = { type: BlockType.GOLD_ORE, count: 64 };
        this.inventory[19] = { type: BlockType.MOSSY_COBBLE, count: 64 };
        this.inventory[20] = { type: BlockType.GRAVEL, count: 64 };
        this.inventory[21] = { type: BlockType.CACTUS, count: 64 };
        this.inventory[22] = { type: BlockType.TORCH, count: 64 };
    }

    createHighlight() {
        const geo = new THREE.BoxGeometry(1.005, 1.005, 1.005);
        const edges = new THREE.EdgesGeometry(geo);
        const mat = new THREE.LineBasicMaterial({ color: 0x000000, linewidth: 2 });
        const mesh = new THREE.LineSegments(edges, mat);
        mesh.visible = false;
        return mesh;
    }

    createBreakOverlay() {
        const geo = new THREE.BoxGeometry(1.01, 1.01, 1.01);
        const mat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0,
            depthTest: true,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.visible = false;
        return mesh;
    }

    setupInput() {
        document.addEventListener('keydown', (e) => {
            this.keys[e.code] = true;

            // Number keys for hotbar
            if (e.code >= 'Digit1' && e.code <= 'Digit9') {
                this.selectedSlot = parseInt(e.code.replace('Digit', '')) - 1;
            }

            // Toggle fly mode
            if (e.code === 'KeyF') {
                this.flyMode = !this.flyMode;
                this.velocity.y = 0;
            }

            // Toggle inventory
            if (e.code === 'KeyE') {
                this.inventoryOpen = !this.inventoryOpen;
                const invScreen = document.getElementById('inventory-screen');
                if (this.inventoryOpen) {
                    invScreen.classList.remove('hidden');
                    document.exitPointerLock();
                } else {
                    invScreen.classList.add('hidden');
                    document.getElementById('game-canvas').requestPointerLock();
                }
            }
        });

        document.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
        });

        document.addEventListener('mousemove', (e) => {
            if (!this.pointerLocked || this.inventoryOpen) return;
            this.mouseDx += e.movementX;
            this.mouseDy += e.movementY;
        });

        document.addEventListener('mousedown', (e) => {
            if (this.inventoryOpen) return;
            if (e.button === 0) { this.leftClick = true; this.leftClickHeld = true; }
            if (e.button === 2) { this.rightClick = true; this.rightClickHeld = true; }
        });

        document.addEventListener('mouseup', (e) => {
            if (e.button === 0) { this.leftClickHeld = false; this.breakProgress = 0; this.breakingBlock = null; }
            if (e.button === 2) this.rightClickHeld = false;
        });

        document.addEventListener('wheel', (e) => {
            if (this.inventoryOpen) return;
            if (e.deltaY > 0) {
                this.selectedSlot = (this.selectedSlot + 1) % 9;
            } else {
                this.selectedSlot = (this.selectedSlot + 8) % 9;
            }
        });

        document.addEventListener('contextmenu', (e) => e.preventDefault());

        document.addEventListener('pointerlockchange', () => {
            this.pointerLocked = document.pointerLockElement !== null;
        });
    }

    update(dt) {
        if (this.inventoryOpen) return;

        dt = Math.min(dt, 0.1); // Cap delta time

        // Mouse look
        this.rotation.y -= this.mouseDx * MOUSE_SENSITIVITY;
        this.rotation.x -= this.mouseDy * MOUSE_SENSITIVITY;
        this.rotation.x = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, this.rotation.x));
        this.mouseDx = 0;
        this.mouseDy = 0;

        // Sprint detection
        this.sprinting = this.keys['ShiftLeft'] || this.keys['ShiftRight'];

        // Movement
        const speed = this.flyMode ? FLY_SPEED : (this.sprinting ? SPRINT_SPEED : MOVE_SPEED);
        const forward = new THREE.Vector3(
            -Math.sin(this.rotation.y),
            0,
            -Math.cos(this.rotation.y)
        ).normalize();
        const right = new THREE.Vector3(
            Math.cos(this.rotation.y),
            0,
            -Math.sin(this.rotation.y)
        ).normalize();

        const moveDir = new THREE.Vector3(0, 0, 0);
        if (this.keys['KeyW'] || this.keys['ArrowUp']) moveDir.add(forward);
        if (this.keys['KeyS'] || this.keys['ArrowDown']) moveDir.sub(forward);
        if (this.keys['KeyD'] || this.keys['ArrowRight']) moveDir.add(right);
        if (this.keys['KeyA'] || this.keys['ArrowLeft']) moveDir.sub(right);

        if (moveDir.length() > 0) moveDir.normalize();

        if (this.flyMode) {
            this.velocity.x = moveDir.x * speed;
            this.velocity.z = moveDir.z * speed;
            this.velocity.y = 0;
            if (this.keys['Space']) this.velocity.y = speed;
            if (this.keys['ControlLeft']) this.velocity.y = -speed;
        } else {
            this.velocity.x = moveDir.x * speed;
            this.velocity.z = moveDir.z * speed;

            // Gravity
            this.velocity.y += GRAVITY * dt;

            // Jump
            if (this.keys['Space'] && this.onGround) {
                this.velocity.y = JUMP_FORCE;
                this.onGround = false;
            }
        }

        // Apply velocity with collision
        this.moveWithCollision(dt);

        // Clamp to world
        if (this.position.y < -20) {
            this.position.y = 100;
            this.velocity.y = 0;
        }

        // Update camera
        this.camera.position.copy(this.position);
        this.camera.position.y += PLAYER_HEIGHT - 0.3;

        const euler = new THREE.Euler(this.rotation.x, this.rotation.y, 0, 'YXZ');
        this.camera.quaternion.setFromEuler(euler);

        // Block targeting
        this.updateTargetBlock();

        // Block breaking
        this.updateBreaking(dt);

        // Block placing
        if (this.rightClick) {
            this.placeBlock();
            this.rightClick = false;
        }
        this.leftClick = false;
    }

    moveWithCollision(dt) {
        const pos = this.position;
        const vel = this.velocity;
        const w = PLAYER_WIDTH;
        const h = PLAYER_HEIGHT;

        // Move on each axis separately for proper collision
        // X axis
        pos.x += vel.x * dt;
        if (this.checkCollision(pos, w, h)) {
            pos.x -= vel.x * dt;
            vel.x = 0;
        }

        // Z axis
        pos.z += vel.z * dt;
        if (this.checkCollision(pos, w, h)) {
            pos.z -= vel.z * dt;
            vel.z = 0;
        }

        // Y axis
        this.onGround = false;
        pos.y += vel.y * dt;
        if (this.checkCollision(pos, w, h)) {
            if (vel.y < 0) {
                this.onGround = true;
                // Fall damage
                if (vel.y < -15) {
                    const damage = Math.floor((-vel.y - 12) * 0.5);
                    this.takeDamage(damage);
                }
            }
            pos.y -= vel.y * dt;
            vel.y = 0;
        }
    }

    checkCollision(pos, w, h) {
        // Check player AABB against blocks
        const minX = Math.floor(pos.x - w);
        const maxX = Math.floor(pos.x + w);
        const minY = Math.floor(pos.y);
        const maxY = Math.floor(pos.y + h);
        const minZ = Math.floor(pos.z - w);
        const maxZ = Math.floor(pos.z + w);

        for (let bx = minX; bx <= maxX; bx++) {
            for (let by = minY; by <= maxY; by++) {
                for (let bz = minZ; bz <= maxZ; bz++) {
                    const block = this.world.getBlock(bx, by, bz);
                    if (isSolid(block)) {
                        // AABB overlap check
                        if (pos.x + w > bx && pos.x - w < bx + 1 &&
                            pos.y + h > by && pos.y < by + 1 &&
                            pos.z + w > bz && pos.z - w < bz + 1) {
                            return true;
                        }
                    }
                }
            }
        }
        return false;
    }

    updateTargetBlock() {
        const dir = new THREE.Vector3(0, 0, -1);
        dir.applyQuaternion(this.camera.quaternion);

        const hit = this.world.raycast(this.camera.position, dir, REACH_DISTANCE);

        if (hit) {
            this.targetBlock = hit;
            this.highlightMesh.visible = true;
            this.highlightMesh.position.set(
                hit.blockPos.x + 0.5,
                hit.blockPos.y + 0.5,
                hit.blockPos.z + 0.5
            );
        } else {
            this.targetBlock = null;
            this.highlightMesh.visible = false;
            this.breakOverlay.visible = false;
        }
    }

    updateBreaking(dt) {
        if (!this.leftClickHeld || !this.targetBlock) {
            this.breakProgress = 0;
            this.breakingBlock = null;
            this.breakOverlay.visible = false;
            return;
        }

        const bp = this.targetBlock.blockPos;
        const key = `${bp.x},${bp.y},${bp.z}`;

        if (this.breakingBlock !== key) {
            this.breakingBlock = key;
            this.breakProgress = 0;
        }

        const blockType = this.world.getBlock(bp.x, bp.y, bp.z);
        const def = getBlockDef(blockType);
        if (def.hardness < 0) return; // Unbreakable

        const breakTime = Math.max(0.1, def.hardness * BREAK_TIME);
        this.breakProgress += dt / breakTime;

        // Show break overlay
        this.breakOverlay.visible = true;
        this.breakOverlay.position.set(bp.x + 0.5, bp.y + 0.5, bp.z + 0.5);
        this.breakOverlay.material.opacity = Math.min(0.6, this.breakProgress * 0.6);
        this.breakOverlay.material.color.setHex(
            this.breakProgress < 0.5 ? 0xffffff : 0x888888
        );

        if (this.breakProgress >= 1) {
            // Break the block
            const drop = getDrop(blockType);
            this.world.setBlock(bp.x, bp.y, bp.z, BlockType.AIR);

            // Add to inventory
            if (drop !== BlockType.AIR) {
                this.addToInventory(drop, 1);
            }

            this.breakProgress = 0;
            this.breakingBlock = null;
            this.breakOverlay.visible = false;

            // Play break sound
            this.playSound('break');
        }
    }

    placeBlock() {
        if (!this.targetBlock) return;

        const item = this.inventory[this.selectedSlot];
        if (!item || item.count <= 0) return;

        const pp = this.targetBlock.placePos;

        // Don't place inside player
        const px = this.position.x;
        const py = this.position.y;
        const pz = this.position.z;
        if (Math.floor(px) === pp.x && Math.floor(pz) === pp.z) {
            if (pp.y >= Math.floor(py) && pp.y <= Math.floor(py + PLAYER_HEIGHT)) {
                return;
            }
        }

        this.world.setBlock(pp.x, pp.y, pp.z, item.type);
        item.count--;
        if (item.count <= 0) {
            this.inventory[this.selectedSlot] = null;
        }

        this.playSound('place');
    }

    addToInventory(blockType, count) {
        // First try to stack with existing
        for (let i = 0; i < this.inventory.length; i++) {
            const slot = this.inventory[i];
            if (slot && slot.type === blockType && slot.count < 64) {
                const add = Math.min(count, 64 - slot.count);
                slot.count += add;
                count -= add;
                if (count <= 0) return true;
            }
        }

        // Then try empty slot
        for (let i = 0; i < this.inventory.length; i++) {
            if (!this.inventory[i]) {
                this.inventory[i] = { type: blockType, count: count };
                return true;
            }
        }
        return false; // Inventory full
    }

    takeDamage(amount) {
        if (amount <= 0) return;
        const now = performance.now();
        if (now - this.lastDamageTime < 500) return; // Invulnerability frames
        this.lastDamageTime = now;
        this.health = Math.max(0, this.health - amount);
        this.playSound('hurt');

        if (this.health <= 0) {
            this.respawn();
        }
    }

    respawn() {
        this.position.set(0, this.world.getSpawnY(0, 0), 0);
        this.velocity.set(0, 0, 0);
        this.health = this.maxHealth;
    }

    playSound(type) {
        // Simple Web Audio sound effects
        try {
            const ctx = window._audioCtx || (window._audioCtx = new AudioContext());
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);

            switch (type) {
                case 'break':
                    osc.frequency.value = 200;
                    osc.type = 'square';
                    gain.gain.value = 0.08;
                    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
                    osc.start();
                    osc.stop(ctx.currentTime + 0.15);
                    break;
                case 'place':
                    osc.frequency.value = 400;
                    osc.type = 'square';
                    gain.gain.value = 0.06;
                    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
                    osc.start();
                    osc.stop(ctx.currentTime + 0.1);
                    break;
                case 'hurt':
                    osc.frequency.value = 150;
                    osc.type = 'sawtooth';
                    gain.gain.value = 0.1;
                    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
                    osc.start();
                    osc.stop(ctx.currentTime + 0.3);
                    break;
            }
        } catch (e) {
            // Audio not available
        }
    }

    getSelectedItem() {
        return this.inventory[this.selectedSlot];
    }
}
