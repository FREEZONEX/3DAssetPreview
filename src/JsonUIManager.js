import { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Control } from "@babylonjs/gui/2D/controls/control";
import * as GUI from "@babylonjs/gui";
import { Image } from "@babylonjs/gui/2D/controls/image";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { Observable } from "@babylonjs/core/Misc/observable";
import { assetPathV } from "./assetPath.js";

const defaultControlNames = {
  slider: "slider_control",
  header: "TopHeader",
  home: "resetHome_button",
  expand: "expand_button",
  gyro: "gyro_button",
};

/**
 * Manages the UI loaded from a JSON definition.
 * Provides configurable control-name mapping, validation, and safe pointer policy.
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
  /** @type {{slider:string, header:string, home:string, expand:string, gyro:string}} */
  _names = { ...defaultControlNames };
  /** @type {number} */
  _idealHeight = 1280;
  /** @type {any} */
  _cachedSlider = null;

  /**
   * @param {{ names?: Partial<typeof defaultControlNames>, idealHeight?: number }=} options
   */
  constructor(options = {}) {
    if (options && options.names) this._names = { ...defaultControlNames, ...options.names };
    if (typeof options.idealHeight === "number" && options.idealHeight > 0) this._idealHeight = options.idealHeight;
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
   * Manually fix common layout issues by setting an ideal viewport size, attach slider, and enforce icons/pointers.
   * @param {{ names?: Partial<typeof defaultControlNames>, idealHeight?: number }=} options
   */
  fixLayout(options = {}) {
    if (options && options.names) this._names = { ...this._names, ...options.names };
    if (typeof options.idealHeight === "number" && options.idealHeight > 0) this._idealHeight = options.idealHeight;

    this._configureAndAnchorControls();

    // Attach slider after first render so sizes are finalized
    this._adt.getScene().onAfterRenderObservable.addOnce(() => {
      this._attachNativeSlider();
    });

    this._adt.idealHeight = this._idealHeight;
    this._adt.renderAtIdealSize = true;
    console.log("UI layout scaling applied.");
  }

  /**
   * Finds the JSON-defined slider and wires its value to explosion logic.
   * Pointer blocking kept minimal so camera controls resume immediately after drag.
   * @private
   */
  _attachNativeSlider() {
    const slider = this._getSliderControl();
    if (!slider) {
      console.warn(`${this._names.slider} not found in JSON UI.`);
      return;
    }
    if (typeof slider.value === "undefined" || !slider.onValueChangedObservable) {
      console.warn(`${this._names.slider} exists but doesn't look like a Slider.`);
      return;
    }

    const computeExplosion = (val) => {
      const min = slider.minimum ?? 0;
      const max = slider.maximum ?? 100;
      const clamped = Math.min(max, Math.max(min, val));
      if (max - min === 0) return 0;
      const percent = (clamped - min) / (max - min);
      return percent * 2.0; // 0..2
    };

    slider.onValueChangedObservable.add((v) => {
      this.onSliderValueChanged.notifyObservers(computeExplosion(v));
    });
    slider.onPointerDownObservable?.add(() => { slider.isPointerBlocker = true; });
    slider.onPointerUpObservable?.add(() => { slider.isPointerBlocker = false; });

    // Fire initial value
    slider.onValueChangedObservable.notifyObservers(slider.value);
    console.log("✅ Native slider attached.");

    this._enforcePointerBlockers();
  }

  /**
   * Ensures only specific controls block pointer events.
   * Allowed blockers: slider, home, expand, gyro.
   * @private
   */
  _enforcePointerBlockers() {
    const allow = new Set([this._names.slider, this._names.home, this._names.expand, this._names.gyro]);
    const all = this._adt.getDescendants(false);
    all.forEach((c) => {
      try { c.isPointerBlocker = allow.has(c.name); } catch {}
    });
    console.log("🔒 Pointer blockers enforced (only slider + buttons).");
  }

  /**
   * Sets an SVG icon for a button and applies padding without blocking pointer events.
   * @param {string} buttonName
   * @param {string} iconUrl
   * @private
   */
  _configureButtonIcon(buttonName, iconUrl) {
    const buttonContainer = this._adt.getControlByName(buttonName);
    if (!buttonContainer) return;

    // Hide all original children (keep container sizing)
    try {
      buttonContainer.children?.forEach((child) => { if (child !== buttonContainer) child.isVisible = false; });
    } catch {}

    // Remove any percentage paddings that can drift on resize
    try {
      buttonContainer.paddingLeft = "0px";
      buttonContainer.paddingRight = "0px";
      buttonContainer.paddingTop = "0px";
      buttonContainer.paddingBottom = "0px";
    } catch {}

    // Remove previously added wrapper/icon
    const prevWrapper = buttonContainer.getChildByName?.(buttonName + "_wrapper");
    if (prevWrapper) buttonContainer.removeControl(prevWrapper);

    const wrapper = new Rectangle(buttonName + "_wrapper");
    wrapper.width = "100%";
    wrapper.height = "100%";
    wrapper.thickness = 0;
    wrapper.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    wrapper.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    wrapper.isHitTestVisible = false;

    const icon = new Image(buttonName + "_icon", iconUrl);
    icon.stretch = Image.STRETCH_UNIFORM;
    icon.width = "70%";
    icon.height = "70%";
    icon.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    icon.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    icon.isHitTestVisible = false;

    wrapper.addControl(icon);
    buttonContainer.addControl(wrapper);
    console.log(`✅ Icon '${iconUrl}' added to button '${buttonName}'.`);
  }

  /**
   * Anchors and wires controls: home, expand, and adds a gyro toggle under the header stack.
   * @private
   */
  _configureAndAnchorControls() {
    // Configure icons
    this._configureButtonIcon(this._names.home, assetPathV("rotate-ccw.svg"));
    this._configureButtonIcon(this._names.expand, assetPathV("expand_ccw.svg"));

    // Wire button clicks
    const homeButton = this._adt.getControlByName(this._names.home);
    if (homeButton) homeButton.onPointerClickObservable.add(() => this.onHomeButtonClicked.notifyObservers());

    const expandButton = this._adt.getControlByName(this._names.expand);
    if (expandButton) expandButton.onPointerClickObservable.add(() => this.onExpandButtonClicked.notifyObservers());

    // Gyro toggle button inside header
    try {
      const header = this._adt.getControlByName("Frame 1321316081") || this._adt.getControlByName(this._names.header);
      if (header && !this._adt.getControlByName(this._names.gyro)) {
        try { header.delegatePickingToChildren = true; header.isHitTestVisible = false; } catch {}
        const gyroBtn = new GUI.StackPanel(this._names.gyro);
        gyroBtn.width = "63px";
        gyroBtn.height = "63px";
        gyroBtn.isVertical = false;
        gyroBtn.background = "#ffffffff";
        gyroBtn.isPointerBlocker = true;
        gyroBtn.isHitTestVisible = true;
        header.addControl(gyroBtn);

        this._configureButtonIcon(this._names.gyro, assetPathV("normalControlMode.svg"));
        gyroBtn.onPointerClickObservable.add(() => {
          this._gyroEnabled = !this._gyroEnabled;
          this.onGyroToggleChanged.notifyObservers(this._gyroEnabled);
        });

        // Reorder buttons: gyro, then home, then expand
        try {
          const reset = this._adt.getControlByName(this._names.home);
          const expand = this._adt.getControlByName(this._names.expand);
          [gyroBtn, reset, expand].forEach((c) => { if (c?.parent === header) header.removeControl(c); });
          if (gyroBtn) header.addControl(gyroBtn);
          if (reset) header.addControl(reset);
          if (expand) header.addControl(expand);
        } catch {}
      }
    } catch {}
  }

  /**
   * Sets the gyro button visual state by swapping the icon.
   * @param {boolean} enabled
   */
  setGyroVisualState(enabled) {
    this._gyroEnabled = !!enabled;
    const gyro = this._adt.getControlByName(this._names.gyro);
    const iconName = this._names.gyro + "_icon";
    const icon = this._adt.getControlByName(iconName);
    if (gyro) {
      try { gyro.background = "#ffffffff"; } catch {}
    }
    try {
      const iconUrl = enabled ? assetPathV("gyroControlMode.svg") : assetPathV("normalControlMode.svg");
      if (icon && typeof icon.source !== "undefined") {
        icon.source = iconUrl;
        icon.width = "70%"; icon.height = "70%";
      } else {
        this._configureButtonIcon(this._names.gyro, iconUrl);
        const newIcon = this._adt.getControlByName(iconName);
        if (newIcon) { newIcon.width = "70%"; newIcon.height = "70%"; }
      }
    } catch {}
  }

  /** @private */
  _getSliderControl() {
    if (this._cachedSlider && this._cachedSlider._host === this._adt) return this._cachedSlider;
    const s = this._adt.getControlByName(this._names.slider);
    this._cachedSlider = s || null;
    return this._cachedSlider;
  }

  /**
   * Programmatically set slider value (if present) and emit mapped explosion factor.
   * @param {number} value
   */
  setSliderValue(value) {
    const slider = this._getSliderControl();
    if (!slider || typeof slider.value === "undefined") return;
    slider.value = value;
    const min = slider.minimum ?? 0;
    const max = slider.maximum ?? 100;
    const clamped = Math.min(max, Math.max(min, value));
    const percent = (clamped - min) / (max - min || 1);
    this.onSliderValueChanged.notifyObservers(percent * 2.0);
  }
}

