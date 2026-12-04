/**
 * Deterministic bag-of-words "embedder" for tests and dry runs. It is NOT a language model and has
 * no semantic understanding; it only lets the classifier logic run without downloading anything.
 * Never use its accuracy to judge the real model.
 */
const STOP = new Set(['a', 'an', 'the', 'to', 'of', 'and', 'or', 'in', 'on', 'for', 'my', 'me', 'i', 'is', 'it', 'this', 'that', 'with', 'you', 'can', 'help']);
const DIM = 512;

function hash(word) { let h = 2166136261; for (const ch of word) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return Math.abs(h) % DIM; }

export async function mockEmbed(text) {
  const vector = new Float32Array(DIM);
  for (const word of String(text).toLowerCase().match(/[a-z]+/g) ?? []) {
    if (STOP.has(word) || word.length < 3) continue;
    const stem = word.replace(/(ing|ed|es|s)$/, '');
    vector[hash(stem)] += 1;
  }
  const norm = Math.hypot(...vector) || 1;
  return vector.map(v => v / norm);
}
