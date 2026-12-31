import "server-only";
import { verifyAccessIdentity } from "../security/cloudflare-access";

// Keep existing admin routes compatible. Application policy comes from server bindings.
export function verifyAdminAccess(
  token: string | null,
  config: { teamDomain: string; audience: string; adminEmail: string },
): Promise<boolean> {
  return verifyAccessIdentity(token, {
    teamDomain: config.teamDomain,
    audience: config.audience,
    allowedEmail: config.adminEmail,
  });
}
