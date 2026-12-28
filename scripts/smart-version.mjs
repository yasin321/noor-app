#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const PKG_PATH = path.join(ROOT, 'package.json');
const WHATS_NEW_PATH = path.join(ROOT, 'src', 'components', 'WhatsNewModal.tsx');
const E2E_DIR = path.join(ROOT, 'e2e');

export function parseSemver(raw) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)/.exec(String(raw || '').trim());
  if (!m) throw new Error(`Invalid SemVer string: ${raw}`);
  return { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]) };
}

export function classifyCommitsBump(commitMessages) {
  let level = 'none';
  for (const msg of commitMessages) {
    const line = String(msg || '').trim();
    if (!line) continue;
    if (/^[a-z]+(\([^)]+\))?!:/i.test(line) || /BREAKING CHANGE/i.test(line)) {
      return 'major';
    }
    if (/^feat(\([^)]+\))?:/i.test(line)) {
      level = 'minor';
    } else if (level === 'none' && /^(fix|perf|refactor|security)(\([^)]+\))?:/i.test(line)) {
      level = 'patch';
    }
  }
  return level;
}

export function computeNextVersion(currentVersion, bumpLevel) {
  const v = parseSemver(currentVersion);
  if (bumpLevel === 'major') return `${v.major + 1}.0.0`;
  if (bumpLevel === 'minor') return `${v.major}.${v.minor + 1}.0`;
  if (bumpLevel === 'patch') return `${v.major}.${v.minor}.${v.patch + 1}`;
  return `${v.major}.${v.minor}.${v.patch}`;
}

export function readProjectVersion() {
  const pkg = JSON.parse(fs.readFileSync(PKG_PATH, 'utf8'));
  return String(pkg.version || '4.0.0').trim();
}

function getCommitsSinceLastTag() {
  try {
    const lastTag = execSync('git describe --tags --abbrev=0', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    const out = execSync(`git log ${lastTag}..HEAD --pretty=format:%s`, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return out.split(/\r?\n/).filter(Boolean);
  } catch {
    try {
      const out = execSync('git log -n 10 --pretty=format:%s', {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      return out.split(/\r?\n/).filter(Boolean);
    } catch {
      return [];
    }
  }
}

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, (ch) => `\\${ch}`);
}

function walkFiles(dir) {
  let out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const fp = path.join(dir, ent.name);
    if (ent.isDirectory()) out = out.concat(walkFiles(fp));
    else if (/\.(ts|tsx|js|mjs)$/.test(ent.name)) out.push(fp);
  }
  return out;
}

function applyVersion(nextVersion) {
  const prevVersion = readProjectVersion();
  const clean = computeNextVersion(nextVersion, 'none');

  const pkgRaw = fs.readFileSync(PKG_PATH, 'utf8').replace(/\r\n/g, '\n');
  const pkgNext = pkgRaw.replace(/"version"\s*:\s*"[^"]+"/, () => `"version": "${clean}"`);
  fs.writeFileSync(PKG_PATH, pkgNext, 'utf8');

  if (fs.existsSync(WHATS_NEW_PATH)) {
    const wnRaw = fs.readFileSync(WHATS_NEW_PATH, 'utf8').replace(/\r\n/g, '\n');
    const wnNext = wnRaw.replace(
      /export const APP_WHATS_NEW_VERSION = '[^']+';/,
      () => `export const APP_WHATS_NEW_VERSION = '${clean}';`
    );
    fs.writeFileSync(WHATS_NEW_PATH, wnNext, 'utf8');
  }

  if (prevVersion && prevVersion !== clean && fs.existsSync(E2E_DIR)) {
    const rx = new RegExp(`(['"])${escapeRegExp(prevVersion)}\\1`, 'g');
    for (const fp of walkFiles(E2E_DIR)) {
      const src = fs.readFileSync(fp, 'utf8');
      if (src.includes('noor_last_seen_app_version_v1') && rx.test(src)) {
        rx.lastIndex = 0;
        const updated = src.replace(rx, (_match, quote) => `${quote}${clean}${quote}`);
        fs.writeFileSync(fp, updated, 'utf8');
      }
    }
  }

  return clean;
}

const isDirectCli =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectCli) {
  const args = process.argv.slice(2);
  const current = readProjectVersion();
  const commits = getCommitsSinceLastTag();
  const bump = classifyCommitsBump(commits);
  const recommended = computeNextVersion(current, bump);

  const setIdx = args.indexOf('--set');
  if (setIdx >= 0 && args[setIdx + 1]) {
    const applied = applyVersion(args[setIdx + 1]);
    console.log(JSON.stringify({ current, applied, mode: 'explicit' }));
  } else if (args.includes('--bump')) {
    const applied = applyVersion(recommended);
    console.log(JSON.stringify({ current, bump, applied, commitsAnalyzed: commits.length }));
  } else {
    console.log(JSON.stringify({ current, bump, recommended, commitsAnalyzed: commits.length }));
  }
}