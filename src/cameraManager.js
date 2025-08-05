import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";

/**
 * Manages the scene's camera, including its creation, configuration, and behavior.
 */
export class CameraManager {
    /** @type {import("@babylonjs/core").ArcRotateCamera} */
    camera;
    /** @type {import("@babylonjs/core").Vector3} */
    _lockedTarget = null;

    /**
     * @param {import("@babylonjs/core").Scene} scene
     * @param {HTMLCanvasElement} canvas
     */
    constructor(scene, canvas) {
        this.camera = this._createCamera(scene, canvas);
        this._configureCamera();
        this._setupCustomPanning(scene);
    }

    /**
     * Creates and configures the main ArcRotateCamera.
     * @param {import("@babylonjs/core").Scene} scene
     * @param {HTMLCanvasElement} canvas
     */
    _createCamera(scene, canvas) {
        const camera = new ArcRotateCamera("camera1", 0, 0, 0, new Vector3(0, 5, -10), scene);
        camera.setTarget(Vector3.Zero());
        camera.attachControl(canvas, true);
        return camera;
    }

    /**
     * Configures camera settings for a better user experience.
     */
    _configureCamera() {
        // Prevent zooming through the model's center
        this.camera.lowerRadiusLimit = 0.1;

        // Adjust input speeds for smoother interaction
        this.camera.inputs.attached.mousewheel.wheelPrecision = 10;
        this.camera.inputs.attached.pointers.panningSensibility = 1000;
        this.camera.inputs.attached.pointers.angularSensibilityX = 500;
        this.camera.inputs.attached.pointers.angularSensibilityY = 500;
        
        console.log("📷 CameraManager: Camera configured.");
    }

    /**
     * Sets up custom panning behavior that always looks at the target.
     * @param {import("@babylonjs/core").Scene} scene
     */
    _setupCustomPanning(scene) {
        // Use onBeforeRenderObservable to continuously enforce target locking during interactions
        scene.onBeforeRenderObservable.add(() => {
            if (this._lockedTarget) {
                // Force the camera to always look at the locked target
                this.camera.setTarget(this._lockedTarget);
            }
        });
        
        console.log("🔒 CameraManager: Custom panning behavior set up.");
    }

    /**
     * Adjusts the camera to focus on and frame the loaded model.
     * @param {import("@babylonjs/core").Vector3} modelCenter
     * @param {number} modelSize
     */
    frameModel(modelCenter, modelSize) {
        this.camera.setTarget(modelCenter);
        this.camera.radius = modelSize * 1.5;
        this._lockedTarget = modelCenter.clone();
    }

    /**
     * Locks the camera's rotation target to a specific point.
     * @param {import("@babylonjs/core").Vector3} targetPoint
     */
    lockTarget(targetPoint) {
        if (targetPoint) {
            this._lockedTarget = targetPoint.clone();
        }
    }

    /**
     * Temporarily unlocks the target (useful for special camera movements).
     */
    unlockTarget() {
        this._lockedTarget = null;
    }
}