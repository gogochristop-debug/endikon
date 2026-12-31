/** Verify Cloudflare Access identity at the origin, not just an email header. */
type AccessClaims = {
  iss?: string; aud?: string[] | string; exp?: number; nbf?: number;
  email?: string; sub?: string;
};
type AccessKey = JsonWebKey & { kid?: string };
const decoder = new TextDecoder("utf-8", { fatal: true });

function decodeBase64Url(input: string): Uint8Array {
  const binary = atob(input.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(input.length / 4) * 4, "="));
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
function decodeJson<T>(part: string): T {
  return JSON.parse(decoder.decode(decodeBase64Url(part))) as T;
}

export async function verifyAccessIdentity(
  token: string | null,
  config: { teamDomain: string; audience: string; allowedEmail: string },
): Promise<boolean> {
  if (typeof token !== "string" || !token || token.length > 16384) return false;
  if (![config?.teamDomain, config?.audience, config?.allowedEmail].every(
    value => typeof value === "string" && value.trim().length > 0
  )) return false;
  const team = config.teamDomain.trim().toLowerCase();
  if (!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(team)) return false;
  const parts = token.split(".");
  if (parts.length !== 3 || parts.some(p => !/^[A-Za-z0-9_-]+$/.test(p))) return false;
  try {
    const header = decodeJson<{ alg?: string; kid?: string; typ?: string }>(parts[0]);
    const claims = decodeJson<AccessClaims>(parts[1]);
    const now = Math.floor(Date.now() / 1000);
    if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid ||
        "crit" in header || "b64" in header) return false;
    const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (claims.iss !== team || typeof claims.email !== "string" ||
        claims.email.toLowerCase() !== config.allowedEmail.trim().toLowerCase() ||
        !audiences.every(a => typeof a === "string" && a.length > 0) ||
        !audiences.includes(config.audience)) return false;
    if (typeof claims.exp !== "number" || !Number.isSafeInteger(claims.exp) || claims.exp <= now ||
        (claims.nbf !== undefined && (!Number.isSafeInteger(claims.nbf) || claims.nbf > now))) return false;

    const response = await fetch(team + "/cdn-cgi/access/certs", { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000) });
    if (!response.ok) return false;
    const certs = await response.json() as { keys?: AccessKey[] };
    const jwk = certs.keys?.find(k => k.kid === header.kid && k.kty === "RSA");
    if (!jwk || (jwk.alg !== undefined && jwk.alg !== "RS256") ||
        (jwk.use !== undefined && jwk.use !== "sig")) return false;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const signature = Uint8Array.from(decodeBase64Url(parts[2]));
    const data = new TextEncoder().encode(parts[0] + "." + parts[1]);
    const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signature, data);
    return valid && claims.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}
