import { Engine } from "@babylonjs/core/Engines/engine";
import { SceneManager } from "./sceneManager.js";
import { ModelManager } from "./modelManager.js";
import { JsonUIManager } from "./JsonUIManager.js";
import { CameraManager } from "./cameraManager.js";
import { CenterExplosionStrategy } from "./strategies/CenterExplosionStrategy.js";
import { SpaceFillingStrategy } from "./strategies/SpaceFillingStrategy.js";
import { SSAO2RenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { assetPath, assetPathV } from "./assetPath.js";
import VConsole from 'vconsole';

// Side-effect imports to register necessary components
import "@babylonjs/loaders";
import "@babylonjs/core/Helpers/sceneHelpers";
import "@babylonjs/core/Rendering/prePassRendererSceneComponent";
import "@babylonjs/core/Rendering/geometryBufferRendererSceneComponent";

/**
 * Main application class.
 * Orchestrates the Engine, Scene, and all managers.
 */
class App {
  /** @type {HTMLCanvasElement} */
  _canvas;
  /** @type {import("@babylonjs/core").Engine} */
  _engine;
  /** @type {import("@babylonjs/core").Scene} */
  _scene;
  /** @type {ModelManager} */
  _modelManager;
  /** @type {UIManager} */
  _uiManager;
  /** @type {CameraManager} */
  _cameraManager;
  /** @type {SceneManager} */
  _sceneManager;

  _constAddress = "";

  constructor() {
    // Initialize vConsole for mobile debugging (shows console logs on phone)
    try {
      const v = new VConsole({
        theme: 'light'
      });
      console.log('[vConsole] initialized');
      // Place vConsole switch at top-left with 5rem margins
      try {
        const style = document.createElement('style');
        style.setAttribute('data-vconsole-pos', 'top-left');
        style.textContent = `
          .vc-switch {
            left: 1rem !important;
            top: 1rem !important;
            right: auto !important;
            bottom: auto !important;
          }
        `;
        document.head.appendChild(style);
      } catch { }
    } catch (e) {
      // Non-fatal if vConsole fails
    }
    this._canvas = document.getElementById("renderCanvas");
    if (!this._canvas) {
      throw new Error("Canvas element with id 'renderCanvas' not found!");
    }

    this._engine = new Engine(this._canvas, true);

    // Create managers
    this._sceneManager = new SceneManager(this._engine); // Store reference
    this._scene = this._sceneManager.createScene();
    this._cameraManager = new CameraManager(this._scene, this._canvas);
    this._modelManager = new ModelManager(this._scene);
    this._uiManager = new JsonUIManager();

    this._setupEventListeners();
    this._initialize();
  }

  /**
   * Sets up event listeners for UI interactions and window resizing.
   */
  _setupEventListeners() {
    this._uiManager.onHomeButtonClicked.add(() => {
      this._cameraManager.resetCamera();
    });

    this._uiManager.onExpandButtonClicked.add(() => {
      this._engine.switchFullscreen(false);
    });

    // Gyro toggle: enable/disable device orientation control and reflect real state
    this._uiManager.onGyroToggleChanged.add(async (enabled) => {
      const requested = !!enabled;
      const real = await this._cameraManager.setDeviceOrientationEnabled(requested);
      this._uiManager.setGyroVisualState(real);
      if (requested && !real) {
        // Permission denied or insecure origin
        let reason = 'Permission not granted.';
        const isSecure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
        if (!isSecure) {
          reason = 'Requires HTTPS or localhost.';
        }
        try { alert(`Gyro mode failed: ${reason}`); } catch { }
      }
    });

    this._uiManager.onSliderValueChanged.add((explosionFactor) => {
      this._modelManager.applyExplosion(explosionFactor);
    });

    window.addEventListener("resize", () => {
      this._engine.resize();
    });
    // On mobile, visualViewport changes when address bar hides/shows; keep engine size in sync
    if (window.visualViewport) {
      visualViewport.addEventListener('resize', () => this._engine.resize(), { passive: true });
    }
    window.addEventListener('orientationchange', () => this._engine.resize(), { passive: true });
  }

  /**
   * Initializes the application by loading the model and starting the render loop.
   */
  async _initialize() {
    // --- Load the UI ---
    await this._uiManager.loadUIFromJSON(assetPathV("guiTexture_test.json"));
    this._uiManager.fixLayout();

    // --- Set the explosion strategy ---
    this._modelManager.setExplosionStrategy(new SpaceFillingStrategy());

    // Determine model path from query parameter ?modelUrl=...
    const resolvedModelUrl = this._getModelUrlFromQuery() || this._constAddress;
    if (resolvedModelUrl) {
      console.log("🔍 Model source resolved:", resolvedModelUrl);
      try {
        const modelManager = await this._modelManager.load(resolvedModelUrl);
        const root = modelManager.getRootMesh();
        if (root) {
          // Defer framing until after first render so all world matrices & bounding info are finalized
          this._scene.onAfterRenderObservable.addOnce(() => {
            this._cameraManager.frameModel(root);
          });
          // Safety fallback: frame again shortly after in case of late texture/material readiness
          setTimeout(() => this._cameraManager.frameModel(root), 60);
        }
      } catch (err) {
        console.warn("⚠️ Model load failed; continuing without model:", err);
      }
    } else {
      console.log("ℹ️ No model URL provided; starting scene without a model.");
    }
    //this._cameraManager.resetCamera();

    // --- Setup Ambient Occlusion and Ground Material ---
    const robotMeshes = this._modelManager._modelData.meshData.map(data => data.mesh);
    this._sceneManager.setupPostProcessing(this._cameraManager.camera, robotMeshes);

    console.log("✅ Application initialized.");

    this._engine.runRenderLoop(() => {
      this._scene.render();
    });
  }

}

// Helper outside class or could be inside; keep inside prototype for encapsulation
App.prototype._getModelUrlFromQuery = function () {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('modelUrl');
    if (!raw) return null;
    const decoded = decodeURIComponent(raw.trim());
    if (!decoded) return null;
    // Basic validation: must look like a glTF/GLB path or at least an http(s) URL
    if (/^https?:\/\//i.test(decoded)) {
      return decoded;
    }
    // Allow relative paths (will be treated as local host load)
    return assetPathV(decoded);
  } catch (e) {
    console.warn('Model URL query parsing failed', e);
    return null;
  }
};

// --- START THE APP ---
new App();
