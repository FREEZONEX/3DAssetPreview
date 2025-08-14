import { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Control } from "@babylonjs/gui/2D/controls/control";
// Import the main GUI module to ensure all controls are registered
import * as GUI from "@babylonjs/gui";
import { Image } from "@babylonjs/gui/2D/controls/image";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { Observable } from "@babylonjs/core/Misc/observable";
import { assetPathV } from "./assetPath.js";

/**
 * Manages the UI loaded from a JSON definition.
 */
export class JsonUIManager {
    /** @type {AdvancedDynamicTexture} */
    _adt;
    /** @type {Observable<void>} */
    onHomeButtonClicked = new Observable();
    /** @type {Observable<void>} */
    onExpandButtonClicked = new Observable();
    /** @type {Observable<number>} */
    onSliderValueChanged = new Observable();
    /** @type {Observable<boolean>} */
    onGyroToggleChanged = new Observable();
    _gyroEnabled = false;

    constructor() {
        this._adt = AdvancedDynamicTexture.CreateFullscreenUI("JsonLoadedUI");
    }

    /**
     * Loads the UI from the specified JSON file.
     * @param {string} url - The path to the JSON file.
     */
    async loadUIFromJSON(url) {
        await this._adt.parseFromURLAsync(url);
        console.log("✅ UI loaded successfully from JSON.");
    }

    /**
     * Reconstructs a functional Slider from its constituent parts loaded from JSON.
     * @param {object} sliderParts - The names of the controls that make up the slider.
     * @param {string} sliderParts.areaName - The name of the slider's background/container.
     * @param {string} sliderParts.progressName - The name of the control for the filled portion.
     * @param {string} sliderParts.indicatorName - The name of the draggable thumb control.
     * @private
     */

