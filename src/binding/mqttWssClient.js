import mqtt from "mqtt";

function asNonEmptyString(value) {
  const s = typeof value === "string" ? value.trim() : "";
  return s ? s : null;
}

function buildWssUrl(config) {
  const host = asNonEmptyString(config?.host);
  const port = config?.wssPort;
  if (!host || !Number.isFinite(Number(port))) return null;
  let path = asNonEmptyString(config?.path) || "/mqtt";
  if (!path.startsWith("/")) path = `/${path}`;
  return `wss://${host}:${Number(port)}${path}`;
}

export class MqttWssClient {
  /** @type {import("mqtt").MqttClient | null} */
  _client = null;
  _topic = "";
  _status = "idle";
  _reconnectAttempts = 0;
  _reconnectErrorThreshold = 3;
  _timeoutMs = 5000;
  _timeoutTimer = null;
  _lastMessageTime = null;

  /**
   * @param {import("./bindingTypes.js").MqttConfig} config
   * @param {{ topic: string, onStatus?: (status: string, info?: string) => void, onMessage?: (message: string) => void, timeoutMs?: number, reconnectErrorThreshold?: number }} opts
   */
  constructor(config, opts) {
    this._config = config;
    this._topic = opts?.topic || "";
    this._onStatus = opts?.onStatus || null;
    this._onMessage = opts?.onMessage || null;
    if (Number.isFinite(opts?.timeoutMs)) this._timeoutMs = Number(opts.timeoutMs);
    if (Number.isFinite(opts?.reconnectErrorThreshold)) this._reconnectErrorThreshold = Number(opts.reconnectErrorThreshold);
  }

  get status() {
    return this._status;
  }

  get lastMessageTime() {
    return this._lastMessageTime;
  }

  connect() {
    if (this._client) return;
    const url = buildWssUrl(this._config);
    if (!url) {
      this._setStatus("error", "Invalid WSS config");
      return;
    }

    this._setStatus("connecting", "Connecting...");

    const options = {
      protocol: "wss",
      clientId: this._config.clientId,
      username: this._config.username,
      password: this._config.password,
      reconnectPeriod: 1000,
      connectTimeout: 4000,
      clean: true,
    };

    const client = mqtt.connect(url, options);
    this._client = client;

    client.on("connect", () => {
      this._reconnectAttempts = 0;
      this._setStatus("connected", "Connected");
      if (this._topic) {
        client.subscribe(this._topic, { qos: 0 }, (err) => {
          if (err) this._setStatus("error", `Subscribe failed: ${err.message}`);
        });
      }
      this._armTimeoutTimer();
    });

    client.on("reconnect", () => {
      this._reconnectAttempts += 1;
      const info = `Reconnect attempt ${this._reconnectAttempts}`;
      this._setStatus("connecting", info);
      if (this._reconnectAttempts >= this._reconnectErrorThreshold) {
        this._setStatus("error", `Reconnect failed ${this._reconnectAttempts} times`);
      }
    });

    client.on("close", () => {
      this._clearTimeoutTimer();
      if (this._status !== "error") this._setStatus("connecting", "Disconnected");
    });

    client.on("offline", () => {
      if (this._status !== "error") this._setStatus("connecting", "Offline");
    });

    client.on("error", (err) => {
      this._setStatus("error", err?.message || "MQTT error");
    });

    client.on("message", (_topic, payload) => {
      const msg = payload?.toString?.("utf8") ?? String(payload);
      this._lastMessageTime = Date.now();
      if (this._status === "timeout") this._setStatus("connected", "Connected");
      this._armTimeoutTimer();
      if (this._onMessage) this._onMessage(msg);
    });
  }

  disconnect() {
    if (!this._client) return;
    this._clearTimeoutTimer();
    try {
      this._client.end(true);
    } catch {}
    this._client = null;
    this._lastMessageTime = null;
    this._setStatus("idle", "Disconnected");
  }

  setTopic(topic) {
    this._topic = topic || "";
    if (this._client && this._status === "connected" && this._topic) {
      this._client.subscribe(this._topic, { qos: 0 });
    }
  }

  _armTimeoutTimer() {
    this._clearTimeoutTimer();
    if (!this._timeoutMs || !Number.isFinite(this._timeoutMs)) return;
    this._timeoutTimer = setTimeout(() => {
      if (this._status !== "connected") return;
      this._setStatus("timeout", `No messages for ${this._timeoutMs}ms`);
    }, this._timeoutMs);
  }

  _clearTimeoutTimer() {
    if (this._timeoutTimer) {
      clearTimeout(this._timeoutTimer);
      this._timeoutTimer = null;
    }
  }

  _setStatus(status, info) {
    this._status = status;
    if (this._onStatus) this._onStatus(status, info);
  }
}

