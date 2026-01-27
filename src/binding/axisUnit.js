const AXES = new Set(["x", "y", "z"]);

export function parseSignedAxis(value, fallback = "+x") {
  const raw = (value ?? fallback ?? "+x").toString().trim().toLowerCase();
  if (!raw) return { axis: "x", sign: 1 };

  const hasSign = raw.length === 2 && (raw[0] === "+" || raw[0] === "-");
  const sign = hasSign && raw[0] === "-" ? -1 : 1;
  const axis = hasSign ? raw[1] : raw;

  if (!AXES.has(axis)) return { axis: "x", sign: 1 };
  return { axis, sign };
}

export function unitToMetersScale(unit) {
  if (unit == null) return 1;
  const normalized = String(unit).trim().toLowerCase();
  if (!normalized || normalized === "m") return 1;
  if (normalized === "cm") return 0.01;
  if (normalized === "mm") return 0.001;
  return 1;
}
