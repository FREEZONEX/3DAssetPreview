# 3D Asset Viewer Refactor Plan (GPT)

This plan restructures the project for clearer boundaries, extensibility, and maintainability while preserving current behavior. It is organized as numbered tasks with dependencies, concrete edits, and verification steps.

Scope: plan only; no code changes in this commit.

---

## Task T01 — Introduce AppContext and EventBus
- Goal: Establish a shared application context and a lightweight event bus to decouple modules.
- Impacted files:
  - Add: `src/core/EventBus.js`, `src/app/AppContext.js`
  - Edit: `src/main.js` (construct and pass context)
- Concrete edits:
  - Create `EventBus.js` with `on(event, handler)`, `off`, `emit`, and typed JSDoc payloads.
  - Create `AppContext.js` exposing references to `engine`, `scene`, `cameraManager`, `modelManager`, `ui`, `eventBus`, and `config`.
  - In `main.js`, instantiate `EventBus` and `AppContext` after managers are created; store in a local variable (no behavior change yet).
- Commands/tests to run:
  - `npm ci`
  - `npm run build`
  - `npm run dev` and load the app (ensure no regressions)
- Acceptance criteria:
  - App builds and runs exactly as before.
  - No console errors; context created and logged once.
- Dependencies: none

## Task T02 — Feature Interface and Explosion Feature
- Goal: Formalize feature plugins and move explosion wiring into a feature.
- Impacted files:
  - Add: `src/core/IViewerFeature.js`, `src/features/explosion/ExplosionFeature.js`
  - Edit: `src/main.js` (register feature) and `src/JsonUIManager.js` (emit event names, not direct wiring)
- Concrete edits:
  - Define `IViewerFeature` with `init(ctx)`, `onSceneReady()`, `onModelLoaded(root)`, `dispose()`.
  - Implement `ExplosionFeature` subscribing to UI slider via `eventBus` (e.g., `ui.slider.changed`) and calling `ModelManager.applyExplosion`.
  - Update `main.js` to register and initialize `ExplosionFeature`; remove direct slider→model wiring from `main.js`.
- Commands/tests to run:
  - `npm run build`
  - Manual: move slider — explosion behavior unchanged.
- Acceptance criteria:
  - Explosion works identically; feature can be toggled on/off by registration.
- Dependencies: T01

## Task T03 — Split SceneManager into Environment, Lighting, PostProcessing
- Goal: Separate concerns in scene setup for clarity and future flexibility.
- Impacted files:
  - Add: `src/scene/Environment.js`, `src/scene/Lighting.js`, `src/scene/PostProcessing.js`
  - Edit: `src/sceneManager.js` (delegate responsibilities), `src/main.js` (import path if renamed)
- Concrete edits:
  - Extract environment setup (default skybox/ground/env texture) to `Environment`.
  - Extract light + shadows to `Lighting`.
  - Extract post-processing registration (SSAO, shadow casters) to `PostProcessing`.
  - Keep `SceneManager` API the same; it composes these modules.
- Commands/tests to run:
  - `npm run build`
  - Manual: verify ground, lighting, shadows are present as before.
- Acceptance criteria:
  - Visual output matches current scene.
  - `setupPostProcessing` still logs and adds shadow casters.
- Dependencies: none

## Task T04 — CapabilityDetector and PostFX Profiles
- Goal: Enable conditional post-processing/shadow quality based on device capability.
- Impacted files:
  - Add: `src/services/CapabilityDetector.js`, `src/scene/PostFXProfiles.js`
- Edit: `src/scene/PostProcessing.js` to choose a profile based on capability
- Concrete edits:
  - Implement capability checks (mobile detection, renderer info, performance budget heuristics).
  - Define profiles (e.g., `low`, `medium`, `high`) enabling SSAO2 only when suitable.
  - Wire selection into post-processing setup.
- Commands/tests to run:
  - `npm run build`
  - Manual: on desktop, profile selects medium/high; on Android, SSAO stays disabled.
- Acceptance criteria:
  - No runtime errors; profiles switch without visual glitches.
- Dependencies: T03

