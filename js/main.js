// Main entry point - game initialization and loop
import * as THREE from 'three';
import { World } from './world.js';
import { Player } from './player.js';
import { UI } from './ui.js';

class Game {
    constructor() {
        this.clock = new THREE.Clock();
        this.frameCount = 0;
        this.fpsTime = 0;
        this.started = false;

        this.initRenderer();
        this.initScene();
        this.initLighting();

        // Show start screen
        document.getElementById('start-screen').addEventListener('click', () => {
            this.start();
        });

        // Handle resize
        window.addEventListener('resize', () => this.onResize());

        // Run an idle render loop until game starts
        this.idleLoop();
    }

    initRenderer() {
        this.canvas = document.getElementById('game-canvas');
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: false,
            powerPreference: 'high-performance'
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setClearColor(0x87CEEB);
        this.renderer.shadowMap.enabled = false; // Performance
    }

    initScene() {
        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.Fog(0x87CEEB, 60, 120);

        this.camera = new THREE.PerspectiveCamera(
            75,
            window.innerWidth / window.innerHeight,
            0.1,
            200
        );
        this.camera.position.set(0, 80, 0);
    }

    initLighting() {
        // Ambient light (base illumination)
        this.ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
        this.scene.add(this.ambientLight);

        // Directional light (sun)
        this.sunLight = new THREE.DirectionalLight(0xffffff, 0.9);
        this.sunLight.position.set(50, 100, 30);
        this.scene.add(this.sunLight);

        // Hemisphere light for sky color
        this.hemiLight = new THREE.HemisphereLight(0x87CEEB, 0x8B7355, 0.3);
        this.scene.add(this.hemiLight);

        // Sky
        this.createSky();

        // Day/night cycle state
        this.dayTime = 0.25; // Start at morning (0-1 cycle)
        this.dayLength = 600; // 10 minutes per day
    }

