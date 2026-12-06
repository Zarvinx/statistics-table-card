# Statistics Table Card

A custom Lovelace card for Home Assistant that displays long-term statistics grouped by month in a table, with year navigation.

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://github.com/hacs/integration)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="preview-dark.jpg">
  <img src="preview-light.jpg" alt="Monthly Energy table with derived columns, year-over-year comparisons, totals, and the current month highlighted. Example data.">
</picture>

## Features

- One row per month, one column per entity
- Derived columns with safe formulas
- Totals row at the bottom
- Previous / next year navigation
- Month-over-month and year-over-year change indicators per entity
- Horizontal scroll with sticky month column when many entities are configured
- Export data as TSV (copy to clipboard) or CSV download
- Reads from HA long-term statistics — survives recorder purges
- Works with any sensor that has `state_class: total` or `total_increasing`

## Installation

### Marketplace / HACS (recommended)

On Home Assistant 2026.11 or newer, open **Settings → Marketplace**. On older
versions, open **HACS**. Add `https://github.com/Zarvinx/statistics-table-card`
as a custom dashboard repository (called **Dashboard** or **Lovelace**, depending
on your version), then install **Statistics Table Card** and reload your browser.

Existing HACS installations migrate automatically to the Marketplace. No reinstall
is needed. The repository still uses `hacs.json` and the HACS validation action.

