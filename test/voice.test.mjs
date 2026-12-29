import test from 'node:test';
import assert from 'node:assert/strict';
import { pickVoice } from '../extension/lib/voice.js';

const voice = (voiceName, lang = 'en-US', remote = false) => ({ voiceName, lang, remote });
const pick = (...voices) => pickVoice(voices)?.voiceName;

test('a Mac reads with Samantha, not with the joke voices listed first', () => {
  assert.equal(pick(voice('Albert'), voice('Bad News'), voice('Daniel', 'en-GB'), voice('Eddy (英文（美國）)'), voice('Samantha'), voice('Zarvox')), 'Samantha');
});

test('Windows reads with an American voice', () => {
  assert.equal(pick(voice('Microsoft Hazel - English (Great Britain)', 'en-GB'), voice('Microsoft David - English (United States)'), voice('Microsoft Zira - English (United States)')), 'Microsoft Zira - English (United States)');
});

test('a voice on the computer comes before one that sends the word away', () => {
  assert.equal(pick(voice('Google US English', 'en-US', true), voice('Daniel', 'en-GB')), 'Daniel');
  assert.equal(pick(voice('Google US English', 'en-US', true), voice('Albert')), 'Google US English');
});

test('without a usable voice, the browser decides', () => {
  assert.equal(pick(voice('Albert'), voice('Meijia', 'zh-TW'), { voiceName: 'No language' }), undefined);
});

test('a Korean word is read by a Korean voice, never by an English one', () => {
  const korean = (...voices) => pickVoice(voices, 'ko')?.voiceName;
  assert.equal(korean(voice('Samantha'), voice('Eddy (韓文（南韓）)', 'ko-KR'), voice('Google 한국의', 'ko-KR', true), voice('Yuna', 'ko-KR')), 'Yuna');
  assert.equal(korean(voice('Samantha')), undefined);
});