    /*
    _reconstructSlider({ areaName, progressName, indicatorName }) {
        const findDescendant = (name) => {
            return this._adt.getDescendants(false, (c) => c.name === name)[0];
        };

        const sliderArea = findDescendant(areaName);
        const progressRect = findDescendant(progressName);
        const indicator = findDescendant(indicatorName);

        // Make sure surrounding parts don't permanently block pointer events (camera needs them after drag)
        try {
            const parent = sliderArea.parent?.parent;
            if (parent) {
                parent.getDescendants()?.forEach(part => {
                    // We'll fine‑tune actual pointer blocking per element later
                    part.isPointerBlocker = false;
                });
            }
        } catch {}        

        if (!sliderArea || !progressRect || !indicator) {
            console.warn("Could not find all slider parts. Aborting reconstruction.");
            return;
        }

        // Ensure original JSON indicator stays visually untouched (no debug outline here)
        try {
            // Revert any prior debug styling if present
            indicator.thickness = indicator.thickness ?? 0; // leave as-is
            // Make sure it does not block pointer events (slider handles them)
            indicator.isPointerBlocker = false;
        } catch (e) {
            console.warn("Indicator baseline styling adjust failed", e);
        }

        const originalParent = sliderArea.parent;

        // Match the indicator's size to the slider's height to make it a perfect circle
        const newSize = sliderArea.heightInPixels || indicator.heightInPixels;
        if (newSize && typeof indicator.cornerRadius !== 'undefined') {
            indicator.cornerRadius = newSize / 2; // make circular if possible
        }

        // 1. Create a new root container for our composite slider component
        const sliderContainer = new GUI.Rectangle("sliderComponentContainer");
        sliderContainer.widthInPixels = sliderArea.widthInPixels;
        sliderContainer.heightInPixels = sliderArea.heightInPixels;
        sliderContainer.leftInPixels = sliderArea.leftInPixels;
        sliderContainer.topInPixels = sliderArea.topInPixels;
        sliderContainer.horizontalAlignment = sliderArea.horizontalAlignment;
        sliderContainer.verticalAlignment = sliderArea.verticalAlignment;
        sliderContainer.thickness = 0; // Make it invisible

        // 2. Create the new, functional slider
        const newSlider = new GUI.Slider("reconstructed_slider");
        newSlider.minimum = 0;
        newSlider.maximum = 100;
        newSlider.value = 0;
        newSlider.step = 1;
        newSlider.width = "100%"; // Fill the new container
        newSlider.height = "100%";

        // Style slider but hide its own visual track so only custom rectangles show.
        // We'll re-enable a thumb width so we can visualize its hot area separately.
        newSlider.color = "#00000000"; // transparent track / border
        newSlider.background = "#00000000";
        newSlider.borderColor = "#00000000";
    newSlider.cornerRadius = 10;
    // Define internal logical thumb size (hit area) — prefer indicator size, else 1.5*trackHeight, min 40px for touch
    const logicalThumbSizePx = Math.max(40, indicator.widthInPixels || Math.round(trackHeight * 1.5));
    newSlider.thumbWidth = logicalThumbSizePx + "px";
    newSlider.thumbHeight = 2*logicalThumbSizePx + "px";
    newSlider.thumbColor = "#00000000"; // keep logical thumb invisible (we use JSON indicator visually)
    // Ensure slider itself can capture drag when pressed, then release to allow camera rotate
    newSlider.isPointerBlocker = true; // only while dragging we'll block

    // --- Create custom track visuals to control thickness precisely ---
    //const trackHeight = progressRect.heightInPixels || Math.min(sliderContainer.heightInPixels, 8);
    const trackHeight = progressRect.heightInPixels * 1.5;
    const customTrack = new GUI.Rectangle("customSliderTrack");
    customTrack.width = "100%";
    customTrack.heightInPixels = trackHeight;
    customTrack.thickness = 0;
    customTrack.background = sliderArea.background; // unfilled portion color
    customTrack.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
    customTrack.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    // Rounded pill shape
    customTrack.cornerRadius = Math.round(trackHeight / 2);
    customTrack.isPointerBlocker=false;

    // Static 左端填充圆帽：即使进度为 0 也保持一个黑色半圆端视觉（这里用整圆覆盖左端）
    const leftCap = new GUI.Rectangle("customSliderLeftCap");
    leftCap.widthInPixels = trackHeight; // 圆形（宽=高）
    leftCap.heightInPixels = trackHeight;
    leftCap.thickness = 0;
    leftCap.background = progressRect.background; // 使用填充色
    leftCap.cornerRadius = Math.round(trackHeight / 2);
    leftCap.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
    leftCap.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    leftCap.isPointerBlocker = false;

    const customProgress = new GUI.Rectangle("customSliderProgress");
    customProgress.widthInPixels = 0; // will expand with value
    customProgress.heightInPixels = trackHeight;
    customProgress.thickness = 0;
    customProgress.background = progressRect.background; // filled portion color
    customProgress.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
    customProgress.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    customProgress.cornerRadius = Math.round(trackHeight / 2);
    customProgress.isPointerBlocker = false;



    // Visualize the hot area of the internal thumb with a separate outline rectangle (not the JSON indicator)


    // Add custom visuals first, then logical slider on top for pointer events
    sliderContainer.addControl(customTrack);
    sliderContainer.addControl(leftCap); // 放在进度条下层/前层都可；随后 progress 覆盖它
    sliderContainer.addControl(customProgress);
        sliderContainer.addControl(newSlider);

        // Helper to map a pointer X position to slider value
        const pointerToValue = (xClient) => {
            const ui = this._adt;
            if (!ui || !ui.getScene() || !ui.getScene().getEngine()) return;            
            // Use track's absolute position and width
            const trackWidth = sliderContainer.widthInPixels;
            const canvasRect = ui.getScene().getEngine().getRenderingCanvasClientRect();
            const canvasX = xClient - canvasRect.left; // relative to canvas
            // Convert to percentage along sliderContainer
            const localLeft = sliderContainer.leftInPixels;
            const percent = Math.min(1, Math.max(0, (canvasX - localLeft) / trackWidth));
            newSlider.value = newSlider.minimum + percent * (newSlider.maximum - newSlider.minimum);
        };

        // 4. Add the complete component (slider container) to original parent
        const hostParent = originalParent || this._adt;
        hostParent.addControl(sliderContainer);

        // 5. Move indicator to be SIBLING of the slider container (same parent level as requested)
        if (indicator.parent) {
            indicator.parent.removeControl(indicator);
        }
    hostParent.addControl(indicator);
  
        indicator.isHitTestVisible = false;
        // We'll position using absolute pixel offsets relative to the same parent.
        indicator.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
        indicator.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;

    // Helper to update indicator absolute position
        const updateIndicatorPosition = () => {
            const percent = (newSlider.value - newSlider.minimum) / (newSlider.maximum - newSlider.minimum || 1);
            const trackLeft = sliderContainer.leftInPixels;
            const trackTop = sliderContainer.topInPixels;
            const trackWidth = sliderContainer.widthInPixels;
            const trackHeight = sliderContainer.heightInPixels;
            const indicatorW = indicator.widthInPixels;
            const indicatorH = indicator.heightInPixels;
            const centerX = trackLeft + percent * trackWidth;
            const centerY = trackTop + trackHeight / 2;
            indicator.leftInPixels = Math.round(centerX - indicatorW / 2);
            indicator.topInPixels = Math.round(centerY - indicatorH / 2);
    
        };

        // 6. Connect slider value to application logic and indicator position
        newSlider.onValueChangedObservable.add((value) => {
            // Update the application logic
            const explosionFactor = value / 50.0; // Example conversion
            this.onSliderValueChanged.notifyObservers(explosionFactor);
            updateIndicatorPosition();
            // Update custom progress bar width
            const percent = (newSlider.value - newSlider.minimum) / (newSlider.maximum - newSlider.minimum || 1);
            customProgress.widthInPixels = Math.round(percent * sliderContainer.widthInPixels);
        });

        // Manage pointer lifecycle so camera regains control immediately after release
        newSlider.onPointerDownObservable.add((coordinates, pointerInfo) => {
            newSlider.isPointerBlocker = true; // capture during drag
        });
        newSlider.onPointerUpObservable.add(() => {
            newSlider.isPointerBlocker = false; // release so scene can rotate again
        });
        newSlider.onPointerMoveObservable.add((coordinates, pointerInfo) => {
            // Improve drag tolerance: if pointer moves outside thumb horizontally, still update
            if (pointerInfo?.event) {
                pointerToValue(pointerInfo.event.clientX);
            }
        });
        
        // Manually trigger to set the initial indicator position
        newSlider.onValueChangedObservable.notifyObservers(newSlider.value);

    // 7. Clean up the old, non-functional controls (their visuals now replaced by customTrack/customProgress)
    sliderArea.dispose();
    progressRect.dispose();

        console.log(`✅ Slider reconstructed and replaced [${areaName}].`);
    }
*/

