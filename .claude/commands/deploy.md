---
description: Deploy the online demo (msupply.ryanjpeterson.dev) through the Deploy demo workflow
argument-hint: "[deploy|status|seed|reset|logs]"
allowed-tools: Bash(gh workflow run:*), Bash(gh run list:*), Bash(gh run watch:*), Bash(gh run view:*), Bash(git status:*), Bash(git log:*), Bash(git fetch:*), Bash(curl:*)
---

Deploy the online demo. Read `docs/demo-site.md` first: it describes the VPS, the stack and what each action does.

The demo is for coworkers, not production. The work is done on a company laptop and in GitHub Codespaces, neither of
which can SSH into the VPS, so every action goes through the **Deploy demo** GitHub Actions workflow. Never try to SSH
to the VPS from here.

Action: `$ARGUMENTS` (empty means `deploy`). Valid: deploy, status, seed, reset, logs.

Pushes to `main` already deploy on their own after CI passes, so `deploy` is only needed to redeploy by hand. For a
push that is deploying now, find and follow that run (`gh run list --workflow deploy-demo.yml -L 3`) instead of
starting another.

1. For `deploy`: run `git fetch origin main` and `git status`. The workflow deploys `origin/main`, not this checkout.
   If there are unpushed commits or uncommitted changes, say so and ask whether to push first. Do not push without a yes.
2. For `reset`: it deletes everything coworkers added in the admin. Ask for a clear yes before running it, unless
   `$ARGUMENTS` already says reset.
3. Start it: `gh workflow run deploy-demo.yml -f action=<action>`. Then find the run with
   `gh run list --workflow deploy-demo.yml -L 1 --json databaseId,status,url` (wait a few seconds if the new run is not
   listed yet) and follow it with `gh run watch <id> --exit-status`.
4. If `gh workflow run` is refused (Codespaces' built-in token may not be allowed to start workflows), tell the user to
   run it from the browser instead: GitHub > Actions > Deploy demo > Run workflow. Do not look for other ways in.
5. If it fails, show the failing step's log with `gh run view <id> --log-failed` and explain it plainly. A missing
   `DEMO_SSH_KEY` secret or a VPS checkout that cannot fast-forward are covered in `docs/demo-site.md`.
6. After deploy, seed or reset, check `https://msupply.ryanjpeterson.dev/api/brands` with curl and report the brand count,
   the deployed commit and the run's URL.