## Task T05 — Input Strategies (Mouse, Touch, Gyro)
- Goal: Encapsulate input behaviors in strategies instead of embedding within `CameraManager`.
- Impacted files:
  - Add: `src/camera/inputs/MouseInputStrategy.js`, `src/camera/inputs/TouchInputStrategy.js`, `src/camera/inputs/GyroInputStrategy.js`
  - Edit: `src/cameraManager.js` (compose strategies, expose `setDeviceOrientationEnabled` via strategy)
  - Edit: `src/JsonUIManager.js` (emit gyro toggle event)
- Concrete edits:
  - Move custom two-finger Mode A code into `TouchInputStrategy.attach(canvas, camera)`.
  - Wrap deviceorientation handling in `GyroInputStrategy` with smoothing and baseline.
  - Let `CameraManager` select strategy based on device or UI event via `eventBus`.
- Commands/tests to run:
  - `npm run build`
  - Manual: touch pan/rotate/zoom behave as before; gyro toggle works and detaches/attaches inputs properly.
- Acceptance criteria:
  - Parity with current gestures and gyro behavior; no duplicate listeners.
- Dependencies: T01

## Task T06 — ModelSourceFactory and Loaders
- Goal: Decouple model source selection and support additional schemes.
- Impacted files:
  - Add: `src/model/loaders/LocalLoader.js`, `src/model/loaders/RemoteLoader.js`, `src/model/ModelSourceFactory.js`
  - Edit: `src/modelManager.js` (`load()` delegates to factory)
- Concrete edits:
  - Implement loaders with a common interface `load(path, scene)` returning `IImportedMeshAsyncResult`.
  - Parse URL to select loader; preserve current local “/” base and remote root+file split behavior.
- Commands/tests to run:
  - `npm run build`
  - Manual: load with `?modelUrl=/TestModel/robot.glb` and with remote HTTPS URL.
- Acceptance criteria:
  - Both local and remote loading work as before; errors logged consistently.
- Dependencies: none

## Task T07 — MaterialPolicy Service
- Goal: Centralize material modifications and cloning to avoid code duplication.
- Impacted files:
  - Add: `src/model/materials/MaterialPolicy.js`
  - Edit: `src/modelManager.js` (replace inline PBR/Standard/MultiMaterial tweaks with service calls)
- Concrete edits:
  - Add `ensureLocalMaterial(mesh)` to clone shared materials safely.
  - Add `applyViewingTweaks(material)` for backFaceCulling/twoSided/etc.
  - Apply to single and multi-material cases.
- Commands/tests to run:
  - `npm run build`
  - Manual: verify double-sided rendering still works; no materials unexpectedly shared.
- Acceptance criteria:
  - Visual parity; fewer responsibilities in `ModelManager`.
- Dependencies: T06 (optional)

## Task T08 — UI Adapter and Control Names Config
- Goal: Isolate Babylon GUI specifics behind an adapter and centralize control-name mapping.
- Impacted files:
  - Add: `src/ui/config/uiNames.js`, `src/ui/JsonUIAdapter.js`
  - Edit: `src/JsonUIManager.js` (use config + adapter, emit via `eventBus`)
- Concrete edits:
  - Create a map of control names with validation; remove literals in code.
  - Move icon setup/pointer blocker enforcement into adapter methods.
  - Replace `alert` usage with an in-canvas toast panel (Babylon GUI) helper.
- Commands/tests to run:
  - `npm run build`
  - Manual: verify slider, home, expand, and gyro buttons function; icon swap works.
- Acceptance criteria:
  - Same UI behavior; adapter boundary makes switching GUI approach possible.
- Dependencies: T01

## Task T09 — Logger Service
- Goal: Standardize logging and integrate with vConsole on mobile.
- Impacted files:
  - Add: `src/services/Logger.js`
  - Edit: replace `console.*` calls in: `src/main.js`, `src/cameraManager.js`, `src/sceneManager.js`, `src/modelManager.js`, `src/JsonUIManager.js`
- Concrete edits:
  - Implement `Logger` with levels (debug/info/warn/error) and no-op in production if desired.
  - Forward to `console` and optionally to vConsole; allow runtime toggle via query param.
- Commands/tests to run:
  - `npm run build`
  - Manual: logs appear with consistent prefix; can be silenced via config.
