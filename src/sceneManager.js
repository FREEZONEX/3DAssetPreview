import { Scene } from "@babylonjs/core/scene";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { CubeTexture } from "@babylonjs/core/Materials/Textures/cubeTexture";
import { PBRMaterial } from "@babylonjs/core/Materials/pbr/pbrMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import "@babylonjs/core/Materials/Textures/Loaders/envTextureLoader";

/**
 * Manages the creation and configuration of the main Babylon.js scene.
 */
export class SceneManager {
    /** @type {import("@babylonjs/core").Engine} */
    _engine;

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
    // createScene() {
    //     const scene = new Scene(this._engine);

    //     // Load the .env environment texture
    //     const envTexture = CubeTexture.CreateFromPrefilteredData("/environment.env", scene);
    //     scene.environmentTexture = envTexture;

    //     // Create a manual skybox
    //     scene.createDefaultSkybox(envTexture, true, 1000, 0.0);

    //     // Create the default environment, which includes the ground.
    //     scene.createDefaultEnvironment({
    //         createGround: true,
    //         groundSize: 10,
    //         skyboxSize: 100000,
    //         environmentTexture: envTexture,
    //         skyboxColor: new Color4(0.0, 0.0, 0.0, 1),
    //         groundColor: new Color4(0.2, 0.2, 0.2, 1),
    //     });




        
    //     return scene;
    // }


  /**
   * Creates the basic scene with an environment texture.
   */
    createScene() {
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

}
