import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { FramingBehavior } from "@babylonjs/core/Behaviors/Cameras/framingBehavior";

/**
 * Manages the scene's camera, including its creation, configuration, and behavior.
 */
export class CameraManager {
    /** @type {import("@babylonjs/core").ArcRotateCamera} */
    camera;
    /** @type {import("@babylonjs/core").AbstractMesh} */
    _rootMesh;

    /**
     * @param {import("@babylonjs/core").Scene} scene
     * @param {HTMLCanvasElement} canvas
     */
    constructor(scene, canvas) {
        this.camera = this._createCamera(scene, canvas);
        this._configureCamera();
    }

    /**
     * Creates and configures the main ArcRotateCamera.
     * @param {import("@babylonjs/core").Scene} scene
     * @param {HTMLCanvasElement} canvas
     */
    _createCamera(scene, canvas) {
        const camera = new ArcRotateCamera("camera1", -Math.PI / 2, Math.PI / 2.5, 10, Vector3.Zero(), scene);
        camera.attachControl(canvas, true);
        return camera;
    }

    /**
     * Configures camera settings for a better user experience.
     */
    _configureCamera() {
        // Set clipping planes
        this.camera.minZ = 0.1;
        this.camera.maxZ = 1000;

        // Enable inertia for smoother panning and rotation
        this.camera.inertia = 0.5;
        this.camera.panningInertia = 0.5;

        // Configure zooming behavior
        this.camera.inputs.attached.mousewheel.wheelDeltaPercentage = 0.01;
        this.camera.lowerRadiusLimit = 1;

        // Adjust sensitivity
        this.camera.panningSensibility = 500; // Lower is more sensitive
        this.camera.angularSensibilityX = 1000; // Lower is more sensitive
        this.camera.angularSensibilityY = 1000; // Lower is more sensitive

        console.log("📷 CameraManager: Camera configured with improved controls.");
    }

    /**
     * Adjusts the camera to focus on and frame the loaded model.
     * @param {import("@babylonjs/core").AbstractMesh} rootMesh
     */
    frameModel(rootMesh) {
        this._rootMesh = rootMesh;
        // Use FramingBehavior to automatically frame the model
        this.camera.useFramingBehavior = true;
        const framingBehavior = this.camera.getBehaviorByName("Framing");
        if (framingBehavior) {
            framingBehavior.framingTime = 1000; // Animation time in ms
            framingBehavior.elevationReturnTime = -1; // Do not return to original elevation
            framingBehavior.zoomOnBoundingInfo(this._rootMesh.getHierarchyBoundingVectors().min, this._rootMesh.getHierarchyBoundingVectors().max);
        }
        
        // Set the camera target to the model's center for rotation
        this.camera.setTarget(this._rootMesh.getAbsolutePosition());
    }

    /**
     * Resets the camera to the initial framed position.
     */
    resetCamera() {
        if (this._rootMesh) {
            this.frameModel(this._rootMesh);
        }
    }
}