See the [Marketplace migration guide](https://www.home-assistant.io/integrations/marketplace/#coming-from-hacs).

### Manual

1. Copy `statistics-table-card.js` to `/config/www/`
2. Add to `configuration.yaml`:
   ```yaml
   frontend:
     extra_module_url:
       - /local/statistics-table-card.js
   ```
3. Reload Home Assistant

## Configuration

```yaml
type: custom:statistics-table-card
title: Monthly Energy          # optional, default: "Monthly Statistics"
year: 2026                     # optional, pins to a specific year; omit to default to current year
hide_empty: true
grid_options:
  columns: 18
  rows: auto
entities:
  - entity: sensor.inverter_monthly_energy_import
    id: import_energy
    name: Import
    unit: kWh
    decimals: 1
    mom: percent
    invert_delta: true
  - entity: sensor.inverter_monthly_production
    id: solar_energy
    name: Solar
    unit: kWh
    decimals: 1
    mom: percent
  - entity: sensor.battery_to_load_monthly
    id: battery_to_load
    name: Bat→Load
    unit: kWh
    decimals: 1
    mom: percent
  - entity: sensor.total_savings
    id: total_savings
    name: Savings
    unit: "€"
    decimals: 2
    mom: both
  - type: derived
    id: net_grid_cost
    name: Net Grid Cost
    formula: total_savings / import_energy
    unit: "€/kWh"
    decimals: 3
    mom: raw
  - type: derived
    id: self_powered_share
    name: Self Powered
    formula: (solar_energy + battery_to_load) / (solar_energy + battery_to_load + import_energy)
    unit: "%"
    decimals: 3
    yoy: percent
  - type: derived
    name: Savings per kWh
    formula: abs(total_savings / import_energy)
    unit: "€/kWh"
    decimals: 3
```

### Card options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `title` | string | `Monthly Statistics` | Card title |
| `year` | number | current year | Initial year; omit to default to current year |
| `hide_empty` | boolean | `false` | Hide months where all entity values are absent |
| `missing` | `zero` \| `strict` | `zero` | How derived formulas handle missing sensor inputs. Can be overridden per derived column. |
| `language` | string | HA user language | Language for month names, labels and number formatting (e.g. `de`, `fr`, `en-GB`). Defaults to the language and number format set in your HA profile. |
| `month_format` | `short` \| `long` \| `numeric` \| `2-digit` | `short` | How month names are displayed (`Jan` / `Januar` / `1` / `01`) |
| `labels` | map | — | Override individual texts, see [Localization](#localization) |
| `entities` | list | **required** | Columns to display |

### Entity options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `entity` | string | **required** | Entity ID |
| `id` | string | entity ID | Stable column ID. Helpful when another derived column needs to reference this column in a formula. Use letters, numbers, `_`, `.`, `:`, or `-`, and start with a letter or `_`. |
| `name` | string | entity ID | Column header label |
| `unit` | string | `''` | Unit shown in header |
| `decimals` | number | `1` | Decimal places |
| `yoy` | `false` \| `true` \| `'percent'` \| `'raw'` \| `'both'` | `false` | Year-over-year change vs the same month last year. `true` is an alias for `'percent'`. |
| `mom` | `false` \| `true` \| `'percent'` \| `'raw'` \| `'both'` | `false` | Month-over-month change vs the previous month. `true` is an alias for `'percent'`. |
| `invert_delta` | boolean | `false` | Invert change colors — decreases become green, increases red. Useful for consumption sensors where less is better. |
| `hidden` | boolean | `false` | Hide the column from the table and export. It can still be used in derived formulas. |

### Derived column options

Use `type: derived` to define a calculated column from other columns.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `type` | string | **required** | Must be `derived` |
| `id` | string | generated | Stable column ID for other derived columns. Use letters, numbers, `_`, `.`, `:`, or `-`, and start with a letter or `_` if you want to reference it in a formula. |
| `name` | string | generated | Column header label |
| `formula` | string | **required** | Safe math expression using column IDs or entity IDs |
| `missing` | `zero` \| `strict` | card setting | Override the card's policy for missing sensor inputs in this formula. |
| `unit` | string | `''` | Unit shown in header |
| `decimals` | number | `1` | Decimal places |
| `yoy` | `false` \| `true` \| `'percent'` \| `'raw'` \| `'both'` | `false` | Year-over-year change for the derived values |
| `mom` | `false` \| `true` \| `'percent'` \| `'raw'` \| `'both'` | `false` | Month-over-month change for the derived values |
| `invert_delta` | boolean | `false` | Invert change colors |
| `hidden` | boolean | `false` | Hide the column; it can still be referenced by other derived columns |

Derived columns can appear anywhere in the list. Circular references are rejected.

Supported formula syntax:

```text
+  -  *  /
(...)
column_id / entity_id references
unary + and unary -
abs(x)
min(a, b, ...)
max(a, b, ...)
```

### Missing data in formulas

By default, formulas use zero for a sensor that has no reading in a month.
For example, `total - appliance` returns `100` when `total` is `100` and
`appliance` has no data. The appliance's own cell still shows `—`.
This changes the behavior in v0.3.0 and earlier, where the formula also showed `—`.

Set `missing: strict` on the card to keep the previous behavior for every formula:

```yaml
type: custom:statistics-table-card
missing: strict
entities:
  - entity: sensor.total_energy
    id: total
  - entity: sensor.appliance_energy
    id: appliance
  - type: derived
    name: Untracked
    formula: total - appliance
```

You can also set `missing: strict` or `missing: zero` on an individual derived
column to override the card setting.

- Months with no recorded sensor values stay blank, including future months.
  A recorded zero counts as data, and `hide_empty` can hide entirely empty months.
- Division by zero stays unavailable. An unavailable derived result also stays
  unavailable when another formula references it, even with `missing: zero`.
- Both modes apply to previous-year values and annual totals. Totals still use
  aggregate source totals, rather than summing monthly formula results. Strict
  mode checks those aggregate inputs; it does not require complete monthly coverage.

### Change display modes (applies to both `yoy` and `mom`)

| Value | Shows |
|-------|-------|
| `percent` / `true` | `▲ +15.2%` |
| `raw` | `▲ +132.1` (uses `decimals`) |
| `both` | `▲ +132.1 (+15.2%)` |

Both `yoy` and `mom` can be set on the same entity and will stack as separate sub-lines.

### Localization

Month names are generated with the browser's `Intl` API, so every language is supported automatically.
Built-in translations for the remaining texts exist for `en`, `de`, `fr`, `it`, `es` and `nl`; other
languages fall back to English. The language follows your HA profile unless `language` is set.

Numbers in the table use the **Number format** from your HA profile (e.g. `1.234,5` in German).
If `language` is set on the card, numbers are formatted for that language instead.
TSV/CSV exports always use plain numbers with a dot as decimal separator (`1234.5`), so other tools can read them reliably.

Any text can be overridden with `labels`:

```yaml
type: custom:statistics-table-card
language: de
month_format: long
labels:
  total: Gesamt
  month: Zeitraum
  # optional: your own 12 month names
  months: [Jan, Feb, Mär, Apr, Mai, Jun, Jul, Aug, Sep, Okt, Nov, Dez]
```

Available label keys: `month`, `total`, `loading`, `fetch_error`, `export`, `copy_tsv`, `copied`, `download_csv`, `months`.

## Notes

- Uses `recorder/statistics_during_period` with `period: month` and `type: change` (delta per month)
- Months with no recorded data show `—`
- Division returns `—` when the denominator is zero, or when it is missing in strict mode
- Formula-based totals are calculated from the totals of the referenced columns, not by summing the monthly formula results
- Derived columns can reference any column by `id` or by base `entity` ID
- Circular references between derived columns are rejected
- Future years are not navigable
- Copy to clipboard uses `execCommand` fallback on non-HTTPS origins

## Development checks

Run `node tests/card.test.cjs` for the regression checks (no dependencies needed).
For browser checks, serve the repository with `python3 -m http.server 8765` and open
`http://localhost:8765/tests/browser.html`. The page checks hidden columns, formulas,
monthly and annual formatting, and literal custom labels. Use the scenario selector
to inspect the card and test its export menu.

Open `http://localhost:8765/tests/visual.html` for a wide table with light/dark
theme and width controls. Scroll sideways and use **Check frozen column** to
verify the month column, row backgrounds, and left edge at both widths.
