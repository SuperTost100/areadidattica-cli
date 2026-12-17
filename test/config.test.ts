import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { loadConfig } from '../src/config.ts';

const base = { POLITO_USERNAME: 's123456', POLITO_PASSWORD: 'x', API_TOKEN: 'a'.repeat(24) };

describe('loadConfig', () => {
  it('uses the defaults when the numbers are unset', () => {
    const c = loadConfig(base);
    assert.deepEqual([c.port, c.noticesTtlMs, c.upstreamGapMs], [8789, 300_000, 250]);
  });

  it('reads plain numbers, zero included', () => {
    const c = loadConfig({ ...base, PORT: '9000', NOTICES_CACHE_SECONDS: '0', UPSTREAM_GAP_MS: '500' });
    assert.deepEqual([c.port, c.noticesTtlMs, c.upstreamGapMs], [9000, 0, 500]);
  });

  for (const [name, value] of [
    ['UPSTREAM_GAP_MS', '1s'],
    ['NOTICES_CACHE_SECONDS', '5m'],
    ['PORT', 'abc'],
    ['UPSTREAM_GAP_MS', '-1'],
    ['UPSTREAM_GAP_MS', ' '],
    ['NOTICES_CACHE_SECONDS', '1e3'],
  ]) {
    it(`rejects ${name}=${value} instead of turning the setting off`, () => {
      assert.throws(() => loadConfig({ ...base, [name!]: value }), new RegExp(`${name} must be a non-negative number`));
    });
  }
});
