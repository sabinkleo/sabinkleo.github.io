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
