import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import "@babylonjs/loaders/glTF";
import { ModelManager } from "./modelManager.js";
import { UIManager } from "./uiManager.js";
import { CameraManager } from "./cameraManager.js";
import { Vector3 } from "@babylonjs/core";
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
   * Creates the basic scene with a light. Camera is handled by CameraManager.
   */
  _createScene() {
    const scene = new Scene(this._engine);
    const light = new HemisphericLight("light1", new Vector3(0, 1, 0), scene);
    light.intensity = 1;
    return scene;
  }

  /**
   * Sets up event listeners for UI interactions and window resizing.
   */
  _setupEventListeners() {
    this._uiManager.onExplosionFactorChanged.add((factor) => {
      this._modelManager.applyExplosion(factor);
    });

    window.addEventListener("resize", () => {
      this._engine.resize();
    });
  }

  /**
   * Initializes the application by loading the model and starting the render loop.
   */
  async _initialize() {
    const modelInfo = await this._modelManager.load("kawasakiRobot.glb");
    this._cameraManager.frameModel(modelInfo.center, modelInfo.size);
    
    // The camera will now automatically maintain its focus on the model center
    // during all interactions (panning, rotating, zooming)
    console.log("✅ Camera locked to model center during all interactions");
    
    this._engine.runRenderLoop(() => {
      this._scene.render();
    });
  }
}

// --- START THE APP ---
new App();
