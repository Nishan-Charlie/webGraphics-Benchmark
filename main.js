// main.js

// --- Import the engine classes ---
import { BabylonEngine } from './BabylonEngine.js';
import { ThreeEngine } from './ThreeEngine.js';

// --- Global state variables ---
let currentEngineWrapper = null; // Will hold an instance of ThreeEngine or BabylonEngine
let metricsHistory = [];
let isTesting = false;
let testInterval = null;     // For gradually increasing complexity
let lastFrameTime = 0;
let animationFrameId = null; // To stop the render loop
let averagingPeriod = 2000;   // Default 2 seconds in milliseconds
let complexityInterval = 2000; // Default 2 seconds for complexity increase
let metricsUpdateInterval = null; // For updating overlay metrics
let collisionEnabled = false; // Collision detection state
let physicsEnabled = false; // Physics simulation state

// --- UI Elements ---
const startButton = document.getElementById('button-start-test');
const stopButton = document.getElementById('button-stop-test');
const downloadLink = document.getElementById('download-link');
const fpsCounter = document.getElementById('fps-counter');
const averagingPeriodInput = document.getElementById('averaging-period');
const complexitySpeedSelect = document.getElementById('complexity-speed');
const collisionButton = document.getElementById('button-toggle-collision');
const physicsButton = document.getElementById('button-toggle-physics');
const metricsOverlay = document.getElementById('metrics-overlay');

// --- Overlay Elements ---
const overlayFps = document.getElementById('overlay-fps');
const overlayFrameTime = document.getElementById('overlay-frame-time');
const overlayMemory = document.getElementById('overlay-memory');
const overlayObjects = document.getElementById('overlay-objects');
const overlayPeriod = document.getElementById('overlay-period');
const overlayComplexity = document.getElementById('overlay-complexity');
const overlayCollision = document.getElementById('overlay-collision');
const overlayPhysics = document.getElementById('overlay-physics');

// --- Event Listeners ---

// Collision toggle button
collisionButton.addEventListener('click', () => {
    collisionEnabled = !collisionEnabled;
    updateCollisionButton();
    
    // Update engine collision state if it exists
    if (currentEngineWrapper && currentEngineWrapper.setCollisionEnabled) {
        currentEngineWrapper.setCollisionEnabled(collisionEnabled);
    }
});

// Physics toggle button
physicsButton.addEventListener('click', () => {
    physicsEnabled = !physicsEnabled;
    updatePhysicsButton();
    
    // Update engine physics state if it exists
    if (currentEngineWrapper && currentEngineWrapper.setPhysicsEnabled) {
        currentEngineWrapper.setPhysicsEnabled(physicsEnabled);
    }
});

startButton.addEventListener('click', async () => {
    // 1. Get user choices
    const lib = document.getElementById('select-library').value;
    const api = document.getElementById('select-api').value;
    const sim = document.getElementById('select-simulation').value;
    
    // Get averaging period
    averagingPeriod = parseFloat(averagingPeriodInput.value) * 1000; // Convert to milliseconds
    
    // Get complexity speed
    const complexitySpeed = complexitySpeedSelect.value;
    switch (complexitySpeed) {
        case 'slow':
            complexityInterval = 5000; // 5 seconds
            break;
        case 'normal':
            complexityInterval = 2000; // 2 seconds
            break;
        case 'fast':
            complexityInterval = 1000; // 1 second
            break;
        case 'very-fast':
            complexityInterval = 500; // 0.5 seconds
            break;
        default:
            complexityInterval = 2000; // Default 2 seconds
    }

    // 2. Clear previous test
    if (currentEngineWrapper) {
        currentEngineWrapper.dispose();
    }
    metricsHistory = [];
    downloadLink.style.display = 'none';
    fpsCounter.textContent = '...';
    
    // Show metrics overlay
    metricsOverlay.style.display = 'block';

    // 3. Initialize the correct engine wrapper
    if (lib === 'three') {
        currentEngineWrapper = new ThreeEngine();
    } else {
        currentEngineWrapper = new BabylonEngine();
    }


    try {
        // 4. Initialize the scene
        await currentEngineWrapper.init(api, sim); 
        
        // 5. Start the test
        isTesting = true;
        startButton.disabled = true;
        stopButton.disabled = false;
        lastFrameTime = performance.now();
        
        // Start complexity increase with user-selected speed
        testInterval = setInterval(increaseComplexity, complexityInterval); 
        
        // Start metrics update interval
        startMetricsUpdate();
        
        // Start render loop
        renderLoop();
        
    } catch (error) {
        console.error("Failed to initialize engine:", error);
        alert("Error: " + error.message + "\n(Check console for details)");
        // Reset UI if init fails
        startButton.disabled = false;
        stopButton.disabled = true;
    }
});

