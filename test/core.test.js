const test = require('node:test');
const assert = require('node:assert');
const C = require('../core.js');

test('解析商品網址', () => {
  assert.deepEqual(C.parseItemHref('/%E5%A5%BD%E4%BE%86-%E7%89%99%E8%86%8F-i.12.345?sp_atk=x'),
    { shopId: '12', itemId: '345', title: '好來 牙膏' });
  assert.equal(C.parseItemHref('https://shopee.tw/A-i.1.2').shopId, '1');
  assert.equal(C.parseItemHref('/shop/12'), null);
});
test('關聯性', () => {
  assert.ok(C.isRelevant('DARLIE 好來牙膏', '黑人牙膏 Darlie 超氟 250g'));
  assert.ok(C.isRelevant('洗碗機清潔粉', '洗碗機專用 清潔粉 1kg'));
  assert.ok(!C.isRelevant('DARLIE 好來牙膏', '高露潔牙膏'));
  assert.ok(!C.isRelevant('洗碗機清潔粉', '手機殼'));
});
test('價格與清單', () => {
  assert.equal(C.parsePrice('好物 $1,299 已售出 3'), 1299);
  assert.equal(C.parsePrice('無'), null);
  assert.deepEqual(C.parseItems('洗碗機清潔粉、DARLIE 好來牙膏\n\n洗碗機清潔粉'), ['洗碗機清潔粉', 'DARLIE 好來牙膏']);
});
test('留最便宜並依符合數排序', () => {
  const f = {};
  C.addMatch(f, 'a', { shopId: '1', itemId: '1', title: '', price: 50 });
  C.addMatch(f, 'a', { shopId: '2', itemId: '2', title: '', price: 90 });
  C.addMatch(f, 'a', { shopId: '2', itemId: '3', title: '', price: 80 });
  assert.equal(C.addMatch(f, 'a', { shopId: '2', itemId: '4', title: '', price: 99 }), false);
  C.addMatch(f, 'b', { shopId: '2', itemId: '5', title: '', price: 10 });
  const r = C.rankShops(f, ['a', 'b']);
  assert.equal(r[0].shopId, '2');
  assert.equal(r[0].total, 90);
  assert.deepEqual(r[1].missing, ['b']);
});
test('步驟順序', () => {
  assert.deepEqual([0, 1, 2].map((n) => C.stepAt(['a', 'b'], n)),
    [{ keyword: 'a', page: 0 }, { keyword: 'b', page: 0 }, { keyword: 'a', page: 1 }]);
});
