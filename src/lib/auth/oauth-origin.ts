type OAuthOriginOptions = {
  requestOrigin: string | null | undefined;
  requestHost?: string | null;
  configuredAppUrl: string | undefined;
  nodeEnv: string | undefined;
  vercelEnv?: string | undefined;
  vercelUrl?: string | undefined;
};

function originOnly(value: string | null | undefined): URL | null {
  if (!value) return null;

  try {
    const url = new URL(value);
    if (
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    ) {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}

function isDevelopmentLoopback(url: URL) {
  return (
    url.protocol === "http:" &&
    (url.hostname === "localhost" || url.hostname === "127.0.0.1") &&
    /^3\d{3}$/.test(url.port)
  );
}

export function selectOAuthOrigin({
  requestOrigin,
  requestHost,
  configuredAppUrl,
  nodeEnv,
  vercelEnv,
  vercelUrl,
}: OAuthOriginOptions): string | null {
  const requested = originOnly(requestOrigin);
  if (!requested || requestHost?.toLowerCase() !== requested.host) return null;

  if (
    nodeEnv === "development" &&
    isDevelopmentLoopback(requested)
  ) {
    return requested.origin;
  }

  const configured = originOnly(configuredAppUrl);
  if (
    configured &&
    configured.protocol === "https:" &&
    !configured.port &&
    requested.origin === configured.origin
  ) {
    return requested.origin;
  }

  if (
    vercelEnv === "preview" &&
    vercelUrl &&
    /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.vercel\.app$/i.test(vercelUrl) &&
    requested.origin === `https://${vercelUrl.toLowerCase()}`
  ) {
    return requested.origin;
  }

  return null;
}
