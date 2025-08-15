import { Animation } from "@babylonjs/core/Animations/animation";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Vector3, Quaternion } from "@babylonjs/core/Maths/math.vector";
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
    // Runtime flags
    _inputsDisabled = false; // suppress custom gesture handlers during programmatic animations
    _activeResetAnim = null; // track current reset animation
    _poseCaptureTimer = null; // timeout id for deferred initial pose capture
    _poseCaptureVersion = 0;  // increments to invalidate stale timers
    _deviceOrientationEnabled = false;
    _deviceOrientationHandler = null;
    _deviceOrientationBaseDev = null;   // {alpha, beta, gamma} from first event after enabling
    _deviceOrientationBaseCam = null;   // {alpha, beta} camera pose when enabling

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

        // Disable built-in combination; we will install custom Mode A (distinct pan vs pinch)
        this.setMultiTouchMode('disabled');
        this._enableModeAInteraction();
    }

    /**
     * Enable/disable device orientation control for the camera.
     * On iOS 13+ requires a user gesture and permission.
     */
    async setDeviceOrientationEnabled(enabled) {
        if (enabled) {
            // Require secure origin for sensors (HTTPS or localhost)
            const isSecure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
            if (!isSecure) {
                console.warn(`Device sensors require HTTPS or localhost. Current origin: ${location.origin}`);
                return false;
            }

            // Request permission on iOS if needed (only orientation is required for our handler)
            try {
                const anyWindow = window; // type relax
                if (typeof anyWindow.DeviceOrientationEvent?.requestPermission === 'function') {
                    const res = await anyWindow.DeviceOrientationEvent.requestPermission();
                    if (res !== 'granted') {
                        console.warn('Device orientation permission not granted');
                        return false;
                    }
                }
                // DeviceMotion permission is optional for our use; don't gate on it
                if (typeof anyWindow.DeviceMotionEvent?.requestPermission === 'function') {
                    try {
                        await anyWindow.DeviceMotionEvent.requestPermission();
                    } catch {
                        // ignore; we don't rely on devicemotion
                    }
                }
            } catch (e) {
                console.warn('Permission request for device sensors failed or not required', e);
            }

            if (this._deviceOrientationEnabled) return true;

            // Detach manual controls to avoid conflicts while using sensors (optional: keep panning via touch)
            const canvas = this.camera.getScene().getEngine().getRenderingCanvas();
            if (canvas) this.camera.detachControl(canvas);
            this._inputsDisabled = true;

            // Baselines: capture camera at enable time; device baseline on first event
            this._deviceOrientationBaseCam = { alpha: this.camera.alpha, beta: this.camera.beta };
            this._deviceOrientationBaseDev = null;

            let lastAlpha = this.camera.alpha;
            let lastBeta = this.camera.beta;
            const smoothing = 0.12; // 0..1
            const toRad = Math.PI / 180;

            // Use Babylon's Quaternion helpers instead of local implementations
            const qFromEulerDevice = (alphaDeg, betaDeg, gammaDeg, orientDeg) => {
                // Per spec: intrinsic Z-X'-Y'' rotations; then correct for screen orientation by -orient around Z
                const z = (alphaDeg || 0) * toRad;
                const x = (betaDeg || 0) * toRad;
                const y = (gammaDeg || 0) * toRad;
                const o = (orientDeg || 0) * toRad;

                // Build quaternions for each intrinsic rotation using Babylon Quaternion helpers
                const qZ = Quaternion.RotationAxis(new Vector3(0, 0, 1), z);
                const qX = Quaternion.RotationAxis(new Vector3(1, 0, 0), x);
                const qY = Quaternion.RotationAxis(new Vector3(0, 1, 0), y);

                // q = Rz(z) * Rx(x) * Ry(y)
                let q = Quaternion.Multiply(Quaternion.Multiply(qZ, qX), qY);

                // Apply screen orientation correction (rotate frame by -o around Z)
                const qO = Quaternion.RotationAxis(new Vector3(0, 0, 1), -o);
                q = Quaternion.Multiply(qO, q);
                return q;
            };

            const rotateVec = (q, v) => {
                // Rotate vector v (Vector3) by quaternion q using q * [v,0] * conj(q)
                const vecQuat = new Quaternion(v[0], v[1], v[2], 0);
                const qConj = new Quaternion(-q.x, -q.y, -q.z, q.w);
                const t0 = Quaternion.Multiply(q, vecQuat);
                const t1 = Quaternion.Multiply(t0, qConj);
                return [t1.x, t1.y, t1.z];
            };

            const getScreenOrientDeg = () => {
                // Try Screen Orientation API; fallback to window.orientation
                const so = window.screen && window.screen.orientation && typeof window.screen.orientation.angle === 'number'
                    ? window.screen.orientation.angle
                    : (typeof window.orientation === 'number' ? window.orientation : 0);
                return so || 0;
            };

            this._deviceOrientationHandler = (ev) => {
                const { alpha, beta, gamma } = ev;
                if (beta == null || gamma == null) return;

                const orientDeg = getScreenOrientDeg();

                // First valid reading: set device baseline quaternion
                if (!this._deviceOrientationBaseDev) {
                    this._deviceOrientationBaseDev = {
                        q: qFromEulerDevice(alpha, beta, gamma, orientDeg)
                    };
                    // Reset smoothing start to current cam pose
                    lastAlpha = this.camera.alpha;
                    lastBeta = this.camera.beta;
                    return;
                }

                const baseCam = this._deviceOrientationBaseCam || { alpha: this.camera.alpha, beta: this.camera.beta };
                const qBase = this._deviceOrientationBaseDev.q;
                const qNow = qFromEulerDevice(alpha, beta, gamma, orientDeg);

                // Relative orientation: qRel = qBase^-1 * qNow = conj(qBase) * qNow (unit quats)
                // Use Babylon Quaternion: conj(qBase) is (-x,-y,-z,w)
                const qRel = Quaternion.Multiply(new Quaternion(-qBase.x, -qBase.y, -qBase.z, qBase.w), qNow);

                // Use forward vector to derive yaw/pitch robustly
                // Forward in base frame: apply qRel to -Z
                const f = rotateVec(qRel, [0, 0, -1]);

                // Pitch: angle up/down from horizontal plane
                const pitch = Math.atan2(f[1], Math.hypot(f[0], f[2])); // [-pi/2, pi/2]
                // Yaw: azimuth around Y, from -Z towards +X
                const yaw = Math.atan2(f[0], -f[2]);                  // [-pi, pi]

                // Suppress horizontal motion near vertical (projection small)
                const yawScale = Math.max(0, Math.cos(Math.min(Math.abs(pitch), Math.PI / 2)));

                const targetAlpha = baseCam.alpha + (-yaw * yawScale);  // invert to feel natural
                const targetBeta = baseCam.beta + (-pitch);

                // Clamp beta to avoid flipping
                const clampedBeta = Math.max(0.1, Math.min(Math.PI - 0.1, targetBeta));

                // Smooth
                const adaptive = smoothing * (0.5 + 0.5 * yawScale);
                lastAlpha += (targetAlpha - lastAlpha) * adaptive;
                lastBeta += (clampedBeta - lastBeta) * adaptive;

                this.camera.alpha = lastAlpha;
                this.camera.beta = lastBeta;
            };

            window.addEventListener('deviceorientation', this._deviceOrientationHandler, true);
            this._deviceOrientationEnabled = true;
            console.log('📱 Device orientation control enabled (relative, quaternion mapping)');
            return true;
        } else {
            if (!this._deviceOrientationEnabled) return false;
            window.removeEventListener('deviceorientation', this._deviceOrientationHandler, true);
            this._deviceOrientationHandler = null;
            this._deviceOrientationEnabled = false;
            this._deviceOrientationBaseDev = null;
            this._deviceOrientationBaseCam = null;
            // Re-enable inputs/controls
            const canvas = this.camera.getScene().getEngine().getRenderingCanvas();
            if (canvas) this.camera.attachControl(canvas, true);
            this._inputsDisabled = false;
            console.log('📱 Device orientation control disabled');
            return false;
        }
    }

    /**
     * Configure built-in ArcRotateCamera multi-touch behavior.
     * modes:
     *  - 'default': Babylon default (often pinch zoom + optional pan)
     *  - 'separate': Two-finger pan only (no pinch zoom)
     *  - 'pinch': Pinch zoom only (no two-finger pan)
     *  - 'both': Enable simultaneous pan+zoom (multiTouchPanAndZoom)
     */
    setMultiTouchMode(mode) {
        this._currentMultiTouchMode = mode;
        const pointers = this.camera.inputs.attached.pointers;
        if (!pointers) return;
        switch (mode) {
            case 'separate':
                pointers.multiTouchPanAndZoom = false; // disable combined gesture
                pointers.multiTouchPanning = true;     // allow two-finger panning
                pointers.multiTouchPanBehavior = 0;    // 0 = PAN
                break;
            case 'pinch':
                pointers.multiTouchPanAndZoom = false;
                pointers.multiTouchPanning = false;    // ignore pan, allow pinch zoom only
                break;
            case 'both':
                pointers.multiTouchPanAndZoom = true;  // built-in combined
                // other flags ignored in this mode
                break;
            case 'disabled':
                pointers.multiTouchPanAndZoom = false;
                pointers.multiTouchPanning = false;
                break;
            default: // 'default'
                pointers.multiTouchPanAndZoom = false;
                pointers.multiTouchPanning = false; // fallback to pinch zoom only
        }
        console.log("📷 Multi-touch mode set:", mode);
    }

    /**
     * Mode A: Distinct two-finger pan vs pinch zoom.
     * - Gesture starts: decide classification once threshold crossed.
     * - If average movement dominates and distance change small => PAN.
     * - If distance change exceeds threshold first => ZOOM.
     */
    _enableModeAInteraction() {
        const engine = this.camera.getScene().getEngine();
        const canvas = engine.getRenderingCanvas();
        if (!canvas) return;
        const pointers = this.camera.inputs.attached.pointers;
        if (pointers) {
            // Make sure built-ins won't interfere
            pointers.multiTouchPanAndZoom = false;
            pointers.multiTouchPanning = false;
        }

        let active = false;
        let gestureType = null; // 'pan' | 'zoom'
        let startDistance = 0;
        let startMidX = 0;
        let startMidY = 0;
        let lastMidX = 0;
        let lastMidY = 0;
        let lastDistance = 0;

        const PAN_THRESHOLD = 10;      // px movement of midpoint to consider pan
        const ZOOM_THRESHOLD = 20;     // px distance delta to consider zoom
        const PAN_SCALE = 0.001;      // reduced panning speed (was 0.005)
        const ZOOM_SCALE = 0.001;      // tune zoom speed (radius factor)

        const pointersInput = this.camera.inputs.attached.pointers;

        pointersInput.pinchDeltaPercentage = 0.0025;

        const getDistance = (t1, t2) => {
            const dx = t1.clientX - t2.clientX;
            const dy = t1.clientY - t2.clientY;
            return Math.hypot(dx, dy);
        };
        const getMid = (t1, t2) => ({ x: (t1.clientX + t2.clientX) / 2, y: (t1.clientY + t2.clientY) / 2 });

        const onStart = e => {
            if (this._inputsDisabled) return; // ignore while programmatic animation runs
            if (e.touches.length === 2) {
                active = true;
                gestureType = null;
                const [t1, t2] = [e.touches[0], e.touches[1]];
                startDistance = lastDistance = getDistance(t1, t2);
                const mid = getMid(t1, t2);
                startMidX = lastMidX = mid.x;
                startMidY = lastMidY = mid.y;
            }
        };
        const onMove = e => {
            if (this._inputsDisabled) return; // ignore while programmatic animation runs
            if (!active || e.touches.length !== 2) return;
            const [t1, t2] = [e.touches[0], e.touches[1]];
            const dist = getDistance(t1, t2);
            const mid = getMid(t1, t2);
            const midDx = mid.x - lastMidX;
            const midDy = mid.y - lastMidY;
            const totalMidDx = mid.x - startMidX;
            const totalMidDy = mid.y - startMidY;
            const distDelta = dist - lastDistance;
            const totalDistDelta = dist - startDistance;

            if (!gestureType) {
                if (Math.abs(totalDistDelta) >= ZOOM_THRESHOLD) {
                    gestureType = 'zoom';
                } else if (Math.hypot(totalMidDx, totalMidDy) >= PAN_THRESHOLD) {
                    gestureType = 'pan';
                } else {
                    // Not yet classified
                    lastDistance = dist;
                    lastMidX = mid.x; lastMidY = mid.y;
                    return;
                }
            }

            if (gestureType === 'pan') {
                // Convert screen delta to camera target pan (approximate using radius and FOV scaling)
                const factor = this.camera.radius * PAN_SCALE;
                // Invert Y to feel natural
                this.camera.inertialPanningX += -midDx * factor;
                this.camera.inertialPanningY += midDy * factor;
            }
            // else if (gestureType === 'zoom') {
            //     const zoomFactor = 1 - (distDelta * ZOOM_SCALE);
            //     this.camera.radius *= zoomFactor;
            //     // Clamp to limits if any
            //     if (this.camera.lowerRadiusLimit && this.camera.radius < this.camera.lowerRadiusLimit)
            //         this.camera.radius = this.camera.lowerRadiusLimit;
            //     if (this.camera.upperRadiusLimit && this.camera.radius > this.camera.upperRadiusLimit)
            //         this.camera.radius = this.camera.upperRadiusLimit;
            // }

            lastDistance = dist;
            lastMidX = mid.x; lastMidY = mid.y;
        };
        const onEnd = e => {
            if (e.touches.length < 2) {
                active = false;
                gestureType = null;
            }
        };

        canvas.addEventListener('touchstart', onStart, { passive: true });
        canvas.addEventListener('touchmove', onMove, { passive: true });
        canvas.addEventListener('touchend', onEnd, { passive: true });
        canvas.addEventListener('touchcancel', onEnd, { passive: true });

        this._modeAHandlers = { onStart, onMove, onEnd, canvas };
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
    // frameModel(rootMesh) {
    //     this._rootMesh = rootMesh;
    //     // Use FramingBehavior to automatically frame the model
    //     this.camera.useFramingBehavior = true;
    //     const framingBehavior = this.camera.getBehaviorByName("Framing");
    //     if (framingBehavior) {
    //         const framingTime = 800;
    //         framingBehavior.framingTime = framingTime;
    //         framingBehavior.elevationReturnTime = -1; // Do not return to original elevation
    //         framingBehavior.zoomOnBoundingInfo(this._rootMesh.getHierarchyBoundingVectors().min, this._rootMesh.getHierarchyBoundingVectors().max);

    //         // After the framing animation completes, record the camera's pose
    //         setTimeout(() => {
    //             this.recordInitialPose();
    //         }, framingTime + 100); // A small buffer ensures animation is finished
    //     }

    //     // Set the camera target to the model's center for rotation
    //     this.camera.setTarget(this._rootMesh.getAbsolutePosition());
    // }
    frameModel(rootMesh) {
        this._rootMesh = rootMesh;
        // Use FramingBehavior to automatically frame the model

        // Get hierarchy bounds once
        const hv = rootMesh.getHierarchyBoundingVectors();
        let min = hv.min.clone();
        let max = hv.max.clone();

        // (Optional) small padding to avoid clipping and bottom hugging
        const size = max.subtract(min);
        const pad = size.scale(0.05);
        min = min.subtract(pad);
        max = max.add(pad);

        // True geometric center
        const center = min.add(max).scale(0.5);

        // Enable and configure framing behavior
        this.camera.useFramingBehavior = true;
        const framingBehavior = this.camera.getBehaviorByName("Framing");
        let framingTime = 800;
        if (framingBehavior) {
            framingBehavior.framingTime = framingTime; // a bit snappier
            framingBehavior.elevationReturnTime = -1;
            framingBehavior.zoomOnBoundingInfo(min, max);
        }



        // Target the geometric center (NOT the root pivot which is often at the base)
        this.camera.setTarget(center);

        // If after first render the radius didn't change, retry once (rare load timing edge)
        const initialRadius = this.camera.radius;
        const scene = this.camera.getScene();
        scene.onAfterRenderObservable.addOnce(() => {
            if (Math.abs(this.camera.radius - initialRadius) < 1e-3 && framingBehavior) {
                framingBehavior.zoomOnBoundingInfo(min, max);
                this.camera.setTarget(center);
            }
        });

        // Automatically record initial pose AFTER framing completes (only first time or if not yet recorded)
        if (!this._initialTarget) {
            // Cancel any pending capture and version it to avoid stale overwrite
            if (this._poseCaptureTimer) {
                clearTimeout(this._poseCaptureTimer);
                this._poseCaptureTimer = null;
            }
            const myVersion = ++this._poseCaptureVersion;
            const bufferMs = 120; // ensure animation finished
            this._poseCaptureTimer = setTimeout(() => {
                // Ignore if a newer capture cycle started
                if (this._poseCaptureVersion !== myVersion) return;
                // Only capture once
                if (!this._initialTarget) {
                    this.recordInitialPose();
                }
                this._poseCaptureTimer = null;
            }, (framingBehavior ? framingTime : 0) + bufferMs);
        }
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
        // If initial pose was never recorded, attempt to record now (current becomes baseline)
        if (!this._initialTarget) {
            console.warn("Initial pose missing; skip reset to avoid capturing a wrong baseline. Wait for framing to complete.");
            return; // Do not capture here to avoid incorrect baseline
        }

        const scene = this.camera.getScene();
        const frameRate = 30;
        const animationTime = 0.6; // quicker reset

        // Only animate alpha/beta/radius for stability; target snap at end to avoid jitter from animating Vector3 ref
        const alphaAnim = new Animation("resetAlpha", "alpha", frameRate, Animation.ANIMATIONTYPE_FLOAT, Animation.ANIMATIONLOOPMODE_CONSTANT);
        const betaAnim = new Animation("resetBeta", "beta", frameRate, Animation.ANIMATIONTYPE_FLOAT, Animation.ANIMATIONLOOPMODE_CONSTANT);
        const radiusAnim = new Animation("resetRadius", "radius", frameRate, Animation.ANIMATIONTYPE_FLOAT, Animation.ANIMATIONLOOPMODE_CONSTANT);
        const targetAnim = new Animation("resetTarget", "target", frameRate, Animation.ANIMATIONTYPE_VECTOR3, Animation.ANIMATIONLOOPMODE_CONSTANT);

        const keysAlpha = [{ frame: 0, value: this.camera.alpha }, { frame: frameRate * animationTime, value: this._initialAlpha }];
        const keysBeta = [{ frame: 0, value: this.camera.beta }, { frame: frameRate * animationTime, value: this._initialBeta }];
        const keysRadius = [{ frame: 0, value: this.camera.radius }, { frame: frameRate * animationTime, value: this._initialRadius }];
        const keysTarget = [
            { frame: 0, value: this.camera.target.clone() },
            { frame: frameRate * animationTime, value: this._initialTarget.clone() }
        ];
        alphaAnim.setKeys(keysAlpha);
        betaAnim.setKeys(keysBeta);
        radiusAnim.setKeys(keysRadius);
        targetAnim.setKeys(keysTarget);

        // Prevent user input from fighting the animation
        this._inputsDisabled = true;
        // Clear inertial offsets so we don't accumulate motion during reset
        this.camera.inertialAlphaOffset = 0;
        this.camera.inertialBetaOffset = 0;
        this.camera.inertialRadiusOffset = 0;
        this.camera.inertialPanningX = 0;
        this.camera.inertialPanningY = 0;

        // Temporarily detach controls to avoid interactions during animation
        const canvas = this.camera.getScene().getEngine().getRenderingCanvas();
        if (canvas) {
            this.camera.detachControl(canvas);
        }

        // Temporarily disable framing behavior if present to avoid conflicts
        const framingBehavior = this.camera.getBehaviorByName("Framing");
        const wasFramingEnabled = !!(framingBehavior && framingBehavior.enabled !== false);
        if (framingBehavior) framingBehavior.enabled = false;

        // Stop any previous reset animation
        if (this._activeResetAnim && this._activeResetAnim.stop) {
            this._activeResetAnim.stop();
        }

        const animatable = scene.beginDirectAnimation(this.camera, [alphaAnim, betaAnim, radiusAnim, targetAnim], 0, frameRate * animationTime, false);
        this._activeResetAnim = animatable;

        // 在动画结束的回调中
        animatable.onAnimationEndObservable.add(() => {
            // Re-enable inputs and behaviors
            this._inputsDisabled = false;
            if (framingBehavior) framingBehavior.enabled = wasFramingEnabled;
            if (canvas) this.camera.attachControl(canvas, true);
            this._activeResetAnim = null;
        });
    }
}
