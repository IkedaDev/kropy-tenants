#!/usr/bin/env node
/**
 * Bundle security auditor for kropy-tenants.
 * Scans dist/_astro/ across all templates/* and apps/* builds and fails with exit code 1
 * if any secret, API key header, or server-only helper leaks into client-side bundles.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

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

function resolvePublicDist(siteDir) {
  const cfWorkerDir = path.join(siteDir, '.cloudflare', 'output', 'v1', 'workers', 'default');
  const cfAssetsDist = path.join(cfWorkerDir, 'assets');
  if (fs.existsSync(cfAssetsDist)) {
    return {
      distDir: cfAssetsDist,
      workerConfigPath: path.join(cfWorkerDir, 'worker.config.json'),
    };
  }
  const rawDist = path.join(siteDir, 'dist');
  const clientDist = path.join(rawDist, 'client');
  if (fs.existsSync(clientDist)) return { distDir: clientDist, workerConfigPath: null };
  return fs.existsSync(rawDist) ? { distDir: rawDist, workerConfigPath: null } : null;
}

const ALLOWED_WORKER_BINDING_TYPES = new Set(['assets', 'text', 'secret', 'json']);
const FORBIDDEN_WORKER_BINDING_NAMES = new Set(['SESSION']);

function collectSiteDirs() {
  const dirs = [];
  const IGNORED_DIRS = new Set(['node_modules', '.astro', '.wrangler', '.cloudflare', 'dist']);

  for (const group of ['templates', 'apps']) {
    const groupPath = path.join(repoRoot, group);
    if (!fs.existsSync(groupPath)) continue;

    for (const entry of fs.readdirSync(groupPath, { withFileTypes: true })) {
      if (!entry.isDirectory() || IGNORED_DIRS.has(entry.name)) continue;

      const level1Path = path.join(groupPath, entry.name);
      const level1Resolved = resolvePublicDist(level1Path);
      if (level1Resolved) {
        dirs.push({
          label: `${group}/${entry.name}`,
          distDir: level1Resolved.distDir,
          astroDir: path.join(level1Resolved.distDir, '_astro'),
          workerConfigPath: level1Resolved.workerConfigPath,
        });
        continue;
      }

      // Support 2-level categorized templates (e.g. templates/portfolios/minimal)
      for (const subEntry of fs.readdirSync(level1Path, { withFileTypes: true })) {
        if (!subEntry.isDirectory() || IGNORED_DIRS.has(subEntry.name)) continue;
        const level2Path = path.join(level1Path, subEntry.name);
        const level2Resolved = resolvePublicDist(level2Path);
        if (level2Resolved) {
          dirs.push({
            label: `${group}/${entry.name}/${subEntry.name}`,
            distDir: level2Resolved.distDir,
            astroDir: path.join(level2Resolved.distDir, '_astro'),
            workerConfigPath: level2Resolved.workerConfigPath,
          });
        }
      }
    }
  }
  return dirs;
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

const sites = collectSiteDirs();
if (sites.length === 0) {
  console.error('[audit-dist] ERROR: No compiled dist/ directories found under templates/* or apps/*. Run `pnpm build` first.');
  process.exit(1);
}

let violations = 0;
let filesScanned = 0;

for (const site of sites) {
  const astroFiles = walkFiles(site.astroDir);
  // Also scan top-level HTML files in dist/ to ensure no secrets leaked into inline scripts or HTML
  const htmlFiles = walkFiles(site.distDir).filter((f) => f.endsWith('.html'));
  const filesToScan = Array.from(new Set([...astroFiles, ...htmlFiles]));

  for (const filePath of filesToScan) {
    filesScanned += 1;
    const content = fs.readFileSync(filePath, 'utf8');
    const relPath = path.relative(repoRoot, filePath).replace(/\\/g, '/');

    for (const pattern of FORBIDDEN_PATTERNS) {
      if (pattern.regex.test(content)) {
        violations += 1;
        console.error(`[audit-dist] VIOLATION (${pattern.name}) in ${relPath}`);
      }
    }
  }

  if (site.workerConfigPath && fs.existsSync(site.workerConfigPath)) {
    const rawCfg = fs.readFileSync(site.workerConfigPath, 'utf8');
    const relCfg = path.relative(repoRoot, site.workerConfigPath).replace(/\\/g, '/');
    try {
      const cfg = JSON.parse(rawCfg);
      const envBindings = cfg?.env && typeof cfg.env === 'object' ? cfg.env : {};
      for (const [bindingName, bindingSpec] of Object.entries(envBindings)) {
        const bindingType =
          bindingSpec && typeof bindingSpec === 'object' ? String(bindingSpec.type ?? '') : '';
        if (FORBIDDEN_WORKER_BINDING_NAMES.has(bindingName)) {
          violations += 1;
          console.error(
            `[audit-dist] VIOLATION (Forbidden Worker binding "${bindingName}" type="${bindingType}") in ${relCfg}`,
          );
        } else if (!ALLOWED_WORKER_BINDING_TYPES.has(bindingType)) {
          violations += 1;
          console.error(
            `[audit-dist] VIOLATION (Unauthorized Worker binding "${bindingName}" type="${bindingType}") in ${relCfg}`,
          );
        }
      }
      console.log(
        `[audit-dist] Audited ${site.label} worker.config.json: name="${cfg.name}", bindings=[${Object.keys(envBindings).join(', ')}].`,
      );
    } catch (err) {
      violations += 1;
      console.error(`[audit-dist] VIOLATION (Invalid JSON in ${relCfg}): ${err.message}`);
    }
  }

  console.log(`[audit-dist] Audited ${site.label}: ${astroFiles.length} asset(s) in dist/_astro/, ${htmlFiles.length} HTML file(s).`);
}

if (violations > 0) {
  console.error(`[audit-dist] FAILED with ${violations} security violation(s) across ${filesScanned} file(s).`);
  process.exit(1);
}

console.log(`[audit-dist] PASSED: 0 leaks detected across ${filesScanned} file(s) in ${sites.length} site(s).`);
