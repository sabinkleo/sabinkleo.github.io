// Aqui React vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';

// Adapted from video-shotcraft's BeatStepListThemeCycle (Apache-2.0).
// A single six-frame clock snaps the active row and its highlight into place.
function beatPosition(frame, beatFrames, count) {
  const beat = Math.min(Math.floor(frame / beatFrames), count - 1);
  const previous = Math.max(0, beat - 1);
  const t = Math.min(1, (frame - beat * beatFrames) / 6);
  return previous + (beat - previous) * (1 - Math.pow(1 - t, 3.2));
}

const limit = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'};
const ink = '#30281f';
const orange = '#ff8042';
const mint = '#bddeac';
const cream = '#fff0d3';

function Parcel({x, y, scale = 1, tilt = 0}) {
  return <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${scale})`}>
    <g stroke={ink} strokeWidth="4" strokeLinejoin="round">
      <path fill="#ffc07c" d="M-110 -40 0 -95 110 -40 0 18Z"/>
      <path fill="#db7945" d="M-110 -40 0 18 0 127 -110 69Z"/>
      <path fill="#f39a57" d="M0 18 110 -40 110 69 0 127Z"/>
      <path fill={cream} d="m-61 -65 21 -11 109 57 -21 11Z"/>
      <path fill="#eec292" d="m48 -8 21 -11 0 40 -21 11Z"/>
    </g>
    <path fill={cream} d="m-86 9 45 23 0 30 -45 -23Z"/>
    {[0, 6, 12, 20, 26].map(offset => <path key={offset}
      d={`M${-80 + offset} ${17 + offset/2}v15`} stroke={ink} strokeWidth={offset%3 ? 3 : 2}/>)}
  </g>;
}

function Estimate({frame, position}) {
  const y = 188 + 5 * Math.sin(frame / 9);
  return <>
    <path d="M0 295 172 235 285 260 430 204 608 238 800 164" className="motion-guide"/>
    <ellipse cx={288 + 124*position} cy="371" rx="132" ry="23" fill="#8e542d" opacity=".16"/>
    <Parcel x={288 + 124*position} y={y} scale={1.23} tilt={-8 + 9*position}/>
    <g transform={`translate(${487 - 32*position} ${62 + 12*position}) rotate(6)`}>
      <rect width="224" height="112" rx="13" fill={mint} stroke={ink} strokeWidth="4"/>
      <text x="20" y="37" className="diagram-small">PRODUCT PAGE</text>
      <text x="18" y="88" className="diagram-number">2 days</text>
    </g>
    <g transform={`translate(65 ${333 - 22*position}) rotate(-4)`}>
      <rect width="229" height="116" rx="13" fill={orange} stroke={ink} strokeWidth="4"/>
      <text x="22" y="39" className="diagram-small">CHECKOUT</text>
      <text x="20" y="92" className="diagram-number">5 days</text>
    </g>
  </>;
}

function Destination({frame, duration}) {
  const progress = interpolate(frame, [0, duration*.8], [.03, 1], limit);
  const coords = [[132,318],[286,318],[286,190],[564,190],[564,130]];
  const legs = [0,154,282,560,620];
  const distance = 620*progress;
  const leg = Math.max(0, Math.min(3, legs.findIndex(length => length >= distance)-1));
  const amount = (distance - legs[leg])/(legs[leg+1]-legs[leg]);
  const x = coords[leg][0]+(coords[leg+1][0]-coords[leg][0])*amount;
  const y = coords[leg][1]+(coords[leg+1][1]-coords[leg][1])*amount;
  return <>
    <g stroke="#c9bc9d" strokeWidth="26">
      {[90,230,425,630,765].map(n => <path key={n} d={`M${n} -40l-55 580`}/>)}
      {[95,252,409].map(n => <path key={n} d={`M-30 ${n}l900 30`}/>)}
    </g>
    <path d="M132 318H286V190H564V130" fill="none" stroke={ink} strokeWidth="8" strokeDasharray="12 12"/>
    <path d="M132 318H286V190H564V130" fill="none" stroke="#377157" strokeWidth="13" strokeLinecap="round" pathLength="1" strokeDasharray={`${progress} 1`}/>
    <g transform="translate(564 126)">
      <path d="M0 0C-10-18-40-43-40-68a40 40 0 0 1 80 0C40-43 10-18 0 0Z" fill={orange} stroke={ink} strokeWidth="4"/>
      <circle cy="-68" r="12" fill={cream}/>
    </g>
    <Parcel x={x} y={y-32} scale={.47}/>
    <g transform="translate(437 332)" fill={ink}><rect width="262" height="62" rx="31" fill={mint} stroke={ink} strokeWidth="3"/>
      <text x="131" y="41" textAnchor="middle" className="diagram-label">Same ZIP code</text></g>
  </>;
}

function Precedence({frame, duration}) {
  const rise = interpolate(frame,[0, duration*.45],[0,1],limit);
  return <>
    <g transform="translate(86 279) rotate(3)">
      <rect width="604" height="100" rx="16" fill="#b5b29e" stroke={ink} strokeWidth="4"/>
      <text x="32" y="63" className="diagram-label">Site shipping markup</text>
    </g>
    <path d="M200 291v-82m-26 24 26-24 26 24" fill="none" stroke={mint} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round"/>
    <g transform={`translate(97 ${147 - 57*rise}) rotate(-3)`}>
      <rect x="7" y="9" width="604" height="127" rx="15" fill={ink}/>
      <rect width="604" height="127" rx="15" fill={mint} stroke={ink} strokeWidth="4"/>
      <text x="32" y="47" className="diagram-small">FIRST PRIORITY</text>
      <text x="30" y="96" className="diagram-label">Search Console settings</text>
    </g>
  </>;
}

function Fulfillment({frame, duration}) {
  const x = interpolate(frame, [0,duration*.8], [166,585], limit);
  const check = interpolate(frame,[duration*.57,duration*.82],[0,1],limit);
  return <>
    <rect x="32" y="294" width="736" height="69" rx="34" fill="#96714d" stroke={ink} strokeWidth="5"/>
    {[72,155,238,321,404,487,570,653,728].map(n => <g key={n} transform={`translate(${n} 329) rotate(${frame*6})`}>
      <circle r="20" fill="#d5ae7b" stroke={ink} strokeWidth="4"/><path d="M-11 0h22" stroke={ink} strokeWidth="4"/></g>)}
    <Parcel x={x} y={198} scale={.75}/>
    <g transform="translate(592 75)"><circle r="43" fill={mint} stroke={ink} strokeWidth="4"/>
      <path d="m-21 0 15 16 29-36" pathLength="1" strokeDasharray={`${check} 1`} fill="none" stroke={ink} strokeWidth="8" strokeLinecap="round"/></g>
  </>;
}

export function ReviewGraphic({scene}) {
  const frame = useCurrentFrame();
  const position = beatPosition(frame, scene.beat_frames, scene.labels.length);
  const duration = scene.end_frame - scene.start_frame;
  const shots = {estimate: Estimate, destination: Destination, precedence: Precedence, fulfillment: Fulfillment};
  const Shot = shots[scene.visual];
  if (Shot) return <svg className={`shipping-art shot-${scene.visual}`} viewBox="0 0 800 470" aria-label={scene.title.replace('\n',' ')}>
    <Shot {...{frame, duration, position}}/>
  </svg>;
  return <div className="review-list">
    <div className="focus-band"/>
    <div style={{transform:`translateY(${116 - position*116}px)`}}>
      {scene.labels.map((label,i) => <div key={label} className="review-row" style={{
        opacity: Math.max(.28,1 - Math.abs(i-position)*.55)}}>{label}</div>)}
    </div>
  </div>;
}
