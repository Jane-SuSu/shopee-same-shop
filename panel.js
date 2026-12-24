(() => {
  const C = globalThis.SameShop;
  const KEY = 'sameShop';
  const EMPTY = { items: [], step: 0, found: {}, scroll: false, open: true };
  const load = async () => ({ ...EMPTY, ...(await chrome.storage.local.get(KEY))[KEY] });
  const save = (s) => chrome.storage.local.set({ [KEY]: s });

  function el(tag, props = {}, ...kids) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...kids);
    return node;
  }
  const link = (text, href) => el('a', { textContent: text, href, target: '_blank', rel: 'noopener' });

  const host = el('div');
  const root = host.attachShadow({ mode: 'open' });
  root.append(el('style', { textContent: `
    :host { all: initial; }
    * { box-sizing: border-box; font: 14px/1.5 system-ui, sans-serif; }
    .box { position: fixed; right: 16px; bottom: 16px; z-index: 2147483647; width: 360px; max-height: 80vh;
      overflow: auto; background: #fff; color: #222; border: 1px solid #ccc; border-radius: 8px;
      box-shadow: 0 4px 20px #0003; padding: 12px; }
    .box.closed { width: auto; }
    .head { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    b { font-weight: 700; }
    textarea { width: 100%; height: 84px; margin: 8px 0; padding: 8px; border: 1px solid #bbb; border-radius: 6px; }
    button { cursor: pointer; border: 1px solid #bbb; background: #fff; color: #222; border-radius: 6px; padding: 6px 10px; }
    button.main { width: 100%; margin-top: 8px; background: #b93815; border-color: #b93815; color: #fff; }
    button:focus-visible, a:focus-visible, textarea:focus-visible { outline: 2px solid #1a5fb4; outline-offset: 2px; }
    .shop { border-top: 1px solid #ddd; margin-top: 10px; padding-top: 8px; }
    .shop.full { border-top: 3px solid #1a7f4b; }
    .row { overflow-wrap: anywhere; }
    .note { color: #595959; margin-top: 8px; }
    a { color: #1a5fb4; }` }));
  const box = el('div', { className: 'box' });
  root.append(box);
  document.documentElement.append(host);

  const textarea = el('textarea', { placeholder: '一行一項商品，例如：\n洗碗機清潔粉\nDARLIE 好來牙膏' });
  textarea.setAttribute('aria-label', '商品清單，一行一項');
  // 避免蝦皮的快捷鍵攔截輸入
  for (const type of ['keydown', 'keyup', 'keypress']) host.addEventListener(type, (e) => e.stopPropagation());

  async function start() {
    const items = C.parseItems(textarea.value);
    if (!items.length) return textarea.focus();
    await save({ ...EMPTY, items, scroll: true });
    location.href = C.searchPath(items[0]);
  }

  async function next() {
    const s = await load();
    s.step += 1;
    s.scroll = true;
    await save(s);
    const { keyword, page } = C.stepAt(s.items, s.step);
    location.href = C.searchPath(keyword, page);
  }

  async function toggle() {
    const s = await load();
    await save({ ...s, open: !s.open });
  }

  function shopCard(shop, count) {
    const full = !shop.missing.length;
    const card = el('div', { className: 'shop' + (full ? ' full' : '') },
      el('div', {}, el('b', { textContent: `${full ? '全部都有' : '部分符合'} ${shop.matched.length}/${count}　` }),
        link('前往賣場', `/shop/${shop.shopId}`),
        shop.total ? `　合計約 $${shop.total.toLocaleString()}` : ''));
    for (const k of shop.matched) {
      const hit = shop.hits[k];
      card.append(el('div', { className: 'row' }, `✓ ${k}：`,
        link(hit.title || '商品', `/product/${shop.shopId}/${hit.itemId}`),
        hit.price === null ? '' : ` $${hit.price.toLocaleString()}`));
    }
    for (const k of shop.missing) {
      card.append(el('div', { className: 'row' }, `？${k}：`, link('在這個賣場搜尋', C.searchPath(k, 0, shop.shopId))));
    }
    return card;
  }

  function render(s) {
    const top = box.scrollTop;
    box.classList.toggle('closed', !s.open);
    const nodes = [el('div', { className: 'head' }, el('b', { textContent: '同賣場湊單' }),
      el('button', { textContent: s.open ? '收合' : '展開', onclick: toggle }))];
    if (s.open) {
      nodes.push(textarea, el('button', { textContent: s.items.length ? '重新開始' : '開始找', onclick: start }));
      if (s.items.length) {
        const now = C.stepAt(s.items, s.step);
        const nxt = C.stepAt(s.items, s.step + 1);
        const blocked = location.pathname.startsWith('/verify') || location.pathname.startsWith('/buyer/login');
        nodes.push(
          el('div', { className: 'note', textContent: blocked
            ? '蝦皮要求登入或驗證。請先自行完成；若一直出現，請過一陣子再用。'
            : `目前進度：${now.keyword} 第 ${now.page + 1} 頁。捲到底後再按下一步。` }),
          el('button', { className: 'main', textContent: `下一步：${nxt.keyword} 第 ${nxt.page + 1} 頁`, onclick: next }));
        const shops = C.rankShops(s.found, s.items);
        const several = shops.filter((x) => x.matched.length > 1);
        const shown = several.length ? several.slice(0, 30) : shops.slice(0, 10);
        nodes.push(el('div', { className: 'note', textContent: several.length || s.items.length === 1
          ? `已比對 ${shops.length} 個賣場，符合最多項的排前面。`
          : `已比對 ${shops.length} 個賣場，還沒有重複的。可以繼續按下一步，或直接在下列賣場內搜尋。` }));
        nodes.push(...shown.map((x) => shopCard(x, s.items.length)));
      }
    }
    const typing = root.activeElement === textarea;
    box.replaceChildren(...nodes);
    if (typing) textarea.focus();
    box.scrollTop = top;
  }

  // 讀取目前搜尋頁上已顯示的商品
  async function collect() {
    if (location.pathname !== '/search') return;
    const q = new URLSearchParams(location.search);
    const keyword = (q.get('keyword') || '').trim();
    const onlyShop = q.get('shop');
    const s = await load();
    if (!s.items.includes(keyword)) return;
    let changed = false;
    for (const a of document.querySelectorAll('a[href*="-i."]')) {
      const item = C.parseItemHref(a.getAttribute('href'));
      if (!item || (onlyShop && item.shopId !== onlyShop) || !C.isRelevant(keyword, item.title)) continue;
      item.price = C.parsePrice(a.textContent);
      changed = C.addMatch(s.found, keyword, item) || changed;
    }
    if (changed) await save(s);
  }

  // 商品卡片捲到才會載入，按下按鈕後的那一頁自動捲到底一次
  async function scrollOnce() {
    const s = await load();
    if (!s.scroll || location.pathname !== '/search') return;
    await save({ ...s, scroll: false });
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 700));
      await collect();
      window.scrollBy({ top: innerHeight * 0.8, behavior: 'smooth' });
    }
  }

  chrome.storage.onChanged.addListener(async () => render(await load()));
  (async () => {
    const s = await load();
    textarea.value = s.items.join('\n');
    render(s);
    await scrollOnce();
    // 前一輪跑完才排下一輪，避免互相覆寫
    for (;;) { await collect(); await new Promise((r) => setTimeout(r, 1500)); }
  })();
})();
