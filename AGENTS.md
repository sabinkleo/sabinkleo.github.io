# Vértice Labs

Use an isolated branch. Inspect open PRs before changing a shared module. The Pages site serves static files. Keep the crypto simulator, its schedule, OPSEC Lab, CNAME, infrastructure settings and the sales terms in `ops/REVENUE_OS_PILOT.md` outside editorial changes.

## Interface design

- Read `DESIGN.md` before changing site UI. Keep tokens synchronized with the documented white and lavender appearances.
- Use project-local skills under `.agents/skills/` when relevant. Read the chosen skill before applying it; do not execute bundled scripts unless the task requires them.
- Keep route families on the shared semantic palette. Specialized chart series and operational status colors may stay distinct when they retain labels and accessible contrast.

## Editorial handoffs

| Role | Input | Decision and output |
| --- | --- | --- |
| Radar | Existing 08:00 São Paulo radar JSON, configured US/BR public feeds | Store the source URL, event or source date and title in the review queue. Deduplicate before proposing coverage. |
| Verifier | Candidate and original evidence | Check publication versus event/effective date, anchor, independence, applicability in Brazil, rights and privacy. Record verification. Bring health, law, tax and other high-risk coverage to an accountable human specialist. |
| Analyst | Verified record, scoring rubric and actual operational evidence | Identify the affected sector, give three executable actions, mark commercial hypotheses, and select an existing tool. Record what would disprove the hypothesis. |
| Editor | Verified claim, limitations and analysis | Write the Portuguese article, accessible copy and editorial history. Record approval with the scope and reviewer. Preserve original publication dates when correcting coverage. |
| Creative | Approved version of the record | Render original six-card carousel, three Stories, spoken Reel, subtitles and channel copy. Check legibility, timing and source attribution. |
| QA / Growth | Staged static site, media package, aggregate evidence | Test and review the outputs. Open the content PR. Record only measurable outcomes and cash received. Keep client records outside this public repository. |

A single operator can perform several roles. For authorized repository work, agents may merge and publish after the automated checks below pass on the current revision. No separate maintainer sign-off is required for a technical merge, deployment, or recovery of the simulator. Tracking, social posting, account creation and sending messages require separate authorization. Never commit private analytics exports or machine credentials. See [editorial operations](editorial/README.md).

## Agent handoffs and integration

- Give each agent one repository, PR, file area and deliverable. State whether the work is read-only or may edit. Do not assign simultaneous edits to the same files.
- Handoffs must include the base and head SHAs, changed paths, relevant check-run URLs and the exact blocker or recommendation. A commit status list alone is not a complete CI report; inspect Actions check runs and failed-job logs.
- Integrate stacked PRs in dependency order. Preserve the newest `main` behavior when an older PR is superseded; carry forward only changes that still add value.
- Resolve conflicts on an isolated branch. Keep production `main` untouched until static checks, build, route checks and browser checks pass. If a browser cannot launch because the runtime lacks its binary, report that as an environment limitation and use CI for the browser result.
- Before merging, refresh the PR head SHA and check results. Use an expected-head check so a moving branch cannot be merged accidentally. Merge and publish in sequence; wait for the final Pages workflow and production route checks before reporting completion.

## GitHub workflow

- Confirm the repository from its `CNAME`, README and Pages configuration before changing anything.
- For each open PR, record draft state, base branch, dependencies, mergeability, changed files, reviews and current check-run conclusions. Do not interpret a draft or a failed check as ready just because another PR in the stack passed.
- Keep `site-qa.yml` as the no-deploy pull-request gate. Keep production publishing on `main`; verify its build, deploy and production-browser jobs after a merge.
- Prefer one integration PR when several stale or stacked branches need the same conflict resolution. Close superseded PRs only after confirming their useful changes are already represented in the integrated result.
