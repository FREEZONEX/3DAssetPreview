import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { MultiMaterial } from "@babylonjs/core/Materials/multiMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { scaleRootToHeight } from "./binding/scaleToHeight.js";

/**
 * @typedef {import("./strategies/ExplosionStrategy.js").ExplosionStrategy} ExplosionStrategy
 */

/**
 * Manages loading, processing, and manipulating 3D models.
 */
export class ModelManager {
    /** @type {import("@babylonjs/core").Scene} */
    _scene;
    /** @type {{meshData: Array<{mesh: import("@babylonjs/core").AbstractMesh, initialAbsolutePosition: import("@babylonjs/core").Vector3, direction: import("@babylonjs/core").Vector3}>, modelCenter: import("@babylonjs/core").Vector3, modelSize: import("@babylonjs/core").Vector3}} */
    _modelData = { meshData: [], modelCenter: null, modelSize: null };
    /** @type {import("@babylonjs/core").AbstractMesh} */
    _rootMesh;
    /** @type {import("@babylonjs/core").AbstractMesh} */
    _groundMesh;
    /** @type {import("@babylonjs/core").Vector3} */
    _groundInitialPosition;
    /** @type {ExplosionStrategy} */
    _explosionStrategy;

    /**
     * @param {import("@babylonjs/core").Scene} scene
     */
    constructor(scene) {
        this._scene = scene;
    }

    /**
     * The root mesh of the loaded model.
     */
    getRootMesh() {
        return this._rootMesh;
    }

    /**
     * Dispose current model meshes and reset cached state.
     */
    disposeCurrentModel() {
        if (this._rootMesh) {
            try {
                this._rootMesh.dispose(false, true);
            } catch { }
        }
        this._rootMesh = null;
        this._modelData = { meshData: [], modelCenter: null, modelSize: null };
    }

    /**
     * Sets the explosion strategy to use.
     * @param {ExplosionStrategy} strategy
     */
    setExplosionStrategy(strategy) {
        this._explosionStrategy = strategy;
    }

    /**
     * Loads a 3D model and prepares it for interaction.
     * @param {string} modelPath
     * @returns {Promise<ModelManager>} The instance of the model manager.
     */
    async load(modelPath) {
        return /^https?:\/\//i.test(modelPath)
            ? this.loadFromUrl(modelPath)
            : this.loadFromLocalHost(modelPath);
    }

    /**
     * Loads a model from the local host public root ("/" rootUrl).
     * @param {string} modelPath
     * @returns {Promise<ModelManager>}
     */
    async loadFromLocalHost(modelPath) {
        const result = await SceneLoader.ImportMeshAsync(null, "/", modelPath, this._scene);
        this._postProcessImported(result, `Local model loaded: ${modelPath}`);
        return this;
    }

    /**
     * Loads a model from a full remote URL (http/https). Example:
     *   await modelManager.loadFromUrl("https://example.com/assets/robot.glb");
     * the model will be added into the parameters
     * http://localhost:5173/?modelUrl=https://supos-demo.supos.app:8443/minio/inter/supos/Test_3.glb
     * 
     * Handles extraction of rootUrl and file name for Babylon's loader.
     * @param {string} url
     * @returns {Promise<ModelManager>}
     */
    async loadFromUrl(url) {
        if (!/^https?:\/\//i.test(url)) {
            console.warn("loadFromUrl called with non-URL; falling back to load().");
            return this.load(url);
        }
        // Split into rootUrl + file name (keeping query string on file if present)
        const lastSlash = url.lastIndexOf("/");
        if (lastSlash === -1 || lastSlash === url.length - 1) {
            throw new Error("Invalid model URL: " + url);
        }
        const rootUrl = url.substring(0, lastSlash + 1); // include trailing slash
        const fileName = url.substring(lastSlash + 1); // may contain ?query
        const result = await SceneLoader.ImportMeshAsync(null, rootUrl, fileName, this._scene);
        this._postProcessImported(result, `Remote model loaded from ${url}`);
        return this;
    }

