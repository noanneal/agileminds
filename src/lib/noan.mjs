// Reads from the Agile Minds NOAN workspace: the assets published on In focus and under
// Case studies, each time one of those pages is asked for. Read-only: this module never writes.
// With no key the site shows the samples in src/data/samples.mjs. With a key, any failure
// (network, a missing tag) shows nothing as published, with a console warning, and the page still renders.

import { env } from './env.mjs';
import { inOrder, toEntry } from './entries.mjs';
import { DISCIPLINES, PEOPLE, SITE } from '../site.config.mjs';
import { SAMPLE_CASE_STUDIES, SAMPLE_PIECES } from '../data/samples.mjs';

const base = () => `${(env('NOAN_API_URL') || 'https://api.getnoan.com').replace(/\/$/, '')}/v1`;
const key = () => env('NOAN_AGENT_API_KEY');

async function get(path) {
  const res = await fetch(base() + path, {
    headers: { Authorization: `Bearer ${key()}` },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`status ${res.status}`);
  return res.json();
}

async function listAll(path) {
  const items = [];
  for (let page = 1; page <= 20; page += 1) {
    const res = await get(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
    items.push(...(res.items ?? []));
    if (!res.meta?.hasNext) break;
  }
  return items;
}

const FRESH_MS = 60 * 1000;
const kept = {};

// A read is reused for a minute: a page asks NOAN once, and a page rendered on request still picks up changes.
function fresh(name, load) {
  const id = `${base()}|${name}`;
  const hit = kept[id];
  if (hit && Date.now() - hit.at < FRESH_MS) return hit.value;
  const value = load();
  kept[id] = { at: Date.now(), value };
  return value;
}

const samples = (assets) => inOrder(assets.map(toEntry)).map((entry) => ({ ...entry, sample: true }));

// An asset list does not carry tag names, so each discipline and person tag is listed once and matched by asset id.
async function loadTagged(tagName, what) {
  try {
    const tags = await listAll('/tags');
    const named = (name) => tags.find((tag) => tag.name?.toLowerCase() === name.toLowerCase());
    const publishTag = named(tagName);
    if (!publishTag) {
      console.warn(`noan: no "${tagName}" tag in the workspace yet; ${what} has nothing published.`);
      return [];
    }
    const labels = [...DISCIPLINES.flatMap((d) => [d.name, d.long, `Discipline: ${d.name}`]), ...PEOPLE.map((p) => p.name)]
      .filter(Boolean)
      .map(named)
      .filter(Boolean);
    const [assets, ...labelled] = await Promise.all([
      listAll(`/assets?tag_id=${encodeURIComponent(publishTag.id)}`),
      ...labels.map((tag) => listAll(`/assets?tag_id=${encodeURIComponent(tag.id)}`)),
    ]);
    const tagNames = {};
    labelled.forEach((list, i) => list.forEach((asset) => (tagNames[asset.id] ??= []).push(labels[i].name)));
    return inOrder(assets.map((asset) => {
      const version = asset.activeVersion ?? {};
      return toEntry({
        title: version.title ?? asset.title,
        description: version.description ?? asset.description,
        text: version.text,
        createdAt: asset.createdAt,
        tags: tagNames[asset.id] ?? [],
      });
    }));
  } catch (err) {
    console.warn(`noan: ${what} could not be read (${err.message}); nothing is shown as published.`);
    return [];
  }
}

/** What is published on In focus, newest first. */
export function getPieces() {
  if (!key()) return samples(SAMPLE_PIECES);
  return fresh('pieces', () => loadTagged(SITE.noan.piecesTag, 'In focus'));
}

/** What is published under Case studies, newest first. */
export function getCaseStudies() {
  if (!key()) return samples(SAMPLE_CASE_STUDIES);
  return fresh('case-studies', () => loadTagged(SITE.noan.caseStudiesTag, 'Case studies'));
}

/** Headers for a page rendered on request: Netlify's CDN keeps it for five minutes, then refreshes it in the background. */
export function keepBriefly(response) {
  response.headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
  response.headers.set('Netlify-CDN-Cache-Control', 'public, durable, s-maxage=300, stale-while-revalidate=604800');
}
