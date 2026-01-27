export function normalizeValueBase(value) {
  return String(value || "").replace(/_(Cur|Init)$/, "");
}

export function resolveDelta(payload, value) {
  if (!payload || typeof payload !== "object") return null;
  const base = normalizeValueBase(value);
  if (!base) return null;

  const currentKey = `${base}_Cur`;
  const initKey = `${base}_Init`;

  // eslint-disable-next-line no-prototype-builtins
  if (!Object.prototype.hasOwnProperty.call(payload, currentKey)) return null;

  const currentValue = Number(payload[currentKey]);
  const initValue = Number(payload[initKey] ?? 0);
  if (!Number.isFinite(currentValue) || !Number.isFinite(initValue)) return null;

  return {
    base,
    currentKey,
    initKey,
    currentValue,
    initValue,
    delta: currentValue - initValue,
  };
}

