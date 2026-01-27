function isPlainObject(value) {
  return !!value && typeof value === "object" && (value.constructor === Object || Object.getPrototypeOf(value) === null);
}

function findTier0IdInValue(value, depth, maxDepth, seen) {
  if (depth > maxDepth) return null;
  if (!value || typeof value !== "object") return null;
  if (seen.has(value)) return null;
  seen.add(value);

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findTier0IdInValue(item, depth + 1, maxDepth, seen);
      if (found) return found;
    }
    return null;
  }

  if (!isPlainObject(value)) {
    // Avoid traversing engine objects / classes.
    return null;
  }

  if (typeof value.tier0Id === "string" && value.tier0Id.trim()) {
    return value.tier0Id.trim();
  }

  for (const key of Object.keys(value)) {
    const found = findTier0IdInValue(value[key], depth + 1, maxDepth, seen);
    if (found) return found;
  }

  return null;
}

export function getNodeExtras(node) {
  const meta = node?.metadata;
  const extras = meta?.gltf?.extras;
  return extras && typeof extras === "object" ? extras : null;
}

export function getTier0Id(node, options = {}) {
  const { maxDepth = 6 } = options;
  const extras = getNodeExtras(node);
  if (!extras) return null;
  return findTier0IdInValue(extras, 0, maxDepth, new Set());
}

