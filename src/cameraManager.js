import { Animation } from "@babylonjs/core/Animations/animation";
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
    /** @type {import("@babylonjs/core").Vector3} */
    _initialTarget = null;
    /** @type {number} */
    _initialAlpha = 0;
    /** @type {number} */
    _initialBeta = 0;
    /** @type {number} */
    _initialRadius = 0;
    _unifiedControlsEnabled = true;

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

        if (this._unifiedControlsEnabled) {
            this._applyUnifiedControlScaling();
        }
    }

    /**
     * Apply unified interaction scaling so rotate/pan feel consistent across devices.
     */
    _applyUnifiedControlScaling() {
        const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
        // Base factors: lower values = more sensitive for ArcRotateCamera
        // Choose a baseline delta based on approximate FOV and desired degrees per typical gesture.
        const baseAngular = 900; // desktop baseline
        const basePanning = 700; // desktop baseline
        if (isTouch) {
            // Touch tends to produce smaller deltas per frame; reduce sensibility values to increase responsiveness
            this.camera.angularSensibilityX = baseAngular * 0.5;
            this.camera.angularSensibilityY = baseAngular * 0.5;
            this.camera.panningSensibility = basePanning * 0.6;
        } else {
            this.camera.angularSensibilityX = baseAngular;
            this.camera.angularSensibilityY = baseAngular;
            this.camera.panningSensibility = basePanning;
        }
        // Normalize wheel zoom speed (percentage already low); could tweak here if needed
        // Provide hook for dynamic scaling with viewport size
        this._lastAppliedMode = isTouch ? 'touch' : 'mouse';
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
            const framingTime = 800;
            framingBehavior.framingTime = framingTime;
            framingBehavior.elevationReturnTime = -1; // Do not return to original elevation
            framingBehavior.zoomOnBoundingInfo(this._rootMesh.getHierarchyBoundingVectors().min, this._rootMesh.getHierarchyBoundingVectors().max);

            // After the framing animation completes, record the camera's pose
            setTimeout(() => {
                this.recordInitialPose();
            }, framingTime + 100); // A small buffer ensures animation is finished
        }
        
        // Set the camera target to the model's center for rotation
        this.camera.setTarget(this._rootMesh.getAbsolutePosition());
    }

    /**
     * Records the camera's current orientation and position as the initial state.
     */
    recordInitialPose() {
        this._initialTarget = this.camera.target.clone();
        this._initialAlpha = this.camera.alpha;
        this._initialBeta = this.camera.beta;
        this._initialRadius = this.camera.radius;
        console.log("📷 CameraManager: Initial camera pose recorded.", {
            target: this._initialTarget,
            alpha: this._initialAlpha,
            beta: this._initialBeta,
            radius: this._initialRadius
        });
    }

    /**
     * Resets the camera to the initial framed position.
     */
    resetCamera() {
        if (!this._initialTarget) {
            console.warn("Cannot reset camera, initial pose not recorded yet.");
            if (this._rootMesh) {
                this.frameModel(this._rootMesh); // Fallback to framing if no pose is saved
            }
            return;
        }

        const scene = this.camera.getScene();
        const frameRate = 30;
        const animationTime = 0.8; // seconds

        // Create animations for target, alpha, beta, and radius
        const targetAnim = new Animation("resetTarget", "target", frameRate, Animation.ANIMATIONTYPE_VECTOR3, Animation.ANIMATIONLOOPMODE_CONSTANT);
        const alphaAnim = new Animation("resetAlpha", "alpha", frameRate, Animation.ANIMATIONTYPE_FLOAT, Animation.ANIMATIONLOOPMODE_CONSTANT);
        const betaAnim = new Animation("resetBeta", "beta", frameRate, Animation.ANIMATIONTYPE_FLOAT, Animation.ANIMATIONLOOPMODE_CONSTANT);
        const radiusAnim = new Animation("resetRadius", "radius", frameRate, Animation.ANIMATIONTYPE_FLOAT, Animation.ANIMATIONLOOPMODE_CONSTANT);

        // Set animation keys
        const keysTarget = [{ frame: 0, value: this.camera.target }, { frame: frameRate * animationTime, value: this._initialTarget }];
        const keysAlpha = [{ frame: 0, value: this.camera.alpha }, { frame: frameRate * animationTime, value: this._initialAlpha }];
        const keysBeta = [{ frame: 0, value: this.camera.beta }, { frame: frameRate * animationTime, value: this._initialBeta }];
        const keysRadius = [{ frame: 0, value: this.camera.radius }, { frame: frameRate * animationTime, value: this._initialRadius }];

        targetAnim.setKeys(keysTarget);
        alphaAnim.setKeys(keysAlpha);
        betaAnim.setKeys(keysBeta);
        radiusAnim.setKeys(keysRadius);

        // Run the animations
        scene.beginDirectAnimation(this.camera, [targetAnim, alphaAnim, betaAnim, radiusAnim], 0, frameRate * animationTime, false);
    }
}
