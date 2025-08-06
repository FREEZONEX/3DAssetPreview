import { Engine } from "@babylonjs/core/Engines/engine";
import { SceneManager } from "./sceneManager.js";
import { ModelManager } from "./modelManager.js";
import { UIManager } from "./uiManager.js";
import { CameraManager } from "./cameraManager.js";
import { SpaceFillingStrategy } from "./strategies/SpaceFillingStrategy.js";
import { SSAO2RenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline";
import { PBRMaterial } from "@babylonjs/core/Materials/pbr/pbrMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color4 } from "@babylonjs/core/Maths/math.color";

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

  constructor() {
    this._canvas = document.getElementById("renderCanvas");
    if (!this._canvas) {
      throw new Error("Canvas element with id 'renderCanvas' not found!");
    }

    this._engine = new Engine(this._canvas, true);
    
    // Create managers
    const sceneManager = new SceneManager(this._engine);
    this._scene = sceneManager.createScene();
    this._cameraManager = new CameraManager(this._scene, this._canvas);
    this._modelManager = new ModelManager(this._scene);
    this._uiManager = new UIManager();

    this._setupEventListeners();
    this._initialize();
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
    this._modelManager.setExplosionStrategy(new SpaceFillingStrategy());

    const modelManager = await this._modelManager.load("Test2.glb");
    this._cameraManager.frameModel(modelManager.getRootMesh());

    // --- Setup Ambient Occlusion and Ground Material ---
    this._setupPostProcessing();

    console.log("✅ Application initialized.");
    
    this._engine.runRenderLoop(() => {
      this._scene.render();
    });
  }

  _setupPostProcessing() {
    const ssao = new SSAO2RenderingPipeline(
      "ssao",
      this._scene,
      {
        ssaoRatio: 0.5,
        blurRatio: 0.5,
        ssaoSamples: 32,
      }
    );
    ssao.radius = 0.5;
    ssao.totalStrength = 1.5;
    ssao.expensiveBlur = true;

    this._scene.postProcessRenderPipelineManager.attachCamerasToRenderPipeline("ssao", this._cameraManager.camera);

    const ground = this._scene.getMeshByName("BackgroundPlane");
    const robotMeshes = this._modelManager._modelData.meshData.map(data => data.mesh);

    if (ground) {
        const groundPbrMaterial = new PBRMaterial("groundPbr", this._scene);
        groundPbrMaterial.albedoColor = new Color4(0.2, 0.2, 0.2, 1);
        groundPbrMaterial.metallic = 0.2;
        groundPbrMaterial.roughness = 0.8;

        const textureResolution = 512;
        const dynamicTexture = new DynamicTexture("dynamic texture", textureResolution, this._scene, true);
        const textureContext = dynamicTexture.getContext();

        const centerX = textureResolution / 2;
        const centerY = textureResolution / 2;
        const radius = textureResolution / 2;
        const gradient = textureContext.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
        gradient.addColorStop(0, "white");
        gradient.addColorStop(1, "black");

        textureContext.fillStyle = gradient;
        textureContext.fillRect(0, 0, textureResolution, textureResolution);
        dynamicTexture.update();

        groundPbrMaterial.opacityTexture = dynamicTexture;
        groundPbrMaterial.opacityTexture.getAlphaFromRGB = true;

        ground.material = groundPbrMaterial;

        ssao.includeMeshes = [ground, ...robotMeshes];
    } else {
        ssao.includeMeshes = robotMeshes;
    }
  }
}

// --- START THE APP ---
new App();
