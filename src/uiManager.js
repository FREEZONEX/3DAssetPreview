import { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Slider } from "@babylonjs/gui/2D/controls/sliders/slider";
import { TextBlock } from "@babylonjs/gui/2D/controls/textBlock";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { Grid } from "@babylonjs/gui/2D/controls/grid";
import { Observable } from "@babylonjs/core/Misc/observable";

/**
 * Manages the 2D user interface for the application.
 */
export class UIManager {
    /** @type {AdvancedDynamicTexture} */
    _advancedTexture;
    /** @type {Observable<number>} */
    onExplosionFactorChanged = new Observable();

    constructor() {
        this._advancedTexture = AdvancedDynamicTexture.CreateFullscreenUI("UI");
        this._createControls();
    }

    _createControls() {
        const uiPanel = new Rectangle("uiPanel");
        uiPanel.width = "80%";
        uiPanel.maxWidth = "800px";
        uiPanel.height = "80px";
        uiPanel.cornerRadius = 20;
        uiPanel.color = "white";
        uiPanel.thickness = 2;
        uiPanel.background = "rgba(0, 0, 0, 0.7)";
        uiPanel.verticalAlignment = AdvancedDynamicTexture.VERTICAL_ALIGNMENT_BOTTOM;
        uiPanel.top = "-20px";
        this._advancedTexture.addControl(uiPanel);

        const grid = new Grid("uiGrid");
        grid.width = "95%";
        grid.addColumnDefinition(0.25, false);
        grid.addColumnDefinition(0.60, false);
        grid.addColumnDefinition(0.15, false);
        uiPanel.addControl(grid);

        const label = new TextBlock("label", "Explosion:");
        label.color = "white";
        label.fontSize = 18;
        grid.addControl(label, 0, 0);

        const slider = new Slider("slider");
        slider.minimum = 0;
        slider.maximum = 100;
        slider.value = 0;
        slider.step = 1;
        slider.height = "20px";
        slider.color = "#4CAF50";
        slider.background = "#333";
        grid.addControl(slider, 0, 1);
        
        const valueText = new TextBlock("valueText", "0");
        valueText.color = "white";
        valueText.fontSize = 18;
        grid.addControl(valueText, 0, 2);

        slider.onValueChangedObservable.add((value) => {
            const formattedValue = value.toFixed(0);
            valueText.text = formattedValue;
            
            const explosionFactor = value / 20.0;
            // Notify observers (like the App class) that the value has changed
            this.onExplosionFactorChanged.notifyObservers(explosionFactor);
        });
        
        console.log("🎛️ UIManager: UI created successfully.");
    }
}