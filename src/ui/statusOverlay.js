import { redactUrl } from "../binding/redactUrl.js";

function el(tag, attrs = {}, text = "") {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "className") node.className = v;
    else if (k === "onclick") node.onclick = v;
    else node.setAttribute(k, String(v));
  }
  if (text) node.textContent = text;
  return node;
}

function formatTime(ts) {
  if (!ts) return "-";
  try {
    const d = new Date(ts);
    return d.toLocaleTimeString();
  } catch {
    return String(ts);
  }
}

export function createStatusOverlay() {
  const root = document.getElementById("statusOverlay") || el("div", { id: "statusOverlay" });
  if (!root.parentElement) document.body.appendChild(root);

  Object.assign(root.style, {
    position: "fixed",
    left: "8px",
    top: "8px",
    zIndex: "9999",
    maxWidth: "80vw",
    background: "rgba(0,0,0,0.55)",
    color: "#fff",
    font: "12px/1.3 system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
    padding: "10px",
    borderRadius: "8px",
    backdropFilter: "blur(6px)",
    pointerEvents: "auto",
  });

  const title = el("div", { className: "so-title" }, "Status");
  title.style.fontWeight = "600";
  title.style.marginBottom = "6px";

  const rowConfig = el("div");
  const rowModel = el("div");
  const rowMqtt = el("div");
  const rowMsg = el("div");
  const rowUrls = el("div");
  const errorsBox = el("div");
  const warningsBox = el("div");

  errorsBox.style.marginTop = "6px";
  warningsBox.style.marginTop = "6px";

  const reloadBtn = el("button", {}, "Reload");
  const realtimeBtn = el("button", {}, "Realtime: ON");

  for (const b of [reloadBtn, realtimeBtn]) {
    Object.assign(b.style, {
      marginTop: "6px",
      marginRight: "6px",
      background: "#222",
      border: "1px solid rgba(255,255,255,0.25)",
      color: "#fff",
      padding: "4px 8px",
      borderRadius: "6px",
      cursor: "pointer",
      fontSize: "12px",
    });
  }

  const btnRow = el("div");
  btnRow.appendChild(reloadBtn);
  btnRow.appendChild(realtimeBtn);

  root.appendChild(title);
  root.appendChild(rowConfig);
  root.appendChild(rowModel);
  root.appendChild(rowMqtt);
  root.appendChild(rowMsg);
  root.appendChild(rowUrls);
  root.appendChild(btnRow);
  root.appendChild(errorsBox);
  root.appendChild(warningsBox);

  const state = {
    config: { status: "idle", info: "" },
    model: { status: "idle", info: "" },
    mqtt: { status: "idle", info: "" },
    lastMessageTime: null,
    realtimeEnabled: true,
    configUrl: "",
    modelUrl: "",
    errors: [],
    warnings: [],
    onReload: null,
    onRealtimeToggle: null,
  };

  function render() {
    rowConfig.textContent = `Config: ${state.config.status}${state.config.info ? ` (${state.config.info})` : ""}`;
    rowModel.textContent = `Model: ${state.model.status}${state.model.info ? ` (${state.model.info})` : ""}`;
    rowMqtt.textContent = `MQTT: ${state.mqtt.status}${state.mqtt.info ? ` (${state.mqtt.info})` : ""}`;
    rowMsg.textContent = `Last msg: ${formatTime(state.lastMessageTime)}`;

    const urlLines = [];
    if (state.configUrl) urlLines.push(`configUrl: ${redactUrl(state.configUrl)}`);
    if (state.modelUrl) urlLines.push(`modelUrl: ${redactUrl(state.modelUrl)}`);
    rowUrls.textContent = urlLines.join(" | ");

    realtimeBtn.textContent = `Realtime: ${state.realtimeEnabled ? "ON" : "OFF"}`;
    realtimeBtn.style.background = state.realtimeEnabled ? "#134" : "#222";

    errorsBox.innerHTML = "";
    if (state.errors.length) {
      const t = el("div", {}, "Errors:");
      t.style.color = "#ffb4b4";
      t.style.fontWeight = "600";
      errorsBox.appendChild(t);
      const ul = el("ul");
      ul.style.margin = "4px 0 0 16px";
      for (const e of state.errors.slice(0, 6)) {
        const li = el("li", {}, e);
        ul.appendChild(li);
      }
      errorsBox.appendChild(ul);
    }

    warningsBox.innerHTML = "";
    if (state.warnings.length) {
      const t = el("div", {}, "Warnings:");
      t.style.color = "#ffe0a6";
      t.style.fontWeight = "600";
      warningsBox.appendChild(t);
      const ul = el("ul");
      ul.style.margin = "4px 0 0 16px";
      for (const w of state.warnings.slice(0, 6)) {
        const li = el("li", {}, w);
        ul.appendChild(li);
      }
      warningsBox.appendChild(ul);
    }
  }

  reloadBtn.onclick = () => {
    if (state.onReload) state.onReload();
  };
  realtimeBtn.onclick = () => {
    state.realtimeEnabled = !state.realtimeEnabled;
    if (state.onRealtimeToggle) state.onRealtimeToggle(state.realtimeEnabled);
    render();
  };

  const api = {
    setConfigStatus(status, info = "") {
      state.config = { status, info };
      render();
    },
    setModelStatus(status, info = "") {
      state.model = { status, info };
      render();
    },
    setMqttStatus(status, info = "") {
      state.mqtt = { status, info };
      render();
    },
    setLastMessageTime(ts) {
      state.lastMessageTime = ts;
      render();
    },
    setUrls({ configUrl, modelUrl }) {
      if (configUrl !== undefined) state.configUrl = configUrl || "";
      if (modelUrl !== undefined) state.modelUrl = modelUrl || "";
      render();
    },
    setErrors(items) {
      state.errors = Array.isArray(items) ? items : [];
      render();
    },
    addError(message) {
      if (!message) return;
      state.errors = [String(message), ...state.errors].slice(0, 20);
      render();
    },
    setWarnings(items) {
      state.warnings = Array.isArray(items) ? items : [];
      render();
    },
    addWarning(message) {
      if (!message) return;
      state.warnings = [String(message), ...state.warnings].slice(0, 20);
      render();
    },
    onReload(cb) {
      state.onReload = cb;
    },
    onRealtimeToggle(cb) {
      state.onRealtimeToggle = cb;
    },
    setRealtimeEnabled(enabled) {
      state.realtimeEnabled = !!enabled;
      render();
    },
  };

  render();
  return api;
}
