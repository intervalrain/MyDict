export const el = (tag, className, ...children) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter(Boolean));
  return node;
};
/** Mark text of another language, so that its characters get the right shapes: Japanese and Chinese share codes. */
export const inLang = (lang, node) => Object.assign(node, { lang });
export const button = (label, onclick, className = '') => Object.assign(el('button', className, label), { onclick });

/** The same speaker as on the card, which cannot import modules. */
const SPEAKER = ['M11 5 6.5 9H3v6h3.5L11 19z', 'M15 9a4.2 4.2 0 0 1 0 6', 'M18 6a8.5 8.5 0 0 1 0 12'];

export function speakButton(onclick) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.append(...SPEAKER.map((d) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    return path;
  }));
  const node = button('發音', onclick, 'speak');
  node.prepend(svg);
  return node;
}

/** The common patterns of a word with their meanings, or false when it has none. */
export const usageList = (usage, lang) => usage.length > 0 && el('ul', 'usage', ...usage.map(({ pattern, meaning }) =>
  el('li', '', inLang(lang, el('strong', '', pattern)), el('span', 'muted', meaning))));
