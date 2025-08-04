import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader";
//import { AxisViewer } from "@babylonjs/core/Debug/axisViewer.js";
import "@babylonjs/loaders/glTF";


import "@babylonjs/core/Meshes/meshBuilder";

class App {
  /** @type {HTMLCanvasElement} */
  _canvas;
  /** @type {import("@babylonjs/core").Engine} */
  _engine;
  /** @type {import("@babylonjs/core").Scene} */
  _scene;

  constructor() {
    // Get the canvas element from the DOM
    this._canvas = document.getElementById("renderCanvas");
        console.log("📋 Canvas element:", this._canvas);
    console.log("📏 Canvas dimensions:", this._canvas?.width, "x", this._canvas?.height);
    // Check if canvas element exists
    if (!this._canvas) {
      console.error("❌ Canvas element not found!");
      throw new Error("Canvas element with id 'renderCanvas' not found!");
    }

    // Create the Babylon.js engine
    this._engine = new Engine(this._canvas, true);

    // Create a new scene
    this._scene = this.createScene();

    // The main render loop
    this._engine.runRenderLoop(() => {
      this._scene.render();
    });

    // Handle window resizing with proper error handling
    window.addEventListener("resize", () => {
      try {
        this._engine.resize();
      } catch (error) {
        console.error("Error during engine resize:", error);
      }
    });
  }

  /**
   * Creates the basic scene components.
   * @returns {import("@babylonjs/core").Scene}
   */
  createScene() {
    const scene = new Scene(this._engine);

    // Create a camera
    const camera = new ArcRotateCamera("camera1", 0, 0, 0, new Vector3(0, 5, -10), scene);
    camera.setTarget(Vector3.Zero());
    camera.attachControl(this._canvas, true);

    // Reverse the vertical rotation direction
    //camera.inputs.attached.pointers.angularSensibilityY = -camera.inputs.attached.pointers.angularSensibilityY;

    // Create a light
    const light = new HemisphericLight("light1", new Vector3(0, 1, 0), scene);
    light.intensity = 1;

    const material = new StandardMaterial("material1", scene);
    material.diffuseColor = new Color3(1, 0, 0); // Red color
    material.specularColor = new Color3(0, 1, 0); // Green specular
    material.emissiveColor = new Color3(0, 0, 1); // Blue emissive

    // Load a 3D model from public directory
    this.loadModel(scene, "kawasakiRobot.glb", camera);

    // Add an axis viewer
    //const axisViewer = new AxisViewer(scene);
    return scene;
  }

  /**
   * Load a 3D model from a given path.
   * @param {import("@babylonjs/core").Scene} scene 
   * @param {string} modelPath 
   * @param {import("@babylonjs/core").ArcRotateCamera} camera
   */
  async loadModel(scene, modelPath, camera) {
    const result = await SceneLoader.ImportMeshAsync(null, "/", modelPath, scene);

    // Get the bounding box of the loaded meshes
    const meshes = result.meshes;
    if (meshes.length > 0) {
        let min = meshes[0].getBoundingInfo().boundingBox.minimumWorld;
        let max = meshes[0].getBoundingInfo().boundingBox.maximumWorld;

        for (let i = 1; i < meshes.length; i++) {
            const meshMin = meshes[i].getBoundingInfo().boundingBox.minimumWorld;
            const meshMax = meshes[i].getBoundingInfo().boundingBox.maximumWorld;

            min = Vector3.Minimize(min, meshMin);
            max = Vector3.Maximize(max, meshMax);
        }

        const center = Vector3.Center(min, max);
        camera.setTarget(center);

        // Adjust camera radius to fit the model
        const distance = Vector3.Distance(min, max);
        camera.radius = distance * 1.5; // Adjust the multiplier as needed
    }
  }
}

// --- START THE APP ---
new App();