#!/usr/bin/env node
/**
 * Unified demo catalog builder for `kropy-templates` (Cloudflare Workers Static Assets).
 *
 * Reads `demos.config.mjs`, compiles each registered template with its own `SITE_BASE`
 * and `SITE_THEME`, copies outputs into `dist-demos/<routePath>/`, generates a clean
 * catalog index at `dist-demos/index.html`, and audits the unified bundle for zero leaks.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEMOS, DEMOS_ORIGIN } from '../demos.config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const outDir = path.join(repoRoot, 'dist-demos');

const FORBIDDEN_PATTERNS = [
  { name: 'IKEDA_API_KEY env var', regex: /\bIKEDA_API_KEY\b/ },
  { name: 'X-Api-Key header', regex: /X-Api-Key/i },
  { name: 'GITHUB_TOKEN env var', regex: /\bGITHUB_TOKEN\b/ },
  { name: 'IKEDA_API_URL env var', regex: /\bIKEDA_API_URL\b/ },
  { name: 'IKEDA_TENANT_ID env var', regex: /\bIKEDA_TENANT_ID\b/ },
  { name: 'createTenantClient server helper', regex: /\bcreateTenantClient\b/ },
  { name: 'createIkedaClient server helper', regex: /\bcreateIkedaClient\b/ },
  { name: 'getAstroSiteStatus server helper', regex: /\bgetAstroSiteStatus\b/ },
  { name: 'readCloudflareRuntimeEnv server helper', regex: /\breadCloudflareRuntimeEnv\b/ },
  { name: 'createRuntimeTenantClient server helper', regex: /\bcreateRuntimeTenantClient\b/ },
];

const TEXT_EXTENSIONS = new Set(['.js', '.mjs', '.cjs', '.css', '.json', '.html', '.map', '.txt']);

function normalizeRoutePath(routePath) {
  let clean = routePath.trim();
  if (!clean.startsWith('/')) clean = `/${clean}`;
  if (!clean.endsWith('/')) clean = `${clean}/`;
  return clean;
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function renderIndexHtml(demos) {
  const categories = Array.from(new Set(demos.map((d) => d.category)));

  const sectionsHtml = categories
    .map((category) => {
      const cards = demos
        .filter((d) => d.category === category)
        .map((demo) => {
          const href = normalizeRoutePath(demo.routePath);
          return `
        <article class="card">
          <div class="card__top">
            <span class="badge">${escapeHtml(demo.theme)}</span>
            <span class="path">${escapeHtml(href)}</span>
          </div>
          <h3 class="card__title">${escapeHtml(demo.name)}</h3>
          <p class="card__desc">${escapeHtml(demo.description ?? '')}</p>
          <a class="btn" href="${escapeHtml(href)}">Ver demo →</a>
        </article>`;
        })
        .join('\n');

      return `
      <section class="group" aria-labelledby="cat-${escapeHtml(category.toLowerCase())}">
        <h2 id="cat-${escapeHtml(category.toLowerCase())}" class="group__title">${escapeHtml(category)}</h2>
        <div class="grid">${cards}
        </div>
      </section>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Catálogo de Plantillas — Kropy / IkedaDev</title>
  <meta name="description" content="Explora las plantillas web oficiales de Kropy / IkedaDev en vivo." />
  <meta name="robots" content="index, follow" />
  <style>
    :root {
      --bg: #ffffff;
      --surface: #f8fafc;
      --border: #e2e8f0;
      --text: #0f172a;
      --muted: #475569;
      --primary: #0f766e;
      --primary-hover: #115e59;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.6;
    }
    .wrap { max-width: 70rem; margin: 0 auto; padding: 0 clamp(1rem, 4vw, 2rem); }
    .hero {
      padding: clamp(3rem, 7vw, 5rem) 0;
      background: var(--surface);
      border-bottom: 1px solid var(--border);
    }
    .eyebrow {
      display: inline-block;
      font-size: 0.8rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--primary);
      margin-bottom: 0.5rem;
    }
    h1 { font-size: clamp(1.9rem, 4.5vw, 2.9rem); line-height: 1.15; margin: 0 0 0.75rem; }
    .lead { margin: 0; max-width: 42rem; color: var(--muted); font-size: 1.075rem; }
    main { padding: clamp(2.5rem, 6vw, 4rem) 0; }
    .group { margin-bottom: 3rem; }
    .group:last-child { margin-bottom: 0; }
    .group__title { font-size: 1.35rem; margin: 0 0 1.25rem; }
    .grid {
      display: grid;
      gap: 1.25rem;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 19rem), 1fr));
    }
    .card {
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
      padding: 1.35rem;
      border: 1px solid var(--border);
      border-radius: 0.75rem;
      background: var(--bg);
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
    }
    .card__top {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 0.5rem;
    }
    .badge {
      font-size: 0.75rem;
      font-weight: 600;
      padding: 0.2rem 0.6rem;
      border-radius: 999px;
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--muted);
    }
    .path { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.75rem; color: var(--muted); }
    .card__title { margin: 0.25rem 0 0; font-size: 1.125rem; }
    .card__desc { margin: 0; color: var(--muted); font-size: 0.94rem; flex: 1; }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      align-self: flex-start;
      margin-top: 0.5rem;
      padding: 0.6rem 1.05rem;
      border-radius: 0.5rem;
      background: var(--primary);
      color: #ffffff;
      text-decoration: none;
      font-size: 0.9rem;
      font-weight: 600;
    }
    .btn:hover { background: var(--primary-hover); }
    footer {
      border-top: 1px solid var(--border);
      background: var(--surface);
      padding: 1.5rem 0;
      font-size: 0.875rem;
      color: var(--muted);
    }
  </style>
</head>
<body>
  <header class="hero">
    <div class="wrap">
      <span class="eyebrow">Kropy / IkedaDev</span>
      <h1>Catálogo de Plantillas</h1>
      <p class="lead">Explora nuestras plantillas web en vivo, listas para desplegar en Cloudflare Workers Static Assets con contenido administrable.</p>
    </div>
  </header>
  <main>
    <div class="wrap">
      ${sectionsHtml}
    </div>
  </main>
  <footer>
    <div class="wrap">© ${new Date().getFullYear()} IkedaDev / Kropy — Catálogo de Demos.</div>
  </footer>
</body>
</html>
`;
}

function render404Html() {
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>Demo no encontrada — Kropy Templates</title>
  <style>
    body {
      margin: 0;
      min-height: 100dvh;
      display: grid;
      place-items: center;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: #f8fafc;
      color: #0f172a;
      padding: 1.5rem;
    }
    main {
      max-width: 28rem;
      text-align: center;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 1rem;
      padding: 2.5rem 2rem;
    }
    h1 { margin: 0 0 0.5rem; font-size: 1.75rem; }
    p { margin: 0 0 1.5rem; color: #475569; }
    a {
      display: inline-block;
      padding: 0.65rem 1.25rem;
      border-radius: 0.5rem;
      background: #0f766e;
      color: #ffffff;
      text-decoration: none;
      font-weight: 600;
    }
  </style>
</head>
<body>
  <main>
    <h1>Demo no encontrada</h1>
    <p>La plantilla o ruta que buscas no existe en el catálogo de demos.</p>
    <a href="/">Volver al catálogo</a>
  </main>
</body>
</html>
`;
}

function walkFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath));
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (TEXT_EXTENSIONS.has(ext)) {
        results.push(fullPath);
      }
    }
  }
  return results;
}

function buildDemo(demo) {
  const routePath = normalizeRoutePath(demo.routePath);
  const env = { ...process.env };

  // Clear generic tenant secrets unless explicitly mapped via demo.envPrefix
  delete env.IKEDA_API_KEY;
  delete env.IKEDA_API_URL;
  delete env.IKEDA_TENANT_ID;

  if (demo.envPrefix) {
    const prefixedKey = process.env[`${demo.envPrefix}_API_KEY`]?.trim();
    const prefixedUrl = process.env[`${demo.envPrefix}_API_URL`]?.trim();
    const prefixedTenant = process.env[`${demo.envPrefix}_TENANT_ID`]?.trim();
    if (prefixedKey && prefixedUrl) {
      env.IKEDA_API_KEY = prefixedKey;
      env.IKEDA_API_URL = prefixedUrl;
      if (prefixedTenant) env.IKEDA_TENANT_ID = prefixedTenant;
    }
  }

  env.SITE_BASE = routePath;
  env.SITE_THEME = demo.theme;
  env.SITE_URL = DEMOS_ORIGIN;
  env.KROPY_STATIC_DEMO = '1';
  env.KROPY_DEMO_BUILD = '1';

  console.log(`\n[build-demos] Building ${demo.id} (${demo.packageName}) -> ${routePath} [theme=${demo.theme}]`);
  execSync(`pnpm --filter ${demo.packageName} build`, {
    cwd: repoRoot,
    env,
    stdio: 'inherit',
  });

  const relativeTarget = routePath.replace(/^\/+|\/+$/g, '');
  const pkgDir = path.join(repoRoot, demo.packageDir);
  const cfAssetsDist = path.join(pkgDir, '.cloudflare', 'output', 'v1', 'workers', 'default', 'assets');
  const nestedCfAssetsDist = path.join(cfAssetsDist, relativeTarget);
  const rawDist = path.join(pkgDir, 'dist');
  const clientDist = path.join(rawDist, 'client');
  const srcDist = fs.existsSync(nestedCfAssetsDist)
    ? nestedCfAssetsDist
    : fs.existsSync(cfAssetsDist)
      ? cfAssetsDist
      : fs.existsSync(clientDist)
        ? clientDist
        : rawDist;
  if (!fs.existsSync(srcDist)) {
    throw new Error(`[build-demos] Expected build output at ${srcDist} not found.`);
  }

  const targetDir = path.join(outDir, relativeTarget);
  fs.mkdirSync(targetDir, { recursive: true });
  fs.cpSync(srcDist, targetDir, {
    recursive: true,
    filter: (source) => {
      const base = path.basename(source);
      return base !== '_worker.js' && base !== 'server' && base !== 'wrangler.json';
    },
  });

  const demoIndexHtmlPath = path.join(targetDir, 'index.html');
  if (!fs.existsSync(demoIndexHtmlPath)) {
    throw new Error(`[build-demos] Missing index.html at ${demoIndexHtmlPath}`);
  }

  const html = fs.readFileSync(demoIndexHtmlPath, 'utf8');
  const expectedAstroPrefix = `${routePath}_astro/`;
  if (!html.includes(expectedAstroPrefix)) {
    throw new Error(
      `[build-demos] Expected "${expectedAstroPrefix}" inside ${demoIndexHtmlPath}, but it was not found.`,
    );
  }
  console.log(`[build-demos] Verified ${routePath}index.html references ${expectedAstroPrefix}`);
}

function auditDistDemos() {
  const files = walkFiles(outDir);
  let violations = 0;

  for (const filePath of files) {
    const content = fs.readFileSync(filePath, 'utf8');
    const relPath = path.relative(repoRoot, filePath).replace(/\\/g, '/');
    for (const pattern of FORBIDDEN_PATTERNS) {
      if (pattern.regex.test(content)) {
        violations += 1;
        console.error(`[build-demos] SECURITY VIOLATION (${pattern.name}) in ${relPath}`);
      }
    }
  }

  if (violations > 0) {
    throw new Error(`[build-demos] Security audit failed with ${violations} violation(s).`);
  }

  console.log(`[build-demos] Security audit PASSED: 0 leaks across ${files.length} file(s) in dist-demos/.`);
}

// 1. Clean output directory
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

// 2. Write catalog index, 404, and security headers
fs.writeFileSync(path.join(outDir, 'index.html'), renderIndexHtml(DEMOS), 'utf8');
fs.writeFileSync(path.join(outDir, '404.html'), render404Html(), 'utf8');
fs.writeFileSync(
  path.join(outDir, '_headers'),
  `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
  Permissions-Policy: camera=(), microphone=(), geolocation=()
`,
  'utf8',
);

// 3. Build each demo into dist-demos/<routePath>/
for (const demo of DEMOS) {
  buildDemo(demo);
}

// 4. Zero-leak audit over unified dist-demos/
auditDistDemos();

console.log(`\n[build-demos] SUCCESS: Built ${DEMOS.length} demos into dist-demos/`);
