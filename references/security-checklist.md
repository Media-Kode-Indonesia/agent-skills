# Security Checklist

Quick reference for web application security. Use alongside the `security-and-hardening` skill.

## Table of Contents

- [Threat Modeling (Start Here)](#threat-modeling-start-here)
- [Pre-Commit Checks](#pre-commit-checks)
- [Authentication](#authentication)
- [Authorization](#authorization)
- [Input Validation](#input-validation)
- [Security Headers](#security-headers)
- [CORS Configuration](#cors-configuration)
- [Data Protection](#data-protection)
- [Dependency Security](#dependency-security)
- [AI / LLM Security](#ai--llm-security)
- [Cryptography & Post-Quantum](#cryptography--post-quantum)
- [Client-Side Exposure](#client-side-exposure)
- [Error Handling](#error-handling)
- [OWASP Top 10 Quick Reference](#owasp-top-10-quick-reference)
- [OWASP Top 10 for LLMs Quick Reference](#owasp-top-10-for-llms-quick-reference)

## Threat Modeling (Start Here)

Before reaching for controls, spend five minutes thinking like an attacker:

- [ ] Trust boundaries mapped (requests, uploads, webhooks, third-party APIs, LLM output)
- [ ] Assets named (credentials, PII, payment data, admin actions, money movement)
- [ ] STRIDE run per boundary (Spoofing, Tampering, Repudiation, Info disclosure, DoS, Elevation)
- [ ] Abuse cases written next to use cases ("how would I misuse this?")

## Pre-Commit Checks

- [ ] No secrets in code (`git diff --cached | grep -i "password\|secret\|api_key\|token"`)
- [ ] `.gitignore` covers: `.env`, `.env.local`, `*.pem`, `*.key`
- [ ] `.env.example` uses placeholder values (not real secrets)

## Authentication

- [ ] Passwords hashed with bcrypt (≥12 rounds), scrypt, or argon2
- [ ] Session cookies: `httpOnly`, `secure`, `sameSite: 'lax'`
- [ ] Session expiration configured (reasonable max-age)
- [ ] Rate limiting on login endpoint (≤10 attempts per 15 minutes)
- [ ] Password reset tokens: time-limited (≤1 hour), single-use
- [ ] Account lockout after repeated failures (optional, with notification)
- [ ] MFA supported for sensitive operations (optional but recommended)

## Authorization

- [ ] Every protected endpoint checks authentication
- [ ] Every resource access checks ownership/role (prevents IDOR)
- [ ] Admin endpoints require admin role verification
- [ ] API keys scoped to minimum necessary permissions
- [ ] JWT tokens validated (signature, expiration, issuer)

## Input Validation

- [ ] All user input validated at system boundaries (API routes, form handlers)
- [ ] Validation uses allowlists (not denylists)
- [ ] String lengths constrained (min/max)
- [ ] Numeric ranges validated
- [ ] Email, URL, and date formats validated with proper libraries
- [ ] File uploads: type restricted, size limited, content verified
- [ ] SQL queries parameterized (no string concatenation)
- [ ] HTML output encoded (use framework auto-escaping)
- [ ] URLs validated before redirect (prevent open redirect)
- [ ] Server-side URL fetches allowlisted; private/reserved IPs blocked (prevent SSRF)

## Security Headers

```
Content-Security-Policy: default-src 'self'; script-src 'self'
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
X-XSS-Protection: 0  (disabled, rely on CSP)
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

## CORS Configuration

```typescript
// Restrictive (recommended)
cors({
  origin: ['https://yourdomain.com', 'https://app.yourdomain.com'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
})

// NEVER use in production:
cors({ origin: '*' })  // Allows any origin
```

## Data Protection

- [ ] Sensitive fields excluded from API responses (`passwordHash`, `resetToken`, etc.)
- [ ] Sensitive data not logged (passwords, tokens, full CC numbers)
- [ ] PII encrypted at rest (if required by regulation)
- [ ] HTTPS for all external communication
- [ ] Database backups encrypted

## Dependency Security

First locate the **installation boundary**. If the package is matched by a parent `workspaces` declaration, use that workspace root; otherwise use the nearest project root that owns both its manifest and dependency graph. At that boundary, corroborate `packageManager` (when present), the lockfile, and CI commands. Stop if they disagree or competing manager lockfiles exist there. A nested project is independent only when it is outside the parent workspace; independent subprojects may legitimately use different managers.

| Manager/version signal | Frozen/immutable CI install | Known-advisory audit |
|---|---|---|
| npm (`package-lock.json` or `npm-shrinkwrap.json`) | `npm ci` | `npm audit` |
| pnpm | `pnpm install --frozen-lockfile` | `pnpm audit` |
| Yarn 2+ | `yarn install --immutable` | `yarn npm audit -A -R` |
| Yarn 1 | `yarn install --frozen-lockfile` | `yarn audit` |

For an unlisted manager or version, consult its official documentation; do not substitute another manager's commands or newer defaults.

### Install-Script Gate

Never discover dependency lifecycle scripts by first executing an ordinary install on a client whose defaults have not been verified.

1. Bootstrap with dependency scripts disabled, or with a documented default-deny policy plus fail-closed enforcement.
2. Inspect the exact script source and package version before approval.
3. Record the narrowest native allow/deny policy at the installation boundary and commit it.
4. Run a clean frozen/immutable install with that policy and verify the required packages still build.

**Point-in-time snapshot:** Package-manager defaults and command names change quickly. Verify this matrix against the pinned client's current official documentation before relying on it.

| Manager version | Native policy |
|---|---|
| npm without verified granular approvals | Bootstrap with `npm ci --ignore-scripts`, or persist `ignore-scripts=true` when project-wide blocking is intended. Keep scripts disabled or deliberately upgrade before allowing any reviewed dependency script. |
| npm 11.18.x (verified on 11.18.0) | Unreviewed dependency scripts run with a warning by default. Enforce `strict-allow-scripts=true` before a normal install, then use the workspace-unaware `npm install-scripts ls` from the installation boundary; keep approvals version-pinned and denials name-wide. |
| npm 12.x (verified on 12.0.1) | Unreviewed dependency scripts are skipped by default; `strict-allow-scripts=true` makes their presence fail the install before execution. Use the same `npm install-scripts` review and approval flow. |
| pnpm 11+ | Use `pnpm approve-builds` and commit `allowBuilds` decisions; `strictDepBuilds` defaults to `true`, so unreviewed builds fail. |
| pnpm 10.26–10.x | Configure `allowBuilds` explicitly, or use `pnpm approve-builds` with the legacy `onlyBuiltDependencies` / `ignoredBuiltDependencies` lists. Set `strictDepBuilds: true`; its v10 default is `false`. |
| pnpm 10.1–10.25 | `pnpm approve-builds` records the legacy lists; enable `strictDepBuilds` where supported (10.3+). |
| Older or unknown pnpm | Bootstrap with `pnpm install --frozen-lockfile --ignore-scripts`. Keep scripts disabled unless the pinned version documents an enforceable policy. |
| Yarn 4.14+ | Dependency postinstalls are disabled by default. Grant only required exceptions with top-level `dependenciesMeta.<package>.built: true`. |
| Yarn 2–4.13 | Set `enableScripts: false` in `.yarnrc.yml`, then grant only required exceptions with top-level `dependenciesMeta.<package>.built: true`; do not enable scripts globally. |
| Yarn 1 | Bootstrap with `yarn install --ignore-scripts`; keep scripts disabled unless each required exception is reviewed under the pinned client's documented workflow. |

Authoritative checks: [npm install-scripts](https://docs.npmjs.com/cli/v11/commands/npm-install-scripts/), [install policy](https://docs.npmjs.com/cli/v11/commands/npm-install/), and [CLI releases](https://github.com/npm/cli/releases); [pnpm approve-builds](https://pnpm.io/cli/approve-builds) and [build settings](https://pnpm.io/settings#allowbuilds); [Yarn security](https://yarnpkg.com/features/security) and [manifest](https://yarnpkg.com/configuration/manifest#dependenciesMeta).

**Supply-chain hygiene** (advisory audits do not catch newly malicious packages):
- [ ] Exactly one authoritative lockfile per project/workspace root is committed and CI never rewrites it
- [ ] Critical/high findings are triaged for reachability; deferrals have a reason and review date
- [ ] Forced audit remediation (`npm audit fix --force` or equivalent) is never automatic; remediation diffs and changelogs are reviewed
- [ ] Registry signatures/provenance are verified where the manager supports it
- [ ] Dependency lifecycle scripts are blocked before first execution and approved only through the pinned manager's native policy
- [ ] New dependencies are reviewed for ownership, maintenance, release age, provenance, transitive graph, and typosquatting

## AI / LLM Security

For any feature that calls an LLM (chatbots, summarizers, agents, RAG):

- [ ] Model output treated as untrusted — never into `eval`/SQL/shell/`innerHTML`/file paths
- [ ] Prompt injection assumed; permissions enforced in code, not in the system prompt
- [ ] Secrets, cross-tenant data, and full system prompts kept out of the context window
- [ ] Tool/agent permissions scoped; destructive or irreversible actions require confirmation
- [ ] Token, rate, and recursion/loop limits set (bound consumption)

## Cryptography & Post-Quantum

**Point-in-time snapshot (December 2026):** In late November 2026, published research described a quantum algorithm against the structured-lattice problems behind ML-KEM and ML-DSA. Its authors and outside experts assessed it as impractical against the standardized parameter sets, but it lowered long-term confidence in structured lattices, and an NSA advisory in early December 2026 urged faster migration to post-quantum cryptography. Neither reported a practical break of any deployed algorithm. The direction is unchanged and the pace is more urgent: move off RSA/ECC, which a large quantum computer breaks outright; deploy hybrid; stay crypto-agile so a weakened PQC algorithm can be swapped out. Deadlines have been moving earlier, so check the current NSA CNSA 2.0 guidance, NIST IR 8547, and your regulator before quoting a date.

| Use | Quantum-vulnerable | Replacement | Standard |
|---|---|---|---|
| Key exchange (TLS, VPN, key agreement) | RSA key transport, (EC)DH, X25519 | Hybrid `X25519MLKEM768` (default in OpenSSL 3.5+ and current major browsers); ML-KEM-1024 where CNSA 2.0 applies | FIPS 203 (ML-KEM) |
| Signatures (certificates, tokens, APIs) | RSA, ECDSA, Ed25519 | ML-DSA (ML-DSA-87 where CNSA 2.0 applies) | FIPS 204 (ML-DSA) |
| Long-lived signatures (firmware, releases, roots) | RSA, ECDSA, Ed25519 | SLH-DSA, or stateful LMS/XMSS (CNSA 2.0 for software and firmware signing) | FIPS 205, NIST SP 800-208 |
| Symmetric encryption | Weakened, not broken (Grover) | AES-256 for long-lived data; required by CNSA 2.0 | FIPS 197 |
| Hashing | Weakened, not broken | SHA-384/512 where CNSA 2.0 applies | FIPS 180-4 |

**Server config.** Hybrid groups are TLS 1.3 only. List a classical group after the hybrid one: a server that offers only PQC groups rejects every client that can't negotiate them.

```nginx
# nginx built against OpenSSL 3.5+
ssl_protocols TLSv1.2 TLSv1.3;
ssl_ecdh_curve X25519MLKEM768:X25519:prime256v1;
```

```typescript
// Node.js linked against OpenSSL 3.5+ (check process.versions.openssl)
tls.createServer({ key, cert, ecdhCurve: 'X25519MLKEM768:X25519:P-256' });
```

**Verify.** Restricting the client to a single group makes the handshake succeed only if the server accepts that group:

```bash
# OpenSSL 3.5+ client
openssl s_client -connect example.com:443 -groups X25519MLKEM768 </dev/null   # must succeed
openssl s_client -connect example.com:443 -groups X25519 </dev/null           # fallback must still succeed
```

In Node.js, `tlsSocket.getEphemeralKeyInfo()` returns `{}` for hybrid groups, so an empty result is not a failure. Browsers show the negotiated key exchange in the DevTools Security panel.

**Crypto agility.** The stored prefix names the algorithm; the server maps it from an allowlist and rejects anything else.

```typescript
const CIPHERS = { v1: aes256gcm /* , v2: nextCipher */ };
const CURRENT = 'v1';

const seal = (data: Buffer) => `${CURRENT}:${CIPHERS[CURRENT].encrypt(data)}`;

function open(blob: string) {
  const sep = blob.indexOf(':');
  const version = blob.slice(0, sep);
  if (sep < 1 || !Object.hasOwn(CIPHERS, version)) {
    throw new Error('unknown cipher version'); // reject; never fall back to a default
  }
  return CIPHERS[version as keyof typeof CIPHERS].decrypt(blob.slice(sep + 1));
}
```

To rotate, add `v2`, switch `CURRENT`, re-encrypt `v1` records in a background job, and remove `v1` only when none remain.

- [ ] Inventory lists every public-key use (TLS, token signing, SSH, code signing, key wrapping, VPN, database links) with an owner and the secrecy lifetime of the data it protects
- [ ] Long-lived data is protected by hybrid PQC key exchange where the stack supports it; a classical fallback is kept for older clients
- [ ] Ciphertexts, keys, and signatures carry an algorithm version from a server-side allowlist; unknown versions are rejected
- [ ] Long-lived signing keys (firmware, releases, roots) have a hash-based or ML-DSA migration plan
- [ ] PQC comes only from vetted libraries, or FIPS-validated modules where required; no homegrown primitives
- [ ] Token signing keys are rotatable and token lifetimes short while PQC support in your token libraries matures
- [ ] Deadlines checked against current official guidance (NIST, NSA CNSA 2.0, your regulator)

Authoritative sources: [NIST PQC project](https://csrc.nist.gov/projects/post-quantum-cryptography), [FIPS 203](https://csrc.nist.gov/pubs/fips/203/final), [FIPS 204](https://csrc.nist.gov/pubs/fips/204/final), [FIPS 205](https://csrc.nist.gov/pubs/fips/205/final).

## Client-Side Exposure

Anything the browser receives is public. DevTools detection, right-click blocking, `debugger` loops, and obfuscation are bypassed with `curl`, an intercepting proxy, or by turning JavaScript off, and they break accessibility and your own debugging. Obfuscation can raise the cost of copying proprietary logic: treat it as IP protection, never as a security control.

| Bundler | Production source maps not exposed |
|---|---|
| Vite | `build.sourcemap: 'hidden'` (or `false`) |
| webpack | `devtool: 'hidden-source-map'` (or `false`) |
| Next.js | `productionBrowserSourceMaps: false` (the default) |

Hidden maps are still written to the build output: upload them to your error tracker, then delete them before deploying.

```bash
# Run against the build output before deploy (replace dist/ with your output dir)
find dist -name '*.map'                                                    # expect: nothing
grep -rl 'sourceMappingURL' dist/                                          # expect: no links to public maps
grep -rEl 'sk_live_|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY' dist/  # expect: nothing
```

- [ ] Public env prefixes (`NEXT_PUBLIC_`, `VITE_`, `REACT_APP_`) hold only publishable values
- [ ] No `*.map` file is publicly reachable (`curl -sI https://<app>/assets/<bundle>.js.map` returns 403 or 404)
- [ ] Admin and internal tools ship as a separate bundle served only to authorized users
- [ ] No tokens or user records in `console` output; debug endpoints, GraphQL playgrounds, and API explorers disabled or auth-gated in production
- [ ] `X-Powered-By` and framework version banners removed; error pages generic

## Error Handling

```typescript
// Production: generic error, no internals
res.status(500).json({
  error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' }
});

// NEVER in production:
res.status(500).json({
  error: err.message,
  stack: err.stack,         // Exposes internals
  query: err.sql,           // Exposes database details
});
```

## OWASP Top 10 Quick Reference

| # | Vulnerability | Prevention |
|---|---|---|
| 1 | Broken Access Control | Auth checks on every endpoint, ownership verification |
| 2 | Cryptographic Failures | HTTPS, strong hashing, no secrets in code, crypto agility, hybrid PQC |
| 3 | Injection | Parameterized queries, input validation |
| 4 | Insecure Design | Threat modeling, spec-driven development |
| 5 | Security Misconfiguration | Security headers, minimal permissions, audit deps |
| 6 | Vulnerable Components | `npm audit`, keep deps updated, minimal deps |
| 7 | Auth Failures | Strong passwords, rate limiting, session management |
| 8 | Data Integrity Failures | Verify updates/dependencies, signed artifacts |
| 9 | Logging Failures | Log security events, don't log secrets |
| 10 | SSRF | Validate/allowlist URLs, restrict outbound requests |

## OWASP Top 10 for LLMs Quick Reference

For apps with LLM features. See the [OWASP GenAI Security Project](https://genai.owasp.org/llm-top-10/).

| ID | Risk | Prevention |
|---|---|---|
| LLM01 | Prompt Injection | Don't trust the system prompt as a boundary; enforce permissions in code |
| LLM02 | Sensitive Information Disclosure | Keep secrets/PII out of prompts; filter outputs |
| LLM03 | Supply Chain | Vet models, datasets, and plugins like any dependency |
| LLM04 | Data and Model Poisoning | Use trusted model sources, verify integrity; vet fine-tuning and RAG data |
| LLM05 | Improper Output Handling | Treat model output as untrusted; validate, parameterize, encode |
| LLM06 | Excessive Agency | Scope tool permissions; confirm destructive actions |
| LLM07 | System Prompt Leakage | Assume the system prompt can leak; put no secrets in it |
| LLM08 | Vector and Embedding Weaknesses | Partition RAG embeddings per tenant; validate documents before indexing |
| LLM09 | Misinformation | Ground answers with citations; validate critical claims; keep a human in the loop |
| LLM10 | Unbounded Consumption | Cap tokens, request rate, and loop/recursion depth |
