# RTI Admin Dashboard

## Deploy the latest build on the existing Linux server

Upload the latest working source as a ZIP to `/backup`, build under `/var/www/staging/rti-admin`, and publish the generated files to `/var/www/rti-admin/dist`. These commands assume the dashboard has its own domain or subdomain.

### 1. Upload the ZIP

Create `rti-admin.zip` from your latest local working files. Include `package.json`, `package-lock.json`, `vite.config.js`, `index.html`, `src/`, and `public/`. Exclude `.env`, `.env.local`, `.env.*.local`, `.git/`, `node_modules/`, and `dist/`. Put the project files at the ZIP root so `package.json` is directly available after extraction.

From your local terminal, upload the ZIP using SCP or your usual upload tool:

```bash
scp rti-admin.zip root@srv2131348:/backup/
```

Use the same hostname or IP you normally use for SSH if `srv2131348` is only the server's internal hostname.

### 2. Extract, build, and transfer on the server

Run this block in your root SSH session. Use Node.js 22.12 or newer and have `unzip` and `rsync` installed. Each run extracts into a fresh staging directory so files from older releases cannot enter the build.

```bash
(
    set -eu
    zip_file=/backup/rti-admin.zip
    live_dist=/var/www/rti-admin/dist

    ls -lah /var/www/rti-admin
    node -v
    npm -v
    test -f "$zip_file"
    test -d "$live_dist"

    mkdir -p /var/www/staging/rti-admin
    staging_dir=$(mktemp -d /var/www/staging/rti-admin/release.XXXXXX)
    unzip -q "$zip_file" -d "$staging_dir"
    cd "$staging_dir"
    test -f package.json
    test -f package-lock.json
    npm ci --include=dev
    npm run build
    test -s dist/index.html

    rsync -a --delay-updates --chown=www-data:www-data dist/ "$live_dist/"
    ls -lah "$live_dist"
)
```

`rsync` copies the contents of staging `dist/` only. This preserves the live `.env`, `vite.config.js`, and other files outside `/var/www/rti-admin/dist`. The proxy targets in `.env.example` apply to Vite development. The production frontend uses `https://demo.bhartiyamahitiadhikar.com`, which must allow requests from the dashboard's origin.

### 3. Serve and verify the build

If the existing site already serves `/var/www/rti-admin/dist`, go straight to the verification commands below. If you need to configure Nginx, use these directives inside the existing `server` block for the dashboard domain. Keep its existing domain and TLS settings.

```nginx
root /var/www/rti-admin/dist;
index index.html;

location / {
    try_files $uri $uri/ /index.html;
}
```

The fallback lets React Router handle direct visits and refreshes on routes like `/admin/dashboard`. After changing Nginx configuration, validate and reload it from the server's root shell:

```bash
nginx -t && systemctl reload nginx
```

Replace `admin.example.com` with the actual dashboard hostname. Both requests should return HTTP 200. Then sign in through the browser to verify the API connection.

```bash
curl -fsSI https://admin.example.com/
curl -fsSI https://admin.example.com/admin/dashboard
```

## React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is enabled on this template. See [this documentation](https://react.dev/learn/react-compiler) for more information.

Note: This will impact Vite dev & build performances.

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
