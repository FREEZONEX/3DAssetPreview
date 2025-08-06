import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { ModelManager } from "./modelManager.js";
import { UIManager } from "./uiManager.js";
import { CameraManager } from "./cameraManager.js";
import { Color4 } from "@babylonjs/core/Maths/math.color";

// Import the strategies
import { CenterExplosionStrategy } from "./strategies/CenterExplosionStrategy.js";
import { SpaceFillingStrategy } from "./strategies/SpaceFillingStrategy.js";

// Import the loaders package to ensure all loaders are registered
import "@babylonjs/loaders";
// Import the scene helpers to add the createDefaultEnvironment function
import "@babylonjs/core/Helpers/sceneHelpers";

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

  constructor() {
    this._canvas = document.getElementById("renderCanvas");
    if (!this._canvas) {
      throw new Error("Canvas element with id 'renderCanvas' not found!");
    }

    this._engine = new Engine(this._canvas, true);
    this._scene = this._createScene();
    
    this._cameraManager = new CameraManager(this._scene, this._canvas);
    this._modelManager = new ModelManager(this._scene);
    this._uiManager = new UIManager();

    this._setupEventListeners();
    this._initialize();
  }

  /**
   * Creates the basic scene with an environment texture.
   */
  _createScene() {
    const scene = new Scene(this._engine);

    // This is the correct, modern way to load an HDR environment.
    // It creates the skybox and sets the environment texture for reflections.
    scene.createDefaultEnvironment({
        texture: "/studio_environment.hdr",
        createSkybox: false,
        skyboxSize: 1000
    });
    scene.clearColor = new Color4(0.1, 0.1, 0.1, 1); // Set a dark background color
    return scene;
  }

  /**
   * Sets up event listeners for UI interactions and window resizing.
   */
  _setupEventListeners() {
    this._uiManager.onExplosionFactorChanged.add((factor) => {
      this._modelManager.applyExplosion(factor);
    });

    this._uiManager.onHomeButtonClicked.add(() => {
      this._cameraManager.resetCamera();
    });

    window.addEventListener("resize", () => {
      this._engine.resize();
    });
  }

  /**
   * Initializes the application by loading the model and starting the render loop.
   */
  async _initialize() {
    // --- Set the explosion strategy ---
    // You can choose which strategy to use here.
    this._modelManager.setExplosionStrategy(new SpaceFillingStrategy());
    // Or, for a different effect, uncomment the line below:
    // this._modelManager.setExplosionStrategy(new SpaceFillingStrategy());

    const modelManager = await this._modelManager.load("Test2.glb");
    this._cameraManager.frameModel(modelManager.getRootMesh());
    
    console.log("✅ Camera framed and locked to model center.");
    
    this._engine.runRenderLoop(() => {
      this._scene.render();
    });
  }
}

// --- START THE APP ---
new App();
