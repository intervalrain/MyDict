/** When the card may open on a web page. */

export const TRIGGERS = [
  { id: '', label: '雙擊單字' },
  { id: 'alt', label: '按住 Alt（Mac 為 Option）再雙擊' },
];

/** The name of a site in the list of sites that are off: its host, without "www." */
export const siteOf = (host) => host.toLowerCase().replace(/^www\./, '');

/** `alt` says whether Alt was held, `site` is the site of the tab. */
export const mayOpen = ({ trigger, offSites }, { alt, site }) =>
  (trigger !== 'alt' || alt === true) && !(offSites ?? []).includes(siteOf(site));

/** The list after turning a site off or on. */
export function switchSite(offSites, site, off) {
  const others = (offSites ?? []).filter((s) => s !== siteOf(site));
  return off ? [...others, siteOf(site)].sort() : others;
}
