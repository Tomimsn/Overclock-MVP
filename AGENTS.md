<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
------------------------------------------------------------------------------------------------------------------------
# Git Automation Rules

After completing each requested development task, automatically manage Git changes using this workflow:

1. Inspect the current branch, Git status, remotes, and existing changes before modifying anything.
2. Never overwrite, discard, or include unrelated user changes.
3. Implement the requested changes.
4. Run relevant tests, linting, type checks, and production build when available.
5. Review the final Git diff.
6. Stage only files related to the current task.
7. Create a descriptive commit using Conventional Commits when appropriate.
8. Push the completed commit to the `migracion` branch using exactly:

   `git push origin HEAD:migracion`

## Mandatory Git Destination

- Remote: `origin`
- Destination branch: `migracion`
- Push command: `git push origin HEAD:migracion`
- Always use this destination, even if the current local branch has a different name.
- Never push to `main`, `master`, or another destination branch.
- Do not rename or switch the current local branch just to push.
- Before pushing, verify that `origin` exists and that the destination branch is appropriate.
- If the push is rejected because the remote contains changes that are not present locally, stop and report the issue. Do not force-push or overwrite remote history.

## Safety Rules

- Never use `git push --force`.
- Never use `git reset --hard`.
- Never amend existing commits unless explicitly requested.
- Never commit secrets, API keys, credentials, or `.env` files.
- Never stage unrelated user changes.
- Never push if tests or builds fail.
- Never commit or push destructive changes without explicit approval.
- If the repository has pre-existing uncommitted changes, preserve them and exclude them from the task commit.
- If Git operations fail, explain the error instead of attempting risky workarounds.

## Final Report

After completing the workflow, report:
- Commit hash.
- Commit message.
- Current local branch.
- Remote destination: `origin/migracion`.
- Push result.
- Files included in the commit.
- Tests executed and their results.

The objective is to automate routine Git operations while preserving repository integrity and ensuring that all completed work is pushed to `origin/migracion`.
