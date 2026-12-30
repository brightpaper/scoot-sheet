import { describe, expect, it } from 'vitest';
import { cached, dropCached } from './sheetCache.js';

describe('sheet cache', () => {
  it('reuses a read, re-reads when fresh / dropped, forgets failures', async () => {
    let n = 0;
    const load = async () => ++n;
    expect(await cached('k', load)).toBe(1);
    expect(await cached('k', load)).toBe(1);
    expect(await cached('k', load, true)).toBe(2);
    dropCached('k');
    expect(await cached('k', load)).toBe(3);
    await expect(cached('bad', async () => { throw new Error('x'); })).rejects.toThrow('x');
    expect(await cached('bad', async () => 'ok')).toBe('ok');
  });
});
