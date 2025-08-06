/**
 * @typedef {import("@babylonjs/core").AbstractMesh} AbstractMesh
 * @typedef {import("@babylonjs/core").Vector3} Vector3
 */

/**
 * @typedef {object} ModelData
 * @property {Array<{mesh: AbstractMesh, initialAbsolutePosition: Vector3, direction: Vector3}>} meshData
 * @property {Vector3} modelCenter
 * @property {Vector3} modelSize
 */

/**
 * Base class for an explosion strategy (Interface).
 * All concrete strategies should extend this class.
 */
export class ExplosionStrategy {
    /**
     * Applies the explosion effect to a set of meshes.
     * This method must be overridden by concrete implementations.
     * @param {ModelData} modelData - The model data to transform.
     * @param {number} explosionFactor - The intensity of the explosion.
     */
    apply(modelData, explosionFactor) {
        throw new Error("'apply' method must be implemented by concrete strategies.");
    }
}
