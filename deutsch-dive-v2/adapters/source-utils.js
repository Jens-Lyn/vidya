const fs = require("fs");
const path = require("path");

const DEFAULT_USER_AGENT = "DeutschDive/0.1 (https://github.com/Jens-Lyn/vidya)";

class AdapterError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = "AdapterError";
    this.code = options.code || "adapter-error";
    this.status = options.status;
    this.url = options.url;
  }
}

function sanitizeText(value, secrets = []) {
  let text = String(value);
  for (const secret of secrets.filter(Boolean)) text = text.split(String(secret)).join("[redacted]");
  return text;
}

function sanitizeUrl(value, secrets = []) {
  try {
    const url = new URL(value);
    for (const key of ["username", "key", "api_key", "apikey", "token", "access_token", "contact", "email"]) url.searchParams.delete(key);
    for (const secret of secrets.filter(Boolean)) {
      for (const [key, item] of [...url.searchParams.entries()]) {
        if (String(item).includes(String(secret))) url.searchParams.set(key, "[redacted]");
      }
    }
    return url.toString();
  } catch {
    return sanitizeText(value, secrets);
  }
}

function buildUrl(base, params = {}) {
  const url = new URL(base);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) url.searchParams.append(key, String(item));
    } else {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function retryDelay(response, attempt, baseDelay) {
  const header = response.headers && typeof response.headers.get === "function" ? response.headers.get("retry-after") : null;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 30000);
  return Math.min(baseDelay * (2 ** attempt), 30000);
}

function createFetcher(options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  if (typeof fetchImpl !== "function") throw new AdapterError("No fetch implementation is available", { code: "fetch-unavailable" });
  const userAgent = options.contact ? "DeutschDive/0.1 (" + options.contact + ")" : (options.userAgent || DEFAULT_USER_AGENT);
  if (typeof userAgent !== "string" || !userAgent.trim() || /[\r\n]/.test(userAgent)) {
    throw new AdapterError("Invalid user agent", { code: "invalid-options" });
  }
  const timeoutMs = options.timeoutMs === undefined ? 10000 : options.timeoutMs;
  const maxRetries = options.maxRetries === undefined ? 2 : options.maxRetries;
  const baseDelay = options.retryDelayMs === undefined ? 250 : options.retryDelayMs;
  const delay = options.delay || ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const secrets = options.secrets || [];
  const responseType = options.responseType || "json";
  if (!["json", "text"].includes(responseType)) throw new AdapterError("Unsupported response type: " + responseType, { code: "invalid-options" });
  return async function fetchJson(url, requestOptions = {}) {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      let response;
      try {
        response = await fetchImpl(url, {
          ...requestOptions,
          headers: {
            Accept: responseType === "text" ? "text/html, text/plain;q=0.9" : "application/json",
            "User-Agent": userAgent,
            ...(requestOptions.headers || {}),
          },
          signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined,
        });
      } catch (error) {
        throw new AdapterError("Request failed for " + sanitizeUrl(url, secrets) + ": " + sanitizeText(error.message, secrets), { code: "request-failed", url: sanitizeUrl(url, secrets) });
      }
      const status = response.status;
      const ok = response.ok === undefined ? status >= 200 && status < 300 : response.ok;
      if (ok) {
        if (responseType === "text") {
          try {
            return await response.text();
          } catch (error) {
            throw new AdapterError("Invalid text from " + sanitizeUrl(url, secrets), { code: "invalid-text", status, url: sanitizeUrl(url, secrets) });
          }
        }
        try {
          return await response.json();
        } catch (error) {
          throw new AdapterError("Invalid JSON from " + sanitizeUrl(url, secrets), { code: "invalid-json", status, url: sanitizeUrl(url, secrets) });
        }
      }
      const retryable = status === 429 || status >= 500;
      if (retryable && attempt < maxRetries) {
        await delay(retryDelay(response, attempt, baseDelay));
        continue;
      }
      throw new AdapterError("HTTP " + status + " from " + sanitizeUrl(url, secrets), {
        code: status === 429 ? "rate-limit" : "http-error",
        status,
        url: sanitizeUrl(url, secrets),
      });
    }
    throw new AdapterError("Request retry loop ended unexpectedly", { code: "request-failed" });
  };
}

