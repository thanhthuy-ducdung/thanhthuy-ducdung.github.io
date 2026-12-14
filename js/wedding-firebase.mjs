import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  collection, deleteDoc, doc, getDoc, getFirestore, limit, onSnapshot,
  orderBy, query, serverTimestamp, setDoc, updateDoc, where,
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
