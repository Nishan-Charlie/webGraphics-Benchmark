// BabylonEngine.js

// This file assumes 'babylon.js' and 'babylonjs.loaders.min.js' are loaded via <script> tags in index.html

export class BabylonEngine {

    constructor() {
        this.canvas = document.getElementById('render-canvas');
        this.engine = null;
        this.scene = null;
        this.simulationType = '';
        this.complexityCount = 0; // Tracks complexity level
        this.collisionEnabled = false;
        this.physicsEnabled = false;
        this.physicsWorld = null;
    }

    getObjectCount() {
        return this.scene ? this.scene.meshes.length : 0;
    }

    setCollisionEnabled(enabled) {
        this.collisionEnabled = enabled;
        if (enabled && this.scene) {
            this.setupCollisionDetection();
        }
    }

    setPhysicsEnabled(enabled) {
        this.physicsEnabled = enabled;
        if (enabled && this.scene) {
            this.setupPhysics();
        } else if (this.physicsWorld) {
            this.clearPhysics();
        }
    }

    setupPhysics() {
        if (!this.scene) return;

        // Create physics world
        this.physicsWorld = new BABYLON.CannonJSPlugin();
        this.scene.enablePhysics(null, this.physicsWorld);

        // Add physics to all meshes
        this.scene.meshes.forEach(mesh => {
            if (mesh !== this.scene.getMeshByName("ground")) {
                mesh.physicsImpostor = new BABYLON.PhysicsImpostor(
                    mesh,
                    BABYLON.PhysicsImpostor.BoxImpostor,
                    {
                        mass: 1,
                        restitution: 0.8,
                        friction: 0.1
                    },
                    this.scene
                );
            }
        });

        // Add ground plane for physics
        const ground = BABYLON.MeshBuilder.CreateGround("ground", { width: 20, height: 20 }, this.scene);
        ground.position.y = -5;
        ground.physicsImpostor = new BABYLON.PhysicsImpostor(
            ground,
            BABYLON.PhysicsImpostor.BoxImpostor,
            { mass: 0, restitution: 0.8 },
            this.scene
        );
    }

    clearPhysics() {
        if (this.scene && this.scene.getPhysicsEngine()) {
            this.scene.disablePhysicsEngine();
            this.physicsWorld = null;
        }
    }

    setupCollisionDetection() {
        if (!this.scene) return;

        // Enable collision detection for all meshes
        this.scene.meshes.forEach(mesh => {
            if (mesh.checkCollisions !== undefined) {
                mesh.checkCollisions = true;
            }
        });

        // Add collision callback
        this.scene.onBeforeRenderObservable.add(() => {
            if (this.collisionEnabled) {
                this.checkCollisions();
            }
        });
    }

    checkCollisions() {
        if (!this.scene || !this.collisionEnabled) return;

        const meshes = this.scene.meshes.filter(mesh => mesh.isEnabled());
        
        for (let i = 0; i < meshes.length; i++) {
            for (let j = i + 1; j < meshes.length; j++) {
                const mesh1 = meshes[i];
                const mesh2 = meshes[j];
                
                if (mesh1.intersectsMesh(mesh2, false)) {
                    // Collision detected - change material color
                    if (mesh1.material) {
                        mesh1.material.diffuseColor = new BABYLON.Color3(1, 0, 0); // Red
                    }
                    if (mesh2.material) {
                        mesh2.material.diffuseColor = new BABYLON.Color3(1, 0, 0); // Red
                    }
                }
            }
        }
    }

    async init(api, simulation) {
        this.simulationType = simulation;
        this.complexityCount = 0;

        if (api === 'webgpu') {
            if (!navigator.gpu) {
                throw new Error("WebGPU not supported on this browser.");
            }
            // Initialize WebGPU Engine
            this.engine = new BABYLON.WebGPUEngine(this.canvas, { 
                antialias: true,
                powerPreference: "high-performance"
            });
            await this.engine.initAsync();
        } else {
            // Initialize WebGL Engine
            this.engine = new BABYLON.Engine(this.canvas, true, { 
                antialias: true,
                powerPreference: "high-performance"
            });
        }

        // Handle window resize
        window.addEventListener('resize', () => {
            this.engine.resize();
        });

        this.scene = new BABYLON.Scene(this.engine);
        this.scene.clearColor = new BABYLON.Color4(0.5, 0.5, 0.5, 1.0);

        // --- Call Scene Builder ---
        await this.buildScene(simulation);
        // ---
    }

