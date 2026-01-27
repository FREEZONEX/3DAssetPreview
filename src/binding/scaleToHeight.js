import { Vector3 } from "@babylonjs/core/Maths/math.vector";

function getHierarchyBounds(root) {
  if (!root || typeof root.getHierarchyBoundingVectors !== "function") {
    throw new Error("scaleToHeight: root mesh does not support getHierarchyBoundingVectors()");
  }
  root.computeWorldMatrix(true);
  return root.getHierarchyBoundingVectors(true);
}

export function scaleRootToHeight(rootMesh, targetHeightMeters) {
  const height = Number(targetHeightMeters);
  if (!Number.isFinite(height) || height <= 0) {
    throw new Error(`scaleToHeight: invalid target height: ${targetHeightMeters}`);
  }

  const before = getHierarchyBounds(rootMesh);
  const beforeHeight = before.max.y - before.min.y;
  if (!Number.isFinite(beforeHeight) || beforeHeight <= 0) {
    throw new Error(`scaleToHeight: invalid current height: ${beforeHeight}`);
  }

  const bottomCenterBefore = new Vector3(
    (before.min.x + before.max.x) / 2,
    before.min.y,
    (before.min.z + before.max.z) / 2,
  );

  const scaleFactor = height / beforeHeight;
  rootMesh.scaling.scaleInPlace(scaleFactor);

  const afterScale = getHierarchyBounds(rootMesh);
  const bottomCenterAfter = new Vector3(
    (afterScale.min.x + afterScale.max.x) / 2,
    afterScale.min.y,
    (afterScale.min.z + afterScale.max.z) / 2,
  );

  // Keep bottom-center anchored in world space.
  const anchorDelta = bottomCenterBefore.subtract(bottomCenterAfter);
  rootMesh.position.addInPlace(anchorDelta);

  const after = getHierarchyBounds(rootMesh);
  const afterHeight = after.max.y - after.min.y;

  return { scaleFactor, beforeHeight, afterHeight };
}

