import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  Bytes, collection, deleteDoc, doc, documentId, getDoc, getDocsFromServer, getFirestore, limit, onSnapshot,
  orderBy, query, runTransaction, serverTimestamp, setDoc, updateDoc, where,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import { isUploadedPhoto, maxWeddingPhotos, photoIds } from './wedding-album.mjs?v=album-editor-fit';

const app = initializeApp({
  apiKey: 'AIzaSyAHh4iFLjm20zWN-8afv4c3IvRS3637-E0',
  authDomain: 'thiep-cuoi-thanh-thuy-duc-dung.firebaseapp.com',
  projectId: 'thiep-cuoi-thanh-thuy-duc-dung',
  appId: '1:1082961619399:web:23632763fda30c9eced1e2',
});
const db = getFirestore(app);
const albumRef = doc(db, 'site', 'album');
const libraryRef = doc(db, 'site', 'albumLibrary');
const thumbnailRef = (id) => doc(db, 'albumUploads', id);
const originalRef = (id) => doc(db, 'albumOriginals', id);
const fullRef = (id) => doc(db, 'albumUploadImages', id);

export async function loadAlbum() {
  const snapshot = await getDoc(albumRef);
  return snapshot.data();
}

export function watchAlbum(next, error) {
  return onSnapshot(albumRef, { includeMetadataChanges: true }, (snapshot) => {
    if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites) next(snapshot.data());
  }, error);
}

export function saveAlbum(selection) {
  return runTransaction(db, async (transaction) => {
    const ids = [selection.cover, ...selection.photos].filter(isUploadedPhoto);
    const photos = await Promise.all(ids.map((id) => transaction.get(thumbnailRef(id))));
    if (photos.some((photo) => !photo.exists())) throw new Error('album-photo-removed');
    transaction.set(albumRef, selection);
  });
}

function photoDataUrl(image) {
  return `data:image/webp;base64,${image.toBase64()}`;
}

export async function readUploadedPhoto(id, thumbnail = false) {
  const collectionName = thumbnail ? 'albumUploads' : 'albumUploadImages';
  const snapshot = await getDoc(doc(db, collectionName, id));
  return photoDataUrl(snapshot.get('image'));
}

async function uploadedPhotoSnapshot() {
  const photos = query(collection(db, 'albumUploads'), orderBy('created_at', 'desc'));
  return getDocsFromServer(photos);
}

export async function listUploadedPhotos() {
  const snapshot = await uploadedPhotoSnapshot();
  return snapshot.docs.map((entry) => ({ id: entry.id, thumb: photoDataUrl(entry.get('image')) }));
}

export async function readHiddenBuiltInPhotos() {
  const library = await getDoc(libraryRef);
  return library.get('hiddenBuiltInPhotos') || [];
}

export async function readOriginalPhoto(id) {
  const reference = doc(db, 'albumOriginals', id);
  const metadata = await getDoc(reference);
  if (!metadata.exists()) return readUploadedPhoto(id);
  const { chunks, type } = metadata.data();
  const parts = Array.from({ length: chunks }, (_, index) => index);
  const arrays = [];
  for (let start = 0; start < parts.length; start += 5) {
    const group = await Promise.all(parts.slice(start, start + 5).map(async (part) => {
      const snapshot = await getDoc(doc(reference, 'parts', String(part)));
      return snapshot.get('data').toUint8Array();
    }));
    arrays.push(...group);
  }
  return URL.createObjectURL(new Blob(arrays, { type }));
}

async function libraryTransaction(update) {
  return runTransaction(db, async (transaction) => {
    const [library, album] = await Promise.all([transaction.get(libraryRef), transaction.get(albumRef)]);
    const selected = album.data();
    const published = new Set(selected ? [selected.cover, ...selected.photos] : []);
    const state = library.data() || {
      ids: (await uploadedPhotoSnapshot()).docs.map(({ id }) => id).reverse(),
      cleanup: {},
    };
    return update(transaction, state, published);
  });
}

