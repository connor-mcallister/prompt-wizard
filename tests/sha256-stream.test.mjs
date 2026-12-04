import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Sha256Stream } from '../extension/core/sha256-stream.js';

test('streamed SHA256 matches independent Node crypto across padding and chunk boundaries', () => {
  for (const length of [0, 1, 55, 56, 63, 64, 65, 127, 128, 1025, 100_003]) {
    const bytes = Uint8Array.from({ length }, (_, i) => (i * 97 + 13) & 255);
    const expected = createHash('sha256').update(bytes).digest('hex');
    for (const chunk of [1, 7, 64, 129, 4096]) {
      const hash = new Sha256Stream();
      for (let at = 0; at < bytes.length; at += chunk) hash.update(bytes.subarray(at, at + chunk));
      assert.equal(hash.digestHex(), expected, `length=${length}, chunk=${chunk}`);
      assert.equal(hash.digestHex(), expected, 'Reading the finished checksum is stable');
      assert.throws(() => hash.update(new Uint8Array()), /already finished/);
    }
  }
});

test('SHA256 handles views and standard text vectors without accepting text as bytes', () => {
  const abc = new TextEncoder().encode('abc');
  const source = new Uint8Array([99, ...abc, 99]);
  assert.equal(new Sha256Stream().update(source.subarray(1, 4)).digestHex(), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.throws(() => new Sha256Stream().update('abc'), TypeError);
});
