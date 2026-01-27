import { Quaternion } from "@babylonjs/core/Maths/math.vector";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { parseSignedAxis, unitToMetersScale } from "./axisUnit.js";
import { resolveDelta } from "./payloadParser.js";
import { getTier0Id } from "./nodeId.js";
import { getNodeByPath } from "./nodePath.js";

function asNonEmptyString(value) {
  const s = typeof value === "string" ? value.trim() : "";
  return s ? s : null;
}

function asFiniteNumber(value) {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

function clamp(value, min, max) {
  let v = value;
  if (Number.isFinite(min)) v = Math.max(min, v);
  if (Number.isFinite(max)) v = Math.min(max, v);
  return v;
}

function getChildren(node) {
  if (!node) return [];
  if (typeof node.getChildren === "function") return node.getChildren();
  if (Array.isArray(node.children)) return node.children;
  return [];
}

function traverse(root) {
  const out = [];
  const stack = [root];
  while (stack.length) {
    const node = stack.pop();
    if (!node) continue;
    out.push(node);
    const children = getChildren(node);
    for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
  }
  return out;
}

function axisVector(axis) {
  if (axis === "x") return new Vector3(1, 0, 0);
  if (axis === "y") return new Vector3(0, 1, 0);
  return new Vector3(0, 0, 1);
}

export class BindingController {
  /**
   * @param {{ applyFactorToRotation?: boolean, onEvent?: (evt: { level: "warn"|"error", code: string, message: string }) => void }} options
   */
  constructor(options = {}) {
    this._applyFactorToRotation = !!options.applyFactorToRotation;
    this._onEvent = options.onEvent || null;
    this._prepared = [];
    this._events = new Map(); // code -> count
  }

  /**
   * Prepare node bindings for a loaded model.
   * @param {any} root
   * @param {Array<any>} bindings
   */
  prepare(root, bindings) {
    this.dispose();
    this._prepared = [];

    const errors = [];
    const warnings = [];

    if (!root) {
      errors.push({ message: "Missing model root node" });
      return { ok: false, errors, warnings, activeCount: 0 };
    }
    if (!Array.isArray(bindings) || bindings.length === 0) {
      warnings.push({ message: "No bindings provided" });
      return { ok: true, errors, warnings, activeCount: 0 };
    }

    const nodes = traverse(root);

    /** @type {Map<string, any>} */
    const idToNode = new Map();
    /** @type {Set<string>} */
    const duplicateIds = new Set();
    /** @type {Map<string, any[]>} */
    const nameToNodes = new Map();

    for (const node of nodes) {
      const name = asNonEmptyString(node?.name);
      if (name) {
        const arr = nameToNodes.get(name) || [];
        arr.push(node);
        nameToNodes.set(name, arr);
      }

      const id = getTier0Id(node);
      if (!id) continue;
      if (idToNode.has(id)) {
        duplicateIds.add(id);
      } else {
        idToNode.set(id, node);
      }
    }

    for (const [id] of idToNode) {
      if (duplicateIds.has(id)) {
        idToNode.delete(id);
      }
    }

    bindings.forEach((binding, index) => {
      const selectorNodeId = asNonEmptyString(binding?.nodeID);
      const selectorPath = asNonEmptyString(binding?.path);
      const selectorName = asNonEmptyString(binding?.name);

      const type = asNonEmptyString(binding?.type);
      if (type !== "rotation" && type !== "translation") {
        warnings.push({ binding: index, field: "type", message: `Invalid type: ${String(binding?.type)}` });
      }

      const value = asNonEmptyString(binding?.value);
      if (!value) {
        errors.push({ binding: index, field: "value", message: "Missing value base" });
        return;
      }

      const factor = asFiniteNumber(binding?.factor);
      if (factor == null) {
        errors.push({ binding: index, field: "factor", message: `Invalid factor: ${String(binding?.factor)}` });
        return;
      }

      const { axis, sign } = parseSignedAxis(binding?.axis || "+x");
      const unitScale = unitToMetersScale(binding?.unit);
      const offset = asFiniteNumber(binding?.offset) ?? 0;
      const min = asFiniteNumber(binding?.min);
      const max = asFiniteNumber(binding?.max);

      if (!selectorNodeId && !selectorPath && !selectorName) {
        errors.push({ binding: index, field: "selector", message: "Missing selector: nodeID/path/name" });
        return;
      }

      let node = null;
      let selectorUsed = null;

      if (selectorNodeId) {
        if (duplicateIds.has(selectorNodeId)) {
          errors.push({ binding: index, field: "nodeID", message: `Duplicate tier0Id: ${selectorNodeId}` });
          return;
        }
        const exact = idToNode.get(selectorNodeId);
        if (exact) {
          node = exact;
          selectorUsed = "nodeID";
        }
      }

      if (!node && selectorNodeId) {
        // ID missing → fallback
        if (selectorPath) {
          const resolved = getNodeByPath(root, selectorPath);
          if (resolved.node) {
            node = resolved.node;
            selectorUsed = "path";
          } else if (resolved.error) {
            warnings.push({ binding: index, field: "path", message: `Path fallback failed: ${resolved.error}` });
          }
        }
        if (!node && selectorName) {
          const candidates = nameToNodes.get(selectorName) || [];
          if (candidates.length === 1) {
            node = candidates[0];
            selectorUsed = "name";
          } else if (candidates.length > 1) {
            errors.push({ binding: index, field: "name", message: `Ambiguous name fallback: ${selectorName}` });
            return;
          }
        }
      }

      if (!node && !selectorNodeId) {
        // No ID provided → fallback path then name
        if (selectorPath) {
          const resolved = getNodeByPath(root, selectorPath);
          if (resolved.node) {
            node = resolved.node;
            selectorUsed = "path";
          } else if (resolved.error) {
            warnings.push({ binding: index, field: "path", message: `Path match failed: ${resolved.error}` });
          }
        }
        if (!node && selectorName) {
          const candidates = nameToNodes.get(selectorName) || [];
          if (candidates.length === 1) {
            node = candidates[0];
            selectorUsed = "name";
          } else if (candidates.length > 1) {
            errors.push({ binding: index, field: "name", message: `Ambiguous name match: ${selectorName}` });
            return;
          }
        }
      }

      if (!node) {
        warnings.push({
          binding: index,
          field: "selector",
          message: `Node not found (nodeID/path/name)`,
        });
        return;
      }

      const originalPosition = node.position?.clone?.() || null;
      const usesQuaternion = !!node.rotationQuaternion;
      const originalRotationQuaternion = usesQuaternion ? node.rotationQuaternion.clone() : null;
      const originalRotationEuler = !usesQuaternion && node.rotation?.clone ? node.rotation.clone() : null;

      if (!originalPosition || (!originalRotationQuaternion && !originalRotationEuler)) {
        warnings.push({ binding: index, field: "node", message: "Node missing position/rotation fields" });
        return;
      }

      this._prepared.push({
        bindingIndex: index,
        selectorUsed,
        node,
        originalPosition,
        usesQuaternion,
        originalRotationQuaternion,
        originalRotationEuler,
        rule: {
          type: type === "rotation" ? "rotation" : "translation",
          value,
          axis,
          sign,
          factor,
          unitScale,
          offset,
          min,
          max,
        },
      });
    });

    return { ok: errors.length === 0, errors, warnings, activeCount: this._prepared.length };
  }

  applyMessage(rawMessage) {
    let payload;
    try {
      payload = JSON.parse(rawMessage);
    } catch (err) {
      this._emitOnce("warn", "payload_json_invalid", "Invalid payload JSON");
      return false;
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      this._emitOnce("warn", "payload_not_object", "Payload must be a JSON object");
      return false;
    }

    for (const item of this._prepared) {
      const resolved = resolveDelta(payload, item.rule.value);
      if (!resolved) {
        const base = String(item.rule.value || "").replace(/_(Cur|Init)$/, "");
        if (base) {
          const curKey = `${base}_Cur`;
          // eslint-disable-next-line no-prototype-builtins
          if (!Object.prototype.hasOwnProperty.call(payload, curKey)) {
            this._emitOnce("warn", `missing_${curKey}`, `Missing payload field: ${curKey}`);
          }
        }
        continue;
      }

      let delta = resolved.delta * item.rule.sign;
      delta += item.rule.offset || 0;
      if (item.rule.min != null || item.rule.max != null) {
        delta = clamp(delta, item.rule.min, item.rule.max);
      }

      const node = item.node;
      const axis = item.rule.axis;

      if (item.rule.type === "translation") {
        const meters = delta * item.rule.factor * item.rule.unitScale;
        node.position[axis] = item.originalPosition[axis] + meters;
      } else {
        const degrees = this._applyFactorToRotation ? delta * item.rule.factor : delta;
        const radians = (degrees * Math.PI) / 180;
        if (item.usesQuaternion && item.originalRotationQuaternion) {
          const qDelta = Quaternion.RotationAxis(axisVector(axis), radians);
          node.rotationQuaternion = item.originalRotationQuaternion.multiply(qDelta);
        } else if (item.originalRotationEuler) {
          node.rotation[axis] = item.originalRotationEuler[axis] + radians;
        }
      }
    }

    return true;
  }

  resetPose() {
    for (const item of this._prepared) {
      const node = item.node;
      if (node?.position && item.originalPosition) node.position.copyFrom(item.originalPosition);
      if (item.usesQuaternion && item.originalRotationQuaternion) {
        node.rotationQuaternion = item.originalRotationQuaternion.clone();
      } else if (node?.rotation && item.originalRotationEuler) {
        node.rotation.copyFrom(item.originalRotationEuler);
      }
    }
  }

  dispose() {
    this.resetPose();
    this._prepared = [];
    this._events.clear();
  }

  _emitOnce(level, code, message) {
    const count = this._events.get(code) || 0;
    this._events.set(code, count + 1);
    if (count > 0) return;
    if (this._onEvent) this._onEvent({ level, code, message });
  }
}
