// Clear American voices of macOS and Windows, best first.
const PREFERRED = ['Samantha', 'Ava', 'Allison', 'Zoe', 'Alex', 'Microsoft Aria', 'Microsoft Jenny', 'Microsoft Zira', 'Microsoft David'];

// macOS lists these joke and robot voices as ordinary English ones, "Albert" first.
const NOVELTY = /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Fred|Good News|Jester|Junior|Kathy|Organ|Ralph|Superstar|Trinoids|Whisper|Wobble|Zarvox|Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/;

/** The clearest voice for reading an English word, or undefined to leave it to the browser. */
export function pickVoice(voices) {
  const english = voices.filter((v) => /^en\b/i.test(v.lang ?? '') && !NOVELTY.test(v.voiceName));
  const american = english.filter((v) => /^en[-_]US$/i.test(v.lang));
  // Remote voices send the word to another service, so they come last.
  const local = (list) => list.find((v) => !v.remote);
  return PREFERRED.map((name) => local(american.filter((v) => v.voiceName.startsWith(name)))).find(Boolean)
    ?? local(american) ?? local(english) ?? american[0] ?? english[0];
}
