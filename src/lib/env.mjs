// A setting by name: from .env while developing (Astro puts it on import.meta.env), from the process on Netlify and in tests.
export const env = (name) => import.meta.env?.[name] ?? process.env[name] ?? '';
