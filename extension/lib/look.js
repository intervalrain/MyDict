import { getSetting, putSetting } from './db.js';
import { lookOf } from './styles.js';

/** Show the page in the stored style and scheme, and return them. */
export async function applyLook() {
  const look = lookOf(await getSetting('look'));
  localStorage.setItem('look', JSON.stringify(look));
  document.documentElement.dataset.scheme = look.scheme;
  document.documentElement.dataset.style = look.style;
  const link = document.getElementById('style');
  const href = `styles/${look.style}/style.css`;
  if (link.getAttribute('href') !== href) link.href = href;
  return look;
}

export async function changeLook(change) {
  await putSetting('look', { ...lookOf(await getSetting('look')), ...change });
  return applyLook();
}
