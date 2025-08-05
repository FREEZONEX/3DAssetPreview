import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader";

/**
 * Manages loading, processing, and manipulating 3D models.
 */
export class ModelManager {
    /** @type {import("@babylonjs/core").Scene} */
    _scene;
    /** @type {Array<{mesh: import("@babylonjs/core").AbstractMesh, initialAbsolutePosition: import("@babylonjs/core").Vector3, direction: import("@babylonjs/core").Vector3}>} */
    _meshData = [];
    /** @type {import("@babylonjs/core").Vector3} */
    _modelCenter;

    /**
     * @param {import("@babylonjs/core").Scene} scene
     */
    constructor(scene) {
        this._scene = scene;
    }

    /**
     * The calculated center of the loaded model.
     */
    get modelCenter() {
        return this._modelCenter;
    }

    /**
     * Loads a 3D model and prepares it for interaction.
     * @param {string} modelPath
     * @returns {Promise<{center: Vector3, size: number}>} Information about the loaded model.
     */
    async load(modelPath) {
        const result = await SceneLoader.ImportMeshAsync(null, "/", modelPath, this._scene);

        const rootMesh = result.meshes[0];
        const boundingInfo = rootMesh.getHierarchyBoundingVectors();
        this._modelCenter = Vector3.Center(boundingInfo.min, boundingInfo.max);

        const allMeshes = rootMesh.getChildMeshes(false);
        allMeshes.forEach(mesh => {
            if (mesh instanceof Mesh && mesh.getTotalVertices() > 0) {
                const meshBoundingInfo = mesh.getBoundingInfo();
                if (meshBoundingInfo) {
                    const meshWorldMatrix = mesh.getWorldMatrix();
                    const localCenter = meshBoundingInfo.boundingSphere.center;
                    const meshWorldCenter = Vector3.TransformCoordinates(localCenter, meshWorldMatrix);
                    const direction = meshWorldCenter.subtract(this._modelCenter).normalize();
                    
                    const initialAbsolutePosition = mesh.getAbsolutePosition().clone();
                    
                    this._meshData.push({
                        mesh: mesh,
                        initialAbsolutePosition: initialAbsolutePosition,
                        direction: direction
                    });
                }
            }
        });

        console.log(`✅ ModelManager: Processed ${this._meshData.length} meshes.`);
        
        const modelSize = Vector3.Distance(boundingInfo.min, boundingInfo.max);
        
        return { center: this._modelCenter, size: modelSize };
    }

    /**
     * Applies an explosion effect to the model.
     * @param {number} explosionFactor
     */
    applyExplosion(explosionFactor) {
        this._meshData.forEach((data) => {
            const worldOffset = data.direction.scale(explosionFactor);
            const newAbsolutePosition = data.initialAbsolutePosition.add(worldOffset);
            data.mesh.setAbsolutePosition(newAbsolutePosition);
        });
    }
}