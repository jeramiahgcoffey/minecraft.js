// UI management - HUD, inventory screen, crafting
import { BlockType, BlockDefs, getBlockDef } from './blocks.js';
import { getBlockIcon } from './textures.js';
import { checkCrafting } from './crafting.js';

export class UI {
    constructor(player) {
        this.player = player;
        this.iconCache = new Map();
        this.craftingGrid = new Array(9).fill(null);

        this.initHotbar();
        this.initHearts();
        this.initInventoryUI();
    }

    getIcon(blockType) {
        if (!this.iconCache.has(blockType)) {
            const canvas = getBlockIcon(blockType);
            this.iconCache.set(blockType, canvas.toDataURL());
        }
        return this.iconCache.get(blockType);
    }

    initHotbar() {
        const container = document.getElementById('hotbar-slots');
        container.innerHTML = '';
        for (let i = 0; i < 9; i++) {
            const slot = document.createElement('div');
            slot.className = 'hotbar-slot';
            slot.innerHTML = `<span class="slot-number">${i + 1}</span>`;
            container.appendChild(slot);
        }
    }

    initHearts() {
        const container = document.getElementById('hearts');
        container.innerHTML = '';
        for (let i = 0; i < 10; i++) {
            const heart = document.createElement('span');
            heart.className = 'heart';
            heart.textContent = '\u2764';
            container.appendChild(heart);
        }
    }

    initInventoryUI() {
        // Crafting grid
        const craftGrid = document.getElementById('crafting-grid');
        craftGrid.innerHTML = '';
        for (let i = 0; i < 9; i++) {
            const slot = document.createElement('div');
            slot.className = 'craft-slot';
            slot.dataset.index = i;
            slot.addEventListener('click', () => this.onCraftSlotClick(i));
            craftGrid.appendChild(slot);
        }

        // Crafting output
        const output = document.getElementById('crafting-output');
        output.innerHTML = '';
        const outSlot = document.createElement('div');
        outSlot.className = 'output-slot';
        outSlot.addEventListener('click', () => this.onCraftOutput());
        output.appendChild(outSlot);

        // Inventory grid
        const invGrid = document.getElementById('inventory-grid');
        invGrid.innerHTML = '';
        for (let i = 0; i < 36; i++) {
            const slot = document.createElement('div');
            slot.className = 'inv-slot';
            slot.dataset.index = i;
            slot.addEventListener('click', () => this.onInvSlotClick(i));
            invGrid.appendChild(slot);
        }

        this.heldItem = null; // Item being moved
    }

    onInvSlotClick(index) {
        const inv = this.player.inventory;

        if (this.heldItem) {
            // Place held item
            if (!inv[index]) {
                inv[index] = this.heldItem;
                this.heldItem = null;
            } else if (inv[index].type === this.heldItem.type) {
                const space = 64 - inv[index].count;
                const add = Math.min(space, this.heldItem.count);
                inv[index].count += add;
                this.heldItem.count -= add;
                if (this.heldItem.count <= 0) this.heldItem = null;
            } else {
                // Swap
                const temp = inv[index];
                inv[index] = this.heldItem;
                this.heldItem = temp;
            }
        } else if (inv[index]) {
            // Pick up item
            this.heldItem = inv[index];
            inv[index] = null;
        }

        this.updateInventoryUI();
    }

    onCraftSlotClick(index) {
        if (this.heldItem) {
            if (!this.craftingGrid[index]) {
                this.craftingGrid[index] = { type: this.heldItem.type, count: 1 };
                this.heldItem.count--;
                if (this.heldItem.count <= 0) this.heldItem = null;
            } else if (this.craftingGrid[index].type === this.heldItem.type) {
                this.craftingGrid[index].count++;
                this.heldItem.count--;
                if (this.heldItem.count <= 0) this.heldItem = null;
            }
        } else if (this.craftingGrid[index]) {
            this.heldItem = this.craftingGrid[index];
            this.craftingGrid[index] = null;
        }

        this.updateInventoryUI();
    }

    onCraftOutput() {
        const result = checkCrafting(this.craftingGrid);
        if (!result) return;

        if (this.heldItem) {
            if (this.heldItem.type !== result.type) return;
            if (this.heldItem.count + result.count > 64) return;
            this.heldItem.count += result.count;
        } else {
            this.heldItem = { type: result.type, count: result.count };
        }

        // Consume ingredients
        for (let i = 0; i < 9; i++) {
            if (this.craftingGrid[i]) {
                this.craftingGrid[i].count--;
                if (this.craftingGrid[i].count <= 0) {
                    this.craftingGrid[i] = null;
                }
            }
        }

        this.updateInventoryUI();
    }

