import { redactUrl } from "./redactUrl.js";

function asNonEmptyString(value) {
  const s = typeof value === "string" ? value.trim() : "";
  return s ? s : null;
}

function asFiniteNumber(value) {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

function pushError(errors, path, message) {
  errors.push({ path, message });
}

function pushWarning(warnings, path, message) {
  warnings.push({ path, message });
}

function normalizeConfigUrl(input) {
  const raw = asNonEmptyString(input);
  if (!raw) return null;
  try {
    const u = new URL(raw, window.location.href);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.toString();
  } catch {
    return null;
  }
}

function validateBindingData(json) {
  /** @type {Array<{path:string,message:string}>} */
  const errors = [];
  /** @type {Array<{path:string,message:string}>} */
  const warnings = [];

  if (!json || typeof json !== "object") {
    pushError(errors, "$", "Response is not an object");
    return { ok: false, errors, warnings, data: null, topic: null, realtimeAvailable: false };
  }

  const code = json.code;
  if (code !== 200) {
    pushError(errors, "code", `Expected code == 200, got ${String(code)}`);
    const msg = asNonEmptyString(json.msg);
    if (msg) pushError(errors, "msg", msg);
    return { ok: false, errors, warnings, data: null, topic: null, realtimeAvailable: false };
  }

  const data = json.data;
  if (!data || typeof data !== "object") {
    pushError(errors, "data", "Missing data object");
    return { ok: false, errors, warnings, data: null, topic: null, realtimeAvailable: false };
  }

  const model = data.model;
  if (!model || typeof model !== "object") pushError(errors, "data.model", "Missing model object");

  const fileUrl = asNonEmptyString(model?.fileUrl);
  if (!fileUrl) pushError(errors, "data.model.fileUrl", "Missing model fileUrl");

  const height = asFiniteNumber(model?.height);
  if (height == null || height <= 0) pushError(errors, "data.model.height", "height must be a finite number > 0");

  const list = model?.nodes?.list;
  if (!Array.isArray(list)) pushError(errors, "data.model.nodes.list", "nodes.list must be an array");

  const mqtt = data.mqtt;
  if (!mqtt || typeof mqtt !== "object") {
    pushWarning(warnings, "data.mqtt", "Missing mqtt config (realtime will be disabled)");
  }

  const host = asNonEmptyString(mqtt?.host);
  const wssPort = asFiniteNumber(mqtt?.wssPort);
  const clientId = asNonEmptyString(mqtt?.clientId);
  const username = asNonEmptyString(mqtt?.username);
  const path = asNonEmptyString(mqtt?.path) || "/mqtt";

  const topic =
    asNonEmptyString(mqtt?.topic) ||
    asNonEmptyString(data?.topicMapping?.topic) ||
    null;

  const realtimeAvailable = !!(host && wssPort != null && clientId && username && topic);
  if (!realtimeAvailable) {
    pushWarning(warnings, "data.mqtt", "Realtime config is incomplete; realtime will be disabled");
    if (!host) pushWarning(warnings, "data.mqtt.host", "Missing host");
    if (wssPort == null) pushWarning(warnings, "data.mqtt.wssPort", "Missing wssPort");
    if (!clientId) pushWarning(warnings, "data.mqtt.clientId", "Missing clientId");
    if (!username) pushWarning(warnings, "data.mqtt.username", "Missing username");
    if (!topic) pushWarning(warnings, "topic", "Missing topic (mqtt.topic or topicMapping.topic)");
  }

  // Lightweight binding validation; deeper checks are handled by bindingController.
  if (Array.isArray(list)) {
    list.forEach((b, i) => {
      const prefix = `data.model.nodes.list[${i}]`;
      const type = asNonEmptyString(b?.type);
      if (type !== "rotation" && type !== "translation") {
        pushWarning(warnings, `${prefix}.type`, "type should be 'rotation' or 'translation'");
      }
      const value = asNonEmptyString(b?.value);
      if (!value) pushWarning(warnings, `${prefix}.value`, "Missing value base");
      const factor = asFiniteNumber(b?.factor);
      if (factor == null) pushWarning(warnings, `${prefix}.factor`, "factor should be a number or numeric string");
      const selectorCount = [asNonEmptyString(b?.nodeID), asNonEmptyString(b?.path), asNonEmptyString(b?.name)].filter(
        Boolean,
      ).length;
      if (selectorCount === 0) pushWarning(warnings, `${prefix}`, "Missing selector (nodeID/path/name)");
    });
  }

  const applyFactorToRotation = !!data.applyFactorToRotation;

  const normalized = {
    ...data,
    applyFactorToRotation,
    model: {
      ...model,
      fileUrl: fileUrl || "",
      height: height ?? 0,
      nodes: { ...model?.nodes, list: Array.isArray(list) ? list : [] },
    },
    mqtt: {
      ...mqtt,
      host: host || "",
      wssPort: wssPort ?? undefined,
      wsPort: mqtt?.wsPort,
      path,
      clientId: clientId || "",
      username: username || "",
      topic: mqtt?.topic,
    },
  };

  return { ok: errors.length === 0, errors, warnings, data: normalized, topic, realtimeAvailable };
}

export async function fetchBindingData(configUrl, options = {}) {
  const url = normalizeConfigUrl(configUrl);
  if (!url) {
    return {
      ok: false,
      url: redactUrl(configUrl),
      errors: [{ path: "configUrl", message: "Invalid configUrl (must be http/https URL)" }],
      warnings: [],
      data: null,
      topic: null,
      realtimeAvailable: false,
    };
  }

  let response;
  try {
    response = await fetch(url, { method: "GET", headers: { accept: "application/json" }, signal: options.signal });
  } catch (err) {
    const baseMessage = `Failed to fetch config: ${err?.message || String(err)}`;
    const hint =
      err?.name === "TypeError"
        ? " (Common causes: CORS blocked, network unreachable, or configUrl not URL-encoded; try reverse-proxy /config.)"
        : "";
    return {
      ok: false,
      url: redactUrl(url),
      errors: [{ path: "fetch", message: baseMessage + hint }],
      warnings: [],
      data: null,
      topic: null,
      realtimeAvailable: false,
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      url: redactUrl(url),
      errors: [{ path: "http", message: `HTTP ${response.status} ${response.statusText}` }],
      warnings: [],
      data: null,
      topic: null,
      realtimeAvailable: false,
    };
  }

  let json;
  try {
    json = await response.json();
  } catch (err) {
    return {
      ok: false,
      url: redactUrl(url),
      errors: [{ path: "json", message: `Invalid JSON: ${err?.message || String(err)}` }],
      warnings: [],
      data: null,
      topic: null,
      realtimeAvailable: false,
    };
  }

  const validated = validateBindingData(json);
  return { ...validated, url: redactUrl(url) };
}