async function cleanOriginalParts(id) {
  while (true) {
    const removed = await runTransaction(db, async (transaction) => {
      const library = (await transaction.get(libraryRef)).data();
      const chunks = library?.cleanup?.[id];
      if (!chunks) return false;
      const start = Math.max(0, chunks - 5);
      for (let index = start; index < chunks; index += 1) {
        transaction.delete(doc(originalRef(id), 'parts', String(index)));
      }
      if (start) library.cleanup[id] = start;
      else delete library.cleanup[id];
      transaction.set(libraryRef, library);
      return true;
    });
    if (!removed) return;
  }
}

export async function finishAlbumCleanup() {
  const cleanup = (await getDoc(libraryRef)).data()?.cleanup || {};
  for (const id of Object.keys(cleanup)) await cleanOriginalParts(id);
}

async function queueIncompleteUpload(id, chunks) {
  await libraryTransaction((transaction, library) => {
    if (library.ids.includes(id) || library.cleanup[id] || library.ids.length > maxWeddingPhotos) return;
    library.cleanup[id] = chunks;
    transaction.set(libraryRef, library);
  });
}

async function queueRemoval(transaction, library, ids) {
  const originals = await Promise.all(ids.map((id) => transaction.get(originalRef(id))));
  for (const [index, id] of ids.entries()) {
    const chunks = originals[index].get('chunks');
    if (chunks) library.cleanup[id] = chunks;
    transaction.delete(originalRef(id));
    transaction.delete(thumbnailRef(id));
    transaction.delete(fullRef(id));
  }
}

function discardFromLibrary(library, ids) {
  library.ids = library.ids.filter((id) => !ids.includes(id));
}

function oldestUnusedPhotos(library, published, draftIds, needed) {
  return library.ids.filter((id) => !published.has(id) && !draftIds.has(id)).slice(0, Math.max(0, needed));
}

export async function trimAlbumLibrary(getDraftIds) {
  return libraryTransaction(async (transaction, library, published) => {
    const needed = library.ids.length - maxWeddingPhotos;
    const ids = oldestUnusedPhotos(library, published, getDraftIds(), needed);
    if (!ids.length) return ids;
    await queueRemoval(transaction, library, ids);
    discardFromLibrary(library, ids);
    transaction.set(libraryRef, library);
    return ids;
  });
}

export async function uploadAlbumPhoto({ id, thumb, full, original, type }, getDraftIds) {
  const removals = (library, published) => {
    const needed = library.ids.length + 1 - maxWeddingPhotos;
    if (needed <= 0) return [];
    const candidates = oldestUnusedPhotos(library, published, getDraftIds(), needed);
    if (candidates.length < needed) throw new Error('album-library-full');
    return candidates;
  };
  await cleanOriginalParts(id);
  const duplicate = await libraryTransaction((transaction, library, published) => {
    if (library.ids.includes(id)) return true;
    if (library.cleanup[id]) throw new Error('album-photo-cleaning');
    removals(library, published);
    return false;
  });
  if (duplicate) return { added: false, removed: [] };
  const chunkSize = 716800;
  const chunks = Math.ceil(original.length / chunkSize);
  const reference = originalRef(id);
  try {
    for (let start = 0; start < chunks; start += 5) {
      await runTransaction(db, async (transaction) => {
        const library = (await transaction.get(libraryRef)).data();
        if (library?.cleanup[id]) throw new Error('album-photo-cleaning');
        for (let index = start; index < Math.min(start + 5, chunks); index += 1) {
          const data = Bytes.fromUint8Array(original.subarray(index * chunkSize, (index + 1) * chunkSize));
          transaction.set(doc(reference, 'parts', String(index)), { data });
        }
      });
    }
    return await libraryTransaction(async (transaction, library, published) => {
      if (library.ids.includes(id)) return { added: false, removed: [] };
      if (library.cleanup[id]) throw new Error('album-photo-cleaning');
      const removed = removals(library, published);
      await queueRemoval(transaction, library, removed);
      discardFromLibrary(library, removed);
      library.ids.push(id);
      transaction.set(libraryRef, library);
      transaction.set(reference, { chunks, type });
      transaction.set(thumbnailRef(id), { image: Bytes.fromUint8Array(thumb), created_at: serverTimestamp() });
      transaction.set(fullRef(id), { image: Bytes.fromUint8Array(full) });
      return { added: true, removed };
    });
  } catch (error) {
    await queueIncompleteUpload(id, chunks).then(() => cleanOriginalParts(id)).catch(() => {});
    throw error;
  }
}

