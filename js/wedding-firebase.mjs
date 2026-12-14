import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  Bytes, collection, deleteDoc, doc, getDoc, getDocsFromServer, getFirestore, limit, onSnapshot,
  orderBy, query, serverTimestamp, setDoc, updateDoc, where, writeBatch,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const app = initializeApp({
  apiKey: 'AIzaSyAHh4iFLjm20zWN-8afv4c3IvRS3637-E0',
  authDomain: 'thiep-cuoi-thanh-thuy-duc-dung.firebaseapp.com',
  projectId: 'thiep-cuoi-thanh-thuy-duc-dung',
  appId: '1:1082961619399:web:23632763fda30c9eced1e2',
});
const db = getFirestore(app);

export async function loadAlbum() {
  const snapshot = await getDoc(doc(db, 'site', 'album'));
  return snapshot.data();
}

export function saveAlbum(selection) {
  return setDoc(doc(db, 'site', 'album'), selection);
}

function photoDataUrl(image) {
  return `data:image/webp;base64,${image.toBase64()}`;
}

export async function readUploadedPhoto(id, thumbnail = false) {
  const collectionName = thumbnail ? 'albumUploads' : 'albumUploadImages';
  const snapshot = await getDoc(doc(db, collectionName, id));
  return photoDataUrl(snapshot.get('image'));
}

export async function listUploadedPhotos() {
  const photos = query(collection(db, 'albumUploads'), orderBy('created_at', 'desc'));
  const snapshot = await getDocsFromServer(photos);
  return snapshot.docs.map((entry) => ({ id: entry.id, thumb: photoDataUrl(entry.get('image')) }));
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

export async function uploadAlbumPhoto({ id, thumb, full, original, type }) {
  const chunkSize = 716800;
  const chunks = Math.ceil(original.length / chunkSize);
  const reference = doc(db, 'albumOriginals', id);
  for (let start = 0; start < chunks; start += 5) {
    const parts = writeBatch(db);
    for (let index = start; index < Math.min(start + 5, chunks); index += 1) {
      const data = Bytes.fromUint8Array(original.subarray(index * chunkSize, (index + 1) * chunkSize));
      parts.set(doc(reference, 'parts', String(index)), { data });
    }
    await parts.commit();
  }
  const batch = writeBatch(db);
  batch.set(reference, { chunks, type });
  batch.set(doc(db, 'albumUploads', id), { image: Bytes.fromUint8Array(thumb), created_at: serverTimestamp() });
  batch.set(doc(db, 'albumUploadImages', id), { image: Bytes.fromUint8Array(full) });
  return batch.commit();
}

export async function deleteUploadedPhoto(id) {
  const reference = doc(db, 'albumOriginals', id);
  const original = await getDoc(reference);
  const batch = writeBatch(db);
  const chunks = original.get('chunks') || 0;
  for (let index = 0; index < chunks; index += 1) {
    batch.delete(doc(reference, 'parts', String(index)));
  }
  batch.delete(reference);
  batch.delete(doc(db, 'albumUploads', id));
  batch.delete(doc(db, 'albumUploadImages', id));
  return batch.commit();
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

export function watchResponses(table, next, error) {
  const responses = query(collection(db, table), orderBy('created_at', 'desc'));
  return onSnapshot(responses, { includeMetadataChanges: true }, (snapshot) => {
    if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites) next(records(snapshot));
  }, error);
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
