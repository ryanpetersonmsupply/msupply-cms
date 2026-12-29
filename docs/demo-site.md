# The online demo site

**https://msupply.ryanjpeterson.dev** is an online demo for coworkers, not production. It runs the demo content from
`seed/` and can be wiped and seeded again at any time. Production hosting is a separate decision (see
`docs/promote-to-production.md`).

## Where it runs

| | |
|---|---|
| Host | `jimbo-vps`: an OVHcloud VPS (`vps-10dbe6d4.vps.ovh.ca`), 148.113.174.158, Debian 12, x86_64, 4 vCPU, 8 GB RAM, 74 GB disk |
| SSH | user `jimbo`, port 33395, key login only. Ryan's personal machine has the key; the deploy workflow has its own key that can only run `infra/deploy-demo.sh` |
| Shared with | other apps on the same box (brayink, marcone-service-essentials, uptime-kuma). Do not touch their containers or nginx sites |
| Checkout | `~/msupply-cms`, on `main`. No local edits: everything comes from GitHub |
| Config | `~/msupply-cms/.env` (not in git, readable by `jimbo` only): random secrets, `PUBLIC_SITE_URL=https://msupply.ryanjpeterson.dev`, `HTTP_PORT=127.0.0.1:4600`, `SITE_ADDRESS=:80` |
| Brand UI button | `infra/deploy-demo.sh` sets `SHOW_UI_LINK=true`, which opens `/ui` (the UI review page) and puts a Brand UI button for it in the home page header. Without it `/ui` is not found. It is off by default and fixed off in `compose.prod.yml` |
| Stack | `compose.yaml` only (not `compose.prod.yml`, which turns the demo seed off). Data in the Docker volumes `msupply-cms_pgdata` and `msupply-cms_miniodata` |
| Front door | the host's **nginx**, site `/etc/nginx/sites-available/msupply.ryanjpeterson.dev`, proxies to the stack's Caddy on `127.0.0.1:4600`. Uploads up to 1 GB |
| HTTPS | Let's Encrypt certificate from certbot (`certbot --nginx`), renewed by the host's certbot timer |
| DNS | Cloudflare, `A msupply 148.113.174.158`, DNS only (grey cloud) |
| Admin | https://msupply.ryanjpeterson.dev/admin. `test@msupply.com` is the admin, who sees everything and gives others access; `ryan.peterson@marcone.com` sees only Appliance. Both start with the password in `SEED_ADMIN_PASSWORD` in the VPS `.env` (ask Ryan) |

## Deploying

**Every push to `main` deploys on its own** once CI passes: the **Deploy demo** workflow runs `deploy` after a
successful CI run for that push. If CI fails, nothing is deployed. Pull requests never deploy.

Everything else (and a manual deploy) is the same workflow, started by hand. It works from anywhere that can reach
GitHub, including Codespaces and the browser:

- **Browser:** GitHub > Actions > Deploy demo > Run workflow, pick the action.
- **Claude Code:** `/deploy` (or `/deploy seed`, `/deploy reset`, `/deploy status`).
- **Terminal with `gh`:**
  ```bash
  gh workflow run deploy-demo.yml -f action=deploy && sleep 5 && gh run watch "$(gh run list --workflow deploy-demo.yml -L 1 --json databaseId -q '.[0].databaseId')"
  ```

| Action | What it does |
|---|---|
| `deploy` | fast-forwards the VPS checkout to `origin/main`, `docker compose up -d --build`, waits for Strapi to be healthy |
| `status` | the deployed commit, container states, disk use |
| `seed` | loads `seed/` (idempotent; creates only what is missing) |
| `reset` | deletes all library content and loads `seed/` again. Anything coworkers added in the admin is lost |
| `logs` | the last 100 lines from `cms` and `worker` |

A deploy keeps the content. Run `seed` by hand after a deploy that adds files to `seed/`. New PDFs render in the
background for a minute or two after seeding.

Deploys rebuild the images on the VPS, so a deploy takes a few minutes. The workflow fails (and changes nothing) if
the VPS checkout cannot fast-forward, which means someone edited files there: fix that on the VPS first.

## One-time setup of the deploy key (repeat only to rotate it)

1. On a machine with SSH access to the VPS, make a key for the workflow:
   ```bash
   ssh-keygen -t ed25519 -N "" -C "msupply-cms deploy-demo" -f ./deploy-demo
   ```
2. Add the public half to the VPS, limited to the deploy script:
   ```bash
   echo "command=\"/home/jimbo/msupply-cms/infra/deploy-demo.sh\",no-port-forwarding,no-X11-forwarding,no-agent-forwarding,no-pty $(cat deploy-demo.pub)" | ssh jimbo-vps 'cat >> ~/.ssh/authorized_keys'
   ```
3. In GitHub: repository Settings > Secrets and variables > Actions > New repository secret, name `DEMO_SSH_KEY`,
   value the whole contents of `./deploy-demo` (the private key). Then delete both local files.

## By hand (only with SSH access to the VPS)

```bash
ssh jimbo-vps 'cd ~/msupply-cms && infra/deploy-demo.sh status'
```

The same actions work there: `infra/deploy-demo.sh deploy|status|seed|reset|logs`.