    /**
     * Manually fix common layout issues by setting an ideal viewport size.
     * This helps scale the UI correctly if it was designed for a specific resolution.
     */
    fixLayout() {
        // The ideal screen size that the UI was designed for.
        // Using both idealWidth and idealHeight preserves the aspect ratio.

        console.log("UI layout scaling applied.");
        this._configureAndAnchorControls();

        // Attach native slider (named 'slider_control' in JSON) next frame so layout is finalized
        this._adt.getScene().onAfterRenderObservable.addOnce(() => {
            this._attachNativeSlider();
        });

        //this._adt.idealWidth = 720; // Set to a 9:16 aspect ratio width
        this._adt.idealHeight = 1280; // Set to a 9:16 aspect ratio height
        this._adt.renderAtIdealSize = true; // Ensures crisp rendering
    }
    /**
     * Finds the JSON-defined slider named 'slider_control' and wires its value to explosion logic.
     * Assumes range 0..100 (common). If different, adapts using min/max for normalization.
     * Pointer blocking kept minimal so camera controls resume immediately after drag.
     * @private
     */
    _attachNativeSlider() {
        const slider = this._adt.getControlByName("slider_control");
        if (!slider) {
            console.warn("slider_control not found in JSON UI.");
            return;
        }
        // Defensive: ensure it's actually a Slider (has value & onValueChangedObservable)
        if (typeof slider.value === "undefined" || !slider.onValueChangedObservable) {
            console.warn("slider_control exists but doesn't look like a Slider.");
            return;
        }

        // Minimal hit tuning: enlarge thumb if very small
        // try {
        //     if (slider.thumbWidth && parseInt(slider.thumbWidth) < 30) {
        //         slider.thumbWidth = "50rem";
        //     }
        //     // Adjust requested height to 75% of its container
        //     //slider.height = "25%";
        //     slider.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
        // } catch {}


        // Normalize explosion factor: mimic previous mapping (value / 50) giving 0..2 for 0..100
        const computeExplosion = (val) => {
            const min = slider.minimum ?? 0;
            const max = slider.maximum ?? 100;
            const clamped = Math.min(max, Math.max(min, val));
            if (max - min === 0) return 0;
            const percent = (clamped - min) / (max - min); // 0..1
            return percent * 2.0; // scale to 0..2 like old logic
        };

        slider.onValueChangedObservable.add(v => {
            this.onSliderValueChanged.notifyObservers(computeExplosion(v));
        });

        // Pointer lifecycle: don't permanently block scene events
        slider.onPointerDownObservable?.add(() => { slider.isPointerBlocker = true; });
        slider.onPointerUpObservable?.add(() => { slider.isPointerBlocker = false; });

        // Fire initial value
        slider.onValueChangedObservable.notifyObservers(slider.value);
        console.log("✅ Native slider_control attached.");

        // After slider exists, enforce pointer blocker policy
        this._enforcePointerBlockers();
    }

