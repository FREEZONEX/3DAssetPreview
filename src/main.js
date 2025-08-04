import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import "@babylonjs/loaders/glTF";
import { ModelManager } from "./modelManager.js";
import { UIManager } from "./uiManager.js";

/**
 * Main application class.
 * Orchestrates the Engine, Scene, ModelManager, and UIManager.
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

  constructor() {
    this._canvas = document.getElementById("renderCanvas");
    if (!this._canvas) {
      throw new Error("Canvas element with id 'renderCanvas' not found!");
    }

    this._engine = new Engine(this._canvas, true);
    this._scene = this._createScene();
    
    this._modelManager = new ModelManager(this._scene);
    this._uiManager = new UIManager();

    this._setupEventListeners();
    this._initialize();
  }

  /**
   * Creates the basic scene with a camera and a light.
   */
  _createScene() {
    const scene = new Scene(this._engine);

    const camera = new ArcRotateCamera("camera1", 0, 0, 0, new Vector3(0, 5, -10), scene);
    camera.setTarget(Vector3.Zero());
    camera.attachControl(this._canvas, true);

    const light = new HemisphericLight("light1", new Vector3(0, 1, 0), scene);
    light.intensity = 1;

    return scene;
  }

  /**
   * Sets up event listeners for UI interactions and window resizing.
   */
  _setupEventListeners() {
    // Listen for changes from the UI manager
    this._uiManager.onExplosionFactorChanged.add((factor) => {
      this._modelManager.applyExplosion(factor);
    });

    // Handle window resizing
    window.addEventListener("resize", () => {
      this._engine.resize();
    });
  }

  /**
   * Initializes the application by loading the model and starting the render loop.
   */
  async _initialize() {
    await this._modelManager.load("kawasakiRobot.glb", this._scene.activeCamera);
    
    this._engine.runRenderLoop(() => {
      this._scene.render();
    });
  }
}

// --- START THE APP ---
new App();
