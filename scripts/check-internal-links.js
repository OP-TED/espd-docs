#!/usr/bin/env node
'use strict';

/**
 * Internal link checker for the ESPD documentation.
 *
 * Builds the Antora site into a temporary directory and collects every
 * warning/error Antora logs (unresolved xrefs, missing images and includes,
 * duplicate block IDs, section level jumps, ...). The result is written to a
 * CSV report. The temporary site is removed afterwards.
 *
 * Note: Antora reads the content from git (branch/ref configured in the
 * playbook), so only COMMITTED changes are checked. Commit before running.
 *
 * Usage (from scripts/):
 *   node check-internal-links.js [options]      or      yarn check-internal-links
 *
 * Options:
 *   --playbook <path>   Antora playbook (default: antora-playbook.yml next to this script)
 *   --out <path>        Output CSV path (default: ../internal-links-report.csv)
 *   --keep-site         Keep the generated site (build/internal-links-site)
 *   --fail-on-broken    Exit with code 1 if any ERROR is found (WARN never fails)
 *   --help              Show this help text
 *
 * Findings whose target is in a component that is not part of the playbook
 * (e.g. espd-wgm::) are reported with Category "external-component", because
 * they can only be resolved on the full, multi-repository site.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const HELP = fs.readFileSync(__filename, 'utf8').split('*/')[0].replace(/^[\s\S]*?Usage/, 'Usage');

function parseArgs(argv) {
  const opts = {
    playbook: path.resolve(__dirname, 'antora-playbook.yml'),
    out: path.resolve(__dirname, '..', 'internal-links-report.csv'),
    keepSite: false,
    failOnBroken: false,
  };
  for (let i = 0; i < argv.length; i++) {
    switch (argv[i]) {
      case '--playbook': opts.playbook = path.resolve(argv[++i]); break;
      case '--out': opts.out = path.resolve(argv[++i]); break;
      case '--keep-site': opts.keepSite = true; break;
      case '--fail-on-broken': opts.failOnBroken = true; break;
      case '--help': case '-h': opts.help = true; break;
      default:
        console.error(`Unknown option: ${argv[i]}`);
        opts.help = true;
    }
  }
  return opts;
}

/** Classify a finding so real defects can be told apart from known noise. */
function categorize(message) {
  if (/target of (xref|include|image) not found/i.test(message) || /unresolved/i.test(message)) {
    // e.g. "target of xref not found: espd-wgm::index.adoc" -> component prefix
    const m = /not found: ([\w.-]+)::/.exec(message);
    if (m) return 'external-component';
    return 'broken-target';
  }
  if (/id assigned to block already in use/i.test(message)) return 'duplicate-id';
  if (/section title out of sequence/i.test(message)) return 'heading-level';
  return 'other';
}

const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

function relativize(file, root) {
  if (!file) return '';
  const rel = path.relative(root, file);
  return rel.startsWith('..') ? file : rel;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }

  // Antora packages are devDependencies of scripts/ (see package.json).
  const buildPlaybook = require('@antora/playbook-builder');
  const generateSite = require('@antora/site-generator-default');
  const { configureLogger, finalizeLogger } = require('@antora/logger');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'espd-links-'));
  const logFile = path.join(tmpDir, 'antora.log');
  const siteDir = opts.keepSite
    ? path.resolve(__dirname, 'build', 'internal-links-site')
    : path.join(tmpDir, 'site');
  const repoRoot = path.resolve(__dirname, '..');

  const playbook = buildPlaybook(
    [
      '--playbook', opts.playbook,
      '--to-dir', siteDir,
      '--log-format', 'json',
      '--log-level', 'warn',
      '--log-file', logFile,
    ],
    process.env
  );

  console.log(`Building site with ${path.basename(opts.playbook)} (this downloads the UI bundle on first run)...`);
  configureLogger(playbook.runtime.log, path.dirname(opts.playbook));
  try {
    await generateSite(playbook);
  } finally {
    await finalizeLogger();
  }

  const entries = fs
    .readFileSync(logFile, 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .map((l) => { try { return JSON.parse(l); } catch { return null; } })
    .filter((e) => e && (e.level === 'warn' || e.level === 'error'));

  const rows = entries.map((e) => {
    const src = e.file || {};
    const file = relativize(src.abspath || src.path || '', repoRoot);
    return {
      level: e.level.toUpperCase(),
      category: categorize(e.msg || ''),
      file,
      line: src.line || '',
      message: e.msg || '',
    };
  });

  // Stable order: errors first, then by file and line.
  rows.sort((a, b) =>
    a.level.localeCompare(b.level) || a.file.localeCompare(b.file) || Number(a.line || 0) - Number(b.line || 0));

  const header = 'Level,Category,File,Line,Message\n';
  fs.writeFileSync(
    opts.out,
    header + rows.map((r) => [r.level, r.category, r.file, r.line, r.message].map(csvCell).join(',')).join('\n') + '\n',
    'utf8'
  );

  const counts = {};
  for (const r of rows) counts[`${r.level} ${r.category}`] = (counts[`${r.level} ${r.category}`] || 0) + 1;
  console.log(`\n${rows.length} finding(s) written to ${opts.out}`);
  for (const [k, n] of Object.entries(counts).sort()) console.log(`  ${String(n).padStart(4)}  ${k}`);

  if (!opts.keepSite) fs.rmSync(tmpDir, { recursive: true, force: true });

  const errors = rows.filter((r) => r.level === 'ERROR' && r.category !== 'external-component');
  if (opts.failOnBroken && errors.length) {
    console.error(`\n${errors.length} error(s) found (excluding external-component targets).`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(`Internal link check failed: ${err.message}`);
  process.exit(2);
});
