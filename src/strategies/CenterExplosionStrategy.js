import { ExplosionStrategy } from "./ExplosionStrategy.js";

/**
 * An explosion strategy where meshes move away from a central point.
 */
export class CenterExplosionStrategy extends ExplosionStrategy {
    /**
     * @override
     */
    apply(modelData, explosionFactor) {
        modelData.meshData.forEach((data) => {
            const worldOffset = data.direction.scale(explosionFactor);
            const newAbsolutePosition = data.initialAbsolutePosition.add(worldOffset);
            data.mesh.setAbsolutePosition(newAbsolutePosition);
        });
    }
}
