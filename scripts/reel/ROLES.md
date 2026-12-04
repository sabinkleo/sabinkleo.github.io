# Review roles

Source & Rights reads the versioned job and pinned approved record. It checks claim, privacy and rights approval before writing rights.json. The source editor records the verified excerpt, source date, narration identity and clearance for each visual.

Motion Editor consumes rights.json, the approved audio and its timed SRT. It checks their fingerprints before writing motion.json and rendering. For spoken jobs transcribe the final master before invoking the renderer. For silent fixtures the SRT describes the illustrated action.

Release QA runs in a separate Python process. Adapted from FootprintAI QA Verify and Superpowers verification-before-completion. Identify the acceptance criterion, run its complete check against the export, read its exit status, and record the result. Fail the bundle on a mismatch. A successful full decode, format check, caption match and digest produce qa.json. Inspect each scene at phone size and compare downloaded bytes to that digest for delivery. No release or tagging permissions are needed.

For motion QA consult the pinned [rubric](upstream/frankxai/skills/web-motion-auditor/references/motion-quality-rubric.md). Record only observed scores. Use the [official caption reference](upstream/remotion-agent-plugin/remotion-captions/REFERENCE.md) when working with word-level data; do not infer word timings from SRT cues. Preserve the existing source approval and full-decode gates.
