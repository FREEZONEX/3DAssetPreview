import { Scene } from "@babylonjs/core/scene";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { CubeTexture } from "@babylonjs/core/Materials/Textures/cubeTexture";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { SSAO2RenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline";
import "@babylonjs/core/Materials/Textures/Loaders/envTextureLoader";

/**
 * Manages the creation and configuration of the main Babylon.js scene.
 */
export class SceneManager {
    /** @type {import("@babylonjs/core").Engine} */
    _engine;
    /** @type {import("@babylonjs/core").Scene} */
    _scene;

    /**
     * @param {import("@babylonjs/core").Engine} engine 
     */
    constructor(engine) {
        this._engine = engine;
    }

    /**
     * Creates and configures the main scene.
     * @returns {import("@babylonjs/core").Scene}
     */
  
    createScene() {
    const scene = new Scene(this._engine);
    this._scene = scene; // Store scene reference for use in other methods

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
     * Sets up post-processing effects for the scene.
     * @param {import("@babylonjs/core").Camera} camera 
     * @param {Array} robotMeshes 
     */
    setupPostProcessing(camera, robotMeshes = []) {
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

        this._scene.postProcessRenderPipelineManager.attachCamerasToRenderPipeline("ssao", camera);

        const ground = this._scene.getMeshByName("BackgroundPlane");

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

        console.log("✅ Post-processing setup completed");
    }
}
