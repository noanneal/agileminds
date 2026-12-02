# Agile Minds Collective

The website for Agile Minds Collective: Astro, deployed on Netlify, with In focus (the blog) and Case studies read from a NOAN workspace.

## Commands

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run build
```

```bash
npm test
```

Node 22 (22.23.4 or newer). The Netlify adapter is only added for a build, so `npm run dev` does not depend on Netlify.

## What is where

- `src/site.config.mjs`: the site's wiring. Navigation, the nine disciplines with their glass color, the two founders, and the NOAN tag names.
- `src/data/content.mjs`: page copy, taken from agilemindscollective.com as it stood on 2 December 2026.
- `src/data/samples.mjs`: sample pieces and case studies. They show only while the site has no NOAN key.
- `src/lib/noan.mjs`: reads tagged assets from NOAN. Read-only.
- `src/lib/entries.mjs`: turns an asset into a piece or a case study.
- `src/lib/markdown.mjs`: Markdown to HTML, with raw HTML dropped and links limited to web, email and this site.
- `src/lens/lens.js`: the live kaleidoscope in the home page hero (three.js). It runs there and nowhere else.
- `src/styles/global.css`: the design system. Paper for every ground, ink for every word, violet as the one accent. Every other brand color appears only as glass.
- `public/glass`, `public/lens`: glass stars and lens stills, rendered from the lens itself, one per discipline.
- `art/og.html`: the picture shown when a page is shared. `art/og.sh` renders it to `public/og.jpg`.

## Connecting NOAN

Set `NOAN_AGENT_API_KEY` in Netlify's environment variables (and in `.env` for local work), then redeploy. Use a restricted, read-only agent key, never an owner key.

Until the key is set, In focus and Case studies show the samples, marked as samples and hidden from search engines. Once it is set, only tagged assets are shown.

### How an asset becomes a page

An asset gives a title, a description, tags, a created date and Markdown text.

| On the page | Comes from |
|---|---|
| Published on In focus | the tag `In focus` |
| Published under Case studies | the tag `Case study` |
| Headline | the title. Put the phrase that turns between asterisks: `The brief and *the boardroom*` |
| Line under the headline | the description |
| Discipline stars and the lens | tags named after a discipline, such as `Media Relations` or `Discipline: Media Relations` |
| Writer | a tag with a founder's name, such as `Tara Baumgarten` |
| Date | the created date |
| Read time | counted from the text |
| Address | made from the title, so renaming an asset moves its page |

### Writing habits the pages understand

- `## Heading` starts a section. On a piece the headings also make the contents list.
- A paragraph that is all bold is a pull quote: `**A line that stands alone.**`
- The last paragraph inside a `>` quote is who said it.
- A list whose items each open with a bold figure is a row of results: `- **34%** more coverage`
- A case study may open with a list of `Label: value` lines. They become the facts strip: `- Client: ...`, `- Milestone: ...`, `- We worked with: ...`, `- When: ...`
- A case study's team is its discipline tags. It is not written in the text.

Pages are rendered on request and kept by Netlify's CDN for five minutes, so a newly tagged asset shows without a deploy.

## Not built yet

- A contact form. "Work with us" opens an email until there is a workspace to write enquiries to.
- A privacy policy and terms. The old site carried placeholder text for both.
