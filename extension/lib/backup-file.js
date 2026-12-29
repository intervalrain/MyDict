import { allWords, getSetting, mergeWords, putSetting } from './db.js';
import { BACKED_UP, FILE_NAME, makeBackup, mergeEntry, mergeGrammar, readBackup } from './backup.js';

/**
 * The backup file in the folder that the user chose. The settings keep `backup`, the folder, and
 * `backupState`: the time `at` of the last backup and why it is `paused`, if it is.
 */
const state = (change) => getSetting('backupState').then((old) => putSetting('backupState', { ...old, ...change }));

export async function backupText() {
  const [entries, ...values] = await Promise.all([allWords(), ...BACKED_UP.map((key) => getSetting(key))]);
  return makeBackup(entries, Object.fromEntries(BACKED_UP.map((key, i) => [key, values[i]])), Date.now());
}

/** Write the file now. Never throws: saving and reviewing go on without a backup. */
export function backUp() {
  // The library page and the background may both write. The lock keeps them in order.
  return navigator.locks.request('backup', async () => {
    const folder = await getSetting('backup');
    if (!folder) return;
    try {
      if (await folder.queryPermission({ mode: 'readwrite' }) !== 'granted') return await state({ paused: 'permission' });
      const file = await folder.getFileHandle(FILE_NAME, { create: true });
      // The old file stays until the new one is complete.
      const out = await file.createWritable();
      await out.write(await backupText());
      await out.close();
      await state({ at: Date.now(), paused: null });
    } catch (error) {
      console.warn(error);
      await state({ paused: error.name === 'NotAllowedError' ? 'permission' : 'error' });
    }
  });
}

/** The text of the backup that is already in a folder, or null. */
export async function existingBackup(folder) {
  try {
    return await (await (await folder.getFileHandle(FILE_NAME)).getFile()).text();
  } catch (error) {
    if (error.name === 'NotFoundError') return null;
    throw error;
  }
}

export async function useFolder(folder) {
  await putSetting('backup', folder);
  await putSetting('backupState', { at: null, paused: null });
  if (folder) await backUp();
}

/** Add the words of a backup to the library. Returns how many words were `added` and `updated`. */
export async function restore(text) {
  const { entries, settings: { grammar, ...settings } } = readBackup(text);
  const counts = await mergeWords(entries, mergeEntry);
  if (grammar) await putSetting('grammar', mergeGrammar(await getSetting('grammar'), grammar));
  // Settings that were already chosen here stay.
  for (const [key, value] of Object.entries(settings)) {
    if (value !== undefined && (await getSetting(key)) === undefined) await putSetting(key, value);
  }
  await putSetting('retag', true); // the exam lists may have changed since the backup
  return counts;
}