    async buildScene(simulation) {
        // Create camera and light (common for all scenes)
        const camera = new BABYLON.ArcRotateCamera("camera", -Math.PI / 2, Math.PI / 2.5, 10, BABYLON.Vector3.Zero(), this.scene);
        camera.attachControl(this.canvas, true);
        camera.wheelDeltaPercentage = 0.01; // Slower zoom

        new BABYLON.HemisphericLight("light", new BABYLON.Vector3(0, 1, 0), this.scene);

        // --- SCENE-SPECIFIC LOGIC ---
        switch (simulation) {
            case 'cube':
                BABYLON.MeshBuilder.CreateBox("box", { size: 2 }, this.scene);
                break;

            case 'textures': {
                const mat = new BABYLON.StandardMaterial("mat", this.scene);
                // You must host these textures yourself or find public ones.
                // Using placeholder colors for now.
                mat.diffuseColor = new BABYLON.Color3(0.8, 0.4, 0.2); // Placeholder
                // mat.diffuseTexture = new BABYLON.Texture("path/to/diffuse.jpg", this.scene);
                // mat.bumpTexture = new BABYLON.Texture("path/to/normal.jpg", this.scene);
                
                const box = BABYLON.MeshBuilder.CreateBox("box", { size: 2 }, this.scene);
                box.material = mat;
                break;
            }

            case 'pbr': {
                const sphere = BABYLON.MeshBuilder.CreateSphere("sphere", { diameter: 2 }, this.scene);
                const pbrMaterial = new BABYLON.PBRMetallicRoughnessMaterial("pbr", this.scene);
                pbrMaterial.baseColor = new BABYLON.Color3(1.0, 0.766, 0.336); // Gold
                pbrMaterial.metallic = 0.8;
                pbrMaterial.roughness = 0.4;
                sphere.material = pbrMaterial;
                break;
            }

            case 'particles': {
                // Create a particle system
                const particleSystem = new BABYLON.ParticleSystem("particles", 2000, this.scene);
                particleSystem.particleTexture = new BABYLON.Texture("https://www.babylonjs.com/assets/flare.png", this.scene); // Public asset
                particleSystem.emitter = new BABYLON.Vector3(0, 0.5, 0); // Emitter position
                particleSystem.minEmitBox = new BABYLON.Vector3(-0.5, 0, -0.5);
                particleSystem.maxEmitBox = new BABYLON.Vector3(0.5, 0, 0.5);
                particleSystem.color1 = new BABYLON.Color4(1.0, 0.5, 0, 1.0);
                particleSystem.color2 = new BABYLON.Color4(1.0, 0.2, 0, 1.0);
                particleSystem.minSize = 0.1;
                particleSystem.maxSize = 0.5;
                particleSystem.minLifeTime = 0.5;
                particleSystem.maxLifeTime = 2.0;
                particleSystem.emitRate = 500;
                particleSystem.gravity = new BABYLON.Vector3(0, -9.81, 0);
                particleSystem.direction1 = new BABYLON.Vector3(-1, 8, 1);
                particleSystem.direction2 = new BABYLON.Vector3(1, 8, -1);
                particleSystem.minAngularSpeed = 0;
                particleSystem.maxAngularSpeed = Math.PI;
                particleSystem.start();
                this.scene.particleSystem = particleSystem; // Save for complexity increase
                break;
            }

            case 'post_fx': {
                // Add a few objects
                BABYLON.MeshBuilder.CreateBox("box", { size: 2 }, this.scene);
                const sphere = BABYLON.MeshBuilder.CreateSphere("sphere", { diameter: 1 }, this.scene);
                sphere.position.x = 3;

                // Add bloom post-process
                const pipeline = new BABYLON.DefaultRenderingPipeline(
                    "defaultPipeline", // The name of the pipeline
                    true, // Is HDR enabled?
                    this.scene, // The scene
                    [this.scene.activeCamera] // List of cameras
                );
                pipeline.bloomEnabled = true;
                pipeline.bloomThreshold = 0.8;
                pipeline.bloomWeight = 0.5;
                break;
            }
                
            case 'complex': {
                // Create a complex scene with multiple objects instead of loading external models
                // This avoids CORS issues and provides better performance testing
                const geometries = [
                    () => BABYLON.MeshBuilder.CreateBox("box", { size: 1 }, this.scene),
                    () => BABYLON.MeshBuilder.CreateSphere("sphere", { diameter: 1 }, this.scene),
                    () => BABYLON.MeshBuilder.CreateCylinder("cylinder", { height: 1, diameter: 1 }, this.scene),
                    () => BABYLON.MeshBuilder.CreateTorus("torus", { diameter: 1, thickness: 0.3 }, this.scene),
                    () => BABYLON.MeshBuilder.CreateCone("cone", { height: 1, diameter: 1 }, this.scene)
                ];

                for (let i = 0; i < 15; i++) {
                    const createGeometry = geometries[i % geometries.length];
                    const mesh = createGeometry();
                    
                    // Position randomly
                    mesh.position = new BABYLON.Vector3(
                        (Math.random() - 0.5) * 15,
                        (Math.random() - 0.5) * 8,
                        (Math.random() - 0.5) * 15
                    );
                    
                    // Random rotation
                    mesh.rotation = new BABYLON.Vector3(
                        Math.random() * Math.PI,
                        Math.random() * Math.PI,
                        Math.random() * Math.PI
                    );
                    
                    // Random material
                    const material = new BABYLON.StandardMaterial(`mat${i}`, this.scene);
                    material.diffuseColor = new BABYLON.Color3(
                        Math.random(),
                        Math.random(),
                        Math.random()
                    );
                    material.metallicFactor = Math.random();
                    material.roughnessFactor = Math.random();
                    mesh.material = material;
                }
                break;
            }
        }
    }