stopButton.addEventListener('click', () => {
    if (!isTesting) return; // Prevent double-clicks
    
    isTesting = false;
    startButton.disabled = false;
    stopButton.disabled = true;
    
    // Stop loops
    clearInterval(testInterval);
    clearInterval(metricsUpdateInterval);
    cancelAnimationFrame(animationFrameId);
    
    // Hide metrics overlay
    metricsOverlay.style.display = 'none';
    
    // Process and download data
    if (metricsHistory.length > 0) {
        generateJSONReport();
    }

    // Clean up the 3D scene
    if (currentEngineWrapper) {
        currentEngineWrapper.dispose();
        currentEngineWrapper = null;
    }
});

/**
 * Calls the engine's complexity increase function.
 */
function increaseComplexity() {
    if (currentEngineWrapper && isTesting) {
        try {
            currentEngineWrapper.increaseComplexity();
        } catch (error) {
            console.error("Error increasing complexity:", error);
        }
    }
}

/**
 * The core render loop, run every frame.
 * This is where metrics are collected.
 */
function renderLoop() {
    if (!isTesting) return; // Stop the loop if test ended

    // --- 1. Measure JS CPU Time (for updates) ---
    const jsStartTime = performance.now();
    
    // Run any simulation updates (like physics, animation)
    if (currentEngineWrapper && typeof currentEngineWrapper.update === 'function') {
        currentEngineWrapper.update(jsStartTime - lastFrameTime); // Pass delta time
    }
    
    const jsEndTime = performance.now();
    
    // --- 2. Render the scene ---
    if (currentEngineWrapper) {
        currentEngineWrapper.render();
    }
    
    // --- 3. Calculate Frame Timings ---
    const now = performance.now();
    const frameTime = now - lastFrameTime; // Time in ms for this frame
    const fps = 1000 / frameTime;
    lastFrameTime = now;
    
    // --- 4. Get Partial RAM (JS Heap) ---
    // Note: performance.memory is non-standard but works in Chrome
    const jsHeap = (performance.memory) ? performance.memory.jsHeapUsedSize : 0;
    
    // --- 5. Store Metrics ---
    metricsHistory.push({
        timestamp: now,
        fps: fps,
        frameTime: frameTime,
        jsCpuTime: jsEndTime - jsStartTime,
        jsHeap: jsHeap
    });
    
    // Update live counter (show a smoothed value)
    fpsCounter.textContent = fps.toFixed(1);

    // Request next frame
    animationFrameId = requestAnimationFrame(renderLoop);
}

/**
 * Starts the metrics update interval for the overlay
 */
function startMetricsUpdate() {
    metricsUpdateInterval = setInterval(updateMetricsOverlay, 100); // Update every 100ms
}

/**
 * Updates the metrics overlay with current performance data
 */
