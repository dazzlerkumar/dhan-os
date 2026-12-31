export const SESSION_COOKIE_NAME = "dhan_session";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const CSRF_EXEMPT_API_PATHS = new Set(["/api/transactions/quick"]);

export function buildCspHeader(
  nonce: string,
  options: { isDev: boolean; isHttps: boolean },
): string {
  const scriptSrc = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    options.isDev ? "'unsafe-eval'" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    options.isHttps ? "upgrade-insecure-requests" : "",
  ].filter(Boolean);

  return directives.join("; ");
}

function getExpectedHosts(headers: Headers, fallbackHost: string): Set<string> {
  const hosts = new Set<string>();
  const forwardedHost = headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = headers.get("host")?.trim();

  if (forwardedHost) hosts.add(forwardedHost.toLowerCase());
  if (host) hosts.add(host.toLowerCase());
  if (fallbackHost) hosts.add(fallbackHost.toLowerCase());

  const appOrigin = process.env.APP_ORIGIN?.trim();
  if (appOrigin) {
    try {
      hosts.add(new URL(appOrigin).host.toLowerCase());
    } catch {
      // Ignore malformed APP_ORIGIN
    }
  }

  return hosts;
}

export function isCrossSiteApiMutation(
  method: string,
  pathname: string,
  headers: Headers,
  fallbackHost: string,
): boolean {
  if (!MUTATING_METHODS.has(method.toUpperCase())) {
    return false;
  }

  if (CSRF_EXEMPT_API_PATHS.has(pathname)) {
    return false;
  }

  const secFetchSite = headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite === "cross-site") {
    return true;
  }

  const expectedHosts = getExpectedHosts(headers, fallbackHost);
  if (expectedHosts.size === 0) {
    return false;
  }

  const origin = headers.get("origin")?.trim();
  if (origin) {
    if (origin === "null") {
      return true;
    }
    try {
      const originHost = new URL(origin).host.toLowerCase();
      return !expectedHosts.has(originHost);
    } catch {
      return true;
    }
  }

  const referer = headers.get("referer")?.trim();
  if (referer) {
    try {
      const refererHost = new URL(referer).host.toLowerCase();
      return !expectedHosts.has(refererHost);
    } catch {
      return true;
    }
  }

  return false;
}