    /**
     * Ensures only specific controls block pointer events.
     * Allowed blockers: slider_control, resetHome_button, expand_button.
     * Everything else set to isPointerBlocker = false for seamless camera interaction.
     * @private
     */
    _enforcePointerBlockers() {
        const allow = new Set(["slider_control", "resetHome_button", "expand_button", "gyro_button"]);
        const all = this._adt.getDescendants(false);
        all.forEach(c => {
            try {
                c.isPointerBlocker = allow.has(c.name);
            } catch { }
        });
        console.log("🔒 Pointer blockers enforced (only slider + buttons).");
    }

    /**
     * Sets an SVG icon for a button and applies padding.
     * @param {string} buttonName The name of the button control.
     * @param {string} iconUrl The URL of the SVG icon.
     * @private
     */
    _configureButtonIcon(buttonName, iconUrl) {
        const buttonContainer = this._adt.getControlByName(buttonName);
        //hide all GUI under the button container
        buttonContainer.children.forEach(child => {
            if (child !== buttonContainer) {
                child.isVisible = false;
            }
        });
        if (buttonContainer) {
            // Remove any percentage-based paddings that can cause drifting on resize
            buttonContainer.paddingLeft = "0px";
            buttonContainer.paddingRight = "0px";
            buttonContainer.paddingTop = "0px";
            buttonContainer.paddingBottom = "0px";

            // Remove previously added wrapper/icon if they exist to avoid duplicates
            const prevWrapper = buttonContainer.getChildByName?.(buttonName + "_wrapper");
            if (prevWrapper) {
                buttonContainer.removeControl(prevWrapper);
            }

            // Create a full-size wrapper to center the icon inside StackPanel containers
            const wrapper = new Rectangle(buttonName + "_wrapper");
            wrapper.width = "100%";
            wrapper.height = "100%";
            wrapper.thickness = 0;
            wrapper.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
            wrapper.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
            wrapper.paddingLeft = "0px";
            wrapper.paddingRight = "0px";
            wrapper.paddingTop = "0px";
            wrapper.paddingBottom = "0px";
            // Ensure wrapper doesn't intercept pointer so parent button gets the click (important on mobile)
            wrapper.isHitTestVisible = false;

            const icon = new Image(buttonName + "_icon", iconUrl);
            icon.stretch = Image.STRETCH_UNIFORM;
            icon.width = "70%"; // Scale within wrapper; stays centered
            icon.height = "70%";
            icon.transformCenterX = 0.5;
            icon.transformCenterY = 0.5;
            icon.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
            icon.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
            icon.left = "0px";
            icon.top = "0px";
            icon.paddingLeft = "0px";
            icon.paddingRight = "0px";
            icon.paddingTop = "0px";
            icon.paddingBottom = "0px";
            // Icon should not capture pointer either
            icon.isHitTestVisible = false;

            wrapper.addControl(icon);
            buttonContainer.addControl(wrapper);
            console.log(`✅ Icon '${iconUrl}' added to button '${buttonName}'.`);
        } else {
            console.warn(`Could not find button container for '${buttonName}'.`);
        }
    }