    increaseComplexity() {
        this.complexityCount++;
        const x = (Math.random() - 0.5) * 10;
        const y = Math.random() * 5;
        const z = (Math.random() - 0.5) * 10;

        switch (this.simulationType) {
            case 'cube':
            case 'textures':
            case 'pbr':
                // Add another mesh
                const newMesh = this.scene.meshes[this.scene.meshes.length - 1].clone("clone" + this.complexityCount);
                newMesh.position = new BABYLON.Vector3(x, y, z);
                break;

            case 'particles':
                // Increase emission rate
                if (this.scene.particleSystem) {
                    this.scene.particleSystem.emitRate += 500; // Add 500 more particles/sec
                }
                break;

            case 'post_fx':
                // Add more glowing objects
                const sphere = BABYLON.MeshBuilder.CreateSphere("sphere" + this.complexityCount, { diameter: 1 }, this.scene);
                sphere.position = new BABYLON.Vector3(x, y, z);
                const mat = new BABYLON.StandardMaterial("emissive", this.scene);
                mat.emissiveColor = new BABYLON.Color3(Math.random(), Math.random(), Math.random());
                sphere.material = mat;
                break;

            case 'complex':
                // Add more complex objects
                const geometries = [
                    () => BABYLON.MeshBuilder.CreateBox("box", { size: 1 }, this.scene),
                    () => BABYLON.MeshBuilder.CreateSphere("sphere", { diameter: 1 }, this.scene),
                    () => BABYLON.MeshBuilder.CreateCylinder("cylinder", { height: 1, diameter: 1 }, this.scene),
                    () => BABYLON.MeshBuilder.CreateTorus("torus", { diameter: 1, thickness: 0.3 }, this.scene),
                    () => BABYLON.MeshBuilder.CreateCone("cone", { height: 1, diameter: 1 }, this.scene)
                ];
                
                const createGeometry = geometries[Math.floor(Math.random() * geometries.length)];
                const mesh = createGeometry();
                mesh.position = new BABYLON.Vector3(x, y, z);
                
                const material = new BABYLON.StandardMaterial(`mat${this.complexityCount}`, this.scene);
                material.diffuseColor = new BABYLON.Color3(
                    Math.random(),
                    Math.random(),
                    Math.random()
                );
                material.metallicFactor = Math.random();
                material.roughnessFactor = Math.random();
                mesh.material = material;
                break;
        }
    }

    update(deltaTime) {
        // Babylon's particle system updates automatically with the scene render.
        // If we had manual physics, we'd update them here.
    }

    render() {
        if (this.scene) {
            this.scene.render();
        }
    }

    dispose() {
        // Clean up Babylon.js
        if (this.engine) {
            this.engine.dispose();
            this.engine = null;
        }
        this.scene = null;
        window.removeEventListener('resize', () => {
            this.engine.resize();
        });
    }
}