- Acceptance criteria:
  - No direct `console` usage where `Logger` is available; behavior unchanged.
- Dependencies: none

## Task T10 — AssetResolver Service
- Goal: Consolidate `assetPath`/`assetPathV` into a service and keep current API.
- Impacted files:
  - Add: `src/services/AssetResolver.js`
  - Edit: `src/assetPath.js` (delegate to service), call sites (`src/main.js`, `src/JsonUIManager.js`, `src/sceneManager.js`)
- Concrete edits:
  - Provide a single place to compute base url and version query; preserve backward compatibility.
- Commands/tests to run:
  - `npm run build`
  - Manual: ensure assets load under different `BASE_URL` (build + `vite preview`); version query applied.
- Acceptance criteria:
  - No broken asset URLs; versioning still works.
- Dependencies: none

## Task T11 — Error Overlay / Toast
- Goal: Improve user feedback with a non-blocking in-canvas toast/overlay.
- Impacted files:
  - Add: `src/ui/components/Toast.js`
  - Edit: `src/main.js`, `src/JsonUIManager.js` (replace `alert` and raw logs for user-facing messages)
- Concrete edits:
  - Implement a lightweight toast using Babylon GUI; queued messages with auto-dismiss.
  - Use it for gyro permission/origin errors and model load failures.
- Commands/tests to run:
  - `npm run build`
  - Manual: toggle gyro on HTTP origin → toast explaining HTTPS requirement.
- Acceptance criteria:
  - No blocking `alert`; clear, readable overlay messages.
- Dependencies: T08 (GUI adapter)

## Task T12 — Linting/Formatting Baseline
- Goal: Add ESLint and Prettier to ensure consistent style and spot issues.
- Impacted files:
  - Add: `.eslintrc.cjs`, `.prettierrc`, `.eslintignore`
  - Edit: `package.json` scripts: `lint`, `format`
- Concrete edits:
  - Configure ESLint for ES modules and browser; add Babylon globals if needed.
  - Configure Prettier; set max line length; align with current code style.
- Commands/tests to run:
  - `npm run lint`
  - `npm run format` (dry-run optionally)
- Acceptance criteria:
  - Lint passes or reports actionable items; formatting consistent.
- Dependencies: none

## Task T13 — Utility and Strategy Tests (Optional, Incremental)
- Goal: Introduce lightweight unit tests for pure logic.
- Impacted files:
  - Add: `tests/assetPath.test.js`, `tests/spaceFillingStrategy.test.js` (or similar), test runner config (e.g., Vitest)
  - Edit: `package.json` scripts: `test`
- Concrete edits:
  - Add tests for `assetPath`/`assetPathV` edge cases and SpaceFilling normalization math.
  - Use Vitest for quick integration with Vite.
- Commands/tests to run:
  - `npm run test`
- Acceptance criteria:
  - Tests pass locally; CI-ready.
- Dependencies: T10 (asset), existing strategies

## Task T14 — Folder Restructure and Import Updates
- Goal: Adopt the proposed folder layout; update imports without behavior change.
- Impacted files:
  - Move/rename:
    - `src/main.js` → keep as bootstrap; move App into `src/app/App.js`
    - `src/sceneManager.js` → `src/scene/SceneManager.js`
    - Others as introduced above
  - Edit: all import paths accordingly
- Concrete edits:
  - Use `git mv` to preserve history.
  - Keep entry `src/main.js` minimal: instantiate `App`.
- Commands/tests to run:
  - `npm run build`
  - `npm run dev` and smoke test all features
- Acceptance criteria:
  - App behavior unchanged; all imports resolved.
- Dependencies: T02–T11 (do restructuring after features are introduced to reduce merge risk)

---

## Rollout Notes
- Prefer small, PR-sized increments per task.
- Keep behavior parity after each task; use console screenshots for visual parity checks.
- Consider enabling HTTPS in dev (`npm run dev:https`) for gyro testing.

## Quick Reference Commands
- Dev (HTTP): `npm run dev:http`
- Dev (HTTPS): `npm run dev:https`
- Build: `npm run build`
- Preview: `npm run preview`