    /**
     * Anchors specific UI elements to the corners of the screen.
     * This provides a responsive layout.
     * @private
     */
    _configureAndAnchorControls() {
        // --- Configure Button Icons ---
        this._configureButtonIcon("resetHome_button", assetPathV("rotate-ccw.svg"));
        this._configureButtonIcon("expand_button", assetPathV("expand_ccw.svg"));

        // --- Add Button Listeners ---
        const homeButton = this._adt.getControlByName("resetHome_button");
        if (homeButton) {
            homeButton.onPointerClickObservable.add(() => {
                this.onHomeButtonClicked.notifyObservers();
            });
        }

        const expandButton = this._adt.getControlByName("expand_button");
        if (expandButton) {
            expandButton.onPointerClickObservable.add(() => {
                this.onExpandButtonClicked.notifyObservers();
            });
        }

        // --- Add Gyro Toggle Button (programmatically) ---
        try {
            const header = this._adt.getControlByName("Frame 1321316081") || this._adt.getControlByName("TopHeader");
            if (header && !this._adt.getControlByName("gyro_button")) {
                // Make sure header passes touch events to children on mobile
                try {
                    header.delegatePickingToChildren = true;
                    header.isHitTestVisible = false; // don't capture taps at header level
                } catch { }
                const gyroBtn = new GUI.StackPanel("gyro_button");
                gyroBtn.width = "63px";
                gyroBtn.height = "63px";
                gyroBtn.isVertical = false;
                gyroBtn.background = "#ffffffff";
                gyroBtn.isPointerBlocker = true;
                gyroBtn.isHitTestVisible = true; // ensure button itself is tappable
                header.addControl(gyroBtn);
                // Initial icon: normal (screen-touch) control mode
                this._configureButtonIcon("gyro_button", assetPathV("normalControlMode.svg"));
                gyroBtn.onPointerClickObservable.add(() => {
                    this._gyroEnabled = !this._gyroEnabled;
                    console.log("Gyro toggle clicked:", this._gyroEnabled);
                    // Don't change visual state yet; wait for App to confirm actual enablement
                    this.onGyroToggleChanged.notifyObservers(this._gyroEnabled);
                });

                // Reorder buttons: gyro (leftmost), then reset, then expand
                try {
                    const reset = this._adt.getControlByName("resetHome_button");
                    const expand = this._adt.getControlByName("expand_button");
                    // Remove existing to re-add in order
                    [gyroBtn, reset, expand].forEach(c => { if (c?.parent === header) header.removeControl(c); });
                    if (gyroBtn) header.addControl(gyroBtn);
                    if (reset) header.addControl(reset);
                    if (expand) header.addControl(expand);
                } catch { }
            }
        } catch { }
    }

    /**
     * Sets the gyro button visual state (debug color) and syncs internal flag.
     * Blue when enabled, white when disabled.
     * @param {boolean} enabled
     */
    setGyroVisualState(enabled) {
        this._gyroEnabled = !!enabled;
        const gyro = this._adt.getControlByName("gyro_button");
        const icon = this._adt.getControlByName("gyro_button_icon");
        if (gyro) {
            try {
                // Keep background consistent; do not turn blue when enabled
                gyro.background = "#ffffffff";
            } catch { }
        }
        // Swap icon texture based on mode
        try {
            const iconUrl = enabled ? assetPathV("gyroControlMode.svg") : assetPathV("normalControlMode.svg");
            if (icon && typeof icon.source !== 'undefined') {
                icon.source = iconUrl;
                // Fill the whole button when enabled; otherwise keep a margin
                icon.width = enabled ? "100%" : "70%";
                icon.height = enabled ? "100%" : "70%";
            } else {
                // Fallback: reconfigure to ensure icon exists
                this._configureButtonIcon("gyro_button", iconUrl);
                const newIcon = this._adt.getControlByName("gyro_button_icon");
                if (newIcon) {
                    newIcon.width = enabled ? "100%" : "70%";
                    newIcon.height = enabled ? "100%" : "70%";
                }
            }
        } catch { }
    }

    // ...existing code...
}