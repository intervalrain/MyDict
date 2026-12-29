/**
 * Cut `text` at the longest known phrase of each position. Characters between phrases stay together.
 * Returns pairs of a part and whether it is a phrase.
 */
function split(text, { map, longest }) {
  const parts = [];
  let rest = 0; // where the characters that belong to no phrase start
  let i = 0;
  const flush = () => { if (rest < i) parts.push([text.slice(rest, i), false]); };
  while (i < text.length) {
    let size = Math.min(longest, text.length - i);
    while (size > 1 && !map.has(text.slice(i, i + size))) size -= 1;
    if (size > 1) {
      flush();
      parts.push([text.slice(i, i + size), true]);
      rest = i + size;
    }
    i += size;
  }
  flush();
  return parts;
}

function replace([part, isPhrase], { map }) {
  // An empty replacement means: character by character.
  return (isPhrase && map.get(part)) || Array.from(part, (c) => map.get(c) ?? c).join('');
}

/** Make a function that turns Simplified into Traditional Chinese, from the content of data/hant.json. */
export function converter(steps) {
  const [characters, taiwan] = steps.map((step) => {
    const map = new Map(Object.entries(step));
    return { map, longest: Math.max(...Array.from(map.keys(), (key) => key.length)) };
  });
  // The words of Taiwan are looked for inside each part, never across two of them.
  return (text) => split(text, characters)
    .map((part) => split(replace(part, characters), taiwan).map((p) => replace(p, taiwan)).join('')).join('');
}

export const needsHant = (online) => Boolean(online?.examples?.some((e) => e.script === 'Hans'));

/** Turn the Simplified translations of a web answer into Traditional ones. `load()` returns the converter. */
export async function withHant(online, load) {
  if (!needsHant(online)) return online;
  const toHant = await load();
  return { ...online, examples: online.examples.map((e) => (e.script === 'Hans' ? { ...e, zh: toHant(e.zh), script: 'Hant' } : e)) };
}
