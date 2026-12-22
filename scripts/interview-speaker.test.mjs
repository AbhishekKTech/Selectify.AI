import test from "node:test";
import assert from "node:assert/strict";
import { createInterviewSpeaker } from "../src/lib/interview-turn.ts";

globalThis.SpeechSynthesisUtterance = class {
  constructor(text) { this.text = text; }
};

function setup(voices = []) {
  const lines = [], results = [];
  const speaker = createInterviewSpeaker({
    getVoices: () => voices,
    speak(line) { lines.push(line); },
    cancel() {},
  });
  const play = () => speaker.play("Introduce yourself", ok => results.push(ok));
  return { lines, results, play, speaker };
}

test("empty mobile voice list still speaks synchronously and waits for end", () => {
  const { play, lines, results } = setup();
  play();
  assert.equal(lines[0].lang, "en-US");
  assert.equal(lines[0].voice, undefined);
  lines[0].onstart();
  assert.deepEqual(results, []);
  lines[0].onend();
  assert.deepEqual(results, [true]);
});

test("failed start allows a manual retry with a late voice and ignores stale events", () => {
  const voices = [];
  const { play, lines, results } = setup(voices);
  play();
  const staleEnd = lines[0].onend;
  lines[0].onerror();
  assert.equal(lines.length, 1);
  voices.push({lang:"en_IN", localService:true});
  play();
  staleEnd();
  assert.equal(lines[1].lang, "en-IN");
  assert.deepEqual(results, [false]);
  lines[1].onend();
  assert.deepEqual(results, [false,true]);
});

test("silent engine times out, retry uses default, ending cancels outstanding speech", t => {
  t.mock.timers.enable({apis:["setTimeout"]});
  const { play, lines, results, speaker } = setup([{lang:"en-IN",localService:true}]);
  play();
  t.mock.timers.tick(8000);
  assert.deepEqual(results, [false]);
  play();
  assert.equal(lines[1].voice, undefined);
  speaker.stop();
  t.mock.timers.tick(60000);
  assert.deepEqual(results, [false]);
});
