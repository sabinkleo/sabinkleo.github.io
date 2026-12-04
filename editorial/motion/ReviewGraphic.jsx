// Adapted from video-shotcraft's BeatStepListThemeCycle (Apache-2.0).
// One six-frame clock drives the focus band, row position and color change.
import React from 'react';
import {useCurrentFrame} from 'remotion';

export function ReviewGraphic({labels, beatFrames}) {
  const frame = useCurrentFrame();
  const beat = Math.min(Math.floor(frame / beatFrames), labels.length - 1);
  const previous = Math.max(0, beat - 1);
  const t = Math.min(1, (frame - beat * beatFrames) / 6);
  const snap = 1 - Math.pow(1 - t, 3.2);
  const position = previous + (beat - previous) * snap;
  return <div className="review-list">
    <div className="focus-band" />
    <div style={{transform: `translateY(${116 - position * 116}px)`}}>
      {labels.map((label, index) => <div key={label} className="review-row" style={{
        opacity: Math.max(.28, 1 - Math.abs(index - position) * .55),
        transform: `translateX(${12 * (1 - Math.min(1, Math.abs(index - position)))}px)`
      }}>{label}</div>)}
    </div>
  </div>;
}
