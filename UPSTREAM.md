# Reel upstream sources

## Vincentwei1021/video-shotcraft

Source https://github.com/Vincentwei1021/video-shotcraft/tree/c358f0c84e17d731fd4b16a96b4389675c8dc4bd

Upstream paths: demos/rhythm/beat-step-list-theme-cycle/BeatStepListThemeCycle.tsx, references/shots/rhythm/beat-step-list-theme-cycle.md, references/music-beat-sync.md. License: Apache-2.0. Local paths: editorial/motion/ReviewGraphic.jsx and scripts/reel/upstream/video-shotcraft. Shared beat clock and snap easing replace independent slide fades. The upstream still rendered locally. Its 1,085-frame landscape product narrative would require replacing ten bespoke shots and their assets. The production portrait shell already supplies typography, safe margins and dynamic duration.

## haiiibin/vlog-pipeline

Source https://github.com/haiiibin/vlog-pipeline/tree/f37c46297122858ad10fb95b1ade8cd3a8b059ad

Upstream paths: src/probe.py, tests/test_probe.py, tests/conftest.py. License: MIT. Local paths: scripts/reel/probe.py and scripts/reel/upstream/vlog-pipeline. Extracted get_raw_metadata and preserved its test and synthetic fixture. Replaces duplicate probe assembly. The cut-list, UI, whisper.cpp executable and optional scene-analysis stage do not run on synthetic motion graphics.

## obra/superpowers

Source https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7

Upstream paths: skills/verification-before-completion/SKILL.md. License: MIT. Local paths: scripts/reel/upstream/superpowers and scripts/reel/ROLES.md. Independent full verification before a completion claim. Integrated as Release QA.

## FootprintAI/open-sdlc-skills

Source https://github.com/FootprintAI/open-sdlc-skills/tree/8cfff58600620f0960fba0a8b0b3f61cb345dc7d

Upstream paths: qa/verify.md, NOTICE. License: Apache-2.0. Local paths: scripts/reel/ROLES.md and scripts/reel/upstream/open-sdlc-skills. Adapted per-criterion checks and separate QA evidence. Removed tracker and release actions.

## Other components examined

- https://github.com/Breakthrough/PySceneDetect/tree/ef237135a10d0a9573094f218176ff5a792611b8 — ContentDetector detects cuts in footage. Authored frame cuts already have exact boundaries.
- https://github.com/SYSTRAN/faster-whisper/tree/6cb639e70786aea42b9233006ae60eaf07190bdb — CPU tiny.en compared on the actual narration before rendering. It heard “which promised as Google C.” Scribe preserved the approved wording.
- https://github.com/jianfch/stable-ts/tree/e312072cc024ae9fceb25b057d7d18524873a02b — Alignment accepts a reference transcript and model weights.
- https://github.com/m-bain/whisperX/tree/8d8e43bf3698dd1df4b011c0f1a8dd1d468ae365 — Separate language-specific alignment and torch pipeline.
- https://github.com/wshobson/agents/tree/e66c24f24d475dff3d34cc3042038b4003ced44e — Catalog roles add orchestration beyond the three file-producing stages.
- https://github.com/NVIDIA-AI-IOT/jetson-device-skills/tree/9e7a633475f78e7f667443274f57e22de055bae2 — Video recipe validates structure and records a failure before emitting a configuration. Applied its fail-closed validation pattern without device dependencies.

KLEIN LAB PR 40 supplied the test design for full decode, cover extraction and an Actions bundle. The implementation here uses public production code. No private fixture files were copied.

## Asset rights

Original diagrams and English text. No Shotcraft screenshots, brand files, music, samples or external footage are included. The existing installed Bricolage Grotesque variable font carries OFL 1.1. Remotion retains its own licensing terms. Generated narration stays in the private review bundle.


## Wave 2 (2026-12-04)

- [Captioneer](https://github.com/neutral-Stage/remotion-captioneer/tree/e86e7381cc186eafe30101f3af50cc077d296d92) MIT: adapted the pure conversion from src/types.ts in editorial/motion/caption-upstream.mjs. Do not install the full dependency tree: it pins Remotion 4.0.438 and React 18, whereas our renderer uses Remotion 4.0.546 and React 19. Word-level conversion is available but not wired to live transcription.
- [Remotion Subtitles](https://github.com/ahgsql/remotion-subtitles/tree/d8ad50fd5bc94b5ec3e5388a2b535fa85553fd43) MIT: adapted FadeCaption into the existing portrait cue renderer, with short bounded fades and no changes to cue timing. Both MIT licenses retained under scripts/reel/upstream.
- [FrankX](https://github.com/frankxai/awesome-motion-design-agent-skills/tree/eb9767e33e666d22c4c5f1b1c97ec25bd78fc1b6) CC0: copied web-motion-auditor and its rubric as offline review references, not automatically activated agent instructions.
- [Remotion agent-plugin](https://github.com/remotion-dev/agent-plugin/tree/f93f39472a6177e84c5194655a05eb55936757b8) MIT: imported the caption data reference (version 4.0.548) as a review reference; its linked supporting documents remain available upstream. No renderer upgrade.
- [Trafilatura](https://github.com/adbar/trafilatura/tree/27451080823c50c172ba55598b83e0514bdbd155) Apache-2.0: optional standalone source extraction helper. In an isolated Python environment install with `python -m pip install 'trafilatura @ git+https://github.com/adbar/trafilatura.git@27451080823c50c172ba55598b83e0514bdbd155'`, then `python -m scripts.reel.source_extract saved-source.html`. No automatic fetch, no approval of claims, no replacement of the existing rights gate. Dependency install and extraction runtime still need verification.
- [Locomotion](https://github.com/locomotion-pro/locomotion/tree/d42711f950c2c6776056df4d9c7c729d4490ba50): reference only; README invites template copying, but no root LICENSE or LICENSE.md was found. Obtain unambiguous commercial reuse terms before importing source. Prefer an independently licensed alternative.

Next candidates: [Onda](https://github.com/degueba/onda), [RemotionUI](https://github.com/riaz37/remotion-ui), [Opus Motion Library](https://github.com/GovinduSasanka/opus-motion-library), and [LottieFiles motion-design-skill](https://github.com/LottieFiles/motion-design-skill). Verify each component's license and render against the existing portrait fixture before adoption.

Production incident: Pages build/deployment and static routes passed in run 47414369251; /api/triage returned 200, /api/ai returned 404. Cloudflare deployment credentials were unavailable in the workflow. Do not weaken the live test or store credentials in source.
