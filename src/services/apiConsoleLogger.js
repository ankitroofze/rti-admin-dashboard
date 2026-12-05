const sensitiveKey = /token|password|passwd|secret|authorization|cookie|api[_-]?key|otp|^auth$|^key$/i;

let nextId = 0;

const redact = (value, depth = 0) => {
  if (depth >= 12) return "[nested data]";
  if (value instanceof Blob) {
    return { name: value instanceof File ? value.name : undefined, size: value.size, type: value.type };
  }
  if (value instanceof FormData || value instanceof URLSearchParams) {
    return Array.from(value, ([key, item]) => [
      key,
      sensitiveKey.test(key) ? "[redacted]" : redact(item, depth + 1),
    ]);
  }
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [
      key,
      sensitiveKey.test(key) ? "[redacted]" : redact(item, depth + 1),
    ]));
  }
  if (typeof value === "string" && /^(data:|Bearer\s)/i.test(value)) return "[redacted]";
  return value;
};

export const addApiConsoleLogging = (client) => {
  const setting = import.meta.env.VITE_API_CONSOLE_LOG;
  if (setting !== "true" && !(import.meta.env.DEV && setting !== "false")) return;

  const requests = new WeakMap();

  client.interceptors.request.use((config) => {
    const url = new URL(client.getUri(config), window.location.origin);
    for (const key of url.searchParams.keys()) {
      if (sensitiveKey.test(key)) url.searchParams.set(key, "[redacted]");
    }
    url.username = "";
    url.password = "";
    const request = { id: ++nextId, method: config.method?.toUpperCase(), url: url.href };
    requests.set(config, { ...request, started: performance.now() });
    console.info("[API request]", { ...request, data: redact(config.data) });
    return config;
  });

  const logResult = (config, response, error) => {
    const request = requests.get(config);
    const details = {
      id: request?.id,
      method: request?.method,
      url: request?.url,
      status: response?.status,
      durationMs: request && Math.round(performance.now() - request.started),
      data: redact(response?.data),
    };
    if (error) console.error("[API error]", { ...details, code: error.code });
    else console.info("[API response]", details);
  };

  client.interceptors.response.use(
    (response) => {
      logResult(response.config, response);
      return response;
    },
    (error) => {
      logResult(error.config, error.response, error);
      return Promise.reject(error);
    },
  );
};
