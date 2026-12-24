// 純邏輯，不碰 DOM，方便用 node 測試
(function (root) {
  const normalize = (s) => s.normalize('NFKC').toLowerCase();

  // 英數以單字、中文以相鄰兩字為單位
  function tokens(text) {
    const out = new Set();
    for (const run of normalize(text).match(/[a-z0-9]+|\p{Script=Han}+/gu) || []) {
      if (/^[a-z0-9]/.test(run) || run.length === 1) out.add(run);
      else for (let i = 0; i < run.length - 1; i++) out.add(run.slice(i, i + 2));
    }
    return [...out];
  }

  // 關鍵字至少一半的單位出現在商品名稱才算符合，用來濾掉廣告與推薦商品
  function isRelevant(keyword, title) {
    const want = tokens(keyword);
    if (!want.length) return true;
    const name = normalize(title);
    return want.filter((t) => name.includes(t)).length / want.length >= 0.5;
  }

  // 商品網址格式：/商品名稱-i.賣場ID.商品ID
  function parseItemHref(href) {
    const path = href.replace(/^https?:\/\/[^/]+/, '').split(/[?#]/)[0];
    const m = path.match(/^\/(.*)-i\.(\d+)\.(\d+)$/);
    if (!m) return null;
    let title = m[1];
    try { title = decodeURIComponent(title); } catch (e) { /* 保留原字串 */ }
    return { shopId: m[2], itemId: m[3], title: title.replace(/-+/g, ' ').trim() };
  }

  function parsePrice(text) {
    const m = text.match(/\$\s*(\d[\d,]*)/);
    return m ? Number(m[1].replace(/,/g, '')) : null;
  }

  const parseItems = (text) =>
    [...new Set(text.split(/[\n、]/).map((s) => s.trim()).filter(Boolean))];

  // found: { 賣場ID: { 關鍵字: {itemId,title,price} } }，同賣場同商品留最便宜的
  function addMatch(found, keyword, item) {
    const shop = (found[item.shopId] = found[item.shopId] || {});
    const old = shop[keyword];
    if (old && (item.price === null || (old.price !== null && old.price <= item.price))) return false;
    shop[keyword] = { itemId: item.itemId, title: item.title, price: item.price };
    return true;
  }

  function rankShops(found, items) {
    return Object.entries(found)
      .map(([shopId, hits]) => {
        const matched = items.filter((k) => hits[k]);
        return {
          shopId, hits, matched,
          missing: items.filter((k) => !hits[k]),
          total: matched.reduce((sum, k) => sum + (hits[k].price || 0), 0),
        };
      })
      .filter((s) => s.matched.length)
      .sort((a, b) => b.matched.length - a.matched.length || a.total - b.total);
  }

  // 每項商品先各看第 1 頁，再各看第 2 頁……
  const stepAt = (items, n) => ({ keyword: items[n % items.length], page: Math.floor(n / items.length) });

  function searchPath(keyword, page = 0, shopId = null) {
    const q = new URLSearchParams({ keyword });
    if (page) q.set('page', page);
    if (shopId) q.set('shop', shopId);
    return '/search?' + q;
  }

  const api = { isRelevant, parseItemHref, parsePrice, parseItems, addMatch, rankShops, stepAt, searchPath };
  if (typeof module !== 'undefined') module.exports = api;
  else root.SameShop = api;
})(globalThis);