function updateMetricsOverlay() {
    if (!isTesting || metricsHistory.length === 0) return;
    
    const now = performance.now();
    const cutoffTime = now - averagingPeriod;
    
    // Get metrics from the averaging period
    const recentMetrics = metricsHistory.filter(m => m.timestamp >= cutoffTime);
    
    if (recentMetrics.length === 0) return;
    
    // Calculate averages
    const avgFps = recentMetrics.reduce((acc, m) => acc + m.fps, 0) / recentMetrics.length;
    const avgFrameTime = recentMetrics.reduce((acc, m) => acc + m.frameTime, 0) / recentMetrics.length;
    const maxMemory = Math.max(...recentMetrics.map(m => m.jsHeap));
    const objectCount = getObjectCount();
    
    // Update overlay elements
    overlayFps.textContent = avgFps.toFixed(1);
    overlayFrameTime.textContent = avgFrameTime.toFixed(2) + ' ms';
    overlayMemory.textContent = formatMemory(maxMemory);
    overlayObjects.textContent = objectCount.toString();
    overlayPeriod.textContent = (averagingPeriod / 1000).toFixed(1) + 's';
    
    // Update complexity speed display
    const complexitySpeed = complexitySpeedSelect.value;
    const speedText = complexitySpeed.replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase());
    overlayComplexity.textContent = speedText;
    
    // Update collision status
    overlayCollision.textContent = collisionEnabled ? 'ON' : 'OFF';
    
    // Update physics status
    overlayPhysics.textContent = physicsEnabled ? 'ON' : 'OFF';
}

/**
 * Gets the current object count from the engine
 */
function getObjectCount() {
    if (!currentEngineWrapper) return 0;
    
    // Try to get object count from the engine
    if (currentEngineWrapper.getObjectCount) {
        return currentEngineWrapper.getObjectCount();
    }
    
    // Fallback: estimate based on complexity
    return currentEngineWrapper.complexityCount || 0;
}

/**
 * Formats memory usage for display
 */
function formatMemory(bytes) {
    if (bytes === 0) return 'N/A';
    const mb = bytes / (1024 * 1024);
    return mb.toFixed(1) + ' MB';
}

/**
 * Updates the collision button appearance
 */
function updateCollisionButton() {
    if (collisionEnabled) {
        collisionButton.textContent = 'Collision: ON';
        collisionButton.style.backgroundColor = '#28a745';
    } else {
        collisionButton.textContent = 'Collision: OFF';
        collisionButton.style.backgroundColor = '#6c757d';
    }
}

/**
 * Updates the physics button appearance
 */
function updatePhysicsButton() {
    if (physicsEnabled) {
        physicsButton.textContent = 'Physics: ON';
        physicsButton.style.backgroundColor = '#28a745';
    } else {
        physicsButton.textContent = 'Physics: OFF';
        physicsButton.style.backgroundColor = '#6c757d';
    }
}

/**
 * Generates the final JSON report and makes it downloadable.
 */
function generateJSONReport() {
    const lib = document.getElementById('select-library').value;
    const api = document.getElementById('select-api').value;
    const sim = document.getElementById('select-simulation').value;

    // Create a final report object
    const report = {
        testSetup: {
            library: lib,
            api: api,
            simulation: sim,
            testDate: new Date().toISOString(),
            userAgent: navigator.userAgent
        },
        summary: {
            averageFps: metricsHistory.reduce((acc, m) => acc + m.fps, 0) / metricsHistory.length,
            averageFrameTime: metricsHistory.reduce((acc, m) => acc + m.frameTime, 0) / metricsHistory.length,
            averageJsCpuTime: metricsHistory.reduce((acc, m) => acc + m.jsCpuTime, 0) / metricsHistory.length,
            maxJsHeap: Math.max(...metricsHistory.map(m => m.jsHeap))
        },
        // Full raw data
        timeline: metricsHistory
    };

    // Create JSON blob
    const jsonString = JSON.stringify(report, null, 2); // Pretty-print
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    // Set up download link
    downloadLink.href = url;
    downloadLink.download = `benchmark_${lib}_${api}_${sim}.json`;
    downloadLink.style.display = 'inline-block';
    
    // Clean up the URL object after a short delay
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}