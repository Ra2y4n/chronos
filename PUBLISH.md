# Publishing from a normal terminal

This repository already exists at https://github.com/Ra2y4n/chronos.
If you have normal Git permissions and internet access, open PowerShell in this
project directory. Confirm that the repository is empty before executing these commands.

```powershell
git init -b main
git add -- .gitignore .env.example package.json README.md PROJECT_STATUS.md render.yaml public src scripts test PUBLISH.md
git diff --cached --stat
git commit -m "feat: publish initial Chronos historical explorer"
git remote add origin https://github.com/Ra2y4n/chronos.git
git push -u origin main
```

Do not force-push if the repository already contains commits. A real development
history can be built with additional meaningful features and fixes. Do not
backdate commits or create empty commits solely to inflate the count.

For public deployment, connect this repository as a Render web service and use
the supplied render.yaml configuration. Configure HTTPS, and durable storage
before opening user registration to the public. A free ephemeral disk does not
guarantee account persistence.
