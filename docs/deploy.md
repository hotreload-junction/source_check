# Deployment: live (main) + preview (dev) on Coolify

```
tools/ship    -> dev  --push--> Action deploy: tools/check -> Coolify deploy -> smoke test   https://preview.sourcecheck.tech
tools/promote -> main --push--> Action deploy: tools/check -> Coolify deploy -> smoke test   https://sourcecheck.tech
                                                              unhealthy -> rollback to the previous commit
```
Agents still never push to `main`; only a human moves it, so live changes only on purpose.

## Resources

Coolify (`https://server.make-my-homework.com`), project **Source Check**, server **hostinger-sourcecheck**
(Hostinger VPS, 72.61.22.175).

| | live | preview |
|---|---|---|
| Coolify environment | `production` | `preview` |
| Application (Docker Compose) | `sourcecheck-live` `f2hh3icnnojjwbui69mmo4dk` | `sourcecheck-preview` `z1pmcdphc0bjv1837kn9m3o1` |
| Git branch | `main` | `dev` |
| Database (standalone MariaDB 11.8) | `sourcecheck-db-live` `s1ptio4lhcjsab7cvsxg2qt5` | `sourcecheck-db-preview` `aadx18gzddhs92qbsukncynh` |
| Docker network (destination) | `sourcecheck-live` | `sourcecheck-preview` |

- Application settings: GitHub app `sourcecheck-deploy`, base directory `/deploy`, compose file
  [`/docker-compose.coolify.yml`](../deploy/docker-compose.coolify.yml), **auto deploy off** (the Action deploys),
  domain on service `web`, port 80.
- **Security settings that must stay:** Advanced -> Build -> build arguments **managed manually** (API
  `inject_build_args_to_dockerfile=false`; otherwise Coolify writes every secret into the image history), "Use Docker
  build secrets" off, all environment values redacted in deployment logs.
- The database is a separate Coolify resource because Coolify cannot back up databases inside a Git-based compose app.
  Each environment has its own network; only the backend joins it, so preview cannot reach the live database.
- Coolify's Traefik on the VPS terminates TLS (Let's Encrypt). `web` (Caddy) serves the UI, proxies `/api` and sets
  the security headers and body limits ([Caddyfile](../deploy/Caddyfile)).
- DNS: `sourcecheck.tech` is in Cloudflare (proxied) and points to the VPS.
- Server: SSH accepts keys only (`/etc/ssh/sshd_config.d/00-key-only.conf`). The Coolify proxy publishes only 80 and
  443: the default `8080` mapping was removed from its configuration, keep it that way (Docker bypasses ufw).
- Local development is unchanged: [`deploy/docker-compose.yml`](../deploy/docker-compose.yml) with its own database.

## Environment variables (Coolify -> application -> Environment Variables)

| Variable | Value |
|---|---|
| `DB_HOST` | UUID of the environment's database (its container name) |
| `DB_NETWORK` | `sourcecheck-live` / `sourcecheck-preview` |
| `DB_PASSWORD` | password of the user `citetrace`, from the database resource (secret) |
| `VERDA_API_KEY`, `CONTEXT_DEV_API_KEY`, `EXA_API_KEY` | secrets |
| `PUBLIC_BASE_URL` | `https://sourcecheck.tech` / `https://preview.sourcecheck.tech` |
| `CLAIM_DEADLINE_S` | `90` |
| optional | `LLM_PROVIDER`, `ANTHROPIC_API_KEY`, `AI_ROUTER_BASE_URL`, `AI_ROUTER_API_KEY` |

Coolify hands all variables to every service, so another setting from `.env.example` reaches the backend as soon as it
is added in Coolify. A new **secret** must also be overwritten for `web` in
[the compose file](../deploy/docker-compose.coolify.yml). Do not create a `SOURCE_COMMIT` variable (Coolify sets it).
Do not pin `PROMPT_VERSION` or `MAX_DEPTH` (the defaults in `backend/app/config.py` are the truth). Preview and live
share API keys unless set differently: mind the rate limits.

## CI setup (GitHub repo -> Settings -> Secrets and variables -> Actions)

| Name | Kind | Value |
|---|---|---|
| `COOLIFY_TOKEN` | secret | Coolify API token, abilities `read`, `write`, `deploy`, limited to the project Source Check, with an expiry |
| `COOLIFY_URL` | variable | `https://server.make-my-homework.com` (unset = the workflow is skipped) |
| `COOLIFY_APP_UUID_LIVE` | variable | application UUID, see above |
| `COOLIFY_APP_UUID_PREVIEW` | variable | application UUID, see above |

**Who can control the server:** a token with `write`, and anyone who can push to `dev` or `main` (they control the
compose file Coolify runs), can get root on the VPS, which hosts preview and live. Keep both circles small.

## How a deployment works ([`deploy/coolify-deploy.sh`](../deploy/coolify-deploy.sh))

1. Remember the commit the site serves now.
2. Pin the new commit on the application (`git_commit_sha`), trigger the deployment, wait for it.
3. Smoke test the public site: `/api/health` reports the new commit, `/api/health/db` is ok, `/` and `/api/demo` answer.
4. On failure: pin the previous commit again and redeploy it if the site no longer serves it. The run is red and posts
   a `[ci] NOTE` on the board.

The application stays pinned to the last verified commit, so **Deploy** in the Coolify UI redeploys that commit.
Limits:
- A rollback rebuilds the previous commit (build cache makes this quick). Compose apps have no rolling updates, so every
  deployment has a short interruption.
- A rollback does not undo database changes. `create_all` never alters existing tables.
- Rollback drill: Actions -> deploy -> Run workflow on `dev` with **simulate_failure**. The head of the branch is
  deployed, treated as failed and rolled back: to the release that ran before, or to the parent commit if the head
  already runs. The run ends red on purpose (no board note), and preview then serves the older commit: run the workflow
  once more without the option.

## Backups

| Database | Schedule (UTC) | Kept on the server |
|---|---|---|
| live | daily 02:15 | 14 |
| preview | daily 02:45 | 7 |

- Files: `/data/coolify/backups/databases/root-team-0/<database>/` on the VPS (plain SQL dumps).
- **Not yet off-site.** Backups on the same disk do not protect against losing the server. To add: an S3 storage in
  Coolify (S3 Storages), then enable S3 on both backup schedules.
- Restore: database resource -> Backups -> **Import backup** (server path or storage). This overwrites tables: stop the
  application first and take a fresh backup. Test restores into a throwaway database now and then.
- `mariadb-dump` rounds `FLOAT` to 6 significant digits, so a restore changes `claim_verdicts.fuzzy_score` in the 4th
  decimal at most. The exact value is also in `analyses.result`.

## Operations

- Redeploy / deploy by hand: Actions -> deploy -> Run workflow (branch `main` or `dev`).
- Change a secret: edit it in Coolify, then **Deploy** the application.
- Schema changed on preview: stop `sourcecheck-preview`, drop and recreate the tables (or the database `citetrace`) in
  the terminal of `sourcecheck-db-preview`, deploy again. Never do this on live.
- Logs and container terminals: in the Coolify UI.
