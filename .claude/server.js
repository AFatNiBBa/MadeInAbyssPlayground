// Piccolo server locale, usato solo per provare il gioco
const h=require('http'),f=require('fs'),p=require('path'),R=p.resolve(__dirname,'..');
h.createServer((q,r)=>{const u=p.join(R,decodeURIComponent(q.url.split('?')[0]));const t=u.endsWith(p.sep)?u+'index.html':u;if(!t.startsWith(R)){r.writeHead(403);return r.end()}f.readFile(t,(e,d)=>{r.writeHead(e?404:200,{'Content-Type':{'.html':'text/html','.js':'text/javascript'}[p.extname(t)]||'application/octet-stream','Cache-Control':'no-store'});r.end(d)})}).listen(5178,'127.0.0.1');
