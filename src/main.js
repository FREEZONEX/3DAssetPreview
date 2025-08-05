import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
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
   * Creates the basic scene with lights. Camera is handled by CameraManager.
   */
  _createScene() {
    const scene = new Scene(this._engine);

    // Soft, global ambient light to prevent pure black shadows
    const hemiLight = new HemisphericLight("hemiLight", new Vector3(0, 1, 0), scene);
    hemiLight.intensity = 0.15;

    // 1. Key Light: The main light source, from the front-left.
    const keyLight = new DirectionalLight("keyLight", new Vector3(1, -1, -1).normalize(), scene);
    keyLight.intensity = 0.8;

    // 2. Fill Light: Softer light from the front-right to fill in shadows.
    const fillLight = new DirectionalLight("fillLight", new Vector3(-1, -0.5, -1).normalize(), scene);
    fillLight.intensity = 0.4; // Roughly half the intensity of the key light

    // 3. Back Light (Rim Light): From behind to separate the model from the background.
    const backLight = new DirectionalLight("backLight", new Vector3(-1, 1, 1).normalize(), scene);
    backLight.intensity = 0.6;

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
    const modelManager = await this._modelManager.load("kawasakiRobot.glb");
    this._cameraManager.frameModel(modelManager.getRootMesh());
    
    console.log("✅ Camera framed and locked to model center.");
    
    this._engine.runRenderLoop(() => {
      this._scene.render();
    });
  }
}

// --- START THE APP ---
new App();