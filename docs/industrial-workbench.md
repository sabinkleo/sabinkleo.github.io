# Industrial workbench handoff

Starting point: the published theme at `0683762`. The subsequent cloud task stopped before its redesign was pushed; this branch reconstructs the workbench rather than pretending to recover its uncommitted files.

## Prototype acceptance

| Track | Fixture and pass criterion | Boundary | Next evidence |
| --- | --- | --- | --- |
| Asset tracking | Three known asset IDs; one on the wrong shelf and one absent. The result must return exactly two discrepancies, with expected and actual locations. | Synthetic browser-only demo, not a live scan or ERP. The page links to the existing N1 workflow rather than adding a second inventory system. | Compare ten approved mock asset labels across two stock movements, then test an unknown tag and repeated scans. |
| Maintenance planning | Three assets: one overdue, one due in 5 days, one due in 18 days. The overdue, 7-day and 30-day windows return 1, 2 and 3 assets respectively. | A fixed-date planning demo, not predictive maintenance, live telemetry or work orders. | Test an authorized schedule with service intervals, duplicate records, available time and operator override. |
| Visual inspection (queued) | One labeled pass/fail fixture with three lighting conditions. | No proof of acceptable plant accuracy yet. | Measure missed defects and false rejects by lighting condition before trying more complex tooling. |

Start with the first two modes on `/` or `/pt/`. The hero supports keyboard, screen-reader status, system theme and a no-animation path. Scans run locally with no service keys. The SVG is a visual cue; the list reports the actual checks. Keep results and labels visible independent of color.

## SENAI processing rules

Keep the raw CSV, ranked workbook, company data and the generated ledger outside this public repository. Refresh dates from the source snapshot, and preserve the workbook distinction between individual assessment and rule-based screening. A prototype shows a workflow with synthetic data; it does not mark the corresponding demand solved or validate supplier interest. Do not contact any organization without separate authorization.

Retain the same ID when picking up a row. Update its stage from queued to fixture-tested only after checking the intended inputs, rejected inputs, expected output, and adverse case. Keep customer data, deadlines and physical acceptance in the private ledger. A potential solution begins with a measurable baseline, not necessarily an AI model.

Local Chromium evidence: 360 px PT dark and 1440 px EN light keyboard/tap smoke; 820 px light and 150% body zoom also checked for horizontal overflow. This is browser emulation, not a test on factory hardware.
