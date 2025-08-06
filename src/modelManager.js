import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { PBRMaterial } from "@babylonjs/core/Materials/pbr/pbrMaterial";
import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";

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
    /** @type {import("@babylonjs/core").AbstractMesh} */
    _rootMesh;
    /** @type {import("@babylonjs/core").AbstractMesh} */
    _groundMesh;
    /** @type {import("@babylonjs/core").Vector3} */
    _groundInitialPosition;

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
     * The root mesh of the loaded model.
     */
    getRootMesh() {
        return this._rootMesh;
    }

    /**
     * Loads a 3D model and prepares it for interaction.
     * @param {string} modelPath
     * @returns {Promise<ModelManager>} The instance of the model manager.
     */
    async load(modelPath) {
        const result = await SceneLoader.ImportMeshAsync(null, "/", modelPath, this._scene);

        this._rootMesh = result.meshes[0];
        const boundingInfo = this._rootMesh.getHierarchyBoundingVectors();
        this._modelCenter = Vector3.Center(boundingInfo.min, boundingInfo.max);

        // Create a sphere for visualizing the model center
        const centerSphere = MeshBuilder.CreateSphere("centerSphere", { diameter: 0.1 }, this._scene);
        centerSphere.position = this._modelCenter;
        const sphereMaterial = new StandardMaterial("centerSphereMaterial", this._scene);
        sphereMaterial.diffuseColor = new Color3(1, 0, 0); // Red
        centerSphere.material = sphereMaterial;
        centerSphere.isPickable = false;

        // Find and store the ground mesh
        this._groundMesh = this._scene.getMeshByName("BackgroundPlane");
        if (this._groundMesh) {
            this._groundInitialPosition = this._groundMesh.position.clone();
        }

        const allMeshes = this._rootMesh.getChildMeshes(false);
        allMeshes.forEach(mesh => {
            if (mesh instanceof Mesh && mesh.getTotalVertices() > 0) {
                if (mesh.material instanceof PBRMaterial) {
                    const pbrMaterial = mesh.material;
                    pbrMaterial.metallic = 0.85;
                    pbrMaterial.roughness = 0.1;
                    //pbrMaterial.albedoColor = new Color3(1, 1, 1); // Red diffuse
                    pbrMaterial.emissiveIntensity /= 2;
                    
                    //pbrMaterial.subSurface.isRefractionEnabled = true;
                    //pbrMaterial.subSurface.refractionIntensity = 0.8;
                    pbrMaterial.subSurface.tintColor = new Color3(0.5, 0.5, 0.5); // Gray tint
                    
                    pbrMaterial.clearCoat.isEnabled = true;
                    pbrMaterial.clearCoat.intensity = 0.8;
                }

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

        console.log(`✅ ModelManager: Applied PBR properties and processed ${this._meshData.length} meshes.`);
        
        return this;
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

        // Move the ground plane down at the same speed as the explosion
        if (this._groundMesh) {
            const groundOffset = new Vector3(0, -explosionFactor, 0);
            this._groundMesh.position = this._groundInitialPosition.add(groundOffset);
        }
    }
}


