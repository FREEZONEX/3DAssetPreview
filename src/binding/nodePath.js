function normalizePathSegments(path) {
  const parts = String(path || "")
    .split("/")
    .map((p) => p.trim())
    .filter(Boolean);

  // Common backend prefix: "Scene/..."
  if (parts[0] === "Scene") parts.shift();
  // Some dumps include "__root__" prefix
  if (parts[0] === "__root__") parts.shift();

  return parts;
}

function getChildren(node) {
  if (!node) return [];
  if (typeof node.getChildren === "function") return node.getChildren();
  if (Array.isArray(node.children)) return node.children;
  return [];
}

export function getNodeByPath(root, path) {
  const parts = normalizePathSegments(path);
  if (!root || parts.length === 0) return { node: null, error: "empty_path" };

  let current = root;
  if (current?.name && parts[0] === current.name) {
    parts.shift();
  }

  for (const part of parts) {
    const children = getChildren(current);
    const matches = children.filter((c) => c?.name === part);
    if (matches.length === 0) return { node: null, error: `not_found:${part}` };
    if (matches.length > 1) return { node: null, error: `ambiguous:${part}` };
    current = matches[0];
  }

  return { node: current, error: null };
}

