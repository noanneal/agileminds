import { test } from 'node:test';
import assert from 'node:assert/strict';
import { asset, noanStandIn } from './stand-in.mjs';
import { getPieces } from '../src/lib/noan.mjs';

test('In focus publishes only assets carrying its tag, newest first, with disciplines and writers read from their other tags', async () => {
  const words = Array.from({ length: 660 }, () => 'word').join(' ');
  const noan = await noanStandIn({
    tags: [
      { id: 't-focus', name: 'In focus' },
      { id: 't-media', name: 'Media Relations' },
      { id: 't-crisis', name: 'Discipline: Crisis Comms' },
      { id: 't-tara', name: 'Tara Baumgarten' },
      { id: 't-internal', name: 'Internal' },
    ],
    assets: {
      't-focus': [
        asset('a-old', '2026-01-02T10:00:00Z', 'An older *piece*', 'Short text.', 'What it is about.'),
        asset('a-new', '2026-03-01T10:00:00Z', 'The newer piece', words),
        asset('a-empty', '2026-04-01T10:00:00Z', 'No text yet', '   '),
        asset('a-twin', '2026-02-01T10:00:00Z', 'The newer piece', 'An earlier draft under the same title.'),
      ],
      't-media': [asset('a-old'), asset('a-unpublished')],
      't-crisis': [asset('a-new')],
      't-tara': [asset('a-new')],
      't-internal': [asset('a-old')],
    },
  });
  process.env.NOAN_API_URL = noan.url;
  process.env.NOAN_AGENT_API_KEY = 'test-key';

  const pieces = await getPieces();

  assert.deepEqual(pieces.map((piece) => piece.slug), ['the-newer-piece', 'an-older-piece']);
  const [newer, older] = pieces;
  assert.equal(newer.minutes, 3);
  assert.deepEqual(newer.disciplines.map((d) => d.name), ['Crisis Comms']);
  assert.deepEqual(newer.people.map((person) => person.name), ['Tara Baumgarten']);
  assert.equal(newer.sample, undefined);
  assert.equal(older.title, 'An older *piece*');
  assert.equal(older.name, 'An older piece');
  assert.equal(older.summary, 'What it is about.');
  assert.equal(older.date, '2026-01-02');
  assert.deepEqual(older.disciplines.map((d) => d.name), ['Media Relations']);
  assert.deepEqual(older.people, []);
  assert.ok(noan.seen.length > 0 && noan.seen.every((call) => call.authorization === 'Bearer test-key'));

  const untagged = await noanStandIn({ tags: [{ id: 't-media', name: 'Media Relations' }], assets: { 't-media': [asset('a-old', '2026-01-02', 'A piece', 'Text.')] } });
  process.env.NOAN_API_URL = untagged.url;
  assert.deepEqual(await getPieces(), [], 'no In focus tag in the workspace means nothing is published');

  const failing = await noanStandIn({ tags: [{ id: 't-focus', name: 'In focus' }], status: 500 });
  process.env.NOAN_API_URL = failing.url;
  assert.deepEqual(await getPieces(), [], 'a failing workspace shows nothing as published');

  delete process.env.NOAN_AGENT_API_KEY;
  const samples = await getPieces();
  assert.ok(samples.length > 0 && samples.every((piece) => piece.sample), 'with no key every piece is marked as a sample');
});
