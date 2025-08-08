import { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Control } from "@babylonjs/gui/2D/controls/control";
// Import the main GUI module to ensure all controls are registered
import * as GUI from "@babylonjs/gui";
import { Image } from "@babylonjs/gui/2D/controls/image";

/**
 * Manages the UI loaded from a JSON definition.
 */
export class JsonUIManager {
    /** @type {AdvancedDynamicTexture} */
    _adt;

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
        const button = this._adt.getControlByName(buttonName);
        if (button) {
            // Assuming the button is a container, we add an Image control to it.
            const icon = new Image(buttonName + "_icon", iconUrl);
            icon.stretch = Image.STRETCH_UNIFORM;
            // Convert button.width to a numeric pixel value if it's a string like '32px'
            let buttonWidthPx = typeof button.width === "string" ? parseInt(button.width, 10) : button.width;
            icon.widthInPixels = buttonWidthPx; // Make the icon fill the button


            button.addControl(icon);
            console.log(`✅ Icon '${iconUrl}' added to button '${buttonName}'.`);
        } else {
            console.warn(`Could not find button with name '${buttonName}'.`);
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
      
    }
}
