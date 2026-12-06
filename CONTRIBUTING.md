# Contributing

Run `node tests/card.test.cjs` for the regression checks (no dependencies needed).
For browser checks, serve the repository with `python3 -m http.server 8765` and open
`http://localhost:8765/tests/browser.html`. The page checks hidden columns, formulas,
monthly and annual formatting, and literal custom labels. Use the scenario selector
to inspect the card and test its export menu.

Open `http://localhost:8765/tests/visual.html` for a wide table with light/dark
theme and width controls. Scroll sideways and use **Check frozen column** to
verify the month column, row backgrounds, and left edge at both widths.
