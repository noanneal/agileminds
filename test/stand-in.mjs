// A local stand-in for the NOAN API. `tags` are [{ id, name }]; `assets` maps a tag id to its assets.
import { createServer } from 'node:http';

export async function noanStandIn({ tags = [], assets = {}, status = 200 } = {}) {
  const seen = [];
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://stand-in');
    seen.push({ path: url.pathname, authorization: req.headers.authorization });
    const items = url.pathname === '/v1/tags' ? tags : url.pathname === '/v1/assets' ? assets[url.searchParams.get('tag_id')] ?? [] : null;
    res.writeHead(items ? status : 404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ meta: { hasNext: false }, items: items ?? [] }));
  });
  server.unref();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { url: `http://127.0.0.1:${server.address().port}`, seen };
}

export const asset = (id, createdAt, title, text, description = '') => ({ id, createdAt, activeVersion: { title, description, text } });
