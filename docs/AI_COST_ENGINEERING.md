# AI Cost Engineering & Infrastructure Sovereignty

Positioning: Vértice Labs helps teams control the cost of successful AI work and preserve operational choices when model prices, quotas or availability change.

PT-BR: A Vértice Labs ajuda equipes a controlar o custo do trabalho concluído com IA e manter alternativas operacionais quando preços, limites ou disponibilidade dos modelos mudam.

## Commercial scope

Target buyers: small and mid-sized teams with recurring AI workloads, growing inference bills, repeated failures or dependence on a single provider. This is a hypothesis to validate, not a claim of market share.

| Phase | Deliverable | Acceptance evidence |
| --- | --- | --- |
| Baseline | Workload inventory, usage and cost map, quality requirements | Representative tasks, input/output token counts, retries, latency and current monthly spend |
| Optimization | Model-routing, caching and deterministic fallback proposal | Same representative tasks compared on quality, success rate, latency and total cost |
| Resilience | Provider outage/rate-limit scenario and migration plan | Documented recovery test, failure paths and rollback plan |
| Sovereignty | Hosted API vs open-weight hosted vs self-managed comparison | TCO scenarios including hardware amortization, utilization, energy, hosting, maintenance and staffing |

## Decision rules

- Prefer deterministic execution where it satisfies the requirements.
- Select the least costly model that passes task-specific quality and latency thresholds.
- Use frontier inference selectively for complex or high-impact decisions; preserve human review where needed.
- Cache only when policy, data scope, freshness and isolation permit it. Do not send credentials or customer records to unapproved providers.
- Treat free tiers as optional capacity, not as a production SLA.
- Compare infrastructure ownership against hosted alternatives; no universal savings claim.

## Measurement

Cost per successful task = total attributable workload cost / number of accepted tasks. Include retries, fallback calls, tool calls, hosting and operations; report failed tasks and acceptance criteria alongside this metric.

Report p50/p95 latency, acceptance rate, provider failure rate, fallback success rate, cache hit rate and cost per accepted task before and after. A cheaper route fails if it misses the agreed quality or reliability threshold. Stop or roll back if it worsens those thresholds. Savings require real baseline and comparison data; no invented customer results.

## Acquisition and validation

Use the existing AI operations diagnostic (/en/ai-ops/) and cost scenario teardown (/en/teardown/) as entry points. The Portuguese home labels these English tools explicitly. Do not alter existing sales terms or imply that diagnostic estimates are audited savings. Obtain approval before outreach, collection of private logs, or deployment to client infrastructure.

Test the positioning with prospective customers: ask for a representative workflow, identify the current cost or reliability bottleneck, and measure the outcome of a limited trial before proposing a broader implementation. Disconfirm the hypothesis if customers do not experience meaningful cost/reliability pain or cannot justify a change after measurement.

## Integration

Both homes expose the offer through the shared Home.astro; the English technical tracks page contains the detailed positioning. Preserve the existing inspection demo and the visual system. PR #97 independently rewrites Home.astro: when integrating its new layout, explicitly carry forward the bilingual offer, metadata and diagnostic links rather than overwriting them. No CRM, Worker, sales terms, or infrastructure changes are part of this editorial milestone.
