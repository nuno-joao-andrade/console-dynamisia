#!/usr/bin/env node
/**
 * CI Gate 1 (BKO-004, Section 13.3):
 * Verifies frontend/dist/app/.vite/manifest.json and all customer chunks have ZERO references
 * to frontend/src/admin/*, /admin/api, openapi-admin, or mock bypass tokens.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const appDist = path.join(root, 'frontend/dist/app');
const manifestPath = path.join(appDist, '.vite/manifest.json');

if (!fs.existsSync(manifestPath)) {
  console.error(`FAIL: missing Vite manifest at ${manifestPath}. Run frontend build first.`);
  process.exit(1);
}

const manifestText = fs.readFileSync(manifestPath, 'utf8');
const bannedInApp = ['src/admin', '/admin/api', 'openapi-admin', 'BackOfficeApp'];
const bannedEverywhere = ['2FA=000000', 'skipMfa', 'DEMO_ADMIN', 'bypassStepUp'];

const errors = [];
for (const pat of bannedInApp) {
  if (manifestText.includes(pat)) {
    errors.push(`manifest.json leaks Back Office reference: ${pat}`);
  }
}

function scanDir(dir, checkAppOnly) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      scanDir(full, checkAppOnly);
    } else if (/\.(js|mjs|ts|tsx|css|html|json)$/.test(entry.name)) {
      const txt = fs.readFileSync(full, 'utf8');
      for (const pat of bannedEverywhere) {
        if (txt.includes(pat)) errors.push(`${path.relative(root, full)} contains banned bypass token: ${pat}`);
      }
      if (checkAppOnly) {
        for (const pat of bannedInApp) {
          if (txt.includes(pat)) errors.push(`${path.relative(root, full)} leaks Back Office token: ${pat}`);
        }
      }
    }
  }
}

scanDir(appDist, true);
scanDir(path.join(root, 'frontend/src/app'), true);
scanDir(path.join(root, 'frontend/dist/admin'), false);
scanDir(path.join(root, 'frontend/src/admin'), false);

if (errors.length > 0) {
  console.error('FAIL: Admin bundle isolation / bypass check failed:');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}
console.log('PASS: Zero Back Office leaks in frontend/dist/app and zero mock bypass strings found (BKO-004).');
