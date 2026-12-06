const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
let Card;
const sandbox = {
  console: {info() {}}, Intl, Date, Set, Map, Number,
  HTMLElement: class {},
  customElements: {define(name, value) {Card = value;}},
  window: {},
  document: {addEventListener() {}, removeEventListener() {}},
  navigator: {clipboard: {writeText: async text => {sandbox.exported = text;}}},
  setTimeout() {},
};
vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname, '../statistics-table-card.js'), 'utf8'), sandbox);
function card(config, locale = {language: 'en', number_format: 'comma_decimal'}) {
  const c = Object.create(Card.prototype);
  c.setConfig(config);
  c._year = 2026;
  c._hass = {locale};
  const elements = new Map();
  c.shadowRoot = {
    innerHTML: '',
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, {classList: {toggle() {}, remove() {}}, addEventListener(event, callback) {this[event] = callback;}});
      return elements.get(id);
    },
  };
  c._data = {};
  return c;
}
const config = {hide_empty: true, entities: [
  {entity: 'sensor.day', id: 'day', name: 'Day', hidden: true},
  {entity: 'sensor.night', id: 'night', name: 'Night', hidden: true},
  {type: 'derived', id: 'grid', formula: 'day + night', name: 'Grid', unit: 'kWh'},
]};
const c = card(config);
c._data = {
  'sensor.day': [{start: '2026-01-15T00:00:00Z', change: 1200.5}],
  'sensor.night': [{start: '2026-01-15T00:00:00Z', change: 30.25}],
};
c._update();
assert.match(c.shadowRoot.innerHTML, /1,230.8/);
assert.doesNotMatch(c.shadowRoot.innerHTML, /<th>Day|<th>Night/);
assert.equal(c._buildTotals(c._buildRows(), c._config.entities, 'values')[2], 1230.75);
c.shadowRoot.getElementById('btn-copy').click();
assert.equal(sandbox.exported, 'Month\tGrid (kWh)\nJan\t1230.8\nTotal\t1230.8');
console.log('PASS hidden source formulas, footer totals, hidden rendering, numeric TSV export');
for (const [format, expected] of [['comma_decimal', '1,234.50'], ['decimal_comma', '1.234,50'], ['space_comma', '1\u202f234,50']]) {
  const c = card({entities: ['sensor.x']}, {language: 'de', number_format: format});
  assert.equal(c._fmt(1234.5, 2), expected);
}
console.log('PASS three explicit HA number formats');
for (const [format, expected] of [['none', '1234.50'], ['quote_decimal', '1’234.50']]) {
  const c = card({entities: ['sensor.x']}, {language: 'de', number_format: format});
  const actual = c._fmt(1234.5, 2);
  assert.equal(actual.replace(/[’']/g, "'"), expected.replace(/[’']/g, "'"));
}
const labels = card({entities: ['sensor.x'], labels: {total: '<Total>', export: 'Export "CSV"'}});
labels._update();
assert.match(labels.shadowRoot.innerHTML, /title="Export &quot;CSV&quot;"/);
assert.match(labels.shadowRoot.innerHTML, /<td>&lt;Total&gt;<\/td>/);
assert.doesNotMatch(labels.shadowRoot.innerHTML, /<Total>/);
console.log('PASS none and Swiss number formats; escaped text and attribute labels');
