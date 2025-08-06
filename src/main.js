import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { ModelManager } from "./modelManager.js";
import { UIManager } from "./uiManager.js";
import { CameraManager } from "./cameraManager.js";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { CubeTexture } from "@babylonjs/core/Materials/Textures/cubeTexture";
// Import the strategies
import { CenterExplosionStrategy } from "./strategies/CenterExplosionStrategy.js";
import { SpaceFillingStrategy } from "./strategies/SpaceFillingStrategy.js";

import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { FramingBehavior } from "@babylonjs/core/Behaviors/Cameras/framingBehavior";
// Import the loaders package to ensure all loaders are registered
import "@babylonjs/loaders";
import "@babylonjs/core";
import  "@babylonjs/core/Helpers/sceneHelpers"; 
import { PBRMaterial } from "@babylonjs/core/Materials/pbr/pbrMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { SSAO2RenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline";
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

    // Load the .env environment texture
    const envTexture = CubeTexture.CreateFromPrefilteredData("/environment.env", scene);

 
    //scene.createDefaultSkybox(envTexture, true, 1000, 0.0,true);
    scene.createDefaultEnvironment(
      {
        createGround: true,
        groundSize: 10,
        skyboxSize: 100000,
        environmentTexture: envTexture,
        skyboxColor: new Color4(0.0, 0.0, 0.0, 1), // Darker skybox color
        groundColor: new Color4(0.2, 0.2, 0.2, 1), // Darker ground color
      }
    );
    //scene.environmentTexture = envTexture;
    scene.clearColor = new Color4(0.1, 0.1, 0.1, 1); // Set a dark background color
    
    //scene.ambientColor = new Color3(0.2, 0.2, 0.2); // Set a dark ambient color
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

    
    // --- Setup Ambient Occlusion ---
    const assoRatio={
      ssaoRatio:0.5,
      blurRatio:0.5,
      ssaoSamples:32,
    }
    const ssao = new SSAO2RenderingPipeline(
      "ssao",
      this._scene,
      assoRatio
    );
    ssao.radius = 0.5; // Adjust the radius for better effect
    ssao.totalStrength = 1.5; // Adjust the strength of the SSAO
    ssao.expensiveBlur = true; // Enable expensive blur for better quality

    this._scene.postProcessRenderPipelineManager.attachCamerasToRenderPipeline("ssao", this._cameraManager.camera);

    // --- Configure meshes for AO and ground fade effect ---
    const ground = this._scene.getMeshByName("BackgroundPlane");
    const robotMeshes = modelManager._modelData.meshData.map(data => data.mesh);

    if (ground) {
        // The default ground material is incompatible with AO. Swap it for a PBR material.
        const groundPbrMaterial = new PBRMaterial("groundPbr", this._scene);
        groundPbrMaterial.albedoColor = new Color4(0.2, 0.2, 0.2, 1);
        groundPbrMaterial.metallic = 0.2;
        groundPbrMaterial.roughness = 0.8;

        // Create a dynamic texture for the opacity gradient
        const textureResolution = 512;
        const dynamicTexture = new DynamicTexture("dynamic texture", textureResolution, this._scene, true);
        const textureContext = dynamicTexture.getContext();

        // Draw the radial gradient
        const centerX = textureResolution / 2;
        const centerY = textureResolution / 2;
        const radius = textureResolution / 2;
        const gradient = textureContext.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
        gradient.addColorStop(0, "white");
        gradient.addColorStop(1, "black");

        textureContext.fillStyle = gradient;
        textureContext.fillRect(0, 0, textureResolution, textureResolution);
        dynamicTexture.update();

        // Apply the opacity texture
        groundPbrMaterial.opacityTexture = dynamicTexture;
        groundPbrMaterial.opacityTexture.getAlphaFromRGB = true; // Use RGB values for alpha

        ground.material = groundPbrMaterial;

        ssao.includeMeshes = [ground, ...robotMeshes];
    } else {
        ssao.includeMeshes = robotMeshes;
    }

    console.log("✅ Camera framed and locked to model center.");
    
    this._engine.runRenderLoop(() => {
      this._scene.render();
    });
  }
}

// --- START THE APP ---
new App();
