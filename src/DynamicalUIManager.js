import { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Slider } from "@babylonjs/gui/2D/controls/sliders/slider";
import { TextBlock } from "@babylonjs/gui/2D/controls/textBlock";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { Grid } from "@babylonjs/gui/2D/controls/grid";
import { Image } from "@babylonjs/gui/2D/controls/image";
import { StackPanel } from "@babylonjs/gui/2D/controls/stackPanel";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Observable } from "@babylonjs/core/Misc/observable";

/**
 * Manages the 2D user interface for the application.
 * Deprecated ,now should use JsonUIManager which supports Figma covnerted JSONUI creation.
 */
export class DynamicalUIManager {
    /** @type {AdvancedDynamicTexture} */
    _advancedTexture;
    /** @type {Observable<number>} */
    onExplosionFactorChanged = new Observable();
    /** @type {Observable<void>} */
    onHomeButtonClicked = new Observable();

    constructor() {
        this._advancedTexture = AdvancedDynamicTexture.CreateFullscreenUI("UI");
        this._createControls();
    }

    _createControls() {
        const uiPanel = new Rectangle("uiPanel");
        uiPanel.width = "80%";
        uiPanel.maxWidth = "800px";
        //uiPanel.height = "200";

        uiPanel.thickness = 0; // No outline for the main panel
        uiPanel.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
        uiPanel.paddingTop = "5%";
        uiPanel.paddingBottom = "5%";
        this._advancedTexture.addControl(uiPanel);

        const stackPanel = new StackPanel("mainStackPanel");
        stackPanel.thickness = 2; // No outline for the stack panel
        stackPanel.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
        stackPanel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
        stackPanel.width = "100%";
        stackPanel.isVertical = true;
        stackPanel.spacing = 10; // Add a 10px gap between the grid and the button
        uiPanel.addControl(stackPanel);

        // --- Slider Grid ---

        const sliderBase = new Rectangle("sliderBase");
        sliderBase.width = "95%";
        sliderBase.height = "100px";
        sliderBase.paddingTop = "5%";

        sliderBase.cornerRadius = 20;
        sliderBase.thickness = 2;
        sliderBase.color = "white";
        sliderBase.background = "#333";
        stackPanel.addControl(sliderBase);

        const sliderGrid = new Grid("sliderGrid");
        sliderGrid.width = "95%";
        sliderGrid.height = "60px";

        sliderGrid.thickness = 2;
        sliderGrid.addColumnDefinition(0.25, false);
        sliderGrid.addColumnDefinition(0.60, false);
        sliderGrid.addColumnDefinition(0.15, false);
        sliderBase.addControl(sliderGrid);

        const label = new TextBlock("label", "Explosion:");
        label.color = "white";
        label.fontSize = 18;
        label.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
        sliderGrid.addControl(label, 0, 0);

        const slider = new Slider("slider");
        slider.minimum = 0;
        slider.maximum = 100;
        slider.cornerRadius = 10;
        slider.value = 0;
        slider.step = 1;
        slider.height = "20px";
        slider.color = "#4CAF50";
        slider.background = "#ffffffff";
        slider.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
        sliderGrid.addControl(slider, 0, 1);

        const valueText = new TextBlock("valueText", "0");
        valueText.color = "white";
        valueText.fontSize = 18;
        valueText.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
        sliderGrid.addControl(valueText, 0, 2);

        slider.onValueChangedObservable.add((value) => {
            const formattedValue = value.toFixed(0);
            valueText.text = formattedValue;

            const explosionFactor = value / 50.0;
            this.onExplosionFactorChanged.notifyObservers(explosionFactor);
        });

        // --- Home Button ---
        const homeButton = new Image("homeButton", "/home-icon.svg");
        homeButton.width = "50px";
        homeButton.height = "50px";
        homeButton.color = "white";
        homeButton.stretch = Image.STRETCH_UNIFORM;
        homeButton.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
        homeButton.paddingRight = "20px";
        stackPanel.addControl(homeButton);

        homeButton.onPointerClickObservable.add(() => {
            this.onHomeButtonClicked.notifyObservers();
        });

        console.log("🎛️ UIManager: UI created successfully.");
    }
}