    createSky() {
        // Simple sky dome
        const skyGeo = new THREE.SphereGeometry(150, 16, 16);
        const skyMat = new THREE.ShaderMaterial({
            uniforms: {
                topColor: { value: new THREE.Color(0x0077ff) },
                bottomColor: { value: new THREE.Color(0x87CEEB) },
                offset: { value: 10 },
                exponent: { value: 0.6 }
            },
            vertexShader: `
                varying vec3 vWorldPosition;
                void main() {
                    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
                    vWorldPosition = worldPosition.xyz;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform vec3 topColor;
                uniform vec3 bottomColor;
                uniform float offset;
                uniform float exponent;
                varying vec3 vWorldPosition;
                void main() {
                    float h = normalize(vWorldPosition + offset).y;
                    gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0);
                }
            `,
            side: THREE.BackSide,
            depthWrite: false,
        });
        this.sky = new THREE.Mesh(skyGeo, skyMat);
        this.scene.add(this.sky);

        // Sun mesh
        const sunGeo = new THREE.SphereGeometry(5, 8, 8);
        const sunMat = new THREE.MeshBasicMaterial({ color: 0xffee88 });
        this.sun = new THREE.Mesh(sunGeo, sunMat);
        this.scene.add(this.sun);

        // Moon mesh
        const moonGeo = new THREE.SphereGeometry(3, 8, 8);
        const moonMat = new THREE.MeshBasicMaterial({ color: 0xddddff });
        this.moon = new THREE.Mesh(moonGeo, moonMat);
        this.scene.add(this.moon);

        // Stars
        const starsGeo = new THREE.BufferGeometry();
        const starVerts = [];
        for (let i = 0; i < 500; i++) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.random() * Math.PI;
            const r = 140;
            starVerts.push(
                r * Math.sin(phi) * Math.cos(theta),
                r * Math.cos(phi),
                r * Math.sin(phi) * Math.sin(theta)
            );
        }
        starsGeo.setAttribute('position', new THREE.Float32BufferAttribute(starVerts, 3));
        this.stars = new THREE.Points(starsGeo, new THREE.PointsMaterial({
            color: 0xffffff,
            size: 0.5,
            transparent: true,
            opacity: 0
        }));
        this.scene.add(this.stars);
    }

    updateDayNight(dt) {
        this.dayTime = (this.dayTime + dt / this.dayLength) % 1;

        const angle = this.dayTime * Math.PI * 2;
        const sunY = Math.sin(angle);
        const sunX = Math.cos(angle);

        // Sun position
        const camPos = this.camera.position;
        this.sun.position.set(camPos.x + sunX * 100, sunY * 100, camPos.z);
        this.moon.position.set(camPos.x - sunX * 100, -sunY * 100, camPos.z);
        this.sky.position.set(camPos.x, camPos.y, camPos.z);
        this.stars.position.set(camPos.x, camPos.y, camPos.z);

        // Light intensity based on sun position
        const dayFactor = Math.max(0, Math.min(1, (sunY + 0.2) / 0.5));

        // Sky colors
        const skyTop = new THREE.Color().lerpColors(
            new THREE.Color(0x0a0a2a), // Night
            new THREE.Color(0x0077ff), // Day
            dayFactor
        );
        const skyBottom = new THREE.Color().lerpColors(
            new THREE.Color(0x0a0a1a),
            new THREE.Color(0x87CEEB),
            dayFactor
        );

        this.sky.material.uniforms.topColor.value = skyTop;
        this.sky.material.uniforms.bottomColor.value = skyBottom;

        // Fog color
        const fogColor = new THREE.Color().lerpColors(
            new THREE.Color(0x0a0a2a),
            new THREE.Color(0x87CEEB),
            dayFactor
        );
        this.scene.fog.color = fogColor;
        this.renderer.setClearColor(fogColor);

        // Lighting
        this.ambientLight.intensity = 0.15 + dayFactor * 0.45;
        this.sunLight.intensity = dayFactor * 0.9;
        this.sunLight.position.set(sunX * 50, Math.max(sunY * 100, 10), 30);

        const sunColor = new THREE.Color().lerpColors(
            new THREE.Color(0xff6633), // Sunset
            new THREE.Color(0xffffff), // Noon
            Math.min(1, dayFactor * 2)
        );
        this.sunLight.color = sunColor;

        // Stars visibility
        this.stars.material.opacity = Math.max(0, 1 - dayFactor * 2);
        this.sun.visible = sunY > -0.1;
        this.moon.visible = sunY < 0.1;
    }

    async start() {
        document.getElementById('start-screen').style.display = 'none';
        document.getElementById('loading-screen').classList.remove('hidden');

        // Initialize world
        this.world = new World(this.scene, Date.now());

        // Generate initial chunks
        const spawnY = this.world.getSpawnY(0, 0);

        await this.world.generateInitial(0, 0, (progress) => {
            document.getElementById('loading-bar').style.width = `${progress * 100}%`;
            document.getElementById('loading-text').textContent =
                progress < 0.3 ? 'Generating terrain...' :
                progress < 0.6 ? 'Planting trees...' :
                progress < 0.9 ? 'Building meshes...' :
                'Almost ready...';
        });

        // Initialize player
        this.player = new Player(this.camera, this.world);
        this.player.position.set(0, spawnY, 0);

        // Initialize UI
        this.ui = new UI(this.player);

        // Hide loading, start game
        document.getElementById('loading-screen').classList.add('hidden');

        // Request pointer lock
        this.canvas.addEventListener('click', () => {
            if (!this.player.inventoryOpen && !this.player.pointerLocked) {
                this.canvas.requestPointerLock();
            }
        });
        this.canvas.requestPointerLock();

        this.started = true;
        this.clock.start();
        this.gameLoop();
    }

    idleLoop() {
        if (this.started) return;
        requestAnimationFrame(() => this.idleLoop());
    }

    gameLoop() {
        requestAnimationFrame(() => this.gameLoop());

        const dt = Math.min(this.clock.getDelta(), 0.1);

        // FPS counter
        this.frameCount++;
        this.fpsTime += dt;
        if (this.fpsTime >= 1) {
            window._fps = Math.round(this.frameCount / this.fpsTime);
            this.frameCount = 0;
            this.fpsTime = 0;
        }

        // Update systems
        this.player.update(dt);
        this.world.update(this.player.position.x, this.player.position.z);
        this.updateDayNight(dt);
        this.ui.update();

        // Render
        this.renderer.render(this.scene, this.camera);
    }

    onResize() {
        const w = window.innerWidth;
        const h = window.innerHeight;
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h);
    }
}

// Initialize game
const game = new Game();
