import { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Control } from "@babylonjs/gui/2D/controls/control";
// Import the main GUI module to ensure all controls are registered
import * as GUI from "@babylonjs/gui";
import { Image } from "@babylonjs/gui/2D/controls/image";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { Observable } from "@babylonjs/core/Misc/observable";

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
     * Manually fix common layout issues by setting an ideal viewport size.
     * This helps scale the UI correctly if it was designed for a specific resolution.
     */
    fixLayout() {
        // The ideal screen size that the UI was designed for.
        // Using both idealWidth and idealHeight preserves the aspect ratio.
        //this._adt.idealWidth = 720; // Set to a 9:16 aspect ratio width
       // this._adt.idealHeight = 1280; // Set to a 9:16 aspect ratio height
       // this._adt.renderAtIdealSize = true; // Ensures crisp rendering

        console.log("UI layout scaling applied.");
        this._configureAndAnchorControls();
    }

    /**
     * Sets an SVG icon for a button and applies padding.
     * @param {string} buttonName The name of the button control.
     * @param {string} iconUrl The URL of the SVG icon.
     * @private
     */
    _configureButtonIcon(buttonName, iconUrl) {
        const buttonContainer = this._adt.getControlByName(buttonName);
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
        this._configureButtonIcon("resetHome_button", "/rotate-ccw.svg");
        this._configureButtonIcon("expand_button", "/expand_ccw.svg");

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
    }
}
