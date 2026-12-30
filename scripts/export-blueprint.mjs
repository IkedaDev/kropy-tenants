#!/usr/bin/env node
/**
 * Blueprint validator & portable JSON exporter for `kropy-tenants` (`templates/` and `apps/`).
 *
 * Usage:
 *   pnpm blueprint:check
 *   pnpm blueprint:export <target> [--out ./path.json] [--no-content]
 *   pnpm blueprint:export --all [--no-content]
 *
 * Examples:
 *   pnpm blueprint:export base
 *   pnpm blueprint:export minimal
 *   pnpm blueprint:export apps/anami-masoterapia
 *   pnpm blueprint:export anami-masoterapia
 *   pnpm blueprint:export portfolio-minimal --no-content --out ./my-blueprint.json
 *   pnpm blueprint:export --all
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validateSiteManifest } from '../packages/astro-kit/src/manifest.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const DISCOVERY_ROOTS = ['templates', 'apps'];
const IGNORED_DIRS = new Set(['node_modules', '.astro', '.wrangler', 'dist']);

const EXPECTED_SCHEMA_VERSION = 1;
const MAX_SECTIONS = 50;
const SNAKE_CASE_REGEX = /^[a-z][a-z0-9_]*$/;
const VALID_FIELD_TYPES = new Set([
  'text',
  'textarea',
  'richtext',
  'image',
  'url',
  'email',
  'phone',
  'boolean',
  'number',
  'repeater',
]);
const VALID_STATUSES = new Set(['DRAFT', 'PUBLISHED', 'ARCHIVED']);
const VALID_SETTING_TYPES = new Set([
  'color',
  'select',
  'boolean',
  'text',
  'textarea',
  'number',
  'image',
  'url',
]);
const REQUIRED_SEO_SETTING_SPECS = [
  { key: 'seo_site_name', type: 'text' },
  { key: 'seo_default_title', type: 'text' },
  { key: 'seo_default_description', type: 'textarea' },
  { key: 'seo_og_image_url', type: 'image', mediaContext: 'branding' },
  { key: 'seo_robots_noindex', type: 'boolean' },
];
const HEX_COLOR_REGEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function discoverProjects() {
  const discovered = [];

  for (const group of DISCOVERY_ROOTS) {
    const groupRoot = path.join(repoRoot, group);
    if (!fs.existsSync(groupRoot)) continue;

    const firstLevel = fs.readdirSync(groupRoot, { withFileTypes: true });
    for (const entry of firstLevel) {
      if (!entry.isDirectory() || entry.name.startsWith('.') || IGNORED_DIRS.has(entry.name)) {
        continue;
      }
      const candidate = path.join(groupRoot, entry.name);
      const pkgPath = path.join(candidate, 'package.json');

      if (fs.existsSync(pkgPath)) {
        discovered.push(buildProjectEntry(candidate, pkgPath, group));
        continue;
      }

      // Check 2nd level (e.g. templates/portfolios/minimal)
      const secondLevel = fs.readdirSync(candidate, { withFileTypes: true });
      for (const sub of secondLevel) {
        if (!sub.isDirectory() || sub.name.startsWith('.') || IGNORED_DIRS.has(sub.name)) {
          continue;
        }
        const subCandidate = path.join(candidate, sub.name);
        const subPkgPath = path.join(subCandidate, 'package.json');
        if (fs.existsSync(subPkgPath)) {
          discovered.push(buildProjectEntry(subCandidate, subPkgPath, group));
        }
      }
    }
  }

  return discovered.sort((a, b) => a.relDir.localeCompare(b.relDir));
}

function buildProjectEntry(dir, pkgPath, group) {
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const relDir = path.relative(repoRoot, dir).replace(/\\/g, '/');
  return {
    dir,
    group,
    relDir,
    slug: path.basename(dir),
    packageName: typeof pkg.name === 'string' ? pkg.name : '',
    blueprintPath: path.join(dir, 'src', 'blueprint.ts'),
  };
}

async function loadBlueprintModule(templateEntry) {
  if (!fs.existsSync(templateEntry.blueprintPath)) {
    throw new Error(`Missing src/blueprint.ts in ${templateEntry.relDir}`);
  }
  const mod = await import(pathToFileURL(templateEntry.blueprintPath).href);
  const bp = mod.blueprint ?? mod.default;
  if (!bp || typeof bp !== 'object') {
    throw new Error(`${templateEntry.relDir}/src/blueprint.ts must export \`blueprint\``);
  }
  return { bp, manifest: mod.manifest ?? null };
}

async function loadBlueprint(templateEntry) {
  const { bp } = await loadBlueprintModule(templateEntry);
  return bp;
}

function isValidHttpsOrEmpty(value) {
  if (value === undefined || value === null || value === '') return true;
  if (typeof value !== 'string') return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function validateFieldsSchema(fields, contextPath, depth, errors) {
  if (!Array.isArray(fields) || fields.length === 0) {
    errors.push(`${contextPath}: must be a non-empty array of field definitions`);
    return;
  }

  const seenKeys = new Set();
  for (let i = 0; i < fields.length; i += 1) {
    const field = fields[i];
    const fieldPath = `${contextPath}[${i}]`;

    if (!field || typeof field !== 'object') {
      errors.push(`${fieldPath}: must be an object`);
      continue;
    }

    if (typeof field.key !== 'string' || !field.key.trim()) {
      errors.push(`${fieldPath}: missing non-empty string \`key\``);
    } else if (!SNAKE_CASE_REGEX.test(field.key)) {
      errors.push(`${fieldPath}: field key "${field.key}" must be snake_case (${SNAKE_CASE_REGEX})`);
    } else if (seenKeys.has(field.key)) {
      errors.push(`${fieldPath}: duplicate field key "${field.key}"`);
    } else {
      seenKeys.add(field.key);
    }

    if (typeof field.label !== 'string' || !field.label.trim()) {
      errors.push(`${fieldPath} (${field.key ?? '?'}): missing non-empty string \`label\``);
    }

    if (typeof field.type !== 'string' || !VALID_FIELD_TYPES.has(field.type)) {
      errors.push(`${fieldPath} (${field.key ?? '?'}): invalid field type "${field.type}"`);
      continue;
    }

    if (typeof field.required !== 'boolean') {
      errors.push(`${fieldPath} (${field.key ?? '?'}): \`required\` must be a boolean`);
    }

    if (field.type === 'repeater') {
      if (depth >= 1) {
        errors.push(
          `${fieldPath} (${field.key}): nested repeater exceeds max depth 1 (content-api limit)`,
        );
      } else {
        validateFieldsSchema(field.fields, `${fieldPath}.fields`, depth + 1, errors);
      }
    } else if (field.fields !== undefined) {
      errors.push(
        `${fieldPath} (${field.key}): \`fields\` is only allowed on \`repeater\` field types`,
      );
    }
  }
}

function validateContentUrls(fields, content, contextPath, errors) {
  if (!content || typeof content !== 'object' || Array.isArray(content)) return;

  for (const field of fields) {
    if (!field || typeof field !== 'object' || typeof field.key !== 'string') continue;
    const value = content[field.key];

    if (field.type === 'image' || field.type === 'url') {
      if (!isValidHttpsOrEmpty(value)) {
        errors.push(
          `${contextPath}.${field.key}: type "${field.type}" must be a valid https:// URL or "" (got ${JSON.stringify(value)})`,
        );
      }
    } else if (field.type === 'repeater' && Array.isArray(value) && Array.isArray(field.fields)) {
      for (let idx = 0; idx < value.length; idx += 1) {
        validateContentUrls(field.fields, value[idx], `${contextPath}.${field.key}[${idx}]`, errors);
      }
    }
  }
}

function isValidHttpsOrNull(value) {
  if (value === undefined || value === null) return true;
  if (typeof value !== 'string' || value === '') return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function validateSettingsBlueprint(settings, relDir, errors) {
  const ctx = `${relDir} -> settings`;
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    errors.push(`${ctx}: missing required \`settings\` block (SiteSettingsBlueprint)`);
    return;
  }

  if (typeof settings.template_id !== 'string' || !settings.template_id.trim()) {
    errors.push(`${ctx}: \`template_id\` must be a non-empty string`);
  }

  if (
    settings.schema_version !== undefined &&
    (!Number.isInteger(settings.schema_version) || settings.schema_version < 1)
  ) {
    errors.push(`${ctx}: \`schema_version\` must be a positive integer`);
  }

  if (!Array.isArray(settings.schema) || settings.schema.length === 0) {
    errors.push(`${ctx}: \`schema\` must be a non-empty array of setting definitions`);
    return;
  }

  const seenKeys = new Set();
  const fieldByKey = new Map();

  for (let i = 0; i < settings.schema.length; i += 1) {
    const field = settings.schema[i];
    const fPath = `${ctx}.schema[${i}]`;

    if (!field || typeof field !== 'object') {
      errors.push(`${fPath}: must be an object`);
      continue;
    }

    if (typeof field.key !== 'string' || !field.key.trim()) {
      errors.push(`${fPath}: missing non-empty string \`key\``);
    } else if (!SNAKE_CASE_REGEX.test(field.key)) {
      errors.push(`${fPath}: key "${field.key}" must be snake_case (${SNAKE_CASE_REGEX})`);
    } else if (seenKeys.has(field.key)) {
      errors.push(`${fPath}: duplicate setting key "${field.key}"`);
    } else {
      seenKeys.add(field.key);
      fieldByKey.set(field.key, field);
    }

    if (typeof field.label !== 'string' || !field.label.trim()) {
      errors.push(`${fPath} (${field.key ?? '?'}): missing non-empty string \`label\``);
    }

    if (typeof field.type !== 'string' || !VALID_SETTING_TYPES.has(field.type)) {
      errors.push(`${fPath} (${field.key ?? '?'}): invalid setting type "${field.type}"`);
      continue;
    }

    if (field.type === 'select') {
      if (!Array.isArray(field.options) || field.options.length === 0) {
        errors.push(`${fPath} (${field.key}): \`select\` field requires non-empty \`options\``);
      } else {
        const optionValues = new Set();
        for (const opt of field.options) {
          if (!opt || typeof opt.value !== 'string' || !opt.value.trim() || typeof opt.label !== 'string' || !opt.label.trim()) {
            errors.push(`${fPath} (${field.key}): each option must have non-empty \`value\` and \`label\``);
          } else {
            optionValues.add(opt.value);
          }
        }
        if (field.default !== undefined && field.default !== null && !optionValues.has(field.default)) {
          errors.push(`${fPath} (${field.key}): \`default\` "${field.default}" is not in \`options\``);
        }
      }
    }

    if (field.type === 'color' && field.default !== undefined && field.default !== null) {
      if (typeof field.default !== 'string' || !HEX_COLOR_REGEX.test(field.default)) {
        errors.push(`${fPath} (${field.key}): color \`default\` must be #RGB or #RRGGBB`);
      }
    }

    if ((field.type === 'image' || field.type === 'url') && !isValidHttpsOrNull(field.default)) {
      errors.push(
        `${fPath} (${field.key}): "${field.type}" \`default\` must be a valid https:// URL, null, or omitted (got ${JSON.stringify(field.default)})`,
      );
    }

    if (
      field.max_length !== undefined &&
      (!Number.isInteger(field.max_length) || field.max_length < 1)
    ) {
      errors.push(`${fPath} (${field.key}): \`max_length\` must be a positive integer`);
    }

    if (field.placeholder !== undefined && typeof field.placeholder !== 'string') {
      errors.push(`${fPath} (${field.key}): \`placeholder\` must be a string`);
    }

    if (field.help_text !== undefined && typeof field.help_text !== 'string') {
      errors.push(`${fPath} (${field.key}): \`help_text\` must be a string`);
    }

    if (field.media_context !== undefined) {
      if (typeof field.media_context !== 'string' || !field.media_context.trim()) {
        errors.push(`${fPath} (${field.key}): \`media_context\` must be a non-empty string`);
      } else if (field.type !== 'image') {
        errors.push(`${fPath} (${field.key}): \`media_context\` is only allowed on \`image\` settings`);
      }
    }
  }

  for (const spec of REQUIRED_SEO_SETTING_SPECS) {
    const field = fieldByKey.get(spec.key);
    if (!field) {
      errors.push(
        `${ctx}.schema: missing mandatory global SEO setting "${spec.key}" (use createSeoSettingsSchema from @kropy/astro-kit)`,
      );
      continue;
    }
    if (field.group !== 'SEO') {
      errors.push(`${ctx}.schema (${spec.key}): \`group\` must be "SEO" (got ${JSON.stringify(field.group)})`);
    }
    if (field.type !== spec.type) {
      errors.push(`${ctx}.schema (${spec.key}): \`type\` must be "${spec.type}" (got ${JSON.stringify(field.type)})`);
    }
    if (spec.mediaContext && field.media_context !== spec.mediaContext) {
      errors.push(
        `${ctx}.schema (${spec.key}): \`media_context\` must be "${spec.mediaContext}" (got ${JSON.stringify(field.media_context)})`,
      );
    }
  }

  if (settings.values !== undefined && settings.values !== null) {
    if (typeof settings.values !== 'object' || Array.isArray(settings.values)) {
      errors.push(`${ctx}.values: must be an object or null`);
      return;
    }

    for (const [key, val] of Object.entries(settings.values)) {
      const field = fieldByKey.get(key);
      if (!field) {
        errors.push(`${ctx}.values.${key}: key is not declared in \`settings.schema\``);
        continue;
      }

      if (val === undefined || val === null) continue;

      if (field.type === 'color' && (typeof val !== 'string' || !HEX_COLOR_REGEX.test(val))) {
        errors.push(`${ctx}.values.${key}: color value must be #RGB or #RRGGBB`);
      } else if (field.type === 'select') {
        const allowed = new Set((field.options ?? []).map((o) => o.value));
        if (typeof val !== 'string' || !allowed.has(val)) {
          errors.push(`${ctx}.values.${key}: value "${val}" is not in \`options\``);
        }
      } else if (field.type === 'boolean' && typeof val !== 'boolean') {
        errors.push(`${ctx}.values.${key}: value must be a boolean`);
      } else if (field.type === 'text' || field.type === 'textarea') {
        if (typeof val !== 'string') {
          errors.push(`${ctx}.values.${key}: "${field.type}" value must be a string or null`);
        } else if (
          typeof field.max_length === 'number' &&
          Array.from(val.trim()).length > field.max_length
        ) {
          errors.push(
            `${ctx}.values.${key}: exceeds max_length ${field.max_length} (got ${Array.from(val.trim()).length})`,
          );
        }
      } else if ((field.type === 'image' || field.type === 'url') && !isValidHttpsOrNull(val)) {
        errors.push(
          `${ctx}.values.${key}: "${field.type}" value must be a valid https:// URL or null (got ${JSON.stringify(val)})`,
        );
      }
    }
  }
}

function validateBlueprint(bp, relDir) {
  const errors = [];

  if (bp.schema_version !== EXPECTED_SCHEMA_VERSION) {
    errors.push(
      `schema_version must be ${EXPECTED_SCHEMA_VERSION} (got ${JSON.stringify(bp.schema_version)})`,
    );
  }

  if (typeof bp.template !== 'string' || !bp.template.trim()) {
    errors.push('`template` must be a non-empty string');
  }

  if (!Array.isArray(bp.sections) || bp.sections.length === 0) {
    errors.push('`sections` must be a non-empty array');
    return errors;
  }

  if (bp.sections.length > MAX_SECTIONS) {
    errors.push(`\`sections\` exceeds maximum of ${MAX_SECTIONS} (got ${bp.sections.length})`);
  }

  const seenSectionKeys = new Set();
  for (let i = 0; i < bp.sections.length; i += 1) {
    const sec = bp.sections[i];
    const secPath = `${relDir} -> sections[${i}]`;

    if (!sec || typeof sec !== 'object') {
      errors.push(`${secPath}: must be an object`);
      continue;
    }

    if (typeof sec.section_key !== 'string' || !sec.section_key.trim()) {
      errors.push(`${secPath}: missing non-empty string \`section_key\``);
    } else if (!SNAKE_CASE_REGEX.test(sec.section_key)) {
      errors.push(
        `${secPath}: section_key "${sec.section_key}" must be snake_case (${SNAKE_CASE_REGEX})`,
      );
    } else if (seenSectionKeys.has(sec.section_key)) {
      errors.push(`${secPath}: duplicate section_key "${sec.section_key}"`);
    } else {
      seenSectionKeys.add(sec.section_key);
    }

    if (typeof sec.title !== 'string' || !sec.title.trim()) {
      errors.push(`${secPath} (${sec.section_key ?? '?'}): missing non-empty string \`title\``);
    }

    if (sec.status !== undefined && !VALID_STATUSES.has(sec.status)) {
      errors.push(`${secPath} (${sec.section_key ?? '?'}): invalid status "${sec.status}"`);
    }

    if (sec.is_structure_locked !== true) {
      errors.push(
        `${secPath} (${sec.section_key ?? '?'}): \`is_structure_locked\` must be \`true\` to lock the Astro contract`,
      );
    }

    validateFieldsSchema(
      sec.fields_schema,
      `${secPath} (${sec.section_key ?? '?'}).fields_schema`,
      0,
      errors,
    );

    if (Array.isArray(sec.fields_schema) && sec.content) {
      validateContentUrls(
        sec.fields_schema,
        sec.content,
        `${secPath} (${sec.section_key ?? '?'}).content`,
        errors,
      );
    }
  }

  validateSettingsBlueprint(bp.settings, relDir, errors);

  return errors;
}

function parseArgs(argv) {
  const args = {
    check: false,
    manifest: false,
    all: false,
    noContent: false,
    out: null,
    target: null,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--check') {
      args.check = true;
    } else if (token === '--manifest') {
      args.manifest = true;
    } else if (token === '--all') {
      args.all = true;
    } else if (token === '--no-content') {
      args.noContent = true;
    } else if (token === '--out') {
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        throw new Error('Flag --out requires a file path argument');
      }
      args.out = next;
      i += 1;
    } else if (token.startsWith('--out=')) {
      args.out = token.slice('--out='.length);
    } else if (!token.startsWith('--') && !args.target) {
      args.target = token;
    } else {
      throw new Error(`Unknown argument: ${token}`);
    }
  }

  return args;
}

async function runCheck(projects) {
  if (projects.length === 0) {
    console.error('[blueprint:check] No projects found under templates/ or apps/.');
    process.exit(1);
  }

  let totalErrors = 0;
  for (const project of projects) {
    try {
      const { bp, manifest } = await loadBlueprintModule(project);
      const errors = validateBlueprint(bp, project.relDir);
      if (!manifest || typeof manifest !== 'object') {
        errors.push(`${project.relDir} -> missing required \`export const manifest: SiteManifest\``);
      } else {
        for (const mErr of validateSiteManifest(manifest)) {
          errors.push(`${project.relDir} -> manifest: ${mErr}`);
        }
      }
      if (errors.length > 0) {
        totalErrors += errors.length;
        console.error(`[blueprint:check] FAILED ${project.relDir}:`);
        for (const err of errors) {
          console.error(`  - ${err}`);
        }
      } else {
        const keys = bp.sections.map((s) => s.section_key).join(', ');
        console.log(
          `[blueprint:check] OK ${project.relDir} (template="${bp.template}", tier="${manifest.tier}", runtime="${manifest.runtime.mode}", ${bp.sections.length} sections: ${keys})`,
        );
      }
    } catch (err) {
      totalErrors += 1;
      console.error(`[blueprint:check] FAILED ${project.relDir}: ${err.message}`);
    }
  }

  if (totalErrors > 0) {
    console.error(`\n[blueprint:check] Failed with ${totalErrors} error(s).`);
    process.exit(1);
  }

  console.log(`\n[blueprint:check] PASSED: ${projects.length} blueprint(s) verified across templates/ and apps/.`);
}

function buildExportPayload(bp, noContent) {
  const sections = bp.sections.map((sec) => {
    if (noContent) {
      const { content: _omitted, ...schemaOnly } = sec;
      return schemaOnly;
    }
    return sec;
  });

  const settings = bp.settings
    ? noContent
      ? (() => {
          const { values: _omitted, ...schemaOnlySettings } = bp.settings;
          return schemaOnlySettings;
        })()
      : bp.settings
    : undefined;

  return {
    schema_version: bp.schema_version,
    template: bp.template,
    exported_at: new Date().toISOString(),
    sections,
    ...(settings ? { settings } : {}),
  };
}

function writeExportFile(bp, payload, customOut, noContent) {
  const outPath = customOut
    ? path.resolve(process.cwd(), customOut)
    : path.join(repoRoot, 'blueprints', `${bp.template}.blueprint.json`);

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');

  const relOut = path.relative(repoRoot, outPath).replace(/\\/g, '/');
  console.log(
    `[blueprint:export] Exported "${bp.template}" (${payload.sections.length} sections${noContent ? ', schema-only' : ''}) -> ${relOut}`,
  );
  console.log(`[blueprint:export] Ready to import in portal/web (Mi Sitio Web): ${outPath}`);
}

async function runExportAll(projects, args) {
  if (args.target) {
    console.error('[blueprint:export] Cannot combine --all with a positional <target> argument.');
    process.exit(1);
  }
  if (args.out) {
    console.error(
      '[blueprint:export] Flag --out cannot be combined with --all (all blueprints are exported to blueprints/<template>.blueprint.json).',
    );
    process.exit(1);
  }
  if (projects.length === 0) {
    console.error('[blueprint:export] No projects found under templates/ or apps/.');
    process.exit(1);
  }

  let totalErrors = 0;
  const seenTemplateNames = new Map();

  for (const project of projects) {
    try {
      const bp = await loadBlueprint(project);
      const errors = validateBlueprint(bp, project.relDir);
      if (errors.length > 0) {
        totalErrors += errors.length;
        console.error(`[blueprint:export] Validation failed for ${project.relDir}:`);
        for (const err of errors) {
          console.error(`  - ${err}`);
        }
        continue;
      }

      const prevRelDir = seenTemplateNames.get(bp.template);
      if (prevRelDir) {
        totalErrors += 1;
        console.error(
          `[blueprint:export] Duplicate blueprint template id "${bp.template}" found in ${prevRelDir} and ${project.relDir}.`,
        );
        continue;
      }
      seenTemplateNames.set(bp.template, project.relDir);

      const payload = buildExportPayload(bp, args.noContent);
      writeExportFile(bp, payload, null, args.noContent);
    } catch (err) {
      totalErrors += 1;
      console.error(`[blueprint:export] FAILED ${project.relDir}: ${err.message}`);
    }
  }

  if (totalErrors > 0) {
    console.error(`\n[blueprint:export] Failed with ${totalErrors} error(s).`);
    process.exit(1);
  }

  console.log(`\n[blueprint:export] SUCCESS: Exported ${seenTemplateNames.size} blueprint(s) to blueprints/.`);
}

function getCandidateAliases(project, bp) {
  const withoutRootPrefix = project.relDir.replace(/^(?:templates|apps)\//, '');
  return Array.from(
    new Set(
      [
        project.slug,
        project.relDir,
        withoutRootPrefix,
        project.packageName,
        bp?.template,
      ]
        .filter(Boolean)
        .map((c) => String(c).toLowerCase()),
    ),
  );
}

async function runExport(projects, args) {
  if (args.all) {
    await runExportAll(projects, args);
    return;
  }

  if (!args.target) {
    console.error(
      'Usage: pnpm blueprint:export <target> [--out ./path.json] [--no-content]\n' +
        '       pnpm blueprint:export --all [--no-content]\n' +
        '       pnpm blueprint:check',
    );
    process.exit(1);
  }

  const normalizedTarget = args.target.trim().toLowerCase().replace(/\\/g, '/').replace(/\/+$/, '');
  const loaded = [];
  for (const project of projects) {
    try {
      const bp = await loadBlueprint(project);
      loaded.push({ project, bp });
    } catch {
      loaded.push({ project, bp: null });
    }
  }

  const matches = loaded.filter(({ project, bp }) =>
    getCandidateAliases(project, bp).includes(normalizedTarget),
  );

  if (matches.length === 0) {
    const available = loaded
      .map(({ project, bp }) => (bp?.template ? `${bp.template} (${project.relDir})` : project.relDir))
      .join(', ');
    console.error(`[blueprint:export] Target "${args.target}" not found. Available: ${available}`);
    process.exit(1);
  }

  if (matches.length > 1) {
    const conflicting = matches
      .map(({ project, bp }) => (bp?.template ? `${project.relDir} (template="${bp.template}")` : project.relDir))
      .join(', ');
    console.error(
      `[blueprint:export] Ambiguous target "${args.target}" matched multiple projects: ${conflicting}. Specify the relative path (e.g. "${matches[0].project.relDir}").`,
    );
    process.exit(1);
  }

  const { project } = matches[0];
  const bp = matches[0].bp ?? (await loadBlueprint(project));
  const errors = validateBlueprint(bp, project.relDir);
  if (errors.length > 0) {
    console.error(`[blueprint:export] Validation failed for ${project.relDir}:`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  const payload = buildExportPayload(bp, args.noContent);
  writeExportFile(bp, payload, args.out, args.noContent);
}

async function runExportCatalogManifest(projects, customOut) {
  if (projects.length === 0) {
    console.error('[manifest:export] No projects found under templates/ or apps/.');
    process.exit(1);
  }

  let totalErrors = 0;
  const seenIds = new Map();
  const sites = [];

  for (const project of projects) {
    try {
      const { manifest } = await loadBlueprintModule(project);
      if (!manifest || typeof manifest !== 'object') {
        totalErrors += 1;
        console.error(`[manifest:export] Missing \`export const manifest\` in ${project.relDir}`);
        continue;
      }
      const errors = validateSiteManifest(manifest);
      if (errors.length > 0) {
        totalErrors += errors.length;
        console.error(`[manifest:export] Invalid manifest in ${project.relDir}:`);
        for (const err of errors) console.error(`  - ${err}`);
        continue;
      }
      if (seenIds.has(manifest.id)) {
        totalErrors += 1;
        console.error(
          `[manifest:export] Duplicate manifest id "${manifest.id}" in ${seenIds.get(manifest.id)} and ${project.relDir}`,
        );
        continue;
      }
      seenIds.set(manifest.id, project.relDir);
      sites.push({
        ...manifest,
        rel_dir: project.relDir,
      });
    } catch (err) {
      totalErrors += 1;
      console.error(`[manifest:export] FAILED ${project.relDir}: ${err.message}`);
    }
  }

  if (totalErrors > 0) {
    console.error(`\n[manifest:export] Failed with ${totalErrors} error(s).`);
    process.exit(1);
  }

  const payload = {
    schema_version: 1,
    exported_at: new Date().toISOString(),
    sites,
  };

  const outPath = customOut
    ? path.resolve(process.cwd(), customOut)
    : path.join(repoRoot, 'blueprints', 'catalog.manifest.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');

  const relOut = path.relative(repoRoot, outPath).replace(/\\/g, '/');
  console.log(`[manifest:export] SUCCESS: Exported ${sites.length} site manifest(s) -> ${relOut}`);
}

const args = parseArgs(process.argv.slice(2));
const projects = discoverProjects();

if (args.check) {
  await runCheck(projects);
} else if (args.manifest) {
  await runExportCatalogManifest(projects, args.out);
} else {
  await runExport(projects, args);
}
