#!/usr/bin/env node
/**
 * CI Gate 2 (BKO-270, Section 13.3):
 * Scans frontend/src/app/**\/*.tsx to ensure customer display copy is keyed via t('...'),
 * catching unkeyed raw JSX text sentences.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const appSrc = path.join(root, 'frontend/src/app');
const errors = [];

function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else if (e.name.endsWith('.tsx')) {
      const src = fs.readFileSync(full, 'utf8');
      // Flag JSX text nodes with >= 2 alphabetic words not coming from {t(...)}
      const stripped = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      for (const m of stripped.matchAll(/>([^<>{}]+)</g)) {
        const text = m[1].trim();
        if (!text) continue;
        // Allow numeric/punctuation-only tokens like "1/3", "->", "ID", or option codes "add_on"
        if (/^(ID|\d+\/\d+|->|-|add_on|included)$/.test(text)) continue;
        if (/[A-Za-z]{2,}\s+[A-Za-z]{2,}/.test(text)) {
          errors.push(`${path.relative(root, full)}: unkeyed customer JSX text "${text}"`);
        }
      }
    }
  }
}

walk(appSrc);
if (errors.length > 0) {
  console.error('FAIL: Hardcoded customer copy detected (BKO-270):');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}
console.log('PASS: All customer JSX text in frontend/src/app/ uses keyed content_strings (BKO-270).');