    /**
     * Shared post-import processing for both local and remote loads.
     * @param {import("@babylonjs/core/Loading/sceneLoader").IImportedMeshAsyncResult} result
     * @param {string} logMsg
     * @private
     */
    _postProcessImported(result, logMsg) {
        this._rootMesh = result.meshes[0];
        this._rebuildModelData();

        this._groundMesh = this._scene.getMeshByName("BackgroundPlane");
        if (this._groundMesh) {
            this._groundInitialPosition = this._groundMesh.position.clone();
        }

        const allMeshes = this._rootMesh.getChildMeshes(false);
        allMeshes.forEach(mesh => {
            if (mesh instanceof Mesh && mesh.getTotalVertices() > 0) {
                // Material tweaks and ensure double-sided rendering
                let mat = mesh.material;
                // SAFETY: if this material instance is shared with meshes outside the imported root,
                // clone it so our changes won't affect environment or other scene content.
                if (mat && typeof mat.getScene === "function") {
                    const sharedOutsideRoot = mat.getScene().meshes.some(m => m.material === mat && !m.isDescendantOf(this._rootMesh));
                    if (sharedOutsideRoot && typeof mat.clone === "function") {
                        const cloned = mat.clone((mat.name || "material") + "_forModel");
                        if (cloned) {
                            mesh.material = cloned;
                            mat = cloned;
                        }
                    }
                }
                if (mat instanceof PBRMaterial) {
                    const pbrMaterial = mat;
                    pbrMaterial.metallic = 0.9;
                    pbrMaterial.roughness = 0.2;
                    pbrMaterial.emissiveIntensity /= 2;
                    pbrMaterial.clearCoat.isEnabled = true;
                    pbrMaterial.clearCoat.intensity = 0.8;
                    // Double-sided rendering for PBR
                    pbrMaterial.backFaceCulling = false;
                    pbrMaterial.twoSidedLighting = true;
                } else if (mat instanceof StandardMaterial) {
                    // Double-sided rendering for Standard materials
                    mat.backFaceCulling = false;
                } else if (mat instanceof MultiMaterial) {
                    // Handle MultiMaterial by applying to each sub-material when possible
                    // If the MultiMaterial itself is shared outside the root, clone it first
                    const scene = this._scene;
                    const multi = mat;
                    const multiSharedOutside = scene.meshes.some(m => m.material === multi && !m.isDescendantOf(this._rootMesh));
                    let localMulti = multi;
                    if (multiSharedOutside && typeof multi.clone === "function") {
                        const clonedMulti = multi.clone((multi.name || "multi") + "_forModel");
                        if (clonedMulti) {
                            mesh.material = clonedMulti;
                            localMulti = clonedMulti;
                        }
                    }
                    const subs = (localMulti.subMaterials || []).slice();
                    for (let i = 0; i < subs.length; i++) {
                        let sub = subs[i];
                        // If sub-material is shared outside, clone before mutating
                        if (sub && typeof sub.getScene === "function") {
                            const subSharedOutside = sub.getScene().meshes.some(m => m.material === sub && !m.isDescendantOf(this._rootMesh));
                            if (subSharedOutside && typeof sub.clone === "function") {
                                const clonedSub = sub.clone((sub.name || "sub") + "_forModel");
                                if (clonedSub) {
                                    subs[i] = clonedSub;
                                    sub = clonedSub;
                                    localMulti.subMaterials = subs;
                                }
                            }
                        }
                        if (sub instanceof PBRMaterial) {
                            sub.backFaceCulling = false;
                            sub.twoSidedLighting = true;
                        } else if (sub instanceof StandardMaterial) {
                            sub.backFaceCulling = false;
                        }
                    }
                }
                // Note: explosion data will be rebuilt after this loop via _rebuildModelData().
            }
        });

        // Rebuild explosion cache using final transforms after material tweaks.
        this._rebuildModelData();
        console.log(`✅ ModelManager: ${logMsg}; processed ${this._modelData.meshData.length} meshes.`);
    }

    /**
     * Scale the loaded model uniformly to a target height (meters), keeping bottom-center anchored.
     * Rebuilds cached explosion data after scaling.
     * @param {number} heightMeters
     */
    scaleToHeight(heightMeters) {
        if (!this._rootMesh) return null;
        const result = scaleRootToHeight(this._rootMesh, heightMeters);
        this._rebuildModelData();
        return result;
    }

    /**
     * Rebuild cached aggregate bounds and explosion vectors based on current world transforms.
     * @private
     */
    _rebuildModelData() {
        if (!this._rootMesh) return;

        const boundingInfo = this._rootMesh.getHierarchyBoundingVectors();
        this._modelData.modelCenter = Vector3.Center(boundingInfo.min, boundingInfo.max);
        this._modelData.modelSize = boundingInfo.max.subtract(boundingInfo.min);
        this._modelData.meshData = [];

        const allMeshes = this._rootMesh.getChildMeshes(false);
        allMeshes.forEach((mesh) => {
            if (!(mesh instanceof Mesh) || mesh.getTotalVertices() <= 0) return;
            const meshBoundingInfo = mesh.getBoundingInfo();
            if (!meshBoundingInfo) return;
            const meshWorldMatrix = mesh.getWorldMatrix();
            const localCenter = meshBoundingInfo.boundingSphere.center;
            const meshWorldCenter = Vector3.TransformCoordinates(localCenter, meshWorldMatrix);
            const direction = meshWorldCenter.subtract(this._modelData.modelCenter).normalize();
            const initialAbsolutePosition = mesh.getAbsolutePosition().clone();
            this._modelData.meshData.push({ mesh, initialAbsolutePosition, direction });
        });
    }

    /**
     * Applies an explosion effect to the model using the current strategy.
     * @param {number} explosionFactor
     */
    applyExplosion(explosionFactor) {
        if (!this._explosionStrategy) {
            console.warn("No explosion strategy has been set.");
            return;
        }
        if (!this._rootMesh || !this._modelData.meshData.length) {
            // Nothing loaded yet; silently ignore to allow rest of app to function.
            return;
        }

        // Delegate the explosion logic to the current strategy
        this._explosionStrategy.apply(this._modelData, explosionFactor);

        // The ground plane can still be handled separately if desired,
        // or its logic could be moved into the strategies themselves.
        if (this._groundMesh) {
            const groundOffset = new Vector3(0, -explosionFactor, 0);
            this._groundMesh.position = this._groundInitialPosition.add(groundOffset);
        }
    }
}

