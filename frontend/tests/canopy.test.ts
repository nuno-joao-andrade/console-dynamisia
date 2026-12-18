import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PORTS, computeJobPricing, formatMoneyMinor, isSmallSample } from '../src/shared/lib/format';
import { interpolate } from '../src/shared/lib/i18n';

const testDir = path.dirname(fileURLToPath(import.meta.url));

describe('TEC-PORT-1: all technical ports >= 9000', () => {
  it('enforces ports >= 9000 across every frontend/backend binding', () => {
    for (const [name, port] of Object.entries(PORTS)) {
      expect(port, `${name} must be >= 9000`).toBeGreaterThanOrEqual(9000);
    }
    expect(PORTS.API).toBe(9000);
    expect(PORTS.ADMIN_API).toBe(9001);
    expect(PORTS.WORKER).toBe(9002);
    expect(PORTS.APP_UI).toBe(9010);
    expect(PORTS.ADMIN_UI).toBe(9011);
  });
});

describe('BR-06 & BR-15: milestone & usage-rights fee math', () => {
  it('matches BKO-E2E-25 add-on usage rights (0% commission on R)', () => {
    const p = computeJobPricing(30000, 10000, 'add_on', 2000, 1290, 1500);
    expect(p.commissionMinor).toBe(4500);
    expect(p.creatorNetMinor).toBe(35500);
    expect(p.m1PlusBrandFeeMinor).toBe(12000);
    expect(p.m2PlusShippingMinor).toBe(11290);
    expect(p.m3SettlementMinor).toBe(20000);
    expect(p.payerTotalMinor).toBe(43290);
  });

  it('matches BKO-E2E-26 included mode and enforces R < B ceiling', () => {
    const p = computeJobPricing(30000, 10000, 'included', 2000, 0, 1500);
    expect(p.productionMinor).toBe(20000);
    expect(p.commissionMinor).toBe(3000);
    expect(p.creatorNetMinor).toBe(27000);
    expect(() => computeJobPricing(30000, 30000, 'included')).toThrow('usage_rights_exceeds_budget');
  });
});

describe('BKO-254 & Canopy look-and-feel parity with frontend_mock', () => {
  it('flags sample sizes < 5 as small sample and formats money + copy', () => {
    expect(isSmallSample(0)).toBe(true);
    expect(isSmallSample(4)).toBe(true);
    expect(isSmallSample(5)).toBe(false);
    expect(formatMoneyMinor(35500, 'EUR')).toContain('355.00');
    expect(interpolate('Approving releases {amount}.', { amount: 'EUR 255.00' })).toBe(
      'Approving releases EUR 255.00.'
    );
  });

  it('preserves exact Canopy CSS design tokens from frontend_mock/index.html', () => {
    const css = fs.readFileSync(path.resolve(testDir, '../src/shared/styles/canopy.css'), 'utf8');
    for (const token of [
      '--ground-sky: #C6EBFE',
      '--ground-mist: #EAF3F5',
      '--ground-peach: #FDE6D6',
      '--ground-blush: #FDD2D8',
      '--ink: #01090F',
      '--ink-navy: #172A34',
      '--ink-deep-blue: #203251',
      '--gradient-ambient',
      '--gradient-bridge',
      '.canopy',
      '.kpi',
      '.ribbon',
      '.funding',
    ]) {
      expect(css, `missing Canopy token/class ${token}`).toContain(token);
    }
  });
});
