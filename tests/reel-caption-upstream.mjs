// Aqui assert vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import assert from 'node:assert/strict';
import {flattenCaptionSegments,activeCue,cueOpacity} from '../editorial/motion/caption-upstream.mjs';
const cue={start:1,end:2,text:'Example'};
assert.equal(activeCue([cue],1),cue);
assert.equal(activeCue([cue],2),undefined);
assert.equal(cueOpacity(cue,1.5),1);
assert.ok(cueOpacity(cue,1)>=.8);
assert.equal(cueOpacity(undefined,0),0);
assert.deepEqual(flattenCaptionSegments({segments:[{words:[{word:' test',startMs:100,endMs:300,confidence:.9}]}]}),[{text:' test',startMs:100,endMs:300,timestampMs:200,confidence:.9}]);
console.log('Caption adapter checks passed');
