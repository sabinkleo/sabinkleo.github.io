// Adapted from neutral-Stage/remotion-captioneer src/types.ts at e86e7381cc186eafe30101f3af50cc077d296d92 (MIT).
// Deliberately preserves verified cue intervals, without inventing word timestamps.
export function flattenCaptionSegments(data) {
  return data.segments.flatMap(seg => seg.words.map(w => ({text:w.word,startMs:w.startMs,endMs:w.endMs,timestampMs:Math.round((w.startMs+w.endMs)/2),confidence:w.confidence ?? null})));
}
export function activeCue(cues, time) {
  return cues.find(cue => cue.start <= time && time < cue.end);
}
// Adapted from ahgsql/remotion-subtitles FadeCaption.js at d8ad50fd5bc94b5ec3e5388a2b535fa85553fd43 (MIT).
// Keep the cue readable throughout its existing time window; limit the fade to 2 frames.
export function cueOpacity(cue, time, fps = 30) {
  // O ! inverte o teste de cue. Se o valor for falso, vazio ou ausente, o return encerra a função.
  if (!cue) return 0;
  const edge = Math.min(2/fps, (cue.end-cue.start)/2);
  if (edge <= 0) return 1;
  return .8 + .2 * Math.max(0, Math.min(1, (time-cue.start)/edge, (cue.end-time)/edge));
}
