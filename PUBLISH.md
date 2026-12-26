# Publishing from a normal terminal

Use a clean checkout of the existing main branch. Run these commands before publishing.

    git pull --ff-only
    npm run build
    npm test
    git status --short

Stage only reviewed source files. Keep databases and environment secrets out of Git.
Push with git push origin main. Never force a deployment over upstream changes.

In Render, open chronos and deploy the latest commit. Confirm the displayed SHA matches GitHub.
Check /api/health for database connectivity, reload /atlas, and open a shared timeline URL.
The free demo can lose SQLite records on redeploy. Use durable storage for a production deployment.
