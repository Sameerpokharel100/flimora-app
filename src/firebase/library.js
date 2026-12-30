import {
  doc,
  onSnapshot,
  setDoc,
  arrayUnion,
  arrayRemove,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './client';

export const EMPTY_LIBRARY = {
  watchlist: [],
  favorites: [],
  watched: [],
  presets: [],
};

export function titleKey(item) {
  return `${item.media_type}:${item.tmdb_id}`;
}

export function subscribeUserLibrary(user, onData, onError) {
  if (!db || !user?.uid) {
    onData(EMPTY_LIBRARY);
    return () => {};
  }

  const ref = doc(db, 'users', user.uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(EMPTY_LIBRARY);
        // Ensure the user's profile doc exists once authenticated.
        setDoc(
          ref,
          {
            email: user.email || '',
            displayName: user.displayName || '',
            watchlist: [],
            favorites: [],
            watched: [],
            presets: [],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ).catch((err) => onError?.(err));
        return;
      }
      const data = snap.data() || {};
      if (user.displayName && !data.displayName) {
        setDoc(ref, { displayName: user.displayName, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {});
      }
      onData({
        watchlist: Array.isArray(data.watchlist) ? data.watchlist : [],
        favorites: Array.isArray(data.favorites) ? data.favorites : [],
        watched: Array.isArray(data.watched) ? data.watched : [],
        presets: Array.isArray(data.presets) ? data.presets : [],
      });
    },
    (err) => {
      onError?.(err);
    }
  );
}

export async function toggleUserList(user, listName, key, currentlyPresent) {
  if (!db || !user?.uid) {
    throw new Error('Sign in with Firebase configured to sync your library.');
  }
  const allowed = ['watchlist', 'favorites', 'watched'];
  if (!allowed.includes(listName)) return;

  const ref = doc(db, 'users', user.uid);
  await setDoc(
    ref,
    {
      [listName]: currentlyPresent ? arrayRemove(key) : arrayUnion(key),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function savePreset(user, currentPresets, name, filters) {
  if (!db || !user?.uid) {
    throw new Error('Cloud Firestore is not available.');
  }
  const cleanName = name.trim().slice(0, 40);
  if (!cleanName) throw new Error('Enter a preset name.');

  const preset = {
    id: `preset_${Date.now()}`,
    name: cleanName,
    filters,
    createdAt: new Date().toISOString(),
  };
  const next = [preset, ...currentPresets.filter((p) => p.name.toLowerCase() !== cleanName.toLowerCase())].slice(0, 12);
  await setDoc(
    doc(db, 'users', user.uid),
    { presets: next, updatedAt: serverTimestamp() },
    { merge: true }
  );
  return preset;
}

export async function deletePreset(user, currentPresets, presetId) {
  if (!db || !user?.uid) {
    throw new Error('Cloud Firestore is not available.');
  }
  const next = currentPresets.filter((p) => p.id !== presetId);
  await setDoc(
    doc(db, 'users', user.uid),
    { presets: next, updatedAt: serverTimestamp() },
    { merge: true }
  );
}
