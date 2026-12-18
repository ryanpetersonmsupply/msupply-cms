# Get this into GitHub and running

Repo: https://github.com/ryanpetersonmsupply/msupply-cms.git (this scaffold was written on a PC with no Git, Node or Docker, so it is pushed from a machine that has them).

## Option 1: GitHub Codespaces
1. Open the empty repo on GitHub > Code > Codespaces > Create codespace.
2. Upload the scaffold zip into the codespace (drag it into the Explorer) and unzip at the repo root: `unzip msupply-cms-scaffold.zip && cp -r msupply-cms/. . && rm -rf msupply-cms msupply-cms-scaffold.zip`.
3. `git add -A && git commit -m "Initial scaffold" && git push`. CI starts on the first push.

## Option 2: from the MacBook
```bash
unzip msupply-cms-scaffold.zip
cd msupply-cms
git init -b main
git remote add origin https://github.com/ryanpetersonmsupply/msupply-cms.git
git add -A && git commit -m "Initial scaffold"
git push -u origin main
```

## First run
```bash
corepack enable && pnpm install        # creates pnpm-lock.yaml: commit it
pnpm --filter @msupply/shared test     # unit tests
cp .env.example .env
docker compose up --build
bash infra/smoke-test.sh
```
If something fails, copy the error text (or the CI log) and send it back; the likely trouble spots are listed in the root README under "Status".

## Notes
- Shell scripts need the executable bit on Linux/macOS: `chmod +x infra/*.sh` (git keeps it after that).
- `.env` is git-ignored; never commit real secrets.
