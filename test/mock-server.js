// 本機模擬蝦皮搜尋頁：node test/mock-server.js → http://localhost:8765/search
const http = require('http'), fs = require('fs'), path = require('path');
const DATA = [
  ['洗碗機清潔粉 1kg', 101, 1, 199], ['洗碗機專用 清潔粉', 102, 2, 150], ['手機殼', 103, 3, 9],
  ['DARLIE 好來牙膏 250g', 101, 4, 89], ['好來 牙膏 3入', 104, 5, 1200], ['高露潔牙膏', 102, 6, 60],
];
const stub = `<script>window.chrome=window.chrome||{};const L=[];chrome.storage={local:{
 get:async k=>({[k]:JSON.parse(localStorage[k]||'null')||undefined}),
 set:async o=>{for(const k in o)localStorage[k]=JSON.stringify(o[k]);L.forEach(f=>f())}},onChanged:{addListener:f=>L.push(f)}}</script>`;
http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  if (/^\/(core|panel)\.js$/.test(u.pathname)) return r.end(fs.readFileSync(path.join(__dirname, '..', u.pathname)));
  const shop = u.searchParams.get('shop');
  const cards = DATA.filter((d) => !shop || d[1] == shop).map(([t, s, i, p]) =>
    `<p style="height:300px"><a href="/${encodeURIComponent(t.replace(/ /g, '-'))}-i.${s}.${i}?x=1">${t} $${p.toLocaleString()}</a></p>`).join('');
  r.setHeader('content-type', 'text/html; charset=utf-8');
  r.end(`<!doctype html><title>mock</title>${cards}${stub}<script src="/core.js"></script><script src="/panel.js"></script>`);
}).listen(8765, '127.0.0.1');