export async function deleteUploadedPhoto(id) {
  return libraryTransaction(async (transaction, library, published) => {
    if (published.has(id)) throw new Error('album-photo-in-use');
    if (!library.ids.includes(id)) return;
    await queueRemoval(transaction, library, [id]);
    discardFromLibrary(library, [id]);
    transaction.set(libraryRef, library);
  });
}

export function clearAlbumLibrary(draftIds, uploadedIds) {
  return libraryTransaction(async (transaction, library, published) => {
    const keep = new Set([...published, ...draftIds]);
    const hiddenBuiltInPhotos = photoIds.filter((id) => !keep.has(id));
    const eligible = uploadedIds.filter((id) => library.ids.includes(id) && !keep.has(id));
    // Keep each deletion transaction below Firestore's size and rules-access limits.
    const removed = eligible.slice(0, 5);
    await queueRemoval(transaction, library, removed);
    discardFromLibrary(library, removed);
    library.hiddenBuiltInPhotos = hiddenBuiltInPhotos;
    transaction.set(libraryRef, library);
    return { hiddenBuiltInPhotos, removed, more: eligible.length > removed.length };
  });
}

function records(snapshot) {
  return snapshot.docs.map((entry) => {
    const row = entry.data();
    return { ...row, id: entry.id, created_at: row.created_at?.toDate().toISOString() || null };
  });
}

export function newResponseId(table) {
  return doc(collection(db, table)).id;
}

export function saveResponse(table, id, row) {
  return setDoc(doc(db, table, id), { ...row, created_at: serverTimestamp() });
}

export function watchWishes(side, next, error) {
  const recent = query(collection(db, 'wishes'), where('side', Array.isArray(side) ? 'in' : '==', side),
    where('approved', '==', true), orderBy('created_at', 'desc'), limit(12));
  return onSnapshot(recent, { includeMetadataChanges: true }, (snapshot) =>
    next(records(snapshot), snapshot.metadata.fromCache), error);
}

export function watchPinnedWish(id, next, error) {
  const pinned = query(collection(db, 'wishes'), where(documentId(), '==', id),
    where('approved', '==', true));
  return onSnapshot(pinned, { includeMetadataChanges: true }, (snapshot) => {
    if (!snapshot.metadata.fromCache) next(records(snapshot)[0] || null);
  }, error);
}

export function watchResponses(table, next, error) {
  const responses = query(collection(db, table), orderBy('created_at', 'desc'));
  return onSnapshot(responses, { includeMetadataChanges: true }, (snapshot) => {
    if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites) next(records(snapshot));
  }, error);
}

export function watchEnvelopes(next, error) {
  return watchResponses('envelopes', next, error);
}

export function saveEnvelope(id, row, editing) {
  return editing ? updateDoc(doc(db, 'envelopes', id), row) : saveResponse('envelopes', id, row);
}

export function deleteResponse(table, id) {
  return deleteDoc(doc(db, table, id));
}

export function setWishApproved(id, approved) {
  return updateDoc(doc(db, 'wishes', id), { approved });
}

export async function adminAuth() {
  const sdk = await import('https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js');
  const auth = sdk.getAuth(app);
  await sdk.setPersistence(auth, sdk.browserSessionPersistence);
  return {
    onChange: (listener) => sdk.onAuthStateChanged(auth, listener),
    signIn: (email, password) => sdk.signInWithEmailAndPassword(auth, email, password),
    signOut: () => sdk.signOut(auth),
  };
}
