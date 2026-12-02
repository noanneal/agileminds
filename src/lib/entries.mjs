// Turns a NOAN asset into what the pages show: a piece on In focus or a case study.
// An asset gives a title, a description, tag names, a created date and Markdown text, and nothing else.

import { DISCIPLINES, PEOPLE } from '../site.config.mjs';

const WORDS_A_MINUTE = 220;

export const slugify = (text) =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const escapeHtml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A title as HTML. A phrase between asterisks is the phrase that turns: it is set in the violet italic. */
export const titleHtml = (title) => escapeHtml(title).replace(/\*([^*]+)\*/g, '<em>$1</em>');

/** A title with its asterisks taken out, for lists, addresses and the browser tab. */
export const plainTitle = (title) => title.replace(/\*/g, '').replace(/\s+/g, ' ').trim();

const tagKey = (name) => name.replace(/^discipline:\s*/i, '').trim().toLowerCase();

/** One entry from an asset's parts. `tags` are tag names. An asset with no title or no text gives null. */
export function toEntry({ title, description, text, createdAt, tags = [] }) {
  const name = typeof title === 'string' ? plainTitle(title) : '';
  const body = typeof text === 'string' ? text.trim() : '';
  if (!name || !body) return null;
  const keys = tags.filter((tag) => typeof tag === 'string').map(tagKey);
  return {
    slug: slugify(name),
    title: title.trim(),
    name,
    summary: typeof description === 'string' ? description.trim() : '',
    text: body,
    date: typeof createdAt === 'string' ? createdAt.slice(0, 10) : '',
    disciplines: DISCIPLINES.filter((d) => keys.includes(d.name.toLowerCase()) || (d.long && keys.includes(d.long.toLowerCase()))),
    people: PEOPLE.filter((person) => keys.includes(person.name.toLowerCase())),
    minutes: Math.max(1, Math.round(body.split(/\s+/).length / WORDS_A_MINUTE)),
  };
}

/** Entries newest first, one per address. */
export function inOrder(entries) {
  const seen = new Set();
  return entries
    .filter(Boolean)
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter((entry) => !seen.has(entry.slug) && seen.add(entry.slug));
}

/** A case study's text in its parts. The text may open with a list of "Label: value" lines, which
 * become the facts strip, and each "## " heading after that starts a section. */
export function caseStudyParts(text) {
  const lines = text.split('\n');
  const facts = [];
  let at = 0;
  while (at < lines.length) {
    const fact = lines[at].match(/^[-*]\s+([^:]{1,40}):\s+(.+)$/);
    if (fact) facts.push({ label: fact[1].trim(), value: fact[2].trim() });
    else if (lines[at].trim() !== '' || facts.length === 0) break;
    at += 1;
  }
  const rest = (facts.length ? lines.slice(at) : lines).join('\n').trim();
  const [intro, ...parts] = rest.split(/^## +/m);
  const sections = parts.map((part) => {
    const [heading, ...body] = part.split('\n');
    return { title: heading.trim(), id: slugify(heading), text: body.join('\n').trim() };
  });
  return { facts, intro: intro.trim(), sections };
}

/** "2026-11-18" as "Nov 18, 2026". */
export function formatDay(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}
