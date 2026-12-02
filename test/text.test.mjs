import { test } from 'node:test';
import assert from 'node:assert/strict';
import { caseStudyParts, titleHtml, toEntry } from '../src/lib/entries.mjs';
import { contentsOf, renderMarkdown } from '../src/lib/markdown.mjs';

test('a piece written in Markdown gets a pull quote, an attributed quote, a row of figures and a contents list, and loses anything unsafe', () => {
  const text = [
    'An opening paragraph with **one bold phrase** inside it.',
    '## The first part',
    '**A line that stands alone, with *a turn*.**',
    '> “Said by a client.”\n>\n> VP, Communications',
    '> A quote with no name.',
    '- **34%** more coverage\n- **12** speaking slots',
    'A list that only sometimes opens in bold stays a list:',
    '- a plain item\n- **bold** then words, and a second plain item follows\n- plain again',
    '## The second part',
    '<script>alert(1)</script>',
    '[a trap](javascript:alert(1)) and [a page](/services) and [a site](https://example.com)',
  ].join('\n\n');

  const html = renderMarkdown(text);

  assert.match(html, /<p>An opening paragraph with <strong>one bold phrase<\/strong> inside it\.<\/p>/);
  assert.match(html, /<h2 id="the-first-part">The first part<\/h2>/);
  assert.match(html, /<p class="pull">A line that stands alone, with <em>a turn<\/em>\.<\/p>/);
  assert.match(html, /<blockquote><p>“Said by a client\.”<\/p>\s*<footer>VP, Communications<\/footer><\/blockquote>/);
  assert.match(html, /<blockquote>\s*<p>A quote with no name\.<\/p>\s*<\/blockquote>/);
  assert.match(html, /<ul class="figures"><li><strong>34%<\/strong><span>more coverage<\/span><\/li><li><strong>12<\/strong><span>speaking slots<\/span><\/li><\/ul>/);
  assert.match(html, /<ul>\s*<li>a plain item<\/li>/);
  assert.doesNotMatch(html, /script|javascript:/);
  assert.match(html, /<a href="#">a trap<\/a> and <a href="\/services">a page<\/a> and <a href="https:\/\/example\.com">a site<\/a>/);
  assert.deepEqual(contentsOf(text), [{ id: 'the-first-part', title: 'The first part' }, { id: 'the-second-part', title: 'The second part' }]);
});

test('a case study opens with its facts, then one section per heading, and a title marks its turn with asterisks', () => {
  const study = caseStudyParts([
    '- Client: A Fortune 500 company',
    '- We worked with: VP, Communications',
    '',
    'A line before any heading.',
    '',
    '## The milestone',
    'What was at stake.',
    '',
    '- a list inside a section: it stays there',
    '',
    '## The result',
    '- **12** placements',
  ].join('\n'));

  assert.deepEqual(study.facts, [{ label: 'Client', value: 'A Fortune 500 company' }, { label: 'We worked with', value: 'VP, Communications' }]);
  assert.equal(study.intro, 'A line before any heading.');
  assert.deepEqual(study.sections.map((section) => [section.id, section.title]), [['the-milestone', 'The milestone'], ['the-result', 'The result']]);
  assert.match(study.sections[0].text, /^What was at stake\.\n\n- a list inside a section/);

  const plain = caseStudyParts('- storytellers\n- content creators\n\n## After');
  assert.deepEqual(plain.facts, [], 'a list that is not "Label: value" lines is not a facts strip');
  assert.match(plain.intro, /^- storytellers/);

  assert.equal(titleHtml('Coverage & platforms <b>the business</b> had *only aspired to*'), 'Coverage &amp; platforms &lt;b&gt;the business&lt;/b&gt; had <em>only aspired to</em>');
  assert.equal(toEntry({ title: 'A title', text: '', createdAt: '2026-01-01' }), null);
  assert.equal(toEntry({ title: '', text: 'Some text' }), null);
});
