// ThreeEngine.js

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export class ThreeEngine {
    constructor() {
        this.canvas = document.getElementById('render-canvas');
        this.renderer = null;
        this.scene = null;
        this.camera = null;
        this.controls = null;
        this.simulationType = '';
        this.complexityCount = 0;
        this.animationObjects = [];
        this.collisionEnabled = false;
        this.collisionBoxes = [];
        this.physicsEnabled = false;
        this.rigidBodies = [];
    }

    getObjectCount() {
        return this.scene ? this.scene.children.length : 0;
    }

    setCollisionEnabled(enabled) {
        this.collisionEnabled = enabled;
        if (enabled) {
            this.setupCollisionBoxes();
        } else {
            this.clearCollisionBoxes();
        }
    }

    setPhysicsEnabled(enabled) {
        this.physicsEnabled = enabled;
        if (enabled) {
            this.setupPhysics();
        } else {
            this.clearPhysics();
        }
    }

    setupPhysics() {
        this.clearPhysics();
        this.animationObjects.forEach(obj => {
            if (obj.geometry && obj.position) {
                this.rigidBodies.push({
                    object: obj,
                    velocity: new THREE.Vector3(
                        (Math.random() - 0.5) * 0.1,
                        (Math.random() - 0.5) * 0.1,
                        (Math.random() - 0.5) * 0.1
                    ),
                    angularVelocity: new THREE.Vector3(
                        (Math.random() - 0.5) * 0.02,
                        (Math.random() - 0.5) * 0.02,
                        (Math.random() - 0.5) * 0.02
                    ),
                    mass: 1.0,
                    restitution: 0.8, // Bounciness
                    friction: 0.1
                });
            }
        });
    }

    clearPhysics() {
        this.rigidBodies = [];
    }

    setupCollisionBoxes() {
        this.clearCollisionBoxes();
        this.animationObjects.forEach(obj => {
            if (obj.geometry && obj.position) {
                const box = new THREE.Box3().setFromObject(obj);
                this.collisionBoxes.push({
                    object: obj,
                    boundingBox: box
                });
            }
        });
    }

    clearCollisionBoxes() {
        this.collisionBoxes = [];
    }

    checkCollisions() {
        if (!this.collisionEnabled || this.collisionBoxes.length < 2) return;

        for (let i = 0; i < this.collisionBoxes.length; i++) {
            for (let j = i + 1; j < this.collisionBoxes.length; j++) {
                const box1 = this.collisionBoxes[i].boundingBox.clone();
                const box2 = this.collisionBoxes[j].boundingBox.clone();
                
                // Update bounding boxes to current positions
                box1.setFromObject(this.collisionBoxes[i].object);
                box2.setFromObject(this.collisionBoxes[j].object);
                
                if (box1.intersectsBox(box2)) {
                    // Simple collision response - change color
                    if (this.collisionBoxes[i].object.material) {
                        this.collisionBoxes[i].object.material.color.setHex(0xff0000); // Red
                    }
                    if (this.collisionBoxes[j].object.material) {
                        this.collisionBoxes[j].object.material.color.setHex(0xff0000); // Red
                    }
                }
            }
        }
    }

    updatePhysics(deltaTime) {
        if (!this.physicsEnabled || this.rigidBodies.length === 0) return;

        const gravity = new THREE.Vector3(0, -0.01, 0);
        const damping = 0.99;
        const bounds = 10; // World bounds

        this.rigidBodies.forEach(body => {
            // Apply gravity
            body.velocity.add(gravity);

            // Apply damping
            body.velocity.multiplyScalar(damping);
            body.angularVelocity.multiplyScalar(damping);

            // Update position
            body.object.position.add(body.velocity.clone().multiplyScalar(deltaTime * 60));

            // Update rotation
            body.object.rotation.x += body.angularVelocity.x * deltaTime * 60;
            body.object.rotation.y += body.angularVelocity.y * deltaTime * 60;
            body.object.rotation.z += body.angularVelocity.z * deltaTime * 60;

            // Boundary collision
            if (body.object.position.x > bounds) {
                body.object.position.x = bounds;
                body.velocity.x *= -body.restitution;
            } else if (body.object.position.x < -bounds) {
                body.object.position.x = -bounds;
                body.velocity.x *= -body.restitution;
            }

            if (body.object.position.y > bounds) {
                body.object.position.y = bounds;
                body.velocity.y *= -body.restitution;
            } else if (body.object.position.y < -bounds) {
                body.object.position.y = -bounds;
                body.velocity.y *= -body.restitution;
            }

            if (body.object.position.z > bounds) {
                body.object.position.z = bounds;
                body.velocity.z *= -body.restitution;
            } else if (body.object.position.z < -bounds) {
                body.object.position.z = -bounds;
                body.velocity.z *= -body.restitution;
            }
        });

        // Object-to-object collisions
        this.checkPhysicsCollisions();
    }

    checkPhysicsCollisions() {
        for (let i = 0; i < this.rigidBodies.length; i++) {
            for (let j = i + 1; j < this.rigidBodies.length; j++) {
                const body1 = this.rigidBodies[i];
                const body2 = this.rigidBodies[j];
                
                const box1 = new THREE.Box3().setFromObject(body1.object);
                const box2 = new THREE.Box3().setFromObject(body2.object);
                
                if (box1.intersectsBox(box2)) {
                    // Calculate collision response
                    const pos1 = body1.object.position;
                    const pos2 = body2.object.position;
                    const distance = pos1.distanceTo(pos2);
                    
                    if (distance > 0) {
                        // Separate objects
                        const separation = 2.1; // Object size + small gap
                        const direction = pos1.clone().sub(pos2).normalize();
                        const overlap = separation - distance;
                        
                        const separation1 = direction.clone().multiplyScalar(overlap * 0.5);
                        const separation2 = direction.clone().multiplyScalar(-overlap * 0.5);
                        
                        body1.object.position.add(separation1);
                        body2.object.position.add(separation2);
                        
                        // Calculate collision response
                        const relativeVelocity = body1.velocity.clone().sub(body2.velocity);
                        const velocityAlongNormal = relativeVelocity.dot(direction);
                        
                        if (velocityAlongNormal > 0) continue; // Objects separating
                        
                        const restitution = Math.min(body1.restitution, body2.restitution);
                        const impulse = -(1 + restitution) * velocityAlongNormal;
                        const totalMass = body1.mass + body2.mass;
                        const impulse1 = impulse * body2.mass / totalMass;
                        const impulse2 = -impulse * body1.mass / totalMass;
                        
                        body1.velocity.add(direction.clone().multiplyScalar(impulse1));
                        body2.velocity.add(direction.clone().multiplyScalar(impulse2));
                        
                        // Visual feedback
                        if (body1.object.material) {
                            body1.object.material.color.setHex(0xff0000);
                        }
                        if (body2.object.material) {
                            body2.object.material.color.setHex(0xff0000);
                        }
                    }
                }
            }
        }
    }

    async init(api, simulation) {
        this.simulationType = simulation;
        this.complexityCount = 0;
        this.animationObjects = [];

        // Initialize renderer based on API
        if (api === 'webgpu') {
            if (!navigator.gpu) {
                throw new Error("WebGPU not supported on this browser.");
            }
            // For WebGPU, we'll use WebGL renderer with high-performance settings
            // Note: Three.js doesn't have native WebGPU support yet, so we use WebGL with optimal settings
            this.renderer = new THREE.WebGLRenderer({ 
                canvas: this.canvas, 
                antialias: true,
                powerPreference: "high-performance",
                precision: "highp",
                alpha: false,
                depth: true,
                stencil: false,
                preserveDrawingBuffer: false
            });
    } else {
            // WebGL renderer
            this.renderer = new THREE.WebGLRenderer({ 
                canvas: this.canvas, 
                antialias: true,
                powerPreference: "high-performance",
                precision: "highp",
                alpha: false,
                depth: true,
                stencil: false,
                preserveDrawingBuffer: false
            });
        }

        this.renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        // Create scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x808080);

        // Create camera
        this.camera = new THREE.PerspectiveCamera(
            75, 
            this.canvas.clientWidth / this.canvas.clientHeight, 
            0.1, 
            1000
        );
        this.camera.position.set(0, 2, 5);

        // Add controls
        this.controls = new OrbitControls(this.camera, this.canvas);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;

        // Handle window resize
        window.addEventListener('resize', () => {
            this.camera.aspect = this.canvas.clientWidth / this.canvas.clientHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight);
        });

        // Build the scene based on simulation type
        await this.buildScene(simulation);
    }

    async buildScene(simulation) {
        // Add lighting
        const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
        this.scene.add(ambientLight);

        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
        directionalLight.position.set(5, 5, 5);
        directionalLight.castShadow = true;
        directionalLight.shadow.mapSize.width = 2048;
        directionalLight.shadow.mapSize.height = 2048;
        this.scene.add(directionalLight);

        // Scene-specific logic
        switch (simulation) {
            case 'cube':
                this.createBasicCube();
                break;

            case 'textures':
                this.createTexturedCube();
                break;

            case 'pbr':
                this.createPBRSphere();
                break;

            case 'particles':
                this.createParticleSystem();
                break;

            case 'post_fx':
                this.createPostProcessingScene();
                break;

            case 'complex':
                await this.createComplexScene();
                break;
        }
    }

    createBasicCube() {
        const geometry = new THREE.BoxGeometry(2, 2, 2);
        const material = new THREE.MeshStandardMaterial({ 
            color: 0x3399ff,
            metalness: 0.3,
            roughness: 0.4
        });
        const cube = new THREE.Mesh(geometry, material);
        cube.castShadow = true;
        cube.receiveShadow = true;
        this.scene.add(cube);
        this.animationObjects.push(cube);
    }

    createTexturedCube() {
        const geometry = new THREE.BoxGeometry(2, 2, 2);
        
        // Create material with basic colors (since we don't have texture files)
        const material = new THREE.MeshStandardMaterial({
            color: 0x8B4513, // Brown
            metalness: 0.1,
            roughness: 0.8
        });
        
        const cube = new THREE.Mesh(geometry, material);
        cube.castShadow = true;
        cube.receiveShadow = true;
        this.scene.add(cube);
        this.animationObjects.push(cube);
    }

    createPBRSphere() {
        const geometry = new THREE.SphereGeometry(1, 32, 32);
        const material = new THREE.MeshStandardMaterial({
            color: 0xFFD700, // Gold
            metalness: 0.8,
            roughness: 0.2,
            envMapIntensity: 1.0
        });
        
        const sphere = new THREE.Mesh(geometry, material);
        sphere.castShadow = true;
        sphere.receiveShadow = true;
        this.scene.add(sphere);
        this.animationObjects.push(sphere);
    }

    createParticleSystem() {
        const particleCount = 2000;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(particleCount * 3);
        const colors = new Float32Array(particleCount * 3);
        const sizes = new Float32Array(particleCount);

        for (let i = 0; i < particleCount; i++) {
            const i3 = i * 3;
            positions[i3] = (Math.random() - 0.5) * 10;
            positions[i3 + 1] = Math.random() * 5;
            positions[i3 + 2] = (Math.random() - 0.5) * 10;

            colors[i3] = Math.random();
            colors[i3 + 1] = Math.random();
            colors[i3 + 2] = Math.random();

            sizes[i] = Math.random() * 0.5 + 0.1;
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

        const material = new THREE.PointsMaterial({
            size: 0.1,
            vertexColors: true,
            transparent: true,
            opacity: 0.8
        });

        const particles = new THREE.Points(geometry, material);
        this.scene.add(particles);
        this.animationObjects.push(particles);
    }

    createPostProcessingScene() {
        // Create multiple glowing objects
        const geometries = [
            new THREE.BoxGeometry(1, 1, 1),
            new THREE.SphereGeometry(0.5, 16, 16),
            new THREE.ConeGeometry(0.5, 1, 8)
        ];

        for (let i = 0; i < 5; i++) {
            const geometry = geometries[i % geometries.length];
            const material = new THREE.MeshStandardMaterial({
                color: new THREE.Color().setHSL(Math.random(), 0.8, 0.6),
                emissive: new THREE.Color().setHSL(Math.random(), 0.8, 0.2),
                metalness: 0.1,
                roughness: 0.3
            });

            const mesh = new THREE.Mesh(geometry, material);
            mesh.position.set(
                (Math.random() - 0.5) * 8,
                (Math.random() - 0.5) * 4,
                (Math.random() - 0.5) * 8
            );
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            this.scene.add(mesh);
            this.animationObjects.push(mesh);
        }
    }

    async createComplexScene() {
        // Create a more complex scene with multiple objects
        const geometries = [
            new THREE.BoxGeometry(1, 1, 1),
            new THREE.SphereGeometry(0.5, 16, 16),
            new THREE.ConeGeometry(0.5, 1, 8),
            new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
            new THREE.TorusGeometry(0.5, 0.2, 8, 16)
        ];

        for (let i = 0; i < 20; i++) {
            const geometry = geometries[i % geometries.length];
            const material = new THREE.MeshStandardMaterial({
                color: new THREE.Color().setHSL(i / 20, 0.8, 0.6),
                metalness: Math.random() * 0.8,
                roughness: Math.random() * 0.8
            });

            const mesh = new THREE.Mesh(geometry, material);
            mesh.position.set(
                (Math.random() - 0.5) * 15,
                (Math.random() - 0.5) * 8,
                (Math.random() - 0.5) * 15
            );
            mesh.rotation.set(
                Math.random() * Math.PI,
                Math.random() * Math.PI,
                Math.random() * Math.PI
            );
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            this.scene.add(mesh);
            this.animationObjects.push(mesh);
        }

        // Add a ground plane
        const groundGeometry = new THREE.PlaneGeometry(50, 50);
        const groundMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x333333,
            roughness: 0.8
        });
        const ground = new THREE.Mesh(groundGeometry, groundMaterial);
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -2;
        ground.receiveShadow = true;
        this.scene.add(ground);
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
                // Clone the first mesh
                if (this.animationObjects.length > 0) {
                    const originalMesh = this.animationObjects[0];
                    const clonedGeometry = originalMesh.geometry.clone();
                    const clonedMaterial = originalMesh.material.clone();
                    const newMesh = new THREE.Mesh(clonedGeometry, clonedMaterial);
                    newMesh.position.set(x, y, z);
                    newMesh.castShadow = true;
                    newMesh.receiveShadow = true;
                    this.scene.add(newMesh);
                    this.animationObjects.push(newMesh);
                }
                break;

            case 'particles':
                // Increase particle count
                if (this.animationObjects.length > 0) {
                    const particles = this.animationObjects[0];
                    const positions = particles.geometry.attributes.position.array;
                    const newPositions = new Float32Array(positions.length + 3000); // Add 1000 more particles
                    newPositions.set(positions);
                    
                    for (let i = positions.length; i < newPositions.length; i += 3) {
                        newPositions[i] = (Math.random() - 0.5) * 10;
                        newPositions[i + 1] = Math.random() * 5;
                        newPositions[i + 2] = (Math.random() - 0.5) * 10;
                    }
                    
                    particles.geometry.setAttribute('position', new THREE.BufferAttribute(newPositions, 3));
                }
                break;

            case 'post_fx':
            case 'complex':
                // Add more glowing objects
                const geometries = [
                    new THREE.BoxGeometry(1, 1, 1),
                    new THREE.SphereGeometry(0.5, 16, 16),
                    new THREE.ConeGeometry(0.5, 1, 8)
                ];
                
                const geometry = geometries[Math.floor(Math.random() * geometries.length)];
                const material = new THREE.MeshStandardMaterial({
                    color: new THREE.Color().setHSL(Math.random(), 0.8, 0.6),
                    emissive: new THREE.Color().setHSL(Math.random(), 0.8, 0.2),
                    metalness: Math.random() * 0.8,
                    roughness: Math.random() * 0.8
                });

                const mesh = new THREE.Mesh(geometry, material);
                mesh.position.set(x, y, z);
                mesh.castShadow = true;
                mesh.receiveShadow = true;
                this.scene.add(mesh);
                this.animationObjects.push(mesh);
                break;
        }
    }

    update(deltaTime) {
        // Update controls
        if (this.controls) {
            this.controls.update();
        }

        // Update physics simulation
        if (this.physicsEnabled) {
            this.updatePhysics(deltaTime);
        } else {
            // Animate objects normally when physics is off
            this.animationObjects.forEach((obj, index) => {
                if (obj.rotation) {
                    obj.rotation.x += 0.01 * (1 + index * 0.1);
                    obj.rotation.y += 0.02 * (1 + index * 0.1);
                }
            });
        }

        // Check for collisions if enabled
        if (this.collisionEnabled) {
            this.checkCollisions();
        }
    }

    render() {
        if (this.renderer && this.scene && this.camera) {
            this.renderer.render(this.scene, this.camera);
        }
    }

    dispose() {
        // Clean up Three.js resources
        if (this.animationObjects) {
            this.animationObjects.forEach(obj => {
                if (obj.geometry) obj.geometry.dispose();
                if (obj.material) {
                    if (Array.isArray(obj.material)) {
                        obj.material.forEach(mat => mat.dispose());
                    } else {
                        obj.material.dispose();
                    }
                }
            });
        }

        if (this.scene) {
            this.scene.clear();
        }

        if (this.renderer) {
            this.renderer.dispose();
        }

        if (this.controls) {
            this.controls.dispose();
        }

        window.removeEventListener('resize', () => {
            this.camera.aspect = this.canvas.clientWidth / this.canvas.clientHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight);
        });
    }
}