// Die Excel bleibt Kartendefinition: IDs, Namen, Werte und bei3out müssen übereinstimmen.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { inflateRawSync } from 'node:zlib';
import { DECK } from '../src/engine/cards.mjs';

function unzip(buffer) {
  const end = buffer.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'));
  const files = {};
  let at = buffer.readUInt32LE(end + 16);
  for (let i = 0; i < buffer.readUInt16LE(end + 10); i++) {
    const [method, size] = [buffer.readUInt16LE(at + 10), buffer.readUInt32LE(at + 20)];
    const [nameLen, extraLen, commentLen] = [28, 30, 32].map((o) => buffer.readUInt16LE(at + o));
    const local = buffer.readUInt32LE(at + 42);
    const start = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
    const data = buffer.subarray(start, start + size);
    files[buffer.toString('utf8', at + 46, at + 46 + nameLen)] = (method ? inflateRawSync(data) : data).toString('utf8');
    at += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

function rows() {
  const files = unzip(readFileSync(new URL('../docs/input/cego_defintitionen.xlsx', import.meta.url)));
  const shared = [...files['xl/sharedStrings.xml'].matchAll(/<si>(.*?)<\/si>/gs)]
    .map(([, si]) => [...si.matchAll(/<t[^>]*>(.*?)<\/t>/gs)].map((m) => m[1]).join(''));
  return [...files['xl/worksheets/sheet1.xml'].matchAll(/<row [^>]*>(.*?)<\/row>/gs)].map(([, row]) =>
    Object.fromEntries([...row.matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>(.*?)<\/c>)/gs)].map(([, col, attrs, body]) => {
      const value = body?.match(/<v>(.*?)<\/v>/s)?.[1];
      return [col, attrs.includes('t="s"') ? shared[value] : value];
    })));
}

test('Kartendeck stimmt mit der Excel überein', () => {
  const excel = rows().slice(1).filter((r) => r.A && r.B)
    .map((r) => ({ id: Number(r.A), name: r.B, value: Number(r.D), bei3out: r.F === 'x' }))
    .sort((a, b) => a.id - b.id);
  assert.deepEqual(excel, DECK.map(({ id, name, value, bei3out }) => ({ id, name, value, bei3out })));
});
