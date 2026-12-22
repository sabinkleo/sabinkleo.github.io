# I9TMG #13801: synthetic material accounting

`accountMaterial(events)` is an offline, in-memory check of a fictional event
stream. Units are dimensionless non-negative integers. A lot is measured once
and its reusable pool can be reserved once, in full. This is not an optimizer,
a physical measurement, or an integration with manufacturing equipment.

- `measure`: eventId, lotId, type, input, useful, reusable, loss.
- `reserve`: eventId, lotId, type; reserves the already measured reusable pool.
- An exact event replay is a no-op. Reusing the ID with different contents
  or asking to reserve the same pool with a different event ID rejects the stream.
- Input must equal useful + reusable + known loss + unmeasured. Unmeasured
  is the residual and is never reported as loss. Reservation affects
  only availability, not physical categories.
- Example: 100 synthetic units = 55 useful + 30 reusable + 15 known loss;
  reserving the 30 leaves zero reusable units available without changing the total.

Run from the checkout root:

```sh
node --check tools/senai/i9tmg-ledger.mjs
node --test tests/senai-i9tmg-ledger.test.mjs
```