    updateInventoryUI() {
        if (!this.player.inventoryOpen) return;

        // Update inventory slots
        const invSlots = document.querySelectorAll('.inv-slot');
        invSlots.forEach((slot, i) => {
            const item = this.player.inventory[i];
            this.updateSlot(slot, item);
        });

        // Update crafting grid
        const craftSlots = document.querySelectorAll('.craft-slot');
        craftSlots.forEach((slot, i) => {
            this.updateSlot(slot, this.craftingGrid[i]);
        });

        // Update crafting output
        const result = checkCrafting(this.craftingGrid);
        const outSlot = document.querySelector('.output-slot');
        this.updateSlot(outSlot, result);
    }

    updateSlot(slotEl, item) {
        // Clear
        const existingIcon = slotEl.querySelector('.slot-icon');
        const existingCount = slotEl.querySelector('.slot-count');
        if (existingIcon) existingIcon.remove();
        if (existingCount) existingCount.remove();

        if (item && item.type && item.type !== BlockType.AIR) {
            const img = document.createElement('img');
            img.className = 'slot-icon';
            img.src = this.getIcon(item.type);
            slotEl.appendChild(img);

            if (item.count > 1) {
                const count = document.createElement('span');
                count.className = 'slot-count';
                count.textContent = item.count;
                slotEl.appendChild(count);
            }
        }
    }

    update() {
        this.updateHotbar();
        this.updateHearts();
        this.updateDebug();
        if (this.player.inventoryOpen) {
            this.updateInventoryUI();
        }
    }

    updateHotbar() {
        const slots = document.querySelectorAll('.hotbar-slot');
        slots.forEach((slot, i) => {
            slot.className = 'hotbar-slot' + (i === this.player.selectedSlot ? ' selected' : '');

            // Clear old content except slot number
            const oldIcon = slot.querySelector('.slot-icon');
            const oldCount = slot.querySelector('.slot-count');
            if (oldIcon) oldIcon.remove();
            if (oldCount) oldCount.remove();

            const item = this.player.inventory[i];
            if (item && item.type !== BlockType.AIR) {
                const img = document.createElement('img');
                img.className = 'slot-icon';
                img.src = this.getIcon(item.type);
                slot.appendChild(img);

                if (item.count > 1) {
                    const count = document.createElement('span');
                    count.className = 'slot-count';
                    count.textContent = item.count;
                    slot.appendChild(count);
                }
            }
        });
    }

    updateHearts() {
        const hearts = document.querySelectorAll('.heart');
        hearts.forEach((heart, i) => {
            const hp = this.player.health;
            if ((i + 1) * 2 <= hp) {
                heart.className = 'heart';
                heart.textContent = '\u2764';
            } else if (i * 2 + 1 === hp) {
                heart.className = 'heart';
                heart.textContent = '\u2764'; // half heart visual approximation
                heart.style.opacity = '0.6';
            } else {
                heart.className = 'heart empty';
                heart.textContent = '\u2764';
                heart.style.opacity = '';
            }
        });
    }

    updateDebug() {
        const p = this.player.position;
        const debug = document.getElementById('debug-info');
        const chunk = `${Math.floor(p.x / 16)}, ${Math.floor(p.z / 16)}`;
        const block = this.player.targetBlock;
        const blockName = block ? getBlockDef(block.block).name : 'None';

        debug.innerHTML = `
            XYZ: ${p.x.toFixed(1)} / ${p.y.toFixed(1)} / ${p.z.toFixed(1)}<br>
            Chunk: ${chunk}<br>
            ${this.player.flyMode ? 'FLY MODE<br>' : ''}
            Looking at: ${blockName}<br>
            FPS: ${window._fps || 0}
        `;
    }

    // Return crafting items to inventory when closing
    returnCraftingItems() {
        for (let i = 0; i < 9; i++) {
            if (this.craftingGrid[i]) {
                this.player.addToInventory(this.craftingGrid[i].type, this.craftingGrid[i].count);
                this.craftingGrid[i] = null;
            }
        }
        if (this.heldItem) {
            this.player.addToInventory(this.heldItem.type, this.heldItem.count);
            this.heldItem = null;
        }
    }
}
