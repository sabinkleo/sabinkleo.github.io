# SENAI synthetic vehicle-location evidence

Run `node --test tests/senai-bosch-observations.test.mjs`.

Pass observations for one synthetic vehicle and an explicit reference clock and
expiry threshold expressed in milliseconds. Only `CURRENT` may show its
`confirmedSlot`. For `STALE`, show “sem confirmação” and the last location with
its age; at expiry exactly, the slot is stale. For `CONFLICT`, show “sem
confirmação” and separate conflicting candidate slots. For `UNOBSERVED`, there
is no location to display. Tied duplicate reports of the same slot agree rather
than conflict. A newer unambiguous observation supersedes prior observations.

This proves only deterministic behavior for the supplied data. It does not
measure coverage, clock quality, latency or tracking accuracy and does not set
a real deployment threshold.