function createTextFetcher(options = {}) {
  return createFetcher({ ...options, responseType: "text" });
}

function writeJsonAtomic(file, value) {
  const absolute = path.resolve(file);
  fs.mkdirSync(path.dirname(absolute), { recursive: true });
  const temporary = path.join(path.dirname(absolute), "." + path.basename(absolute) + "." + process.pid + "." + Date.now() + ".tmp");
  try {
    fs.writeFileSync(temporary, JSON.stringify(value, null, 2) + "\n", "utf8");
    fs.renameSync(temporary, absolute);
  } catch (error) {
    fs.rmSync(temporary, { force: true });
    throw error;
  }
}

function loadCheckpoint(file, initial) {
  if (!file) return { ...initial };
  const absolute = path.resolve(file);
  if (!fs.existsSync(absolute)) return { ...initial };
  const state = JSON.parse(fs.readFileSync(absolute, "utf8"));
  if (!state || typeof state !== "object" || Array.isArray(state)) throw new AdapterError("Invalid checkpoint: " + absolute, { code: "invalid-checkpoint" });
  if (initial.fingerprint && state.fingerprint !== initial.fingerprint) {
    throw new AdapterError("Checkpoint does not match this request: " + absolute, { code: "checkpoint-mismatch" });
  }
  return state;
}

function saveCheckpoint(file, state) {
  if (file) writeJsonAtomic(file, state);
}

function createSnapshot(options) {
  if (!options.source || !options.license || !options.termsUrl) throw new AdapterError("Snapshot source, license, and termsUrl are required", { code: "invalid-snapshot" });
  if (!Array.isArray(options.entries)) throw new AdapterError("Snapshot entries must be an array", { code: "invalid-snapshot" });
  const entries = options.entries.map((entry, index) => {
    if (!entry || typeof entry.value !== "string" || !entry.value.trim()) throw new AdapterError("Invalid snapshot entry at row " + (index + 1), { code: "invalid-snapshot" });
    const sourceId = String(entry.sourceId === undefined ? (entry.id === undefined ? entry.externalId : entry.id) : entry.sourceId);
    if (!sourceId || sourceId === "undefined") throw new AdapterError("Missing sourceId at row " + (index + 1), { code: "invalid-snapshot" });
    return {
      ...entry,
      value: entry.value.trim(),
      id: String(entry.id === undefined ? sourceId : entry.id),
      sourceId,
      aliases: entry.aliases || [],
      categories: entry.categories || [],
    };
  });
  return {
    source: options.source,
    retrievedAt: options.retrievedAt || new Date().toISOString(),
    license: options.license,
    termsUrl: options.termsUrl,
    complete: options.complete === undefined ? true : options.complete,
    continuation: options.continuation === undefined ? null : options.continuation,
    metadata: options.metadata || {},
    entries,
  };
}

function requiredString(value, name) {
  if (typeof value !== "string" || !value.trim()) throw new AdapterError(name + " is required", { code: "invalid-options" });
  return value.trim();
}

function resolveLimit(options, key, fallback, maximum) {
  const value = options[key] === undefined ? fallback : options[key];
  if (!Number.isInteger(value) || value < 1 || value > maximum) throw new AdapterError(key + " must be an integer between 1 and " + maximum, { code: "invalid-options" });
  return value;
}

module.exports = {
  AdapterError,
  DEFAULT_USER_AGENT,
  buildUrl,
  createFetcher,
  createTextFetcher,
  createSnapshot,
  loadCheckpoint,
  requiredString,
  resolveLimit,
  sanitizeText,
  sanitizeUrl,
  saveCheckpoint,
  writeJsonAtomic,
};
