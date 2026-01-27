import { Engine } from "@babylonjs/core/Engines/engine";
import { SceneManager } from "./sceneManager.js";
import { ModelManager } from "./modelManager.js";
import { JsonUIManager } from "./JsonUIManager.js";
import { CameraManager } from "./cameraManager.js";
import { CenterExplosionStrategy } from "./strategies/CenterExplosionStrategy.js";
import { SpaceFillingStrategy } from "./strategies/SpaceFillingStrategy.js";
import { SSAO2RenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { assetPath, assetPathV } from "./assetPath.js";
import VConsole from 'vconsole';
import { fetchBindingData } from "./binding/configClient.js";
import { BindingController } from "./binding/bindingController.js";
import { MqttWssClient } from "./binding/mqttWssClient.js";
import { createStatusOverlay } from "./ui/statusOverlay.js";
import { redactUrl } from "./binding/redactUrl.js";

// Side-effect imports to register necessary components
import "@babylonjs/loaders";
import "@babylonjs/core/Helpers/sceneHelpers";
import "@babylonjs/core/Rendering/prePassRendererSceneComponent";
import "@babylonjs/core/Rendering/geometryBufferRendererSceneComponent";

/**
 * Main application class.
 * Orchestrates the Engine, Scene, and all managers.
 */
class App {
  /** @type {HTMLCanvasElement} */
  _canvas;
  /** @type {import("@babylonjs/core").Engine} */
  _engine;
  /** @type {import("@babylonjs/core").Scene} */
  _scene;
  /** @type {ModelManager} */
  _modelManager;
  /** @type {UIManager} */
  _uiManager;
  /** @type {CameraManager} */
  _cameraManager;
  /** @type {SceneManager} */
  _sceneManager;

  _constAddress = "";
  _overlay;
  _bindingData = null;
  _bindingController = null;
  _mqttClient = null;
  _realtimeEnabled = true;
  _configUrl = null;
  _realtimeTopic = null;
  _realtimeAvailable = false;
  _abortController = null;

  constructor() {
    // Initialize vConsole for mobile debugging (shows console logs on phone)
    try {
      const v = new VConsole({
        theme: 'light'
      });
      console.log('[vConsole] initialized');
      // Place vConsole switch at top-left with 5rem margins
      try {
        const style = document.createElement('style');
        style.setAttribute('data-vconsole-pos', 'top-left');
        style.textContent = `
          .vc-switch {
            left: 1rem !important;
            top: 1rem !important;
            right: auto !important;
            bottom: auto !important;
          }
        `;
        document.head.appendChild(style);
      } catch { }
    } catch (e) {
      // Non-fatal if vConsole fails
    }
    this._canvas = document.getElementById("renderCanvas");
    if (!this._canvas) {
      throw new Error("Canvas element with id 'renderCanvas' not found!");
    }

    this._engine = new Engine(this._canvas, true);

    // Create managers
    this._sceneManager = new SceneManager(this._engine); // Store reference
    this._scene = this._sceneManager.createScene();
    this._cameraManager = new CameraManager(this._scene, this._canvas);
    this._modelManager = new ModelManager(this._scene);
    this._uiManager = new JsonUIManager();
    this._overlay = createStatusOverlay();
    this._overlay.onReload(() => this._reload());
    this._overlay.onRealtimeToggle((enabled) => this._setRealtimeEnabled(enabled));

    this._setupEventListeners();
    this._initialize();
  }

  /**
   * Sets up event listeners for UI interactions and window resizing.
   */
  _setupEventListeners() {
    this._uiManager.onHomeButtonClicked.add(() => {
      this._cameraManager.resetCamera();
    });

    this._uiManager.onExpandButtonClicked.add(() => {
      this._engine.switchFullscreen(false);
    });

    // Gyro toggle: enable/disable device orientation control and reflect real state
    this._uiManager.onGyroToggleChanged.add(async (enabled) => {
      const requested = !!enabled;
      const real = await this._cameraManager.setDeviceOrientationEnabled(requested);
      this._uiManager.setGyroVisualState(real);
      if (requested && !real) {
        // Permission denied or insecure origin
        let reason = 'Permission not granted.';
        const isSecure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
        if (!isSecure) {
          reason = 'Requires HTTPS or localhost.';
        }
        try { alert(`Gyro mode failed: ${reason}`); } catch { }
      }
    });

    this._uiManager.onSliderValueChanged.add((explosionFactor) => {
      this._modelManager.applyExplosion(explosionFactor);
    });

    window.addEventListener("resize", () => {
      this._engine.resize();
    });
    // On mobile, visualViewport changes when address bar hides/shows; keep engine size in sync
    if (window.visualViewport) {
      visualViewport.addEventListener('resize', () => this._engine.resize(), { passive: true });
    }
    window.addEventListener('orientationchange', () => this._engine.resize(), { passive: true });
  }

  /**
   * Initializes the application by loading the model and starting the render loop.
   */
  async _initialize() {
    // --- Load the UI ---
    await this._uiManager.loadUIFromJSON(assetPathV("guiTexture_test.json"));
    this._uiManager.fixLayout();

    // --- Set the explosion strategy ---
    this._modelManager.setExplosionStrategy(new SpaceFillingStrategy());

    const configUrl = this._getConfigUrlFromQuery();
    if (configUrl) {
      this._configUrl = configUrl;
      this._overlay.setUrls({ configUrl });
      this._warnIfConfigUrlLikelyUnencoded();
      await this._loadFromConfigUrl(configUrl);
    } else {
      // Determine model path from query parameter ?modelUrl=...
      const resolvedModelUrl = this._getModelUrlFromQuery() || this._constAddress;
      if (resolvedModelUrl) {
        console.log("🔍 Model source resolved:", redactUrl(resolvedModelUrl));
        this._overlay.setModelStatus("loading", "modelUrl");
        this._overlay.setUrls({ modelUrl: resolvedModelUrl });
        try {
          const modelManager = await this._modelManager.load(resolvedModelUrl);
          const root = modelManager.getRootMesh();
          if (root) {
            // Defer framing until after first render so all world matrices & bounding info are finalized
            this._scene.onAfterRenderObservable.addOnce(() => {
              this._cameraManager.frameModel(root);
            });
            // Safety fallback: frame again shortly after in case of late texture/material readiness
            setTimeout(() => this._cameraManager.frameModel(root), 60);
          }
          this._overlay.setModelStatus("ready", "");
        } catch (err) {
          this._overlay.setModelStatus("error", "load failed");
          console.warn("⚠️ Model load failed; continuing without model:", err);
        }
      } else {
        this._overlay.setModelStatus("idle", "no modelUrl/configUrl");
        console.log("ℹ️ No model URL provided; starting scene without a model.");
      }
    }
    //this._cameraManager.resetCamera();

    // --- Setup Ambient Occlusion and Ground Material ---
    const robotMeshes = this._modelManager._modelData.meshData.map(data => data.mesh);
    this._sceneManager.setupPostProcessing(this._cameraManager.camera, robotMeshes);

    console.log("✅ Application initialized.");

    this._engine.runRenderLoop(() => {
      this._scene.render();
    });
  }

  async _loadFromConfigUrl(configUrl) {
    await this._stopRealtime({ disposeController: true });
    if (this._abortController) this._abortController.abort();
    this._abortController = new AbortController();

    this._overlay.setConfigStatus("loading", "fetching");
    this._overlay.setModelStatus("idle", "");
    this._overlay.setMqttStatus("idle", "");
    this._overlay.setErrors([]);
    this._overlay.setWarnings([]);

    const loaded = await fetchBindingData(configUrl, { signal: this._abortController.signal });
    if (!loaded.ok) {
      this._overlay.setConfigStatus("error", "failed");
      this._overlay.setErrors((loaded.errors || []).map((e) => `${e.path}: ${e.message}`));
      return;
    }

    const bindingData = loaded.data;
    this._bindingData = bindingData;
    this._realtimeTopic = loaded.topic || null;
    this._realtimeAvailable = !!loaded.realtimeAvailable;
    this._overlay.setConfigStatus("ready", "ok");
    const configWarnings = (loaded.warnings || []).map((w) => `${w.path}: ${w.message}`);
    if (configWarnings.length) this._overlay.setWarnings(configWarnings.slice(0, 6));

    const modelUrl = bindingData?.model?.fileUrl;
    this._overlay.setUrls({ modelUrl });

    this._overlay.setModelStatus("loading", "downloading");
    this._modelManager.disposeCurrentModel();

    try {
      await this._modelManager.load(modelUrl);
    } catch (err) {
      this._overlay.setModelStatus("error", "load failed");
      this._overlay.setErrors([`model.fileUrl: load failed (${err?.message || String(err)})`]);
      return;
    }

    const root = this._modelManager.getRootMesh();
    if (!root) {
      this._overlay.setModelStatus("error", "no root");
      this._overlay.setErrors(["model: root mesh not found"]);
      return;
    }

    try {
      this._modelManager.scaleToHeight(bindingData.model.height);
    } catch (err) {
      this._overlay.setModelStatus("error", "scale failed");
      this._overlay.setErrors([`model.height: scale failed (${err?.message || String(err)})`]);
      return;
    }

    // Frame after scale; defer until after first render.
    this._scene.onAfterRenderObservable.addOnce(() => {
      this._cameraManager.frameModel(root);
    });
    setTimeout(() => this._cameraManager.frameModel(root), 60);
    this._overlay.setModelStatus("ready", "ok");

    // Prepare binding rules.
    this._bindingController = new BindingController({
      applyFactorToRotation: !!bindingData.applyFactorToRotation,
      onEvent: (evt) => {
        if (evt.level === "error") this._overlay.addError(evt.message);
        else this._overlay.addWarning(evt.message);
      },
    });
    const prep = this._bindingController.prepare(root, bindingData.model?.nodes?.list || []);
    const prepErrors = (prep.errors || []).map((e) => `binding[${e.binding}].${e.field}: ${e.message}`);
    const prepWarnings = (prep.warnings || []).map((w) =>
      w.binding != null ? `binding[${w.binding}].${w.field}: ${w.message}` : w.message,
    );
    if (prepErrors.length) this._overlay.setErrors(prepErrors.slice(0, 6));
    const combinedWarnings = [...configWarnings, ...prepWarnings];
    if (combinedWarnings.length) this._overlay.setWarnings(combinedWarnings.slice(0, 6));

    // Start realtime if available and enabled.
    this._overlay.setRealtimeEnabled(this._realtimeEnabled);
    if (!this._realtimeAvailable || !this._realtimeTopic) {
      this._overlay.setMqttStatus("idle", "realtime disabled");
      return;
    }
    if (!this._realtimeEnabled) {
      this._overlay.setMqttStatus("idle", "realtime off");
      return;
    }

    this._startRealtime();
  }

  _startRealtime() {
    if (!this._bindingData || !this._bindingController || !this._realtimeAvailable || !this._realtimeTopic) {
      this._overlay.setMqttStatus("idle", "realtime disabled");
      return;
    }
    if (!this._realtimeEnabled) {
      this._overlay.setMqttStatus("idle", "realtime off");
      return;
    }

    if (this._mqttClient) {
      this._mqttClient.disconnect();
      this._mqttClient = null;
    }

    this._mqttClient = new MqttWssClient(this._bindingData.mqtt, {
      topic: this._realtimeTopic,
      onStatus: (status, info) => this._overlay.setMqttStatus(status, info || ""),
      onMessage: (msg) => {
        if (!this._bindingController) return;
        const ok = this._bindingController.applyMessage(msg);
        if (ok) this._overlay.setLastMessageTime(Date.now());
      },
      timeoutMs: 5000,
      reconnectErrorThreshold: 3,
    });
    this._mqttClient.connect();
  }

  async _stopRealtime({ disposeController = false } = {}) {
    if (this._mqttClient) {
      this._mqttClient.disconnect();
      this._mqttClient = null;
    }
    try {
      if (this._bindingController) this._bindingController.resetPose();
    } catch { }
    if (disposeController) {
      try {
        if (this._bindingController) this._bindingController.dispose();
      } catch { }
      this._bindingController = null;
      this._bindingData = null;
      this._realtimeTopic = null;
      this._realtimeAvailable = false;
    }
  }

  async _reload() {
    if (this._configUrl) {
      await this._loadFromConfigUrl(this._configUrl);
    } else {
      try {
        window.location.reload();
      } catch { }
    }
  }

  async _setRealtimeEnabled(enabled) {
    this._realtimeEnabled = !!enabled;
    if (!this._configUrl) return;
    if (this._realtimeEnabled) {
      this._startRealtime();
    } else {
      await this._stopRealtime({ disposeController: false });
      this._overlay.setMqttStatus("idle", "realtime off");
    }
  }

  _warnIfConfigUrlLikelyUnencoded() {
    try {
      const params = new URLSearchParams(window.location.search);
      const raw = params.get("configUrl");
      const ws = params.get("ws");
      if (!raw || !ws) return;

      const decoded = decodeURIComponent(raw.trim());
      if (decoded.includes("ws=")) return;

      // Common case: user passes configUrl containing "&ws=..." without encoding, so ws becomes a top-level param.
      this._overlay.addWarning("configUrl seems unencoded; encode it so '&ws=...' stays inside configUrl (use encodeURIComponent).");
    } catch {}
  }

}

// Helper outside class or could be inside; keep inside prototype for encapsulation
App.prototype._getModelUrlFromQuery = function () {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('modelUrl');
    if (!raw) return null;
    const decoded = decodeURIComponent(raw.trim());
    if (!decoded) return null;
    // Basic validation: must look like a glTF/GLB path or at least an http(s) URL
    if (/^https?:\/\//i.test(decoded)) {
      return decoded;
    }
    // Allow relative paths (will be treated as local host load)
    return assetPathV(decoded);
  } catch (e) {
    console.warn('Model URL query parsing failed', e);
    return null;
  }
};

App.prototype._getConfigUrlFromQuery = function () {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get("configUrl");
    if (!raw) return null;
    const decoded = decodeURIComponent(raw.trim());
    if (!decoded) return null;
    const u = new URL(decoded, window.location.href);
    if (!/^https?:$/i.test(u.protocol)) return null;
    return u.toString();
  } catch (e) {
    console.warn("configUrl query parsing failed", e);
    return null;
  }
};

// --- START THE APP ---
new App();
