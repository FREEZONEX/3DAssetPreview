import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { ExplosionStrategy } from "./ExplosionStrategy.js";

/**
 * An explosion strategy that moves parts outwards, scaled inversely to the model's dimensions.
 * This creates a more space-filling, uniform explosion.
 */
export class SpaceFillingStrategy extends ExplosionStrategy {
    /**
     * @override
     */
    apply(modelData, explosionFactor) {
        const { meshData, modelSize } = modelData;

        if (!modelSize || (modelSize.x === 0 && modelSize.y === 0 && modelSize.z === 0)) {
            console.warn("SpaceFillingStrategy requires a valid modelSize.");
            // Fallback to a simple upward explosion if modelSize is not available
            const upwardDirection = new Vector3(0, 1, 0);
            meshData.forEach((data) => {
                const worldOffset = upwardDirection.scale(explosionFactor);
                const newAbsolutePosition = data.initialAbsolutePosition.add(worldOffset);
                data.mesh.setAbsolutePosition(newAbsolutePosition);
            });
            return;
        }

        // Find the largest dimension to use as a normalization factor
        const maxDim = Math.max(modelSize.x, modelSize.y, modelSize.z);

        // Calculate the inverse scaling factor. We add a small epsilon to avoid division by zero.
        const epsilon = 1e-6;
        const scale = new Vector3(
            maxDim / (modelSize.x + epsilon),
            maxDim / (modelSize.y + epsilon),
            maxDim / (modelSize.z + epsilon)
        );

        meshData.forEach((data) => {
            // The original direction vector for the mesh part
            const originalDirection = data.direction;

            // Scale the direction based on the inverse model dimensions
            const scaledDirection = originalDirection.multiply(scale).normalize();

            const worldOffset = scaledDirection.scale(explosionFactor);
            const newAbsolutePosition = data.initialAbsolutePosition.add(worldOffset);
            data.mesh.setAbsolutePosition(newAbsolutePosition);
        });
    }
}
