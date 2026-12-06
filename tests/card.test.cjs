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

const point = (month, change, year = 2026) => ({start: new Date(year, month, 15).getTime(), change});
const missingConfig = {
  entities: [
    {entity: 'sensor.total', id: 'total'},
    {entity: 'sensor.appliance', id: 'appliance', hidden: true},
    {type: 'derived', id: 'remaining', formula: 'total - appliance', yoy: true},
  ],
};
function missingCard(config = missingConfig) {
  const c = card(config);
  c._data = {
    'sensor.total': [point(0, 100), point(1, 120), point(3, 0), point(4, 50), point(5, 60), point(6, null), point(7, null), point(0, 80, 2025)],
    'sensor.appliance': [point(1, 20), point(4, null), point(5, 0), point(6, 10), point(7, null)],
  };
  return c;
}
const zeroDefault = missingCard();
const zeroRows = zeroDefault._buildRows();
assert.deepEqual(Array.from(zeroRows, row => row.values[2]), [100, 100, null, 0, 50, 60, -10, null, null, null, null, null]);
assert.equal(zeroRows[0].values[1], undefined, 'zero substitution must not change source readings');
assert.equal(zeroRows[4].values[1], null, 'explicit null source must remain missing');
assert.equal(zeroRows[0].prev[2], 80, 'previous-year formulas use the same policy');
assert.equal(zeroDefault._buildTotals(zeroRows, zeroDefault._config.entities, 'values')[2], 300);

const strict = missingCard({...missingConfig, missing: 'strict'});
const strictRows = strict._buildRows();
assert.deepEqual(Array.from(strictRows, row => row.values[2]), [null, 100, null, null, null, 60, null, null, null, null, null, null]);
assert.equal(strictRows[0].prev[2], null);
assert.equal(strict._buildTotals(strictRows, strict._config.entities, 'values')[2], 300, 'totals still evaluate aggregated source readings');

for (const missing of ['zero', 'strict']) {
  const c = missingCard({...missingConfig, missing});
  c._data = {'sensor.total': [point(0, 100)]};
  const rows = c._buildRows();
  const expected = missing === 'zero' ? 100 : null;
  assert.equal(rows[0].values[2], expected);
  assert.equal(c._buildTotals(rows, c._config.entities, 'values')[2], expected);
  c._data = {};
  const empty = c._buildRows();
  assert.ok(empty.every(row => row.values[2] === null && row.prev[2] === null));
  assert.equal(c._buildTotals(empty, c._config.entities, 'values')[2], null);
}

const formulas = card({missing: 'strict', entities: [
  {entity: 'sensor.total', id: 'total'},
  {entity: 'sensor.appliance', id: 'appliance'},
  {type: 'derived', id: 'strict', formula: 'total - appliance'},
  {type: 'derived', id: 'override', formula: 'total - appliance', missing: 'zero'},
  {type: 'derived', id: 'strict_chain', formula: 'strict + 1', missing: 'zero'},
  {type: 'derived', id: 'chain', formula: 'override + 1'},
  {type: 'derived', id: 'ratio', formula: 'total / appliance', missing: 'zero'},
  {type: 'derived', id: 'ratio_chain', formula: 'ratio + 1', missing: 'zero'},
  {type: 'derived', id: 'minimum', formula: 'min(total, appliance)', missing: 'zero'},
  {type: 'derived', id: 'unary', formula: 'abs(-appliance) + total', missing: 'zero'},
  {type: 'derived', id: 'constant', formula: '42'},
]});
formulas._data = {'sensor.total': [point(0, 100), point(1, 0)]};
const formulaRows = formulas._buildRows();
assert.deepEqual(Array.from(formulaRows[0].values.slice(2)), [null, 100, null, 101, null, null, 0, 100, 42]);
assert.equal(formulaRows[1].values[3], 0, 'a recorded zero is data');
assert.ok(formulaRows[2].values.slice(2).every(value => value === null), 'constants must not populate empty months');
formulas._data = {'sensor.total': [point(0, 100)], 'sensor.appliance': [point(0, NaN)]};
assert.equal(formulas._buildRows()[0].values[3], null, 'invalid numbers must not become zero');
formulas._data = {'sensor.total': [point(0, NaN)]};
assert.ok(formulas._buildRows()[0].values.slice(2).every(value => value === null));

const forwardReference = card({entities: [
  {type: 'derived', id: 'later', formula: 'remaining + 1'},
  ...missingConfig.entities,
]});
forwardReference._data = {'sensor.total': [point(0, 100)]};
assert.equal(forwardReference._buildRows()[0].values[0], 101);

const columnStrict = missingCard({entities: missingConfig.entities.map(entity =>
  entity.type === 'derived' ? {...entity, missing: 'strict'} : entity)});
assert.equal(columnStrict._buildRows()[0].values[2], null);
const hiddenEmpty = missingCard({...missingConfig, hide_empty: true});
hiddenEmpty._data = {};
hiddenEmpty._update();
assert.doesNotMatch(hiddenEmpty.shadowRoot.innerHTML, /<td>Jan<\/td>/);
hiddenEmpty.shadowRoot.getElementById('btn-copy').click();
assert.equal(sandbox.exported, 'Month\tsensor.total\tremaining\nTotal\t\t');

assert.throws(() => card({...missingConfig, missing: 'invalid'}), /missing must be/);
assert.throws(() => card({entities: [{type: 'derived', formula: '1', missing: 'invalid'}]}), /missing must be/);
for (const missing of ['zero', 'strict']) {
  assert.throws(() => card({missing, entities: [
    {type: 'derived', id: 'a', formula: 'b + 1'},
    {type: 'derived', id: 'b', formula: 'a + 1'},
  ]}), /circular dependency/);
}
console.log('PASS missing-as-zero default, strict overrides, empty months, zero readings, formulas, totals, comparisons, exports and validation');
