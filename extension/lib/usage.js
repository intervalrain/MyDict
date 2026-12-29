/**
 * The common patterns of a word, such as "tend to 原V", each with its meaning. An inflected form has
 * those of its base form, unless it has its own, like "used to". `load()` returns the bundled patterns.
 */
export async function wordUsage({ word, lemma }, load) {
  const all = await load();
  const key = [word, lemma].map((w) => w?.toLowerCase()).find((w) => w && Object.hasOwn(all, w));
  return key ? all[key].map(([pattern, meaning]) => ({ pattern, meaning })) : [];
}
