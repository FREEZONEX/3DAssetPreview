import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { CubeTexture } from "@babylonjs/core/Materials/Textures/cubeTexture";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { ModelManager } from "./modelManager.js";
import { UIManager } from "./uiManager.js";
import { CameraManager } from "./cameraManager.js";

// Import the loaders package to ensure all loaders are registered
import "@babylonjs/loaders";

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
   * Creates the basic scene with lights and an environment texture.
   */
  _createScene() {
    const scene = new Scene(this._engine);

    const hdrTexture = CubeTexture.CreateFromPrefilteredData("/studio_environment.hdr", scene);
    console.log(`🌅 ${hdrTexture==null} HDR environment texture loaded successfully.`);
    scene.environmentTexture = hdrTexture;
    // This is the standard method for loading an HDR environment texture.
    //const hdrTexture = new CubeTexture("/studio_environment.hdr", scene);
    //scene.createDefaultSkybox(hdrTexture, true, 1000, 0.5);

    // Reduce the intensity of the hemispheric light as the HDR provides ambient light
    const hemiLight = new HemisphericLight("hemiLight", new Vector3(0, 1, 0), scene);
    hemiLight.intensity = 0.1;

    // Main directional light
    const dirLight = new DirectionalLight("dirLight", new Vector3(1, -1, -1).normalize(), scene);
    dirLight.intensity = 0.8;

    // Fill light
    const fillLight = new DirectionalLight("fillLight", new Vector3(-1, -0.5, -1).normalize(), scene);
    fillLight.intensity = 0.4;

    // Back light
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
