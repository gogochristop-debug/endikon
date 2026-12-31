# DIGGEO Security Core · ENDIKON pilot

The shared server-side verifier in lib/security/cloudflare-access.ts validates a
Cloudflare Access RS256 assertion against one expected issuer, audience and
email. Use server bindings only. Never log assertions or copy credentials
between installations. Existing admin routes retain their adapter. Secretary
routes use their own audience and identity. No runtime flags are activated.

Before staging, assign distinct audiences and least-privilege identities to
the admin and secretary applications. Enforce MFA at the identity provider.
Test both positive and negative role combinations through the actual proxy.
Verify certificate rotation and timeout behaviour in the target Worker.
Run npm run test:security on Node 24 with synthetic keys and mocked HTTP.

Identity alone does not grant access to any client, case or private object.
Require server-side ownership or assignment checks on each operation before
enabling those features. This pilot does not implement a client portal or
provision any Cloudflare resources. Keep commercial-release-checklist.md open.
