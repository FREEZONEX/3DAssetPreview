export function redactUrl(value) {
  if (!value) return "";
  const raw = String(value).trim();
  if (!raw) return "";

  try {
    const u = new URL(raw, window.location.href);
    const hasSearch = u.search && u.search !== "?";
    return `${u.origin}${u.pathname}${hasSearch ? "?[redacted]" : ""}`;
  } catch {
    const idx = raw.indexOf("?");
    return idx === -1 ? raw : `${raw.slice(0, idx)}?[redacted]`;
  }
}

