const VERCEL_API_BASE = "https://api.vercel.com";

export interface VercelDomainResult {
  ok: boolean;
  verified: boolean;
  error?: string;
}

function getVercelConfig() {
  const token = process.env.VERCEL_API_TOKEN;
  const projectId = process.env.VERCEL_PROJECT_ID;
  if (!token || !projectId) {
    throw new Error("VERCEL_API_TOKEN and VERCEL_PROJECT_ID are required.");
  }
  return { token, projectId };
}

/**
 * Registers a customer's custom domain (e.g. updates.client.com) on the Vercel project
 * so Vercel provisions SSL and routes traffic to this app.
 */
export async function registerCustomDomain(
  domain: string,
): Promise<VercelDomainResult> {
  const { token, projectId } = getVercelConfig();
  const res = await fetch(
    `${VERCEL_API_BASE}/v10/projects/${projectId}/domains`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: domain.toLowerCase().trim() }),
    },
  );

  const data = await res.json();
  if (!res.ok) {
    return {
      ok: false,
      verified: false,
      error: data.error?.message || `Vercel API error: ${res.status}`,
    };
  }

  return {
    ok: true,
    verified: Boolean(data.verified),
  };
}

/**
 * Checks whether a customer's custom domain has valid DNS/SSL verification on Vercel.
 */
export async function verifyCustomDomain(
  domain: string,
): Promise<VercelDomainResult> {
  const { token, projectId } = getVercelConfig();
  const res = await fetch(
    `${VERCEL_API_BASE}/v9/projects/${projectId}/domains/${encodeURIComponent(domain.toLowerCase().trim())}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );

  const data = await res.json();
  if (!res.ok) {
    return {
      ok: false,
      verified: false,
      error: data.error?.message || `Vercel API error: ${res.status}`,
    };
  }

  return {
    ok: true,
    verified: Boolean(data.verified),
  };
}
