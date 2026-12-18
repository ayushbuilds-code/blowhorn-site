# Security headers, SRI and security.txt

blowhorn.ai is served by GitHub Pages, which cannot set response headers. What a
header would carry ships in the page instead, added after the build.

| What | Where | Enforced by |
| --- | --- | --- |
| Content-Security-Policy | `<meta http-equiv>` in every HTML page | `.github/scripts/harden_html.py` (part of `npm run build:production`) |
| Subresource Integrity (PCI DSS 6.4.3) | `integrity=` on every first-party `<script src>` and stylesheet | `harden_html.py` (Hugo's `fingerprint` already adds sha256 to some; the rest get sha384) |
| `/.well-known/security.txt` (RFC 9116) | `content/en/security-txt.md`, `layouts/security.securitytxt.txt`, output format `securitytxt` in `hugo.toml` | `check_security_headers.py` |

`make check-security-headers` (part of `site-check`) verifies the built output on
its own: one policy per page that precedes the first script, no `unsafe-inline` or
`unsafe-eval` in `script-src`, the sha256 of every inline script present, every
integrity value matching the file's bytes, and a valid `security.txt`.

## The policy

- `script-src 'self'` plus the sha256 of each of the page's inline scripts, plus
  `https://www.googletagmanager.com` (gtag.js, added at runtime by
  `assets/js/consent.js` only after consent) and `'wasm-unsafe-eval'` (Pagefind's
  search WebAssembly; this does not allow `eval()`).
- `style-src 'self' 'unsafe-inline'`: Mermaid and Pagefind set inline style
  attributes at runtime. There are no hashes in this directive on purpose: a
  browser ignores `'unsafe-inline'` once a hash is listed beside it.
- `connect-src`, `img-src`, `frame-src` and `form-action` list only hosts the
  [privacy page](../content/en/legal/privacy.md) already discloses. The avatar hosts
  are parsed from `AVATAR_HOSTS` in `assets/js/activity-feed.js`.
  `test_harden_html.py` fails if `check-third-party.py` allows a host the policy
  lacks, so the two lists cannot drift.
- `object-src 'none'`, `base-uri 'self'`, `default-src 'self'`.

### Adding a script, style or host

- A new inline `<script>` is hashed automatically at build time. An inline event
  handler (`onclick=`) fails the build: use `addEventListener`.
- A new outside host needs the privacy page first, then `check-third-party.py`, then
  the constants at the top of `harden_html.py`.
- Preview builds (`build:preview`) are not hardened: `site_preview.py rebase`
  rewrites paths after the build, which would invalidate every hash.

### What a meta policy cannot do

`frame-ancestors`, `report-uri`/`report-to` and `sandbox` are ignored in a `<meta>`
policy, and `X-Frame-Options`, HSTS and `Referrer-Policy` need real headers
(GitHub Pages sends HSTS itself). Clickjacking protection and violation reporting
need a Cloudflare Worker or CDN in front of the site (the internal site already
has one, `internal-worker/`). Until then the page is frameable by other sites.

## security.txt

The production artifact includes `.well-known/`. The deploy job reruns
`check-security-headers` against the downloaded artifact before publishing
to GitHub Pages.

`Expires` is computed at build time, six months ahead, so every deploy renews it. A
site that stops deploying lets it lapse, which is what RFC 9116 wants the file to say.
`Contact` is `security@blowhorn.ai` and `Policy` is the repository's `SECURITY.md`.
The check fails a missing file, a non-https `Canonical` or `Policy`, and an `Expires`
in the past or more than a year out.

## Agentic commerce discovery (`/.well-known/ucp`, OpenAI ACP)

Deliberately not published. UCP and ACP manifests advertise a merchant's checkout,
catalog and payment capabilities to shopping agents. Blowhorn has no checkout: it is
free during early access and no paid ladder exists (CLAUDE.md, `data/pricing.yaml`).
A manifest now would claim commerce capabilities the product does not have. Revisit
when billing ships; the manifest would be a Hugo output format like security.txt,
generated from `data/pricing.yaml` so it can never disagree with the pricing page.
