// Markdown from NOAN to HTML. The text is written in the workspace, by people or agents, so raw HTML is dropped
// and a link may only go to a web address, an email address or a page on this site.
// Three writing habits get their own look: a paragraph that is all bold is a pull quote, the last
// paragraph of a quote is who said it, and a list whose items each open with a bold figure is a row of results.

import { Marked } from 'marked';
import { slugify } from './entries.mjs';

const SAFE_LINK = /^(https?:|mailto:|\/|#)/i;

const isMeaningful = (token) => token.type !== 'space' && !(token.type === 'text' && !token.raw.trim());

const marked = new Marked({
  renderer: {
    html: () => '',
    heading({ tokens, depth, text }) {
      const inner = this.parser.parseInline(tokens);
      return depth === 2 ? `<h2 id="${slugify(text)}">${inner}</h2>\n` : `<h${depth}>${inner}</h${depth}>\n`;
    },
    paragraph({ tokens }) {
      const parts = tokens.filter(isMeaningful);
      if (parts.length === 1 && parts[0].type === 'strong') return `<p class="pull">${this.parser.parseInline(parts[0].tokens)}</p>\n`;
      return `<p>${this.parser.parseInline(tokens)}</p>\n`;
    },
    blockquote({ tokens }) {
      const blocks = tokens.filter(isMeaningful);
      const last = blocks[blocks.length - 1];
      if (blocks.length < 2 || last.type !== 'paragraph') return `<blockquote>${this.parser.parse(tokens)}</blockquote>\n`;
      return `<blockquote>${this.parser.parse(blocks.slice(0, -1))}<footer>${this.parser.parseInline(last.tokens)}</footer></blockquote>\n`;
    },
    list(token) {
      const figures = token.items.map((item) => {
        const inline = (item.tokens[0]?.tokens ?? []).filter(isMeaningful);
        return inline[0]?.type === 'strong' ? { figure: inline[0], label: inline.slice(1) } : null;
      });
      if (!figures.every(Boolean)) return false;
      const items = figures.map(({ figure, label }) => `<li><strong>${this.parser.parseInline(figure.tokens)}</strong><span>${this.parser.parseInline(label).trim()}</span></li>`);
      return `<ul class="figures">${items.join('')}</ul>\n`;
    },
  },
  walkTokens(token) {
    if ((token.type === 'link' || token.type === 'image') && !SAFE_LINK.test(token.href ?? '')) token.href = '#';
  },
});

export const renderMarkdown = (text) => marked.parse(text ?? '');

/** The "## " headings of a text, as the contents list beside a piece. */
export const contentsOf = (text) =>
  marked
    .lexer(text ?? '')
    .filter((token) => token.type === 'heading' && token.depth === 2)
    .map((token) => ({ id: slugify(token.text), title: token.text.replace(/[*_`]/g, '') }));
