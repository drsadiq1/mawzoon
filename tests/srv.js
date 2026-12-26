// stands in for the hosted database's web address: every call runs as the public role
const http = require('http'), fs = require('fs'), { Pool } = require('pg');
const db = new Pool({ host: '/tmp', port: 5544, user: 'anon', database: process.env.DB || 'postgres', max: 20 });
http.createServer((q, s) => {
  const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  if (q.method === 'OPTIONS') { s.writeHead(204, H); return s.end(); }
  const m = q.url.match(/rpc\/(\w+)/);
  if (!m) {
    const f = (process.env.APPDIR || __dirname + '/../app') + (q.url === '/' ? '/index.html' : q.url.split('?')[0]);
    let t = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
    t = t.replace(/const CFG = \{[^}]*\}/, 'const CFG = { url: location.origin, anon: "x" }'); // never the real database
    s.writeHead(t ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' }); return s.end(t);
  }
  let b = '';
  q.on('data', d => { b += d; }).on('end', async () => {
    try {
      const a = JSON.parse(b || '{}'), k = Object.keys(a);
      const r = await db.query(`select public.${m[1]}(${k.map((x, i) => `${x} => $${i + 1}`).join()}) as r`, k.map(x => (x === 'p_rows' ? JSON.stringify(a[x]) : a[x])));
      s.writeHead(200, { ...H, 'content-type': 'application/json' }); s.end(JSON.stringify(r.rows[0].r ?? null));
    } catch (e) { s.writeHead(400, H); s.end(JSON.stringify({ message: e.message })); }
  });
}).listen(+process.env.PORT || 8099);
