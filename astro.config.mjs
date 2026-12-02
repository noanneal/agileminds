import { defineConfig } from 'astro/config';
import netlify from '@astrojs/netlify';
import { SITE } from './src/site.config.mjs';

// Most pages are built once at deploy. In focus and Case studies set `prerender = false` and run on request.
// `astro dev` serves those by itself, so the Netlify adapter is only added for a build.
export default defineConfig({
  site: SITE.canonicalOrigin,
  adapter: process.argv.includes('build') ? netlify() : undefined,
});
