import { Scene } from "@babylonjs/core/scene";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
// Ensure shadow generator scene component is registered (side-effect import)
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import { EnvironmentHelper } from "@babylonjs/core/Helpers/environmentHelper";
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
    // Enable pre-pass so SSAO2 gets high quality normals/depth for flat ground contact
    scene.enablePrePass = true;
    this._scene = scene; // Store scene reference for use in other methods

    // Load the .env environment texture
    const envTexture = CubeTexture.CreateFromPrefilteredData("/environment.env", scene);

 
    //scene.createDefaultSkybox(envTexture, true, 1000, 0.0,true);
        scene.createDefaultEnvironment(
            {
                createGround: true,
                groundSize: 5,
                skyboxSize: 1000,
                environmentTexture: envTexture,
                // Lighten both skybox and ground while remaining neutral gray.
                // Skybox slightly darker than ground to preserve subtle horizon contrast.
               skyboxColor: new Color3(0.85, 0.85, 0.85),   // 深蓝天空
                 groundColor: new Color3(1, 1, 1)   // 略浅/中性
            }
        );
    //scene.environmentTexture = envTexture;
    // Clear color sits between skybox top and ground value for smooth fade
    //scene.clearColor = "#dfdfdf";

    //scene.ambientColor = new Color3(0.2, 0.2, 0.2); // Set a dark ambient color
    // Add a soft top directional light for contact shadows
    // Front upper left 45° light: direction (1,-1,1) means light comes FROM (-1,+1,-1) toward origin
    const dirLight = new DirectionalLight("topDirLight", new Vector3(1, -1, 1).normalize(), scene);
    dirLight.intensity = 10;
    // Place the light consistently with its direction (front-left-above). Position affects shadow frustum.
    dirLight.position = new Vector3(0, 10, -2);
    dirLight.setDirectionToTarget(Vector3.Zero());
    dirLight.shadowMinZ = 1;
    dirLight.shadowMaxZ = 30;

    // Shadow generator (use exponential blur for softness)
    const shadowGen = new ShadowGenerator(2048, dirLight, true);
    shadowGen.useExponentialShadowMap = true;
    shadowGen.transparencyShadow = true;
    shadowGen.filteringQuality = ShadowGenerator.QUALITY_HIGH;
    shadowGen.bias = 0.0005; // reduce peter-panning
    shadowGen.normalBias = 0.02; // reduce acne on flat surfaces

    // Store for later mesh registration
    scene._contactShadowGenerator = shadowGen;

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
        // Tune for stronger contact shadow at ground without over-darkening cavities
        ssao.radius = 0.3;          // smaller radius tightens contact area
        
        ssao.expensiveBlur = true;  // high quality blur
        ssao.fallOff = 0.1;      // gentle falloff so near-contact darkens
        ssao.area = 0.0075;         // smaller sampling area for crisp base
        ssao.ssaoRatio = 0.5; // 仅测试
        
        ssao.totalStrength = 0.85;
        //ssao.expensiveBlur = true;
        this._scene.postProcessRenderPipelineManager.attachCamerasToRenderPipeline("ssao", camera);

        const ground = this._scene.getMeshByName("BackgroundPlane") 
             || this._scene.getMeshByName("ground");

        // Explicitly include ground + robot meshes so AO is computed against ground plane
        if (ground) {
            const include = [ground, ...robotMeshes];
            ssao.includeMeshes = include;
        } else if (robotMeshes.length) {
            ssao.includeMeshes = robotMeshes;
        }



        if (ground) {
          ssao.includeMeshes = [ground, ...robotMeshes];
        } else {
          // fallback: let all meshes contribute
          if (ssao.includeMeshes) delete ssao.includeMeshes;
        }

        // if (ground) { // (old custom ground material code retained below commented)
        //     const groundPbrMaterial = new PBRMaterial("groundPbr", this._scene);
        //     // Lighten ground material base so the robot contrasts better
        //     groundPbrMaterial.albedoColor = new Color4(0.38, 0.38, 0.38, 1);
        //     groundPbrMaterial.metallic = 0.2;
        //     groundPbrMaterial.roughness = 0.8;

        //     const textureResolution = 512;
        //     const dynamicTexture = new DynamicTexture("dynamic texture", textureResolution, this._scene, true);
        //     const textureContext = dynamicTexture.getContext();

        //     const centerX = textureResolution / 2;
        //     const centerY = textureResolution / 2;
        //     const radius = textureResolution / 2;
        //     const gradient = textureContext.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
        //     // Softer gradient: center very light gray, edges mid gray (avoid pure white/black)
        //     gradient.addColorStop(0, "#303030ff");
        //     gradient.addColorStop(1, "#000000ff");

        //     textureContext.fillStyle = gradient;
        //     textureContext.fillRect(0, 0, textureResolution, textureResolution);
        //     dynamicTexture.update();

        //     groundPbrMaterial.opacityTexture = dynamicTexture;
        //     groundPbrMaterial.opacityTexture.getAlphaFromRGB = true;

        //     ground.material = groundPbrMaterial;

        //     ssao.includeMeshes = [ground, ...robotMeshes];
        // } else {
        //     ssao.includeMeshes = robotMeshes;
        // }

        console.log("✅ Post-processing setup completed");

        // Register robot meshes to cast shadows after they are available
        const shadowGen = this._scene._contactShadowGenerator;
        if (shadowGen) {
            robotMeshes.forEach(m => shadowGen.addShadowCaster(m, true));
            const ground = this._scene.getMeshByName("BackgroundPlane") || this._scene.getMeshByName("ground");
            if (ground) ground.receiveShadows = true;
        }
    }
}
